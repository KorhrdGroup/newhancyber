import "server-only";
import { getPool, sql } from "./client";

/**
 * 장학 신청 (학습자) — dbo.scholarships · scholarship_items · scholarship_files. LMS 「장학 관리」가 확인 · 승인 · 미승인한다.
 * 규칙은 newhancyber-lms src/lib/db/scholarships.ts 머리 주석을 따른다:
 *   - 신청할 수 있는 결제: 그 회원의 결제 중 상태가 입금 대기 · 결제 완료 · 부분 환불 · 환불 반려 (LMS 가 승인할 수 있는 상태)이고,
 *     진행 중이거나 승인된 장학(신청 중 · 확인 중 · 승인)이 없는 것 — 한 결제에 승인되는 장학은 하나뿐
 *   - 대상 과목 줄: 입금 대기 · 결제 완료이고 환불 금액이 0 인 줄 (LMS 가 금액을 깎을 수 있는 줄)
 *   - before_amount: 신청할 때 줄 금액 ISNULL(paid_amount, price) — 결제와 줄 모두 (그 뒤 바뀌어도 그대로 둔다)
 *   - 상태는 「신청 중」으로 시작한다. 금액은 건드리지 않는다 — 승인할 때 LMS 가 결제 금액을 깎는다
 *   - 증빙 파일은 DB(varbinary)에 — LMS 가 내려받기로만 준다
 * 잠금 순서는 LMS 와 같다: payments → payment_items → scholarships.
 */

const OPEN_STATUSES = `N'신청 중', N'확인 중', N'승인'`;
const PAYMENT_OK = `N'입금 대기', N'결제 완료', N'부분 환불', N'환불 반려'`;
const ITEM_OK = `N'입금 대기', N'결제 완료'`;

export interface ScholarshipLine {
  itemId: number;
  name: string;
  semester: string;
  amount: number;
  eligible: boolean;
  note: string | null;
}

export interface ScholarshipForm {
  paymentId: number;
  title: string;
  paymentStatus: string;
  /** 이 결제로 지금 신청할 수 있는가 — 아니면 까닭 */
  canApply: boolean;
  blockedReason: string | null;
  lines: ScholarshipLine[];
}

const LINE_NAME = `co.name + CASE WHEN (SELECT COUNT(*) FROM dbo.classes x WHERE x.semester_id = cl.semester_id AND x.course_id = cl.course_id AND x.is_active = 1) > 1
                  THEN N' ' + CAST(cl.class_no AS NVARCHAR(5)) + N'반' ELSE N'' END`;

/** 장학 신청 화면 — 그 회원의 결제만 (다른 회원 결제면 null) */
export async function readScholarshipForm(memberId: number, paymentId: number): Promise<ScholarshipForm | null> {
  const pool = await getPool();
  const req = () => pool.request().input("m", sql.Int, memberId).input("p", sql.Int, paymentId);
  const [head, lines] = await Promise.all([
    req().query<{ paymentId: number; title: string | null; status: string; openScholarship: string | null }>(`
      SELECT p.payment_id AS paymentId, p.title, p.status,
        (SELECT TOP 1 s.status FROM dbo.scholarships s WHERE s.payment_id = p.payment_id AND s.status IN (${OPEN_STATUSES})
         ORDER BY s.scholarship_id DESC) AS openScholarship
      FROM dbo.payments p WHERE p.payment_id = @p AND p.member_id = @m`),
    req().query<{ itemId: number; name: string; semester: string; amount: number; status: string; refundAmount: number }>(`
      SELECT i.payment_item_id AS itemId, ${LINE_NAME} AS name, s.name AS semester,
        ISNULL(i.paid_amount, i.price) AS amount, i.status, i.refund_amount AS refundAmount
      FROM dbo.payment_items i
      JOIN dbo.payments p ON p.payment_id = i.payment_id
      JOIN dbo.classes cl ON cl.class_id = i.class_id
      JOIN dbo.courses co ON co.course_id = cl.course_id
      JOIN dbo.semesters s ON s.semester_id = cl.semester_id
      WHERE i.payment_id = @p AND p.member_id = @m AND i.changed_to_item_id IS NULL  -- 과목 변경으로 취소된 옛 줄은 숨김 (DB 043)
      ORDER BY i.payment_item_id`),
  ]);
  const h = head.recordset[0];
  if (!h) return null;
  const items = lines.recordset.map((l): ScholarshipLine => {
    const eligible = (l.status === "입금 대기" || l.status === "결제 완료") && l.refundAmount === 0;
    return { itemId: l.itemId, name: l.name, semester: l.semester, amount: l.amount, eligible, note: eligible ? null : l.status };
  });
  const payOk = ["입금 대기", "결제 완료", "부분 환불", "환불 반려"].includes(h.status);
  const blockedReason = h.openScholarship
    ? `이 결제에는 이미 장학이 ${h.openScholarship === "승인" ? "승인되었어요" : `신청되어 있어요 (${h.openScholarship})`}.`
    : !payOk
      ? `결제 상태가 「${h.status}」라 장학을 신청할 수 없어요.`
      : !items.some((l) => l.eligible)
        ? "장학을 신청할 수 있는 과목이 없어요."
        : null;
  const fallback = items.length ? `${items[0].name}${items.length > 1 ? ` 외 ${items.length - 1}과목` : ""}` : "(과목 없음)";
  return { paymentId: h.paymentId, title: h.title?.trim() || fallback, paymentStatus: h.status, canApply: blockedReason === null, blockedReason, lines: items };
}

export interface ScholarshipFileInput {
  name: string;
  contentType: string;
  data: Buffer;
}

export type CreateScholarshipResult = { ok: true; scholarshipId: number } | { ok: false; reason: "notFound" | "blocked" };

/**
 * 장학 신청 — 고른 과목 줄로 「신청 중」 한 건 + 증빙 파일. 신청할 수 없는 결제 · 줄이 섞이면 아무것도 쓰지 않는다 (잠근 뒤 다시 본다).
 */
export async function createScholarship(input: {
  memberId: number;
  paymentId: number;
  itemIds: number[];
  type: string;
  etcReason: string | null;
  files: ScholarshipFileInput[];
}): Promise<CreateScholarshipResult> {
  const ids = [...new Set(input.itemIds.filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length === 0) return { ok: false, reason: "blocked" };
  const pool = await getPool();
  const req = pool
    .request()
    .input("m", sql.Int, input.memberId)
    .input("pid", sql.Int, input.paymentId)
    .input("ids", sql.NVarChar(sql.MAX), ids.join(","))
    .input("type", sql.NVarChar(20), input.type)
    .input("etc", sql.NVarChar(500), input.etcReason);
  // 파일은 고정된 이름(f0 · f1 · f2)의 파라미터로 — SQL 에 값을 붙이지 않는다
  const fileSql = input.files
    .map((f, i) => {
      req
        .input(`fn${i}`, sql.NVarChar(200), f.name)
        .input(`ft${i}`, sql.NVarChar(100), f.contentType)
        .input(`fs${i}`, sql.Int, f.data.length)
        .input(`fd${i}`, sql.VarBinary(sql.MAX), f.data);
      return `INSERT INTO dbo.scholarship_files (scholarship_id, file_name, content_type, file_size, data, created_at)
                VALUES (@sid, @fn${i}, @ft${i}, @fs${i}, @fd${i}, SYSDATETIME());`;
    })
    .join("\n");

  const r = await req.query<{ result: string; scholarshipId: number | null }>(`
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;

    -- 결제를 먼저 잠그고(LMS 와 같은 순서) 그 회원 · 신청할 수 있는 상태인지 본다
    DECLARE @pstatus NVARCHAR(10);
    SELECT @pstatus = status FROM dbo.payments WITH (UPDLOCK, HOLDLOCK) WHERE payment_id = @pid AND member_id = @m;
    IF @pstatus IS NULL
    BEGIN ROLLBACK TRANSACTION; SELECT N'notFound' AS result, CAST(NULL AS INT) AS scholarshipId; RETURN; END
    IF @pstatus NOT IN (${PAYMENT_OK})
       OR EXISTS (SELECT 1 FROM dbo.scholarships WITH (UPDLOCK, HOLDLOCK) WHERE payment_id = @pid AND status IN (${OPEN_STATUSES}))
    BEGIN ROLLBACK TRANSACTION; SELECT N'blocked' AS result, CAST(NULL AS INT) AS scholarshipId; RETURN; END

    DECLARE @want TABLE (id INT PRIMARY KEY);
    INSERT INTO @want (id)
      SELECT DISTINCT TRY_CAST(value AS INT) FROM STRING_SPLIT(@ids, ',') WHERE TRY_CAST(value AS INT) IS NOT NULL;

    DECLARE @sel TABLE (id INT PRIMARY KEY, amount INT NOT NULL);
    INSERT INTO @sel (id, amount)
      SELECT i.payment_item_id, ISNULL(i.paid_amount, i.price)
      FROM dbo.payment_items i WITH (UPDLOCK, HOLDLOCK)
      WHERE i.payment_id = @pid AND i.payment_item_id IN (SELECT id FROM @want)
        AND i.status IN (${ITEM_OK}) AND i.refund_amount = 0;
    IF (SELECT COUNT(*) FROM @sel) <> (SELECT COUNT(*) FROM @want)
    BEGIN ROLLBACK TRANSACTION; SELECT N'blocked' AS result, CAST(NULL AS INT) AS scholarshipId; RETURN; END

    INSERT INTO dbo.scholarships (payment_id, member_id, scholarship_type, etc_reason, status, before_amount, requested_at)
      VALUES (@pid, @m, @type, @etc, N'신청 중', (SELECT SUM(amount) FROM @sel), SYSDATETIME());
    DECLARE @sid INT = CAST(SCOPE_IDENTITY() AS INT);
    INSERT INTO dbo.scholarship_items (scholarship_id, payment_item_id, before_amount)
      SELECT @sid, id, amount FROM @sel;
    ${fileSql}

    COMMIT TRANSACTION;
    SELECT N'ok' AS result, @sid AS scholarshipId;`);
  const row = r.recordset[0];
  if (row?.result === "ok" && row.scholarshipId) return { ok: true, scholarshipId: row.scholarshipId };
  return { ok: false, reason: row?.result === "notFound" ? "notFound" : "blocked" };
}

// ── 마이페이지 장학 현황 ─────────────────────────────────────

export interface MemberScholarshipRow {
  scholarshipId: number;
  paymentId: number;
  type: string;
  /** 첫 과목의 학기 이름 */
  semester: string;
  /** 신청할 때 대상 금액 */
  beforeAmount: number;
  /** 감면된 금액 (승인일 때만 — 장학 승인으로 깎은 금액, 관리자 장학 관리와 같은 셈) */
  cutAmount: number | null;
  /** 신청 중 · 확인 중 · 승인 · 미승인 (LMS 장학 관리) */
  status: string;
  rejectReason: string | null;
  requestedAt: string;
}

export async function listMemberScholarships(memberId: number): Promise<MemberScholarshipRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<MemberScholarshipRow>(`
    SELECT s.scholarship_id AS scholarshipId, s.payment_id AS paymentId, s.scholarship_type AS type,
      ISNULL((SELECT TOP 1 se.name FROM dbo.scholarship_items si
              JOIN dbo.payment_items i ON i.payment_item_id = si.payment_item_id
              JOIN dbo.classes cl ON cl.class_id = i.class_id JOIN dbo.semesters se ON se.semester_id = cl.semester_id
              WHERE si.scholarship_id = s.scholarship_id ORDER BY si.payment_item_id), N'-') AS semester,
      s.before_amount AS beforeAmount,
      CASE WHEN s.status = N'승인' AND s.after_amount IS NOT NULL THEN
        -- 관리자 장학 관리와 같은 셈: 장학 기록의 전 − 후 (신청 뒤 관리자가 금액을 고쳤어도 장학으로 깎은 것만), 기록 없는 옛 자료만 신청 때 − 승인 후
        ISNULL(
          (SELECT SUM(li.before_amount - li.after_amount)
           FROM dbo.payment_change_logs l JOIN dbo.payment_change_log_items li ON li.log_id = l.log_id
           WHERE l.payment_id = s.payment_id AND l.kind = N'장학'),
          (SELECT ISNULL(SUM(si.before_amount - si.after_amount), 0) FROM dbo.scholarship_items si
           WHERE si.scholarship_id = s.scholarship_id AND si.after_amount IS NOT NULL)) END AS cutAmount,
      s.status, CASE WHEN s.status = N'미승인' THEN s.reject_reason END AS rejectReason,
      REPLACE(CONVERT(CHAR(10), DATEADD(HOUR, 9, s.requested_at), 23), '-', '.') AS requestedAt
    FROM dbo.scholarships s
    WHERE s.member_id = @m
    ORDER BY s.requested_at DESC, s.scholarship_id DESC`);
  return r.recordset;
}

// ── 학습자 장학 신청 고치기 · 지우기 (옛 user/stdMng/scholarshipEdit · scholarshipDel · scholarshipFileDel) ──
// 옛 scholarshipView.asp 처럼 「신청 중 · 확인 중」(072001 · 072002)일 때만. 서버가 본인 · 상태를 잠가서 다시 본다.
// 잠금 순서는 LMS 와 같다: payments → scholarships.

const EDITABLE = `N'신청 중', N'확인 중'`;

export interface MyScholarshipEdit {
  scholarshipId: number;
  paymentId: number;
  type: string;
  etcReason: string | null;
  status: string;
  /** 지우지 않은 증빙 파일 (DB 059 deleted_at 이 있으면 숨김 삭제한 것) */
  files: { fileId: number; fileName: string; fileSize: number }[];
}

/** 고치기 화면 — 그 회원의 장학 신청만 (아니면 null) */
export async function readMyScholarship(memberId: number, scholarshipId: number): Promise<MyScholarshipEdit | null> {
  const pool = await getPool();
  const req = () => pool.request().input("m", sql.Int, memberId).input("s", sql.Int, scholarshipId);
  const head = await req().query<Omit<MyScholarshipEdit, "files">>(`
    SELECT s.scholarship_id AS scholarshipId, s.payment_id AS paymentId, s.scholarship_type AS type, s.etc_reason AS etcReason, s.status
    FROM dbo.scholarships s WHERE s.scholarship_id = @s AND s.member_id = @m`);
  const h = head.recordset[0];
  if (!h) return null;
  const files = await req().query<{ fileId: number; fileName: string; fileSize: number }>(`
    SELECT f.file_id AS fileId, f.file_name AS fileName, f.file_size AS fileSize
    FROM dbo.scholarship_files f JOIN dbo.scholarships s ON s.scholarship_id = f.scholarship_id
    WHERE f.scholarship_id = @s AND s.member_id = @m AND f.deleted_at IS NULL ORDER BY f.file_id`);
  return { ...h, files: files.recordset };
}

/** 내 장학 증빙 파일 받기 — 그 회원 것 · 지우지 않은 것만 */
export async function readMyScholarshipFile(memberId: number, fileId: number): Promise<{ fileName: string; data: Buffer } | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("f", sql.Int, fileId).query<{ fileName: string; data: Buffer }>(`
    SELECT f.file_name AS fileName, f.data FROM dbo.scholarship_files f
    JOIN dbo.scholarships s ON s.scholarship_id = f.scholarship_id
    WHERE f.file_id = @f AND s.member_id = @m AND f.deleted_at IS NULL`);
  return r.recordset[0] ?? null;
}

export type MyScholarshipChange = "ok" | "notFound" | "locked" | "tooMany" | "lastFile";

/** 잠그고 본인 · 고칠 수 있는 상태인지 보는 머리 (결제 → 장학 순서) — @pid 를 채운다 */
const LOCK_HEAD = `
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    DECLARE @pid INT = (SELECT payment_id FROM dbo.scholarships WHERE scholarship_id = @s AND member_id = @m);
    IF @pid IS NULL
    BEGIN ROLLBACK TRANSACTION; SELECT N'notFound' AS result; RETURN; END
    IF NOT EXISTS (SELECT 1 FROM dbo.payments WITH (UPDLOCK, HOLDLOCK) WHERE payment_id = @pid AND member_id = @m)
    BEGIN ROLLBACK TRANSACTION; SELECT N'notFound' AS result; RETURN; END
    IF NOT EXISTS (SELECT 1 FROM dbo.scholarships WITH (UPDLOCK, HOLDLOCK)
                   WHERE scholarship_id = @s AND member_id = @m AND status IN (${EDITABLE}))
    BEGIN ROLLBACK TRANSACTION; SELECT N'locked' AS result; RETURN; END`;

/**
 * 장학 신청 지우기 (옛 scholarshipDel.asp — PAY_SCHOLARSHIP.is_del). 새 scholarships 표에는 숨김 칸이 없어
 * 그 신청의 증빙 · 과목 줄 · 신청 줄을 지운다. 금액은 승인 전이라 바뀐 것이 없다.
 */
export async function deleteMyScholarship(memberId: number, scholarshipId: number): Promise<MyScholarshipChange> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("s", sql.Int, scholarshipId).query<{ result: MyScholarshipChange }>(`
    ${LOCK_HEAD}
    DELETE FROM dbo.scholarship_files WHERE scholarship_id = @s;
    DELETE FROM dbo.scholarship_items WHERE scholarship_id = @s;
    DELETE FROM dbo.scholarships WHERE scholarship_id = @s;
    COMMIT TRANSACTION;
    SELECT N'ok' AS result;`);
  return r.recordset[0]?.result ?? "notFound";
}

/**
 * 장학 신청 고치기 (옛 scholarshipEditRun.asp — 장학 구분 · 기타 사유 · 증빙 파일 바꾸기).
 * 새 파일은 더한다 — 지우지 않은 파일이 모두 합쳐 maxFiles 개를 넘으면 tooMany.
 */
export async function updateMyScholarship(input: {
  memberId: number;
  scholarshipId: number;
  type: string;
  etcReason: string | null;
  files: { fileName: string; contentType: string; data: Buffer }[];
  maxFiles: number;
}): Promise<MyScholarshipChange> {
  const pool = await getPool();
  const req = pool
    .request()
    .input("m", sql.Int, input.memberId)
    .input("s", sql.Int, input.scholarshipId)
    .input("type", sql.NVarChar(20), input.type)
    .input("etc", sql.NVarChar(500), input.etcReason)
    .input("add", sql.Int, input.files.length)
    .input("max", sql.Int, input.maxFiles);
  const fileSql = input.files
    .map((f, i) => {
      req
        .input(`fn${i}`, sql.NVarChar(200), f.fileName)
        .input(`ft${i}`, sql.NVarChar(100), f.contentType)
        .input(`fs${i}`, sql.Int, f.data.length)
        .input(`fd${i}`, sql.VarBinary(sql.MAX), f.data);
      return `INSERT INTO dbo.scholarship_files (scholarship_id, file_name, content_type, file_size, data, created_at)
              VALUES (@s, @fn${i}, @ft${i}, @fs${i}, @fd${i}, SYSDATETIME());`;
    })
    .join("\n");
  const r = await req.query<{ result: MyScholarshipChange }>(`
    ${LOCK_HEAD}
    DECLARE @live INT = (SELECT COUNT(*) FROM dbo.scholarship_files WITH (UPDLOCK, HOLDLOCK) WHERE scholarship_id = @s AND deleted_at IS NULL);
    IF @live + @add > @max
    BEGIN ROLLBACK TRANSACTION; SELECT N'tooMany' AS result; RETURN; END
    IF @live + @add = 0
    BEGIN ROLLBACK TRANSACTION; SELECT N'lastFile' AS result; RETURN; END
    UPDATE dbo.scholarships SET scholarship_type = @type, etc_reason = @etc, updated_at = SYSDATETIME() WHERE scholarship_id = @s;
    ${fileSql}
    COMMIT TRANSACTION;
    SELECT N'ok' AS result;`);
  return r.recordset[0]?.result ?? "notFound";
}

/**
 * 증빙 파일 지우기 (옛 scholarshipFileDel.asp) — DB 059 숨김 삭제(deleted_at, 지운 관리자 칸은 비움 = 학습자가 지움).
 * 증빙은 하나는 남아야 한다(신청 때 필수) — 마지막 파일이면 lastFile (새 파일을 먼저 올린 뒤 지우게).
 */
export async function deleteMyScholarshipFile(memberId: number, fileId: number): Promise<MyScholarshipChange> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("f", sql.Int, fileId).query<{ result: MyScholarshipChange }>(`
    DECLARE @s INT = (SELECT f.scholarship_id FROM dbo.scholarship_files f JOIN dbo.scholarships x ON x.scholarship_id = f.scholarship_id
                      WHERE f.file_id = @f AND x.member_id = @m);
    IF @s IS NULL
    BEGIN SELECT N'notFound' AS result; RETURN; END
    ${LOCK_HEAD}
    IF NOT EXISTS (SELECT 1 FROM dbo.scholarship_files WITH (UPDLOCK, HOLDLOCK) WHERE file_id = @f AND scholarship_id = @s AND deleted_at IS NULL)
    BEGIN ROLLBACK TRANSACTION; SELECT N'notFound' AS result; RETURN; END
    IF (SELECT COUNT(*) FROM dbo.scholarship_files WITH (UPDLOCK, HOLDLOCK) WHERE scholarship_id = @s AND deleted_at IS NULL) <= 1
    BEGIN ROLLBACK TRANSACTION; SELECT N'lastFile' AS result; RETURN; END
    UPDATE dbo.scholarship_files SET deleted_at = SYSDATETIME() WHERE file_id = @f;
    COMMIT TRANSACTION;
    SELECT N'ok' AS result;`);
  return r.recordset[0]?.result ?? "notFound";
}
