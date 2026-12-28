import "server-only";
import { feeTitle } from "@/lib/paymentTitle";
import { getPool, sql } from "./client";
import { RESET_ENROLLMENT_GRADING_SQL, syncEnrollmentGradingSql } from "../gradingCriteria";
import { ASSIGN_DIVISIONS_SQL } from "../classDivisions";
import { SYLLABUS_UNREAD_SQL } from "./cart";
import { USABLE_COUPON_SQL } from "./coupons";
import { retryDeadlock } from "./retry";

/**
 * 결제 신청 — dbo.payments · payment_items · enrollments (LMS 「결제 관리」가 보는 표). 표 뜻은 newhancyber-lms
 * src/lib/db/payments.ts 와 DB 018 맨 위 주석을 따른다.
 *
 * ⚠️ PG(나이스페이)는 아직 연결하지 않았다 (사용자 결정 2026-11-26: 「결제 신청하면 그냥 결제되게」).
 *    그래서 어떤 결제 수단이든 바로 「결제 완료」로 남기고, 관리자 메모에 그 사실을 적는다.
 *    나이스페이를 붙이면: 「입금 대기」로 만들고 → PG 승인 콜백에서 결제 완료 · pg_tid 등을 채우도록 바꾼다.
 *
 * 한 트랜잭션에서:
 *   1. 고른 차수를 잠그고(UPDLOCK) 지금 값으로 다시 본다 — 수강신청 기간 · 마감 · 정원 · 이미 신청한 과목
 *      하나라도 안 되면 아무것도 쓰지 않고 그 까닭을 돌려준다
 *   2. payments 1줄 + payment_items 차수마다 1줄 (가격은 DB 의 차수 값 — 브라우저 금액은 믿지 않는다)
 *   3. enrollments 「수강 중」(옛 pay_run — 결제 완료면 바로 004002, LMS 입금 확인과 같은 상태) — 예전에 수강 취소한 줄이 있으면 그 줄을 되살린다
 *      (UQ_enrollments_class_member: 회원 · 차수당 한 줄)
 *   4. 그 차수들을 장바구니(cart_items)에서 뺀다
 * 금액 칸: 정가(classes.price)는 list_price, 할인가와의 차이는 extra_discount, 실제 낸 돈은 paid_amount ·
 *   payments.total_amount = 정가 합, paid_amount = 낸 돈 합 — LMS 결제 상세에 「금액 조정」 없이 보이는 모양.
 * 시각은 다른 표와 같이 SYSDATETIME() (Azure 는 UTC).
 */

/** 홈페이지 결제 수단 → DB payments.method (LMS src/lib/payments.ts PAYMENT_METHODS 의 이름) */
export const PAYMENT_METHOD_NAMES = {
  card: "신용카드",
  bank: "무통장 입금",
  transfer: "계좌이체",
  vbank: "가상계좌",
  voucher: "평생교육바우처",
} as const;
export type PaymentMethodKey = keyof typeof PAYMENT_METHOD_NAMES;

/** 결제할 수 없는 까닭 (차수마다) */
/** syllabus — 장바구니에서 강의계획서를 열어 보지 않은 차수 (옛 cart.asp goPay, DB 071 — 칸이 없는 DB 는 건너뜀) */
export type PaymentBlockReason = "notFound" | "notOpen" | "closed" | "applied" | "syllabus";

export type CreatePaymentResult =
  | { ok: true; paymentId: number }
  | { ok: false; blocked: { classId: number; reason: PaymentBlockReason }[] }
  /** 고른 쿠폰을 쓸 수 없음 (그사이 쓰였거나 기한이 지남 · 저절로 적용된 과목 쿠폰이 있어 주문 쿠폰을 못 씀) */
  | { ok: false; coupon: true }
  /** 화면에 보인 금액과 지금 금액이 다름 (그사이 쿠폰이 붙거나 기한이 지남 · 차수 금액이 바뀜) */
  | { ok: false; changed: true };

const ADMIN_MEMO = "PG(나이스페이) 연결 전 — 홈페이지에서 결제 신청과 함께 바로 결제 완료로 기록됨";
const KST_TODAY = "CAST(DATEADD(HOUR, 9, SYSUTCDATETIME()) AS DATE)";

/**
 * 과목(장바구니) 쿠폰은 고르지 않아도 차수마다 가장 많이 깎이는 한 장이 저절로 적용되고(src/lib/coupons.ts pickCourseCoupons 와 같은 규칙),
 * 하나라도 적용되면 주문 쿠폰(couponId)은 쓸 수 없다 — 옛 cart.asp · pay.asp.
 * expectedTotal 을 주면 지금 센 결제 금액과 같을 때만 결제한다(화면에 보인 금액과 다르게 결제되지 않게).
 * 쿠폰 (couponId 를 주면) — 같은 트랜잭션에서 잠그고 「쓸 수 있는」지 다시 본 뒤(src/lib/db/coupons.ts USABLE_COUPON_SQL),
 * 줄마다 깎을 금액을 src/lib/coupons.ts couponLineDiscounts 와 같은 식으로 센다 (총액은 차수 번호 순으로 채운다 — 합계는 순서와 상관없다).
 * 결제 줄 coupon_discount · paid_amount, 결제 coupon_discount · paid_amount 에 반영하고,
 * 쿠폰은 「사용」 · used_at · payment_id · (과목 쿠폰이면) payment_item_id · discount_amount 를 남긴다 — LMS 결제 상세 「이 결제에 쓴 쿠폰」.
 */
export async function createPaidPayment(input: Parameters<typeof createPaidPaymentOnce>[0]): Promise<CreatePaymentResult> {
  return retryDeadlock(() => createPaidPaymentOnce(input));
}

async function createPaidPaymentOnce(input: {
  memberId: number;
  classIds: number[];
  method: PaymentMethodKey;
  isMobile: boolean;
  couponId: number | null;
  expectedTotal?: number | null;
}): Promise<CreatePaymentResult> {
  const ids = [...new Set(input.classIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (ids.length === 0) return { ok: false, blocked: [] };
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, input.memberId)
    .input("ids", sql.NVarChar(sql.MAX), ids.join(","))
    .input("method", sql.NVarChar(10), PAYMENT_METHOD_NAMES[input.method])
    .input("mobile", sql.Bit, input.isMobile)
    .input("memo", sql.NVarChar(1000), ADMIN_MEMO)
    .input("coupon", sql.Int, input.couponId)
    .input("expected", sql.BigInt, input.expectedTotal ?? null)
    .query<{ result: string; paymentId: number | null; classId: number | null }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;

      DECLARE @want TABLE (id INT PRIMARY KEY);
      INSERT INTO @want (id)
        SELECT DISTINCT TRY_CAST(value AS INT) FROM STRING_SPLIT(@ids, ',') WHERE TRY_CAST(value AS INT) IS NOT NULL;
      -- 장바구니 줄부터 잠근다 (LMS 장바구니 쿠폰 발행 · 삭제와 같은 순서: 장바구니 → 쿠폰)
      DECLARE @cartLock INT = (SELECT COUNT(*) FROM dbo.cart_items WITH (UPDLOCK, HOLDLOCK) WHERE member_id = @m);
      -- 1-0. 장바구니에서 강의계획서를 열어 보지 않은 차수 (@unread)
      ${SYLLABUS_UNREAD_SQL}

      -- 1. 차수를 잠그고 지금 값으로 다시 본다 (disc = 쿠폰으로 깎는 금액, 아래 1-2 에서 채운다)
      DECLARE @c TABLE (class_id INT PRIMARY KEY, list_price INT NOT NULL, fee INT NOT NULL, reason NVARCHAR(10) NULL, disc INT NOT NULL DEFAULT 0);
      INSERT INTO @c (class_id, list_price, fee, reason)
        SELECT cl.class_id, cl.price,
          CASE WHEN cl.sale_price IS NOT NULL AND cl.sale_price < cl.price THEN cl.sale_price ELSE cl.price END,
          CASE
            WHEN NOT (s.is_active = 1 AND cl.is_active = 1 AND co.is_active = 1
                      AND ${KST_TODAY} BETWEEN CAST(s.apply_start AS DATE) AND CAST(s.apply_end AS DATE)) THEN N'notOpen'
            WHEN EXISTS (SELECT 1 FROM dbo.enrollments e WITH (UPDLOCK, HOLDLOCK)
                         WHERE e.class_id = cl.class_id AND e.member_id = @m AND e.status <> N'수강 취소') THEN N'applied'
            WHEN EXISTS (SELECT 1 FROM dbo.payment_items pi JOIN dbo.payments p ON p.payment_id = pi.payment_id
                         WHERE p.member_id = @m AND ((pi.class_id = cl.class_id AND pi.status IN (N'입금 대기', N'결제 완료'))
                              OR (pi.status = N'입금 대기' AND EXISTS (SELECT 1 FROM dbo.classes x WHERE x.class_id = pi.class_id AND x.course_id = cl.course_id)))) THEN N'applied'
            -- 같은 과목(다른 학기 · 다른 반 포함)을 수강 취소 말고 수강한 적이 있거나, 같은 과목 두 반을 한 번에 결제 (옛 pay_run std_mas_cnt <> 0
            -- 「이미 신청된 과목이 포함되었습니다. 장바구니에서 삭제 후 다시 시도해 주세요.」)
            WHEN EXISTS (SELECT 1 FROM dbo.enrollments e JOIN dbo.classes x ON x.class_id = e.class_id
                         WHERE e.member_id = @m AND x.course_id = cl.course_id AND e.status <> N'수강 취소')
              OR EXISTS (SELECT 1 FROM @want w2 JOIN dbo.classes x ON x.class_id = w2.id
                         WHERE x.course_id = cl.course_id AND w2.id <> cl.class_id) THEN N'applied'
            WHEN cl.status = N'마감'
              OR (cl.capacity IS NOT NULL AND (SELECT COUNT(*) FROM dbo.enrollments e WITH (UPDLOCK, HOLDLOCK)
                                               WHERE e.class_id = cl.class_id AND e.status <> N'수강 취소') >= cl.capacity) THEN N'closed'
            WHEN EXISTS (SELECT 1 FROM @unread u WHERE u.id = cl.class_id) THEN N'syllabus'
            ELSE NULL
          END
        FROM dbo.classes cl WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.semesters s ON s.semester_id = cl.semester_id
        JOIN dbo.courses co ON co.course_id = cl.course_id
        WHERE cl.class_id IN (SELECT id FROM @want);

      IF EXISTS (SELECT 1 FROM @want w WHERE NOT EXISTS (SELECT 1 FROM @c c WHERE c.class_id = w.id))
         OR EXISTS (SELECT 1 FROM @c WHERE reason IS NOT NULL)
      BEGIN
        ROLLBACK TRANSACTION;
        SELECT N'notFound' AS result, CAST(NULL AS INT) AS paymentId, w.id AS classId
          FROM @want w WHERE NOT EXISTS (SELECT 1 FROM @c c WHERE c.class_id = w.id)
        UNION ALL
        SELECT reason, NULL, class_id FROM @c WHERE reason IS NOT NULL;
        RETURN;
      END

      -- 1-2. 과목(장바구니) 쿠폰 — 차수마다 가장 많이 깎이는 한 장이 저절로 (같으면 먼저 받은 것)
      DECLARE @cc TABLE (class_id INT PRIMARY KEY, coupon_id INT NOT NULL, disc INT NOT NULL);
      INSERT INTO @cc (class_id, coupon_id, disc)
        SELECT x.class_id, x.coupon_id, x.disc FROM (
          SELECT c.class_id, cp.coupon_id, d.disc, ROW_NUMBER() OVER (PARTITION BY c.class_id ORDER BY d.disc DESC, cp.coupon_id) AS rn
          FROM @c c
          JOIN dbo.coupons cp WITH (UPDLOCK, HOLDLOCK) ON cp.member_id = @m AND cp.class_id = c.class_id
          JOIN dbo.coupon_masters cm ON cm.master_id = cp.master_id
          CROSS APPLY (SELECT CASE WHEN cm.discount_value < 0 THEN 0 ELSE cm.discount_value END AS v) v
          CROSS APPLY (SELECT CASE WHEN cm.discount_type = N'율'
              THEN CAST(CAST(c.fee AS BIGINT) * CASE WHEN v.v > 100 THEN 100 ELSE v.v END / 100 AS INT)
              ELSE CASE WHEN v.v < c.fee THEN v.v ELSE c.fee END END AS disc) d
          WHERE cm.scope = N'과목' AND ${USABLE_COUPON_SQL}
        ) x WHERE x.rn = 1 AND x.disc > 0;
      UPDATE c SET disc = k.disc FROM @c c JOIN @cc k ON k.class_id = c.class_id;

      -- 1-3. 주문 쿠폰 — 잠그고 쓸 수 있는지 다시 본 뒤 줄마다 깎을 금액. 과목 쿠폰이 하나라도 붙었으면 쓸 수 없다
      IF @coupon IS NOT NULL
      BEGIN
        DECLARE @ctype NVARCHAR(10), @cval INT;
        SELECT @ctype = cm.discount_type, @cval = cm.discount_value
          FROM dbo.coupons cp WITH (UPDLOCK, HOLDLOCK)
          JOIN dbo.coupon_masters cm ON cm.master_id = cp.master_id
          WHERE cp.coupon_id = @coupon AND cp.member_id = @m AND cm.scope = N'주문' AND ${USABLE_COUPON_SQL};
        IF @ctype IS NULL OR EXISTS (SELECT 1 FROM @cc)
        BEGIN
          ROLLBACK TRANSACTION;
          SELECT N'coupon' AS result, CAST(NULL AS INT) AS paymentId, CAST(NULL AS INT) AS classId;
          RETURN;
        END
        DECLARE @rate BIGINT = CASE WHEN @cval > 100 THEN 100 WHEN @cval < 0 THEN 0 ELSE @cval END;
        DECLARE @val INT = CASE WHEN @cval < 0 THEN 0 ELSE @cval END;
        IF @ctype = N'총액'
        BEGIN
          -- 총액: 차수 번호 순으로 남은 할인액을 채운다
          ;WITH o AS (SELECT class_id, SUM(CAST(fee AS BIGINT)) OVER (ORDER BY class_id ROWS UNBOUNDED PRECEDING) - fee AS before FROM @c)
          UPDATE c SET disc = CASE WHEN @val - o.before <= 0 THEN 0 WHEN @val - o.before >= c.fee THEN c.fee ELSE CAST(@val - o.before AS INT) END
            FROM @c c JOIN o ON o.class_id = c.class_id;
        END
        ELSE
        BEGIN
          UPDATE @c SET disc = CASE
            WHEN @ctype = N'율' THEN CAST(CAST(fee AS BIGINT) * @rate / 100 AS INT)
            ELSE CASE WHEN @val < fee THEN @val ELSE fee END END;   -- 과목당
        END
      END

      IF @expected IS NOT NULL AND (SELECT SUM(CAST(fee - disc AS BIGINT)) FROM @c) <> @expected
      BEGIN
        ROLLBACK TRANSACTION;
        SELECT N'changed' AS result, CAST(NULL AS INT) AS paymentId, CAST(NULL AS INT) AS classId;
        RETURN;
      END

      -- 2. 결제 · 결제 항목 (모두 결제 완료)
      DECLARE @pid INT;
      INSERT INTO dbo.payments (member_id, status, method, is_mobile, coupon_discount, extra_discount, applied_at, paid_at,
                                total_amount, paid_amount, refunded_amount, admin_memo)
        SELECT @m, N'결제 완료', @method, @mobile, SUM(disc), SUM(list_price - fee), SYSDATETIME(), SYSDATETIME(),
               SUM(list_price), SUM(fee - disc), 0, @memo
        FROM @c;
      SET @pid = CAST(SCOPE_IDENTITY() AS INT);

      DECLARE @items TABLE (item_id INT PRIMARY KEY, class_id INT NOT NULL);
      INSERT INTO dbo.payment_items (payment_id, class_id, list_price, price, status, coupon_discount, extra_discount,
                                     paid_amount, refund_amount, paid_at)
        OUTPUT INSERTED.payment_item_id, INSERTED.class_id INTO @items (item_id, class_id)
        SELECT @pid, class_id, list_price, fee, N'결제 완료', disc, list_price - fee, fee - disc, 0, SYSDATETIME() FROM @c;

      -- 2-2. 쓴 쿠폰 기록 (LMS 결제 상세 「이 결제에 쓴 쿠폰」)
      IF @coupon IS NOT NULL
        UPDATE dbo.coupons
          SET status = N'사용', used_at = SYSDATETIME(), payment_id = @pid, discount_amount = (SELECT SUM(disc) FROM @c)
          WHERE coupon_id = @coupon;
      UPDATE cp SET status = N'사용', used_at = SYSDATETIME(), payment_id = @pid, payment_item_id = i.item_id, discount_amount = k.disc
        FROM dbo.coupons cp JOIN @cc k ON k.coupon_id = cp.coupon_id JOIN @items i ON i.class_id = k.class_id;

      -- 3. 수강 (수강 중 — 결제가 끝났으므로) — 예전에 수강 취소한 줄은 되살리고, 없으면 새로. 강의실은 수강 기간이 되어야 열린다(roomGate)
      --    되살린 수강은 반 · 성적 기준을 다시 정한다 (잠금 순서: enrollments 다음 enrollment_grading)
      DECLARE @revived TABLE (enrollment_id INT PRIMARY KEY);
      UPDATE e SET status = N'수강 중', payment_item_id = i.item_id, division_id = NULL, division_assigned_at = NULL
        OUTPUT inserted.enrollment_id INTO @revived
        FROM dbo.enrollments e JOIN @items i ON i.class_id = e.class_id
        WHERE e.member_id = @m AND e.status = N'수강 취소';
      ${RESET_ENROLLMENT_GRADING_SQL("e.enrollment_id IN (SELECT enrollment_id FROM @revived)")}
      INSERT INTO dbo.enrollments (class_id, member_id, status, payment_item_id)
        SELECT i.class_id, @m, N'수강 중', i.item_id FROM @items i
        WHERE NOT EXISTS (SELECT 1 FROM dbo.enrollments e WHERE e.class_id = i.class_id AND e.member_id = @m);

      -- 3-2. 반 배정 (DB 046 · 옛 cls_div_auto.asp — 자리 있는 첫 반 → 새 반 → 가장 적은 반, 결제는 막지 않음)
      ${ASSIGN_DIVISIONS_SQL("e.member_id = @m AND e.payment_item_id IN (SELECT item_id FROM @items)")}
      -- 3-3. 성적 기준 복사 (DB 047 — 옛 pay_run 의 STD_SC: 그 과목의 성적 기준을 수강마다 복사, 나중에 과목 기준을 바꿔도 그대로)
      ${syncEnrollmentGradingSql("e.member_id = @m AND e.payment_item_id IN (SELECT item_id FROM @items)")}

      -- 4. 장바구니에서 빼기
      DELETE FROM dbo.cart_items WHERE member_id = @m AND class_id IN (SELECT class_id FROM @items);

      COMMIT TRANSACTION;
      SELECT N'ok' AS result, @pid AS paymentId, CAST(NULL AS INT) AS classId;`);

  const rows = r.recordset;
  if (rows[0]?.result === "ok" && rows[0].paymentId) return { ok: true, paymentId: rows[0].paymentId };
  if (rows[0]?.result === "coupon") return { ok: false, coupon: true };
  if (rows[0]?.result === "changed") return { ok: false, changed: true };
  return {
    ok: false,
    blocked: rows
      .filter((row): row is { result: PaymentBlockReason; paymentId: null; classId: number } => row.classId !== null)
      .map((row) => ({ classId: row.classId, reason: row.result })),
  };
}

export interface PaidPaymentSummary {
  paymentId: number;
  method: string;
  status: string;
  totalAmount: number;
  paidAmount: number;
  /** 결제한 때 (한국 시각 YYYY-MM-DD HH:mm) */
  paidAt: string | null;
  items: { classId: number; name: string; semester: string; paidAmount: number }[];
}

/** 결제 완료 화면 — 그 회원의 결제만 (다른 회원 결제 번호를 넣어도 null) */
export async function readMemberPayment(memberId: number, paymentId: number): Promise<PaidPaymentSummary | null> {
  const pool = await getPool();
  const req = () => pool.request().input("m", sql.Int, memberId).input("p", sql.Int, paymentId);
  const [head, items] = await Promise.all([
    req().query<Omit<PaidPaymentSummary, "items">>(`
      SELECT payment_id AS paymentId, method, status, ISNULL(total_amount, 0) AS totalAmount, ISNULL(paid_amount, 0) AS paidAmount,
        CONVERT(VARCHAR(16), DATEADD(HOUR, 9, paid_at), 120) AS paidAt
      FROM dbo.payments WHERE payment_id = @p AND member_id = @m`),
    req().query<PaidPaymentSummary["items"][number]>(`
      SELECT i.class_id AS classId,
        co.name + CASE WHEN (SELECT COUNT(*) FROM dbo.classes x WHERE x.semester_id = cl.semester_id AND x.course_id = cl.course_id AND x.is_active = 1) > 1
                       THEN N' ' + CAST(cl.class_no AS NVARCHAR(5)) + N'반' ELSE N'' END AS name,
        s.name AS semester, ISNULL(i.paid_amount, i.price) AS paidAmount
      FROM dbo.payment_items i
      JOIN dbo.payments p ON p.payment_id = i.payment_id
      JOIN dbo.classes cl ON cl.class_id = i.class_id
      JOIN dbo.courses co ON co.course_id = cl.course_id
      JOIN dbo.semesters s ON s.semester_id = cl.semester_id
      WHERE i.payment_id = @p AND p.member_id = @m
        AND i.changed_to_item_id IS NULL  -- 과목 변경으로 취소된 옛 줄은 숨김 (새 줄이 같은 금액으로 있다 — DB 043)
      ORDER BY i.payment_item_id`),
  ]);
  const h = head.recordset[0];
  return h ? { ...h, items: items.recordset } : null;
}

// ── 마이페이지 결제 내역 ─────────────────────────────────────

/**
 * 마이페이지 결제 내역 한 줄 — 화면은 classroomData.ts 의 Payment 모양을 그대로 쓴다.
 * 상태는 DB 이름 그대로 (입금 대기 · 결제 완료 · 결제 취소 · 환불 접수 · 환불 진행 중 · 환불 완료 · 부분 환불 · 환불 반려).
 * 날짜는 한국 날짜 「2026.11.26」.
 */
export interface MemberPaymentRow {
  id: string;
  title: string;
  /** cancelled — 그 과목 줄만 결제 취소됨 (LMS 결제 상세에서 과목을 골라 취소) */
  /** name — 학기 이름을 뺀 과목 이름 (결제 내역 목록의 「결제 과목」) */
  courses: { title: string; name: string; price: number; cancelled?: boolean }[];
  method: string;
  account?: string;
  depositor?: string;
  /** 정가 합 */
  total: number;
  /** 과목 줄마다 정가 − 낸 돈의 합 — 쿠폰 · 추가 할인 + 장학 · 금액 수정으로 줄어든 돈 (LMS 결제 상세의 「할인」 + 「금액 조정」) */
  coupon: number;
  /** 결제 금액 */
  paid: number;
  /** 환불한 금액 */
  refunded: number;
  /** 일부 과목만 결제 취소했을 때 그 과목들의 결제 금액 합 — 총 금액 − 할인 − 이 값 = 결제 금액. 모두 취소한 결제는 0 (결제 금액에 주문 금액이 남는다) */
  cancelled: number;
  appliedAt: string;
  paidAt?: string;
  status: string;
}

interface HeadRow {
  paymentId: number;
  title: string | null;
  method: string;
  vbankBank: string | null;
  vbankAccount: string | null;
  depositor: string | null;
  totalAmount: number;
  paidAmount: number;
  refundedAmount: number;
  appliedAt: string;
  paidAt: string | null;
  status: string;
}

interface ItemRow {
  paymentId: number;
  name: string;
  semester: string;
  /** 정가 — 결제 상세 · 영수증은 과목 줄(정가) 합 = 총 금액, 그 아래 할인 · 결제 금액 */
  listPrice: number;
  cancelled: boolean;
  /** 그 과목에 낸 돈 (정가 − 할인) */
  paid: number;
  /** 정가 − 낸 돈 — 장학 · 금액 수정으로 줄어든 돈은 할인 칸에 안 적혀서 금액으로 센다 */
  discount: number;
}

const DOT_DATE = (col: string) => `REPLACE(CONVERT(CHAR(10), DATEADD(HOUR, 9, ${col}), 23), '-', '.')`;

/** 그 회원의 결제들 (paymentId 를 주면 그 결제 하나) — 최근 신청 순 */
async function readMemberPaymentRows(memberId: number, paymentId: number | null): Promise<MemberPaymentRow[]> {
  const pool = await getPool();
  const req = () => pool.request().input("m", sql.Int, memberId).input("p", sql.Int, paymentId);
  const [heads, items] = await Promise.all([
    req().query<HeadRow>(`
      SELECT p.payment_id AS paymentId, p.title, p.method, p.vbank_bank AS vbankBank, p.vbank_account AS vbankAccount, p.depositor,
        ISNULL(p.total_amount, 0) AS totalAmount,
        ISNULL(p.paid_amount, 0) AS paidAmount, p.refunded_amount AS refundedAmount,
        ${DOT_DATE("p.applied_at")} AS appliedAt, ${DOT_DATE("p.paid_at")} AS paidAt, p.status
      FROM dbo.payments p
      WHERE p.member_id = @m AND (@p IS NULL OR p.payment_id = @p)
      ORDER BY p.applied_at DESC, p.payment_id DESC`),
    req().query<ItemRow>(`
      SELECT i.payment_id AS paymentId,
        co.name + CASE WHEN (SELECT COUNT(*) FROM dbo.classes x WHERE x.semester_id = cl.semester_id AND x.course_id = cl.course_id AND x.is_active = 1) > 1
                       THEN N' ' + CAST(cl.class_no AS NVARCHAR(5)) + N'반' ELSE N'' END AS name,
        s.name AS semester, i.list_price AS listPrice,
        CAST(CASE WHEN i.status = N'결제 취소' THEN 1 ELSE 0 END AS BIT) AS cancelled, ISNULL(i.paid_amount, i.price) AS paid,
        ISNULL(i.list_price - ISNULL(i.paid_amount, i.price), 0) AS discount
      FROM dbo.payment_items i
      JOIN dbo.payments p ON p.payment_id = i.payment_id
      JOIN dbo.classes cl ON cl.class_id = i.class_id
      JOIN dbo.courses co ON co.course_id = cl.course_id
      JOIN dbo.semesters s ON s.semester_id = cl.semester_id
      WHERE p.member_id = @m AND (@p IS NULL OR p.payment_id = @p)
        AND i.changed_to_item_id IS NULL  -- 과목 변경으로 취소된 옛 줄은 숨김 (DB 043)
      ORDER BY i.payment_item_id`),
  ]);
  const byPayment = new Map<number, ItemRow[]>();
  for (const it of items.recordset) byPayment.set(it.paymentId, [...(byPayment.get(it.paymentId) ?? []), it]);
  return heads.recordset.map((h) => {
    const lines = byPayment.get(h.paymentId) ?? [];
    return {
      id: String(h.paymentId),
      // 결제명 — 비어 있으면 「학기 수강료」
      title: h.title?.trim() || feeTitle(lines.map((l) => l.semester)),
      courses: lines.map((l) => ({ title: `[${l.semester}] ${l.name}`, name: l.name, price: l.listPrice, cancelled: l.cancelled })),
      method: h.method,
      account: h.vbankBank && h.vbankAccount ? `${h.vbankBank} ${h.vbankAccount}` : undefined,
      depositor: h.depositor ?? undefined,
      total: h.totalAmount,
      coupon: lines.reduce((sum, l) => sum + l.discount, 0),
      paid: h.paidAmount,
      refunded: h.refundedAmount,
      cancelled: h.status === "결제 취소" ? 0 : lines.reduce((sum, l) => sum + (l.cancelled ? l.paid : 0), 0),
      appliedAt: h.appliedAt,
      paidAt: h.paidAt ?? undefined,
      status: h.status,
    };
  });
}

/**
 * 교육비 납입 증명서에 넣는 낸 돈 — 과목 줄마다 낸 날(과목을 나눠 입금 확인하면 날이 다르다)과 낸 금액 − 환불.
 *  - 환불이 처리 중인 결제는 뺀다(끝난 뒤 금액이 바뀌어서), 평생교육바우처(나라 지원금)도 뺀다 — Opus 리뷰 12/1
 *  - 아직 안 낸 과목이 남은 결제(입금 대기)도 이미 낸 과목은 넣는다
 */
export async function listTuitionPaid(memberId: number): Promise<{ paymentId: string; paidAt: string; amount: number }[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<{ paymentId: string; paidAt: string; amount: number }>(`
    SELECT CAST(x.payment_id AS VARCHAR(12)) AS paymentId, ${DOT_DATE("x.paid")} AS paidAt, x.amount
    FROM (
      SELECT i.payment_id, i.payment_item_id, ISNULL(i.paid_at, p.paid_at) AS paid,
        ISNULL(i.paid_amount, i.price) - i.refund_amount AS amount
      FROM dbo.payment_items i
      JOIN dbo.payments p ON p.payment_id = i.payment_id
      WHERE p.member_id = @m AND i.status IN (N'결제 완료', N'환불 완료')
        AND p.status IN (N'결제 완료', N'부분 환불', N'환불 반려', N'환불 완료', N'입금 대기')
        AND p.method NOT LIKE N'%바우처%'
    ) x
    WHERE x.paid IS NOT NULL AND x.amount > 0
    ORDER BY x.paid, x.payment_item_id`);
  return r.recordset;
}

export function listMemberPayments(memberId: number): Promise<MemberPaymentRow[]> {
  return readMemberPaymentRows(memberId, null);
}

/** 결제 상세 — 그 회원의 결제만 (다른 회원 결제 번호면 null) */
export async function getMemberPayment(memberId: number, paymentId: number): Promise<MemberPaymentRow | null> {
  return (await readMemberPaymentRows(memberId, paymentId))[0] ?? null;
}
