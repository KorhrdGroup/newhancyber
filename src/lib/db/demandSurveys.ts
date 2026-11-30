import "server-only";
import { getPool, sql } from "./client";
import { checkSurveyAnswers, parseOptions, type CourseSurveyQuestion, type SurveyAnswerInput, type SurveyQuestionType } from "./surveys";

/**
 * 마이페이지 「설문조사」 — LMS 설문 관리(dbo.surveys, DB 017)가 만든 설문.
 *  - 수요 조사: survey_type 수요조사 · is_active = 1 이면 모든 회원이 기간(한국 날짜) 안에 한 번 응답
 *    → survey_responses(survey_id, member_id, enrollment_id NULL) — UX_survey_responses_member 가 한 번만 받는다.
 *  - 과정 만족도 목록: 내 수강의 과목에 걸린 과목만족도 설문(courses.survey_id). 응답은 강의 평가 팝업(src/lib/db/surveys.ts).
 * 규칙은 안내판 9장 11/18 「학습자 설문 응답」 — 기간은 한국 날짜, 응답 + 답은 한 트랜잭션, 문항이 바뀌었으면 저장하지 않음.
 */

const KST_TODAY = "CONVERT(DATE, DATEADD(HOUR, 9, SYSUTCDATETIME()))";
const DOT = (col: string) => `REPLACE(CONVERT(CHAR(10), ${col}, 23), '-', '.')`;
const PHASE = `CASE WHEN s.start_date IS NOT NULL AND ${KST_TODAY} < s.start_date THEN 'before'
  WHEN s.end_date IS NOT NULL AND ${KST_TODAY} > s.end_date THEN 'closed' ELSE 'open' END`;

export type SurveyPhase = "before" | "open" | "closed";

/** 목록에 보일 상태 — 응답했으면 참여 완료, 아니면 기간으로 */
export type DemandStatus = "진행 중" | "참여 완료" | "기간 전" | "마감" | "준비 중";

export interface DemandSurveyRow {
  surveyId: number;
  title: string;
  startDate: string;
  endDate: string;
  status: DemandStatus;
}

const demandStatus = (phase: SurveyPhase, responded: boolean, questionCount: number): DemandStatus =>
  responded ? "참여 완료" : phase === "before" ? "기간 전" : phase === "closed" ? "마감" : questionCount === 0 ? "준비 중" : "진행 중";

/** 켜져 있는 수요 조사 (최근 시작한 것부터) — 끝난 것도 「마감」 · 「참여 완료」로 보인다 */
export async function listDemandSurveys(memberId: number): Promise<DemandSurveyRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<{
    surveyId: number;
    title: string;
    startDate: string;
    endDate: string;
    phase: SurveyPhase;
    responded: number;
    questionCount: number;
  }>(`
    SELECT TOP (50) s.survey_id AS surveyId, s.title, ${DOT("s.start_date")} AS startDate, ${DOT("s.end_date")} AS endDate, ${PHASE} AS phase,
      CASE WHEN EXISTS (SELECT 1 FROM dbo.survey_responses rs
                        WHERE rs.survey_id = s.survey_id AND rs.member_id = @m AND rs.enrollment_id IS NULL) THEN 1 ELSE 0 END AS responded,
      (SELECT COUNT(*) FROM dbo.survey_questions q WHERE q.survey_id = s.survey_id) AS questionCount
    FROM dbo.surveys s
    WHERE s.survey_type = N'수요조사' AND s.is_active = 1
    ORDER BY s.start_date DESC, s.survey_id DESC`);
  return r.recordset.map(({ phase, responded, questionCount, ...x }) => ({ ...x, status: demandStatus(phase, responded === 1, questionCount) }));
}

export interface DemandSurvey {
  surveyId: number;
  title: string;
  intro: string | null;
  startDate: string;
  endDate: string;
  phase: SurveyPhase;
  /** 응답 시각 (안 했으면 null) */
  respondedAt: string | null;
  questions: CourseSurveyQuestion[];
}

/** 수요 조사 하나 — 수요조사가 아니거나 꺼져 있으면 null */
export async function readDemandSurvey(memberId: number, surveyId: number): Promise<DemandSurvey | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("s", sql.Int, surveyId).query(`
    SELECT s.survey_id AS surveyId, s.title, s.intro, ${DOT("s.start_date")} AS startDate, ${DOT("s.end_date")} AS endDate, ${PHASE} AS phase,
      (SELECT TOP 1 REPLACE(CONVERT(VARCHAR(16), DATEADD(HOUR, 9, rs.created_at), 120), '-', '.') FROM dbo.survey_responses rs
       WHERE rs.survey_id = s.survey_id AND rs.member_id = @m AND rs.enrollment_id IS NULL) AS respondedAt
    FROM dbo.surveys s
    WHERE s.survey_id = @s AND s.survey_type = N'수요조사' AND s.is_active = 1;

    SELECT question_id AS questionId, question_type AS questionType, title, options_json AS optionsJson, is_required AS isRequired
    FROM dbo.survey_questions WHERE survey_id = @s ORDER BY sort_order, question_id;`);
  const sets = r.recordsets as unknown as Record<string, unknown>[][];
  const head = sets[0][0] as Omit<DemandSurvey, "questions"> | undefined;
  if (!head) return null;
  const questions = (sets[1] as { questionId: number; questionType: SurveyQuestionType; title: string; optionsJson: string | null; isRequired: boolean }[]).map(
    ({ optionsJson, ...q }) => ({ ...q, options: parseOptions(optionsJson) }),
  );
  return { ...head, questions };
}

/** 지금 응답할 수 없는 까닭 (응답할 수 있으면 null) */
export function demandBlockedReason(s: DemandSurvey): string | null {
  if (s.respondedAt) return `이미 참여한 설문이에요 (${s.respondedAt}).`;
  if (s.phase === "before") return `조사 기간 전이에요 (${s.startDate}부터).`;
  if (s.phase === "closed") return `조사 기간이 끝났어요 (${s.endDate}까지).`;
  if (s.questions.length === 0) return "설문 문항이 아직 없어요.";
  return null;
}

/**
 * 수요 조사 제출 — 읽은 문항으로 답을 검사한 뒤 한 트랜잭션으로 응답 · 답을 넣는다.
 * 잠금 순서는 강의 평가 · LMS 설문 저장과 같다: 설문 줄 → 응답 줄.
 */
export async function submitDemandSurvey(memberId: number, surveyId: number, answers: SurveyAnswerInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const s = await readDemandSurvey(memberId, surveyId);
  if (!s) return { ok: false, error: "설문을 찾을 수 없어요." };
  const blocked = demandBlockedReason(s);
  if (blocked) return { ok: false, error: blocked };
  const checked = checkSurveyAnswers(s.questions, answers);
  if (!checked.ok) return { ok: false, error: checked.error };

  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("s", sql.Int, surveyId)
    .input("qids", sql.NVarChar(sql.MAX), s.questions.map((q) => q.questionId).join(","))
    .input("rows", sql.NVarChar(sql.MAX), JSON.stringify(checked.rows)).query<{ result: string }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      IF NOT EXISTS (
        SELECT 1 FROM dbo.surveys WITH (UPDLOCK, HOLDLOCK)
        WHERE survey_id = @s AND survey_type = N'수요조사' AND is_active = 1
          AND (start_date IS NULL OR start_date <= ${KST_TODAY}) AND (end_date IS NULL OR end_date >= ${KST_TODAY}))
      BEGIN
        ROLLBACK TRANSACTION; SELECT N'closed' AS result; RETURN;
      END
      IF EXISTS (SELECT 1 FROM dbo.survey_responses WITH (UPDLOCK, HOLDLOCK) WHERE survey_id = @s AND member_id = @m AND enrollment_id IS NULL)
      BEGIN
        ROLLBACK TRANSACTION; SELECT N'done' AS result; RETURN;
      END
      IF ISNULL((SELECT STRING_AGG(CAST(question_id AS NVARCHAR(12)), ',') WITHIN GROUP (ORDER BY sort_order, question_id)
                 FROM dbo.survey_questions WHERE survey_id = @s), N'') <> @qids
      BEGIN
        ROLLBACK TRANSACTION; SELECT N'changed' AS result; RETURN;
      END
      INSERT INTO dbo.survey_responses (survey_id, member_id) VALUES (@s, @m);
      DECLARE @rid INT = CAST(SCOPE_IDENTITY() AS INT);
      INSERT INTO dbo.survey_answers (response_id, question_id, choices_json, text_answer)
      SELECT @rid, j.questionId, j.choicesJson, j.textAnswer
      FROM OPENJSON(@rows) WITH (questionId INT, choicesJson NVARCHAR(200), textAnswer NVARCHAR(2000)) j;
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const result = r.recordset[0]?.result;
  if (result === "ok") return { ok: true };
  const errors: Record<string, string> = {
    closed: "조사 기간이 아니에요.",
    done: "이미 참여한 설문이에요.",
    changed: "설문 문항이 바뀌었어요. 화면을 새로 고쳐 주세요.",
  };
  return { ok: false, error: errors[result ?? ""] ?? "설문을 저장하지 못했어요." };
}

/** 과정 만족도 목록에 보일 상태 */
export type CourseSurveyStatus = "참여 전" | "참여 완료" | "기간 전" | "기간 종료" | "참여 불가";

export interface MyCourseSurveyRow {
  classId: number;
  courseName: string;
  classNo: number;
  semester: string;
  startDate: string | null;
  endDate: string | null;
  status: CourseSurveyStatus;
}

/**
 * 내 수강(수강 취소 뺌)의 과목에 걸린 과정 만족도 설문 — 설문이 켜져 있는 것만, 최근 학기부터.
 * 참여는 수강 중 · 수료 · 미수료일 때 (강의 평가 팝업과 같은 규칙, src/lib/db/surveys.ts surveyBlockedReason).
 */
export async function listMyCourseSurveys(memberId: number): Promise<MyCourseSurveyRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<{
    classId: number;
    courseName: string;
    classNo: number;
    semester: string;
    startDate: string | null;
    endDate: string | null;
    phase: SurveyPhase;
    responded: number;
    enrollmentStatus: string;
    questionCount: number;
  }>(`
    SELECT TOP (100) cl.class_id AS classId, co.name AS courseName, cl.class_no AS classNo, se.name AS semester,
      ${DOT("s.start_date")} AS startDate, ${DOT("s.end_date")} AS endDate, ${PHASE} AS phase,
      CASE WHEN EXISTS (SELECT 1 FROM dbo.survey_responses rs WHERE rs.survey_id = s.survey_id AND rs.enrollment_id = e.enrollment_id) THEN 1 ELSE 0 END AS responded,
      e.status AS enrollmentStatus,
      (SELECT COUNT(*) FROM dbo.survey_questions q WHERE q.survey_id = s.survey_id) AS questionCount
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters se ON se.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    JOIN dbo.surveys s ON s.survey_id = co.survey_id AND s.survey_type = N'과목만족도' AND s.is_active = 1
    WHERE e.member_id = @m AND e.status <> N'수강 취소'
    ORDER BY se.study_start DESC, co.name, cl.class_no`);
  return r.recordset.map(({ phase, responded, enrollmentStatus, questionCount, ...x }) => ({
    ...x,
    status:
      responded === 1
        ? "참여 완료"
        : phase === "before"
          ? "기간 전"
          : phase === "closed"
            ? "기간 종료"
            : !["수강 중", "수료", "미수료"].includes(enrollmentStatus) || questionCount === 0
              ? "참여 불가"
              : "참여 전",
  }));
}
