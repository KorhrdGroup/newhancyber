import "server-only";
import { getPool, sql } from "./client";

/**
 * 수료증 — DB 016 (certificate_templates · certificate_template_images · certificate_issues, courses.certificate_template_id).
 * 규칙은 016 맨 위 주석 · 안내판 9장 11/18 「수료증 발급」:
 *  - 서버에서 본인 수강인지 · 수강 상태가 「수료」인지 다시 확인한다 (옛 사이트는 확인이 없어 남의 수료증이 나왔다).
 *  - 처음 출력할 때 발급 기록 한 줄을 만든다(한 트랜잭션) — 양식 = 과목의 양식, 학사일정 = 차수의 학기,
 *    순번 = 같은 학사일정 MAX(seq)+1, 증서번호 = {앞글자}-{연도}-{학기}-{학사일정 차수}-{반 번호}-{순번}호
 *    (연도 · 학기 · 차수가 빈 옛 학사일정이면 그 자리에 semester_id). 다시 출력하면 같은 번호로 출력 시각 · 횟수만 올린다.
 *  - 출력은 그 줄의 양식으로 (과목의 양식이 나중에 바뀌어도 그대로). 본문은 글자 그대로(HTML 해석 금지).
 */

const DOT = (col: string) => `REPLACE(CONVERT(CHAR(10), ${col}, 23), '-', '.')`;

export interface CompletionRow {
  classId: number;
  semester: string;
  courseName: string;
  classNo: number;
  studyStart: string | null;
  studyEnd: string | null;
  /** 수강 상태 (수강 대기 · 수강 중 · 수료 · 미수료) */
  status: string;
  /** 과목에 수료증 양식이 있는지 (없으면 수료해도 발급 불가 안내) */
  hasTemplate: boolean;
  /** 이미 발급한 증서번호 (없으면 null) */
  issueNo: string | null;
}

/** 수료증 목록 — 내 수강(수강 취소 뺌), 최근 학기부터 */
export async function listMyCompletions(memberId: number): Promise<CompletionRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<CompletionRow>(`
    SELECT TOP (200) cl.class_id AS classId, se.name AS semester, co.name AS courseName, cl.class_no AS classNo,
      ${DOT("se.study_start")} AS studyStart, ${DOT("se.study_end")} AS studyEnd, e.status,
      CAST(CASE WHEN co.certificate_template_id IS NULL THEN 0 ELSE 1 END AS BIT) AS hasTemplate, ci.issue_no AS issueNo
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters se ON se.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    LEFT JOIN dbo.certificate_issues ci ON ci.enrollment_id = e.enrollment_id
    WHERE e.member_id = @m AND e.status <> N'수강 취소'
    ORDER BY se.study_start DESC, co.name, cl.class_no`);
  return r.recordset;
}

export interface CertificatePrint {
  issueNo: string;
  templateId: number;
  memberName: string;
  courseName: string;
  studyStart: string | null;
  studyEnd: string | null;
  /** 콘텐츠 학습 시간(초) 합 — content_pages.play_seconds (콘텐츠가 없으면 0) */
  learningSeconds: number;
  bodyText: string;
  issuerName: string;
  /** 이미지 주소 끝에 붙일 값 (이미지를 바꾸면 달라진다) — 없으면 null */
  backgroundVersion: string | null;
  stampVersion: string | null;
}

export type CertificateIssueResult = { result: "ok"; print: CertificatePrint } | { result: "notCompleted" } | { result: "noTemplate" };

/**
 * 수료증 발급(또는 다시 출력) — 그 차수가 내 「수료」 수강이 아니면 notCompleted, 과목에 양식이 없으면 noTemplate.
 * 잠금: 그 수강의 발급 줄 → 그 학사일정의 순번 범위 (UPDLOCK · HOLDLOCK), 한 트랜잭션.
 */
export async function issueMyCertificate(memberId: number, classId: number): Promise<CertificateIssueResult> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).query(`
    SET XACT_ABORT ON;
    BEGIN TRAN;
    DECLARE @e INT, @course INT, @tpl INT, @sem INT, @classNo INT, @y INT, @t INT, @rd INT, @result NVARCHAR(20);
    SELECT @e = e.enrollment_id, @course = co.course_id, @tpl = co.certificate_template_id, @sem = cl.semester_id, @classNo = cl.class_no,
           @y = se.year, @t = se.term, @rd = se.round_no
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters se ON se.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    WHERE e.member_id = @m AND e.class_id = @c AND e.status = N'수료';

    IF @e IS NULL
      SET @result = N'notCompleted';
    ELSE IF EXISTS (SELECT 1 FROM dbo.certificate_issues WITH (UPDLOCK, HOLDLOCK) WHERE enrollment_id = @e)
    BEGIN
      UPDATE dbo.certificate_issues SET last_printed_at = SYSDATETIME(), print_count = print_count + 1 WHERE enrollment_id = @e;
      SET @result = N'ok';
    END
    ELSE IF @tpl IS NULL
      SET @result = N'noTemplate';
    ELSE
    BEGIN
      DECLARE @prefix NVARCHAR(10) = (SELECT number_prefix FROM dbo.certificate_templates WHERE template_id = @tpl);
      DECLARE @seq INT = ISNULL((SELECT MAX(seq) FROM dbo.certificate_issues WITH (UPDLOCK, HOLDLOCK) WHERE semester_id = @sem), 0) + 1;
      -- 연도 · 학기 · 차수가 빈 옛 학사일정이면 그 자리에 semester_id (016 주석)
      DECLARE @no NVARCHAR(60) =
        CASE WHEN @y IS NULL OR @t IS NULL OR @rd IS NULL
             THEN CONCAT(@prefix, N'-', @sem, N'-', @classNo, N'-', @seq, N'호')
             ELSE CONCAT(@prefix, N'-', @y, N'-', @t, N'-', @rd, N'-', @classNo, N'-', @seq, N'호') END;
      INSERT INTO dbo.certificate_issues (enrollment_id, template_id, semester_id, seq, issue_no)
      VALUES (@e, @tpl, @sem, @seq, @no);
      SET @result = N'ok';
    END
    COMMIT;

    SELECT @result AS result;
    -- 출력 칸 — 발급 줄의 양식으로
    SELECT ci.issue_no AS issueNo, ci.template_id AS templateId, m.name AS memberName, co.name AS courseName,
      ${DOT("se.study_start")} AS studyStart, ${DOT("se.study_end")} AS studyEnd,
      ISNULL((SELECT SUM(CAST(p.play_seconds AS BIGINT)) FROM dbo.content_pages p WHERE p.content_id = co.content_id), 0) AS learningSeconds,
      t.body_text AS bodyText, t.issuer_name AS issuerName,
      (SELECT CONVERT(VARCHAR(19), i.created_at, 126) FROM dbo.certificate_template_images i WHERE i.template_id = t.template_id AND i.kind = N'배경') AS backgroundVersion,
      (SELECT CONVERT(VARCHAR(19), i.created_at, 126) FROM dbo.certificate_template_images i WHERE i.template_id = t.template_id AND i.kind = N'직인') AS stampVersion
    FROM dbo.certificate_issues ci
    JOIN dbo.certificate_templates t ON t.template_id = ci.template_id
    JOIN dbo.enrollments e ON e.enrollment_id = ci.enrollment_id
    JOIN dbo.members m ON m.member_id = e.member_id
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters se ON se.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    WHERE ci.enrollment_id = @e AND @result = N'ok';`);
  const sets = r.recordsets as unknown as Record<string, unknown>[][];
  const result = (sets[0][0] as { result: string } | undefined)?.result;
  if (result === "notCompleted" || result === "noTemplate") return { result };
  const print = sets[1]?.[0] as (Omit<CertificatePrint, "learningSeconds"> & { learningSeconds: number | string }) | undefined;
  if (result !== "ok" || !print) throw new Error("수료증 발급 결과를 읽지 못했어요.");
  return { result: "ok", print: { ...print, learningSeconds: Number(print.learningSeconds) || 0 } };
}

/**
 * 양식 이미지 — 배경 · 직인 (수료증 화면이 그린다). 직인 그림이 들어 있어 아무에게나 주지 않는다(Opus 리뷰 12/1):
 * 그 회원이 이 양식으로 발급받았거나, 이 양식을 쓰는 과목을 수료했을 때만. 아니면 null.
 */
export async function readMyCertificateImage(memberId: number, templateId: number, kind: "배경" | "직인"): Promise<{ contentType: string; data: Buffer } | null> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("t", sql.Int, templateId)
    .input("k", sql.NVarChar(10), kind)
    .query<{ contentType: string; data: Buffer }>(`
      SELECT i.content_type AS contentType, i.data FROM dbo.certificate_template_images i
      WHERE i.template_id = @t AND i.kind = @k
        AND (EXISTS (SELECT 1 FROM dbo.certificate_issues ci JOIN dbo.enrollments e ON e.enrollment_id = ci.enrollment_id
                     WHERE ci.template_id = @t AND e.member_id = @m AND e.status = N'수료')
          OR EXISTS (SELECT 1 FROM dbo.enrollments e JOIN dbo.classes cl ON cl.class_id = e.class_id JOIN dbo.courses co ON co.course_id = cl.course_id
                     WHERE e.member_id = @m AND e.status = N'수료' AND co.certificate_template_id = @t))`);
  return r.recordset[0] ?? null;
}
