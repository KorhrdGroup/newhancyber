import "server-only";
import type { CaseType, ExceptionKind, ExceptionStatusValue } from "@/lib/exceptionOptions";
import { getPool, sql } from "./client";

/**
 * 각종 예외 신청 — dbo.member_exceptions (DB 007) + 첨부 dbo.member_exception_files (DB 009).
 * 홈페이지는 넣기 · 자기 신청 보기 · 자기 첨부 받기만. 승인 · 미승인 · 메모는 관리자 「예외처리 관리」.
 * 중복 PC 등록은 case_type · partner_login_id · request_ip 를 함께 넣는다 — 관리자가 승인하면 request_ip 가 ip_allowances 로 풀린다.
 */

export interface NewException {
  memberId: number;
  kind: ExceptionKind;
  /** 학기 · 과목 · 사유 · 주차를 줄로 묶은 글 (관리자 목록은 앞 40자를 보여 줘 사유를 맨 앞에) */
  content: string;
  /** YYYY-MM-DD (한국 날짜) */
  startDate: string;
  endDate: string;
  caseType: CaseType | null;
  partnerLoginId: string | null;
  /** 중복 PC — 이 IP 를 함께 쓰는 인원(나 포함, 2~10, DB 036). 승인되면 ip_allowances 로 옮겨진다 */
  allowedCount: number | null;
  requestIp: string | null;
  file: { docType: string | null; fileName: string; contentType: string; data: Buffer } | null;
  /** 공결 · 추가 시험 신청 — 고른 차수 · 주차 (member_exception_classes · _weeks, DB 042) */
  classIds?: number[];
  weekNos?: number[];
}

/** 같은 내용을 이 초 안에 또 보내면(두 번 누름) 새로 넣지 않고 앞의 것을 돌려준다 */
const REPEAT_SECONDS = 60;

/** 신청을 넣는다(첨부와 한 트랜잭션). 넣은(또는 방금 넣었던) 신청 번호 */
export async function createException(x: NewException): Promise<number> {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const dup = await new sql.Request(tx)
      .input("m", sql.Int, x.memberId)
      .input("kind", sql.NVarChar(20), x.kind)
      .input("content", sql.NVarChar(2000), x.content)
      .input("start", sql.Date, x.startDate)
      .input("end", sql.Date, x.endDate)
      .input("sec", sql.Int, REPEAT_SECONDS).query<{ id: number }>(`
        SELECT TOP 1 exception_id AS id FROM dbo.member_exceptions WITH (UPDLOCK, HOLDLOCK)
        WHERE member_id = @m AND kind = @kind AND content = @content AND start_date = @start AND end_date = @end
          AND created_at > DATEADD(SECOND, -@sec, SYSDATETIME())
        ORDER BY exception_id DESC`);
    if (dup.recordset[0]) {
      await tx.commit();
      return dup.recordset[0].id;
    }
    const r = await new sql.Request(tx)
      .input("m", sql.Int, x.memberId)
      .input("kind", sql.NVarChar(20), x.kind)
      .input("content", sql.NVarChar(2000), x.content)
      .input("start", sql.Date, x.startDate)
      .input("end", sql.Date, x.endDate)
      .input("caseType", sql.NVarChar(10), x.caseType)
      .input("partner", sql.NVarChar(50), x.partnerLoginId)
      .input("ip", sql.NVarChar(45), x.requestIp)
      .input("allowed", sql.TinyInt, x.allowedCount).query<{ id: number }>(`
        INSERT INTO dbo.member_exceptions (member_id, kind, content, start_date, end_date, case_type, partner_login_id, request_ip, allowed_count)
        OUTPUT inserted.exception_id AS id
        VALUES (@m, @kind, @content, @start, @end, @caseType, @partner, @ip, @allowed)`);
    const id = r.recordset[0].id;
    // 공결 · 추가 시험 신청의 과목 · 주차를 표로도 (DB 042 — 관리자 공결 처리 · 추가 시험 부여가 읽는다, content 글은 그대로)
    for (const classId of x.classIds ?? []) {
      await new sql.Request(tx).input("id", sql.Int, id).input("c", sql.Int, classId).query(`
        INSERT INTO dbo.member_exception_classes (exception_id, class_id) VALUES (@id, @c)`);
    }
    for (const week of x.weekNos ?? []) {
      await new sql.Request(tx).input("id", sql.Int, id).input("w", sql.TinyInt, week).query(`
        INSERT INTO dbo.member_exception_weeks (exception_id, week_no) VALUES (@id, @w)`);
    }
    if (x.file) {
      await new sql.Request(tx)
        .input("id", sql.Int, id)
        .input("docType", sql.NVarChar(20), x.file.docType)
        .input("name", sql.NVarChar(200), x.file.fileName)
        .input("type", sql.NVarChar(100), x.file.contentType)
        .input("size", sql.Int, x.file.data.length)
        .input("data", sql.VarBinary(sql.MAX), x.file.data).query(`
          INSERT INTO dbo.member_exception_files (exception_id, doc_type, file_name, content_type, file_size, data)
          VALUES (@id, @docType, @name, @type, @size, @data)`);
    }
    await tx.commit();
    return id;
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  }
}

export interface ExceptionListRow {
  exceptionId: number;
  kind: ExceptionKind;
  startDate: string | null;
  endDate: string | null;
  status: ExceptionStatusValue;
  createdAt: string;
  processedAt: string | null;
}

const KST = (col: string) => `CONVERT(CHAR(10), DATEADD(HOUR, 9, ${col}), 102)`;
const DAY = (col: string) => `CONVERT(CHAR(10), ${col}, 102)`;

/**
 * 이 회원의 신청 (최근 것부터) — kinds 의 구분만.
 * 「각종 예외 신청」 결과는 공인인증서 예외 · 중복 PC 등록, 「공결 신청」 결과는 공결 · 추가 시험 신청 (exceptionOptions.ts 의 MENU_KINDS)
 */
export async function listMyExceptions(memberId: number, kinds: readonly ExceptionKind[]): Promise<ExceptionListRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("kinds", sql.NVarChar(200), kinds.join("|")).query<ExceptionListRow>(`
    SELECT TOP (200) exception_id AS exceptionId, kind, ${DAY("start_date")} AS startDate, ${DAY("end_date")} AS endDate,
      status, ${KST("created_at")} AS createdAt, ${KST("processed_at")} AS processedAt
    FROM dbo.member_exceptions WHERE member_id = @m AND kind IN (SELECT value FROM STRING_SPLIT(@kinds, N'|'))
    ORDER BY exception_id DESC`);
  return r.recordset;
}

export interface ExceptionDetail extends ExceptionListRow {
  content: string;
  caseType: string | null;
  partnerLoginId: string | null;
  /** 관리자 처리 메모 — 학습자에게 보인다(사용자 결정 11/16) */
  adminMemo: string | null;
  files: { fileId: number; fileName: string; docType: string | null }[];
  /** 관리자 처리 기록(허용 IP · 추가 시험 · 공결)이 걸려 있음 — 「신청」으로 되돌려졌어도 지우지 못함 */
  hasRecords: boolean;
}

/** 자기 신청 하나 — 남의 번호면 null */
export async function getMyException(memberId: number, exceptionId: number): Promise<ExceptionDetail | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("id", sql.Int, exceptionId).query(`
    SELECT exception_id AS exceptionId, kind, ${DAY("start_date")} AS startDate, ${DAY("end_date")} AS endDate,
      status, ${KST("created_at")} AS createdAt, ${KST("processed_at")} AS processedAt,
      content, case_type AS caseType, partner_login_id AS partnerLoginId, admin_memo AS adminMemo,
      CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.ip_allowances WHERE exception_id = @id)
             OR EXISTS (SELECT 1 FROM dbo.retest_grants WHERE exception_id = @id)
             OR EXISTS (SELECT 1 FROM dbo.excused_weeks WHERE exception_id = @id) THEN 1 ELSE 0 END AS BIT) AS hasRecords
    FROM dbo.member_exceptions WHERE member_id = @m AND exception_id = @id;

    SELECT f.file_id AS fileId, f.file_name AS fileName, f.doc_type AS docType
    FROM dbo.member_exception_files f
    JOIN dbo.member_exceptions x ON x.exception_id = f.exception_id
    WHERE x.member_id = @m AND f.exception_id = @id ORDER BY f.file_id;`);
  const sets = r.recordsets as unknown as Record<string, unknown>[][];
  const row = sets[0][0] as Omit<ExceptionDetail, "files"> | undefined;
  return row ? { ...row, files: sets[1] as ExceptionDetail["files"] } : null;
}

/** 자기 신청의 첨부만 받기 */
export async function readMyExceptionFile(memberId: number, fileId: number): Promise<{ fileName: string; data: Buffer } | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("f", sql.Int, fileId).query<{ fileName: string; data: Buffer }>(`
    SELECT f.file_name AS fileName, f.data
    FROM dbo.member_exception_files f
    JOIN dbo.member_exceptions x ON x.exception_id = f.exception_id
    WHERE f.file_id = @f AND x.member_id = @m`);
  return r.recordset[0] ?? null;
}

export interface ExceptionClassOption {
  semesterId: number;
  semester: string;
  /** 학기 시작일 YYYY-MM-DD — 공결 신청서의 주차 날짜 계산 */
  studyStart: string;
  classId: number;
  label: string;
}

/** 신청서에서 고를 학기 · 과목 — 그 회원이 수강한(수강 취소 뺀) 차수, 최근 학기부터 */
export async function listMyExceptionClasses(memberId: number): Promise<ExceptionClassOption[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<ExceptionClassOption>(`
    SELECT se.semester_id AS semesterId, se.name AS semester, CONVERT(CHAR(10), se.study_start, 23) AS studyStart,
      cl.class_id AS classId, co.name + N' ' + CAST(cl.class_no AS NVARCHAR(5)) + N'반' AS label
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters se ON se.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    WHERE e.member_id = @m AND e.status <> N'수강 취소'
    ORDER BY se.study_start DESC, co.name, cl.class_no`);
  return r.recordset;
}

// ── 학습자 신청 지우기 · 첨부 지우기 (옛 user/stdMng/excDel.asp · excFileDel.asp — 「신청」 상태일 때만) ──
// 옛것은 CERT_EXC.is_del · CERT_EXC_ATTC.is_del 로 숨겼는데 새 표(member_exceptions · member_exception_files)에는
// 숨김 칸이 없어 줄을 지운다. 과목 · 주차(DB 042)는 ON DELETE CASCADE 로 같이 지워진다.
// 관리자 처리 기록(ip_allowances · retest_grants · excused_weeks)이 걸린 신청은 지우지 않는다(「신청」이면 원래 없다).

export type MyExceptionChange = "ok" | "notFound" | "locked";

/** 그 회원의 「신청」 상태 신청을 잠그고 보는 머리 — @id 가 정해져 있어야 한다 */
const LOCK_EXCEPTION = `
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    DECLARE @status NVARCHAR(10) = (SELECT status FROM dbo.member_exceptions WITH (UPDLOCK, HOLDLOCK) WHERE exception_id = @id AND member_id = @m);
    IF @status IS NULL
    BEGIN ROLLBACK TRANSACTION; SELECT N'notFound' AS result; RETURN; END
    IF @status <> N'신청'
       OR EXISTS (SELECT 1 FROM dbo.ip_allowances WHERE exception_id = @id)
       OR EXISTS (SELECT 1 FROM dbo.retest_grants WHERE exception_id = @id)
       OR EXISTS (SELECT 1 FROM dbo.excused_weeks WHERE exception_id = @id)
    BEGIN ROLLBACK TRANSACTION; SELECT N'locked' AS result; RETURN; END`;

export async function deleteMyException(memberId: number, exceptionId: number): Promise<MyExceptionChange> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("id", sql.Int, exceptionId).query<{ result: MyExceptionChange }>(`
    ${LOCK_EXCEPTION}
    DELETE FROM dbo.member_exception_files WHERE exception_id = @id;
    DELETE FROM dbo.member_exceptions WHERE exception_id = @id;
    COMMIT TRANSACTION;
    SELECT N'ok' AS result;`);
  return r.recordset[0]?.result ?? "notFound";
}

/** 첨부 하나 지우기 (옛 excFileDel.asp) — 그 회원의 「신청」 상태 신청의 첨부만 */
export async function deleteMyExceptionFile(memberId: number, fileId: number): Promise<MyExceptionChange> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("f", sql.Int, fileId).query<{ result: MyExceptionChange }>(`
    DECLARE @id INT = (SELECT f.exception_id FROM dbo.member_exception_files f JOIN dbo.member_exceptions x ON x.exception_id = f.exception_id
                       WHERE f.file_id = @f AND x.member_id = @m);
    IF @id IS NULL
    BEGIN SELECT N'notFound' AS result; RETURN; END
    ${LOCK_EXCEPTION}
    DELETE FROM dbo.member_exception_files WHERE file_id = @f AND exception_id = @id;
    COMMIT TRANSACTION;
    SELECT N'ok' AS result;`);
  return r.recordset[0]?.result ?? "notFound";
}
