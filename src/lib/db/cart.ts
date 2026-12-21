import "server-only";
import { getPool, sql } from "./client";

/**
 * 장바구니 — dbo.cart_items (docs/db/cart_items.sql). 로그인한 회원이 담은 차수(class_id).
 * 홈페이지가 넣고 빼며, LMS 관리자는 읽기만 한다. 가격 · 마감 · 신청 기간은 courses.ts readCartClasses 가 볼 때마다 다시 읽는다.
 */

/** 한 회원이 담을 수 있는 최대 차수 수 */
export const CART_MAX = 30;

/** 071 칸(cart_items.syllabus_read_at)이 있을 때만 동적 SQL 로 — 없는 DB 에서는 확인을 건너뛴다(모두 「봄」) */
const HAS_SYLLABUS = `COL_LENGTH(N'dbo.cart_items', N'syllabus_read_at') IS NOT NULL`;

export interface CartRow {
  classId: number;
  /** 장바구니에서 강의계획서를 열어 봤는가 (옛 CART.read_std_plan, DB 071). 071 이 없는 DB 는 늘 true */
  syllabusRead: boolean;
}

/** 장바구니 순서 — 옛 cart.asp 와 같은 학기 > 차수 > 과목명. 강의계획서 이전/다음도 이 순서다 (옛 inc/study_plan.asp, 2026-12-16) */
const CART_ORDER = `s.year, s.term, s.round_no, s.semester_id, co.name, cl.class_id`;
const CART_FROM = `dbo.cart_items c
      JOIN dbo.classes cl ON cl.class_id = c.class_id
      JOIN dbo.semesters s ON s.semester_id = cl.semester_id
      JOIN dbo.courses co ON co.course_id = cl.course_id`;

/** 회원이 담은 차수 — 학기 > 차수 > 과목명 순서로, 강의계획서를 열어 봤는지와 함께 */
export async function readCartRows(memberId: number): Promise<CartRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<CartRow>(`
    IF ${HAS_SYLLABUS}
      EXEC sp_executesql N'SELECT c.class_id AS classId, CAST(CASE WHEN c.syllabus_read_at IS NULL THEN 0 ELSE 1 END AS BIT) AS syllabusRead
        FROM ${CART_FROM} WHERE c.member_id = @m ORDER BY ${CART_ORDER}', N'@m INT', @m = @m;
    ELSE
      SELECT c.class_id AS classId, CAST(1 AS BIT) AS syllabusRead FROM ${CART_FROM} WHERE c.member_id = @m ORDER BY ${CART_ORDER};`);
  return r.recordset.map((row) => ({ classId: row.classId, syllabusRead: Boolean(row.syllabusRead) }));
}

/**
 * 장바구니에서 강의계획서 창을 열었다 — 그 회원의 그 차수 장바구니 줄에 처음 연 시각을 남긴다 (옛 inc/study_plan.asp mode CART:
 * update CART set read_std_plan='Y'). 장바구니에 없는 차수 · 이미 남긴 줄은 그대로. 071 이 없는 DB 는 아무것도 안 함.
 */
export async function markCartSyllabusRead(memberId: number, classId: number): Promise<void> {
  const pool = await getPool();
  await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).query(`
    IF ${HAS_SYLLABUS}
      EXEC sp_executesql N'UPDATE dbo.cart_items SET syllabus_read_at = SYSDATETIME()
        WHERE member_id = @m AND class_id = @c AND syllabus_read_at IS NULL', N'@m INT, @c INT', @m = @m, @c = @c;`);
}

/**
 * 결제하기 전에 — 고른 차수 가운데 「그 회원의 장바구니에 있고 강의계획서를 연」 줄이 없는 차수 번호.
 * 옛 cart.asp goPay 「모든과목의 강의계획서를 확인해 주세요.」 071 이 없는 DB 는 빈 목록(확인 안 함).
 */
export async function listSyllabusUnread(memberId: number, classIds: number[]): Promise<number[]> {
  const ids = classIds.filter((id) => Number.isInteger(id) && id > 0);
  if (ids.length === 0) return [];
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("ids", sql.NVarChar(sql.MAX), ids.join(",")).query<{ classId: number }>(`
    IF ${HAS_SYLLABUS}
      EXEC sp_executesql N'SELECT DISTINCT v.id AS classId
        FROM (SELECT TRY_CAST(value AS INT) AS id FROM STRING_SPLIT(@ids, '','')) v
        WHERE v.id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.cart_items c
          WHERE c.member_id = @m AND c.class_id = v.id AND c.syllabus_read_at IS NOT NULL)',
        N'@m INT, @ids NVARCHAR(MAX)', @m = @m, @ids = @ids;`);
  return (r.recordset ?? []).map((row) => row.classId);
}

/** 이 SQL 조각을 쓰기 전에 @m(회원) · @ids(차수 번호 쉼표)가 있어야 한다 — 결제 트랜잭션(payments.ts)이 같은 규칙을 쓴다 */
export const SYLLABUS_UNREAD_SQL = `
      DECLARE @unread TABLE (id INT PRIMARY KEY);
      IF ${HAS_SYLLABUS}
        INSERT INTO @unread (id)
        EXEC sp_executesql N'SELECT DISTINCT v.id
          FROM (SELECT TRY_CAST(value AS INT) AS id FROM STRING_SPLIT(@ids, '','')) v
          WHERE v.id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.cart_items c
            WHERE c.member_id = @m AND c.class_id = v.id AND c.syllabus_read_at IS NOT NULL)',
          N'@m INT, @ids NVARCHAR(MAX)', @m = @m, @ids = @ids;`;

/** 담기 전에 막는 까닭 (옛 lectClsList.asp · ajaxChkCart.asp)
 *  - sameInCart: 같은 과목의 다른 반이 장바구니에 있거나 같이 골랐음 (옛 exists_cart → 「동일한 과목을 신청한 내역이 있습니다.」)
 *  - applied: 그 차수를 이미 결제(입금 대기 · 결제 완료)했거나, 같은 과목의 다른 반이 입금 대기임
 *    (옛 사이트는 무통장이면 입금 전에도 STD_MAS 를 「수강 대기」로 만들어 같은 과목을 막았다 — pay_run std_stat 004001)
 *  - taken: 같은 과목을 (다른 학기라도) 수강한 내역이 있음 — 수강 취소는 뺌 (옛 STD_MAS std_stat <> 004005 → 「동일한 과목을 수강한 내역이 있습니다.」)
 */
export type CartBlockReason = "sameInCart" | "applied" | "taken";

/**
 * 담기 전 검사 — 고른 차수(이미 장바구니에 있는 차수는 빼고 준다)를 회원의 수강 · 결제 · 장바구니와 견준다.
 * 한 학기 8과목 · 한 해 14과목을 넘으면 묻던 확인은 원본이 2026-10-02 교육원 요청으로 뺐다(lectClsList.asp addCart) — 세지 않는다.
 */
export async function checkCartAdd(memberId: number, classIds: number[]): Promise<{ classId: number; reason: CartBlockReason }[]> {
  const ids = classIds.filter((id) => Number.isInteger(id) && id > 0);
  if (ids.length === 0) return [];
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("ids", sql.NVarChar(sql.MAX), ids.join(","))
    .query<{ classId: number; reason: CartBlockReason | null }>(`
      DECLARE @want TABLE (id INT PRIMARY KEY);
      INSERT INTO @want (id)
        SELECT DISTINCT TRY_CAST(value AS INT) FROM STRING_SPLIT(@ids, ',') WHERE TRY_CAST(value AS INT) IS NOT NULL;
      SELECT cl.class_id AS classId,
        CASE
          WHEN EXISTS (SELECT 1 FROM dbo.cart_items ci JOIN dbo.classes x ON x.class_id = ci.class_id
                       WHERE ci.member_id = @m AND x.course_id = cl.course_id AND ci.class_id <> cl.class_id)
            OR EXISTS (SELECT 1 FROM @want w2 JOIN dbo.classes x ON x.class_id = w2.id
                       WHERE x.course_id = cl.course_id AND w2.id <> cl.class_id) THEN N'sameInCart'
          WHEN EXISTS (SELECT 1 FROM dbo.payment_items pi JOIN dbo.payments p ON p.payment_id = pi.payment_id
                       WHERE p.member_id = @m AND ((pi.class_id = cl.class_id AND pi.status IN (N'입금 대기', N'결제 완료'))
                              OR (pi.status = N'입금 대기' AND EXISTS (SELECT 1 FROM dbo.classes x WHERE x.class_id = pi.class_id AND x.course_id = cl.course_id)))) THEN N'applied'
          WHEN EXISTS (SELECT 1 FROM dbo.enrollments e JOIN dbo.classes x ON x.class_id = e.class_id
                       WHERE e.member_id = @m AND x.course_id = cl.course_id AND e.status <> N'수강 취소') THEN N'taken'
        END AS reason
      FROM dbo.classes cl
      WHERE cl.class_id IN (SELECT id FROM @want);`);
  return r.recordset.filter((row) => row.reason).map((row) => ({ classId: row.classId, reason: row.reason as CartBlockReason }));
}

/**
 * 담기 — 이미 담긴 차수는 그대로 둔다. 다 담으면 CART_MAX 를 넘을 때는 하나도 담지 않고 "full".
 * 같은 회원이 두 창에서 동시에 눌러도 개수 확인 · 넣기가 겹치지 않게 그 회원의 줄을 잠근다.
 */
export async function insertCartItems(memberId: number, classIds: number[]): Promise<{ added: number } | "full"> {
  const ids = classIds.filter((id) => Number.isInteger(id) && id > 0);
  if (ids.length === 0) return { added: 0 };
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("ids", sql.NVarChar(sql.MAX), ids.join(","))
    .input("max", sql.Int, CART_MAX).query<{ added: number }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      DECLARE @have INT = (SELECT COUNT(*) FROM dbo.cart_items WITH (UPDLOCK, HOLDLOCK) WHERE member_id = @m);
      DECLARE @new TABLE (id INT PRIMARY KEY);
      INSERT INTO @new (id)
        SELECT DISTINCT v.id FROM (SELECT TRY_CAST(value AS INT) AS id FROM STRING_SPLIT(@ids, ',')) v
        WHERE v.id IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM dbo.cart_items c WHERE c.member_id = @m AND c.class_id = v.id);
      DECLARE @n INT = (SELECT COUNT(*) FROM @new);
      IF @have + @n > @max
      BEGIN
        ROLLBACK TRANSACTION;
        SELECT -1 AS added;
        RETURN;
      END
      INSERT INTO dbo.cart_items (member_id, class_id) SELECT @m, id FROM @new;
      COMMIT TRANSACTION;
      SELECT @n AS added;`);
  const added = r.recordset[0]?.added ?? 0;
  return added < 0 ? "full" : { added };
}

/** 빼기 — 그 회원의 줄만 지운다. 지운 줄 수를 돌려준다 */
export async function deleteCartItems(memberId: number, classIds: number[]): Promise<number> {
  const ids = classIds.filter((id) => Number.isInteger(id) && id > 0);
  if (ids.length === 0) return 0;
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("ids", sql.NVarChar(sql.MAX), ids.join(",")).query(`
      DELETE FROM dbo.cart_items
      WHERE member_id = @m AND class_id IN (SELECT TRY_CAST(value AS INT) FROM STRING_SPLIT(@ids, ','))`);
  return r.rowsAffected[0] ?? 0;
}
