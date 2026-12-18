import "server-only";
import { EXAM_APPEAL_KINDS, ETC_APPEAL_KINDS, type AppealGroup, type EtcAppealKind } from "@/lib/appealRules";
import { getPool, sql } from "./client";
import { ON_PAPER, PAPER_NO } from "./examPaper";

/**
 * 마이페이지 이의신청 — dbo.appeals (DB 002 · 008). 교강사 사이트와 같은 나눔(newhancyber-tor src/lib/db/studyAppeals.ts):
 *  - 성적 이의신청(exam) = 중간고사 · 기말고사 · 퀴즈. 내 시험의 문항 하나를 골라 submission_id · question_id 를 넣는다
 *    → 교강사 「이의신청 관리」가 승인하면서 그 문항을 정답 처리할 수 있다. 같은 문항은 한 번만(지운 것 빼고).
 *  - 기타 이의신청(etc) = 과제 · 토론 · 학습심화활동 · 진도 · 출석 · 기타 → 교강사 「기타 이의신청 관리」.
 * 홈페이지는 넣기 · 자기 것 보기만. 상태(신청 → 승인 · 반려) · 처리 의견(reply)은 교강사 · 관리자가 채운다.
 * 제목 칸이 없어 성적 이의신청의 제목은 내용 첫 줄 「제목: …」로 넣는다(사용자 결정 11/30). 첨부는 받지 않는다.
 */

const KST = (col: string) => `REPLACE(CONVERT(CHAR(16), DATEADD(HOUR, 9, ${col}), 120), '-', '.')`;
const kindList = (kinds: readonly string[]) => kinds.map((k) => `N'${k}'`).join(", ");
/**
 * 관리자 「성적 보고」에서 확정한 수강은 이의신청을 받지 않는다 — 정답 처리로 확정 점수가 바뀌지 않게 (Opus 리뷰 11/30).
 * 꼭 「별칭.칸」(e.enrollment_id)을 넘길 것 — 별칭 없이 enrollment_id 만 넘기면 conf_grades 의 칸으로 읽혀 늘 참이 된다.
 */
const NOT_CONFIRMED = (enrollment: string) =>
  `NOT EXISTS (SELECT 1 FROM dbo.conf_grades cg WHERE cg.enrollment_id = ${enrollment} AND cg.confirmed_at IS NOT NULL)`;
/** 시험은 마감이 지난 것만 — 마감 전에 문항 정오가 보이면 아직 응시 중인 사람에게 정답이 샌다. 마감이 없는 시험은 받지 않는다 */
/**
 * 그 응시의 시험 기간이 끝났는지 — 추가 시험 응시(is_retest = 1)는 부여 기간(retest_grants.close_at) 기준.
 * 추가 시험이 부여된 시험의 첫 응시는 성적에 들지 않으므로 신청 대상이 아니다 (DB 042). a = 평가 별칭, sb = 응시 별칭
 */
const EXAM_CLOSED = (a: string, sb = "sb") => `(
  CASE WHEN ${sb}.is_retest = 1
       THEN (SELECT rg.close_at FROM dbo.retest_grants rg WHERE rg.assessment_id = ${a}.assessment_id AND rg.enrollment_id = ${sb}.enrollment_id)
       ELSE ${a}.close_at END) < SYSDATETIME()
  AND (${sb}.is_retest = 1 OR NOT EXISTS (SELECT 1 FROM dbo.retest_grants rg2 WHERE rg2.assessment_id = ${a}.assessment_id AND rg2.enrollment_id = ${sb}.enrollment_id))`;
/**
 * 실습 과목은 이의신청 대상이 아니다 — 옛 사이트 appealList.asp 의 `lect_type = '075001'`(일반 과목)과 같게.
 * 실습 점수는 교강사 실습 수강 관리가 따로 매긴다. 별칭.칸(e.class_id 등)을 넘길 것.
 */
const NOT_PRACTICE = (classIdCol: string) =>
  `EXISTS (SELECT 1 FROM dbo.classes pc JOIN dbo.courses pco ON pco.course_id = pc.course_id WHERE pc.class_id = ${classIdCol} AND pco.is_practice = 0)`;
/** 시험 구분 순서 (가나다순이면 기말이 먼저 온다) */
const KIND_ORDER = (a: string) => `CASE ${a}.kind WHEN N'중간고사' THEN 1 WHEN N'기말고사' THEN 2 ELSE 3 END`;

export interface MyAppealRow {
  appealId: number;
  kind: string;
  courseName: string;
  classNo: number;
  semester: string;
  /** 시험 문항 신청이면 「중간고사 3번」 */
  questionLabel: string | null;
  content: string;
  status: "신청" | "승인" | "반려";
  answerFixed: boolean;
  reply: string | null;
  createdAt: string;
  processedAt: string | null;
}

/** 내 이의신청 (최근 것부터) — 지운 것은 빼고 */
export async function listMyAppeals(memberId: number, group: AppealGroup): Promise<MyAppealRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<MyAppealRow>(`
    SELECT TOP (200) ap.appeal_id AS appealId, ap.kind, co.name AS courseName, cl.class_no AS classNo, se.name AS semester,
      CASE WHEN q.question_id IS NULL THEN NULL
           ELSE a.kind + CASE WHEN a.kind = N'퀴즈' THEN N' ' + CAST(a.round_no AS NVARCHAR(5)) + N'회' ELSE N'' END
                + N' ' + CAST(${PAPER_NO("ap.submission_id")} AS NVARCHAR(5)) + N'번' END AS questionLabel,
      -- 「신청」으로 되돌린 신청에 남은 처리 의견 · 처리일은 보이지 않는다(교강사 · 관리자가 다시 처리하기 전까지)
      ISNULL(ap.content, N'') AS content, ap.status, ap.answer_fixed AS answerFixed,
      CASE WHEN ap.status = N'신청' THEN NULL ELSE ap.reply END AS reply,
      ${KST("ap.created_at")} AS createdAt, CASE WHEN ap.status = N'신청' THEN NULL ELSE ${KST("ap.processed_at")} END AS processedAt
    FROM dbo.appeals ap
    JOIN dbo.enrollments e ON e.enrollment_id = ap.enrollment_id AND e.member_id = @m
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters se ON se.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    LEFT JOIN dbo.assessment_questions q ON q.question_id = ap.question_id
    LEFT JOIN dbo.assessments a ON a.assessment_id = q.assessment_id
    WHERE ap.is_deleted = 0 AND ap.kind IN (${kindList(group === "exam" ? EXAM_APPEAL_KINDS : ETC_APPEAL_KINDS)})
    ORDER BY ap.appeal_id DESC`);
  return r.recordset;
}

export interface AppealClassOption {
  classId: number;
  label: string;
}

/** 기타 이의신청에서 고를 과목 — 내 수강(수강 취소 · 수강 대기 뺌, 실습 과목 뺌), 최근 학기부터 */
export async function listMyAppealClasses(memberId: number): Promise<AppealClassOption[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<AppealClassOption>(`
    SELECT cl.class_id AS classId, co.name + N' ' + CAST(cl.class_no AS NVARCHAR(5)) + N'반 (' + se.name + N')' AS label
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters se ON se.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    WHERE e.member_id = @m AND e.status IN (N'수강 중', N'수료', N'미수료') AND co.is_practice = 0 AND ${NOT_CONFIRMED("e.enrollment_id")}
    ORDER BY se.study_start DESC, co.name, cl.class_no`);
  return r.recordset;
}

export interface AppealExamOption {
  submissionId: number;
  /** 「사회복지학개론 1반 · 중간고사」 */
  label: string;
  questions: {
    questionId: number;
    questionNo: number;
    /** 문항 앞부분 */
    preview: string;
    /** 맞음 · 틀림 · 부분 점수 · 채점 전 (채점 완료 전에는 늘 채점 전) */
    result: "맞음" | "틀림" | "부분 점수" | "채점 전";
    /** 이미 이 문항으로 신청했으면 true */
    appealed: boolean;
  }[];
}

/**
 * 성적 이의신청에서 고를 시험 — 내가 낸(제출 완료 · 채점 완료) 중간고사 · 기말고사 · 퀴즈와 그 문항.
 * 정답은 보여 주지 않는다(교강사 화면에서 본다).
 */
export async function listMyAppealExams(memberId: number): Promise<AppealExamOption[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<{
    submissionId: number;
    label: string;
    questionId: number;
    questionNo: number;
    preview: string;
    result: "맞음" | "틀림" | "부분 점수" | "채점 전";
    appealed: number;
  }>(`
    SELECT sb.submission_id AS submissionId,
      co.name + N' ' + CAST(cl.class_no AS NVARCHAR(5)) + N'반 · ' + a.kind
        + CASE WHEN a.kind = N'퀴즈' THEN N' ' + CAST(a.round_no AS NVARCHAR(5)) + N'회' ELSE N'' END
        + CASE WHEN sb.is_retest = 1 THEN N' (추가 시험)' ELSE N'' END AS label,
      q.question_id AS questionId, ${PAPER_NO("sb.submission_id")} AS questionNo, LEFT(q.content, 60) AS preview,
      -- 정오는 채점이 끝났을 때만 (부분 점수는 is_correct 가 비어 있어 따로)
      CASE WHEN sb.status <> N'채점 완료' THEN N'채점 전'
           WHEN sa.is_correct = 1 THEN N'맞음' WHEN sa.is_correct = 0 THEN N'틀림'
           WHEN sa.score IS NOT NULL THEN N'부분 점수' ELSE N'채점 전' END AS result,
      CASE WHEN EXISTS (SELECT 1 FROM dbo.appeals ap WHERE ap.submission_id = sb.submission_id AND ap.question_id = q.question_id AND ap.is_deleted = 0)
           THEN 1 ELSE 0 END AS appealed
    FROM dbo.submissions sb
    JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id AND e.member_id = @m AND e.status IN (N'수강 중', N'수료', N'미수료')
    JOIN dbo.assessments a ON a.assessment_id = sb.assessment_id AND a.kind IN (${kindList(EXAM_APPEAL_KINDS)})
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters se ON se.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    JOIN dbo.assessment_questions q ON q.assessment_id = a.assessment_id
    LEFT JOIN dbo.submission_answers sa ON sa.submission_id = sb.submission_id AND sa.question_id = q.question_id
    -- 무작위 출제(DB 041)면 그 응시 시험지에 나온 문항만
    WHERE sb.status IN (N'제출 완료', N'채점 완료') AND co.is_practice = 0 AND ${ON_PAPER("sb.submission_id")} AND ${EXAM_CLOSED("a")} AND ${NOT_CONFIRMED("e.enrollment_id")}
    ORDER BY se.study_start DESC, co.name, cl.class_no, ${KIND_ORDER("a")}, a.round_no, sb.is_retest, ${PAPER_NO("sb.submission_id")}`);
  const map = new Map<number, AppealExamOption>();
  for (const row of r.recordset) {
    let exam = map.get(row.submissionId);
    if (!exam) {
      exam = { submissionId: row.submissionId, label: row.label, questions: [] };
      map.set(row.submissionId, exam);
    }
    exam.questions.push({
      questionId: row.questionId,
      questionNo: row.questionNo,
      preview: row.preview,
      result: row.result,
      appealed: row.appealed === 1,
    });
  }
  return [...map.values()];
}

export type AppealCreateResult = "ok" | "notMine" | "duplicate";

/** 같은 내용을 이 초 안에 또 보내면(두 번 누름) 새로 넣지 않는다 — 기타 이의신청 */
const REPEAT_SECONDS = 60;

/**
 * 성적 이의신청 넣기 — 그 제출이 내 것(수강 중 · 수료 · 미수료)이고 중간 · 기말 · 퀴즈이며, 문항이 그 시험의 것인지 한 트랜잭션에서 확인.
 * kind 는 시험의 구분을 그대로 쓴다. 같은 제출 · 문항에 지우지 않은 신청이 있으면 넣지 않는다.
 */
export async function createExamAppeal(memberId: number, submissionId: number, questionId: number, content: string): Promise<AppealCreateResult> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("sid", sql.Int, submissionId)
    .input("qid", sql.Int, questionId)
    .input("content", sql.NVarChar(sql.MAX), content).query<{ result: AppealCreateResult }>(`
      SET XACT_ABORT ON;
      BEGIN TRAN;
      DECLARE @enrollment INT, @kind NVARCHAR(10), @result NVARCHAR(10);
      SELECT @enrollment = sb.enrollment_id, @kind = a.kind
      FROM dbo.submissions sb
      JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id AND e.member_id = @m AND e.status IN (N'수강 중', N'수료', N'미수료')
      JOIN dbo.assessments a ON a.assessment_id = sb.assessment_id AND a.kind IN (${kindList(EXAM_APPEAL_KINDS)})
      JOIN dbo.assessment_questions q ON q.assessment_id = a.assessment_id AND q.question_id = @qid AND ${ON_PAPER("@sid")}
      WHERE sb.submission_id = @sid AND sb.status IN (N'제출 완료', N'채점 완료') AND ${EXAM_CLOSED("a")} AND ${NOT_CONFIRMED("sb.enrollment_id")}
        AND ${NOT_PRACTICE("e.class_id")};
      IF @enrollment IS NULL
        SET @result = N'notMine';
      ELSE IF EXISTS (SELECT 1 FROM dbo.appeals WITH (UPDLOCK, HOLDLOCK)
                      WHERE submission_id = @sid AND question_id = @qid AND is_deleted = 0)
        SET @result = N'duplicate';
      ELSE
      BEGIN
        INSERT INTO dbo.appeals (enrollment_id, kind, content, submission_id, question_id)
        VALUES (@enrollment, @kind, @content, @sid, @qid);
        SET @result = N'ok';
      END
      COMMIT;
      SELECT @result AS result;`);
  return r.recordset[0].result;
}

/** 기타 이의신청 넣기 — 그 차수가 내 수강(수강 중 · 수료 · 미수료, 실습 과목 아님)인지 확인. 60초 안 같은 내용은 한 번만 */
export async function createEtcAppeal(memberId: number, classId: number, kind: EtcAppealKind, content: string): Promise<AppealCreateResult> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("kind", sql.NVarChar(10), kind)
    .input("content", sql.NVarChar(sql.MAX), content)
    .input("sec", sql.Int, REPEAT_SECONDS).query<{ result: AppealCreateResult }>(`
      SET XACT_ABORT ON;
      BEGIN TRAN;
      DECLARE @enrollment INT = (SELECT TOP 1 e.enrollment_id FROM dbo.enrollments e
                                 WHERE e.member_id = @m AND e.class_id = @c AND e.status IN (N'수강 중', N'수료', N'미수료')
                                   AND ${NOT_CONFIRMED("e.enrollment_id")} AND ${NOT_PRACTICE("e.class_id")});
      DECLARE @result NVARCHAR(10);
      IF @enrollment IS NULL
        SET @result = N'notMine';
      ELSE IF EXISTS (SELECT 1 FROM dbo.appeals WITH (UPDLOCK, HOLDLOCK)
                      WHERE enrollment_id = @enrollment AND kind = @kind AND content = @content AND is_deleted = 0
                        AND created_at > DATEADD(SECOND, -@sec, SYSDATETIME()))
        SET @result = N'ok';
      ELSE
      BEGIN
        INSERT INTO dbo.appeals (enrollment_id, kind, content) VALUES (@enrollment, @kind, @content);
        SET @result = N'ok';
      END
      COMMIT;
      SELECT @result AS result;`);
  return r.recordset[0].result;
}

// ── 학습자 이의신청 지우기 · 고치기 (옛 user/stdMng/appealDel.asp · bbsAppealDel · bbsAppealEditRun) ──
// 옛 appealView.asp · bbsAppealView.asp 처럼 「신청」(처리 전)일 때만. 지우기는 숨김(is_deleted = 1, 교강사 · 관리자 화면에서도 빠진다).
// 고치기는 기타 이의신청의 내용만(옛것도 기타만 수정 버튼). 정답 처리한 적이 있는 신청(answer_fixed)은 손대지 않는다.

export type MyAppealChange = "ok" | "notFound" | "locked";

const MY_OPEN_APPEAL = `
    SET XACT_ABORT ON;
    BEGIN TRAN;
    DECLARE @st NVARCHAR(5), @fixed BIT, @kind NVARCHAR(10);
    SELECT @st = ap.status, @fixed = ap.answer_fixed, @kind = ap.kind
    FROM dbo.appeals ap WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.enrollments e ON e.enrollment_id = ap.enrollment_id
    WHERE ap.appeal_id = @id AND e.member_id = @m AND ap.is_deleted = 0;
    IF @st IS NULL
    BEGIN ROLLBACK; SELECT N'notFound' AS result; RETURN; END
    IF @st <> N'신청' OR @fixed = 1
    BEGIN ROLLBACK; SELECT N'locked' AS result; RETURN; END`;

export async function deleteMyAppeal(memberId: number, appealId: number): Promise<MyAppealChange> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("id", sql.Int, appealId).query<{ result: MyAppealChange }>(`
    ${MY_OPEN_APPEAL}
    UPDATE dbo.appeals SET is_deleted = 1 WHERE appeal_id = @id;
    COMMIT;
    SELECT N'ok' AS result;`);
  return r.recordset[0]?.result ?? "notFound";
}

/** 기타 이의신청 내용 고치기 — 시험 문항 이의신청(중간 · 기말 · 퀴즈)은 고치지 않는다(옛것도 삭제만) */
export async function updateMyEtcAppeal(memberId: number, appealId: number, content: string): Promise<MyAppealChange> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("id", sql.Int, appealId)
    .input("content", sql.NVarChar(sql.MAX), content)
    .query<{ result: MyAppealChange }>(`
    ${MY_OPEN_APPEAL}
    IF @kind NOT IN (${kindList(ETC_APPEAL_KINDS)})
    BEGIN ROLLBACK; SELECT N'locked' AS result; RETURN; END
    UPDATE dbo.appeals SET content = @content WHERE appeal_id = @id;
    COMMIT;
    SELECT N'ok' AS result;`);
  return r.recordset[0]?.result ?? "notFound";
}
