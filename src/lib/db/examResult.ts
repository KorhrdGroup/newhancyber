import "server-only";
import { parseQuestionImages, type QuestionImages } from "../questionImages";
import { getPool, sql } from "./client";
import { ON_PAPER, PAPER_NO } from "./examPaper";

/**
 * 시험 · 퀴즈 결과(내 답안 · 정답 · 해설) — 옛 솔비스 학습자 결과 창(inc/scoreSub/popQuizRs · popMidRs · popFinalRs).
 * 옛 규칙(user/stdMng/gradeResult.asp): 채점이 끝난 제출(sc_date)이고 오늘이 학기 이의신청 기간 안일 때만 연다.
 * 새 사이트는 시험 마감이 지난 뒤에만(객관식만인 시험은 제출하자마자 채점 완료라, 마감 전에 열면 답이 퍼진다 — Opus 리뷰 12/10).
 * 기간 전에 정답을 보이면 아직 응시하지 않은 사람(추가 시험 등)에게 답이 퍼진다. 해설은 DB 039.
 */

export const RESULT_KINDS = ["중간고사", "기말고사", "퀴즈"] as const;

/** 이의신청 기간 — 학기에 적은 날짜, 비면 학습 시작일 + 109 ~ 111일 (홈페이지 연간 학사일정 · 관리자 학기 화면과 같은 자동 날짜) */
const APPEAL_FROM = `CASE WHEN s.appeal_start IS NOT NULL AND s.appeal_end IS NOT NULL THEN s.appeal_start ELSE DATEADD(DAY, 109, CAST(s.study_start AS DATE)) END`;
const APPEAL_TO = `CASE WHEN s.appeal_start IS NOT NULL AND s.appeal_end IS NOT NULL THEN s.appeal_end ELSE DATEADD(DAY, 111, CAST(s.study_start AS DATE)) END`;
// 둘 다 적혀 있을 때만 적은 값, 아니면 둘 다 자동 (annualSchedule.ts · 관리자 detailSchedule 과 같게)
const APPEAL_WINDOW = `
  CONVERT(CHAR(10), ${APPEAL_FROM}, 23) AS appealStart,
  CONVERT(CHAR(10), ${APPEAL_TO}, 23) AS appealEnd,
  CASE WHEN CAST(SWITCHOFFSET(SYSDATETIMEOFFSET(), '+09:00') AS DATE) BETWEEN ${APPEAL_FROM} AND ${APPEAL_TO} THEN 1 ELSE 0 END AS appealOpen`;

export interface AppealWindow {
  appealStart: string | null;
  appealEnd: string | null;
  appealOpen: boolean;
}

/** 그 차수 학기의 이의신청 기간 (한국 날짜) */
export async function readAppealWindow(classId: number): Promise<AppealWindow | null> {
  const pool = await getPool();
  const r = await pool.request().input("c", sql.Int, classId).query<AppealWindow>(`
    SELECT ${APPEAL_WINDOW}
    FROM dbo.classes cl JOIN dbo.semesters s ON s.semester_id = cl.semester_id
    WHERE cl.class_id = @c`);
  const w = r.recordset[0];
  return w ? { ...w, appealOpen: Boolean(w.appealOpen) } : null;
}

export interface ExamResultHead extends AppealWindow {
  assessmentId: number;
  kind: string;
  title: string;
  maxScore: number;
  /** 성적 보기 · 이의신청과 같은 제출 — 추가 시험이 있으면 그 줄 */
  submissionId: number | null;
  status: string | null;
  score: number | null;
  isRetest: boolean;
  /** 마감이 지났다 — 마감 전(또는 마감 없는 시험)에는 정답을 보이지 않는다(먼저 낸 사람이 퍼뜨리지 않게, 이의신청과 같은 기준) */
  closed: boolean;
}

export interface ExamResultQuestion {
  no: number;
  type: string;
  content: string;
  choices: string | null;
  /** 객관식 · 단답형 정답 (서술형 모범 답안은 학습자에게 보이지 않는다 — 문항 등록 화면 안내와 같게) */
  answer: string | null;
  points: number;
  explanation: string | null;
  /** 그림 열쇠 (DB 063) — 서술형 모범 답안 그림(a)은 모범 답안처럼 뺀다 */
  images: QuestionImages;
  myAnswer: string | null;
  myScore: number | null;
  isCorrect: boolean | null;
  /** 교강사가 쓴 문항별 첨삭 (DB 054, 옛 tea_comm) */
  feedback: string | null;
}

/** 머리(평가 · 내 제출 · 이의신청 기간). 그 차수의 시험 · 퀴즈가 아니면 null */
export async function readExamResultHead(classId: number, enrollmentId: number, assessmentId: number): Promise<ExamResultHead | null> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("c", sql.Int, classId)
    .input("e", sql.Int, enrollmentId)
    .input("a", sql.Int, assessmentId)
    .query<ExamResultHead>(`
      SELECT a.assessment_id AS assessmentId, a.kind, a.title, CAST(a.max_score AS FLOAT) AS maxScore,
        sb.submission_id AS submissionId, sb.status, CAST(sb.score AS FLOAT) AS score, CAST(ISNULL(sb.is_retest, 0) AS BIT) AS isRetest,
        -- 추가 시험이 부여됐으면(DB 042) 부여 마감 기준 · 추가 시험 응시만 (첫 응시는 성적에 들지 않음)
        CAST(CASE WHEN g.grant_id IS NULL AND a.close_at IS NOT NULL AND SYSDATETIME() > a.close_at THEN 1
                  WHEN g.grant_id IS NOT NULL AND SYSDATETIME() > g.close_at THEN 1 ELSE 0 END AS BIT) AS closed,
        ${APPEAL_WINDOW}
      FROM dbo.assessments a
      JOIN dbo.classes cl ON cl.class_id = a.class_id
      JOIN dbo.semesters s ON s.semester_id = cl.semester_id
      LEFT JOIN dbo.retest_grants g ON g.assessment_id = a.assessment_id AND g.enrollment_id = @e
      OUTER APPLY (SELECT TOP 1 x.submission_id, x.status, x.score, x.is_retest FROM dbo.submissions x
                   WHERE x.assessment_id = a.assessment_id AND x.enrollment_id = @e AND (g.grant_id IS NULL OR x.is_retest = 1)
                   ORDER BY x.is_retest DESC) sb
      WHERE a.assessment_id = @a AND a.class_id = @c AND a.kind IN (N'중간고사', N'기말고사', N'퀴즈')`);
  const h = r.recordset[0];
  return h ? { ...h, appealOpen: Boolean(h.appealOpen), isRetest: Boolean(h.isRetest), closed: Boolean(h.closed) } : null;
}

/** 문항마다 내 답 · 받은 점수 · 정답 · 해설. 부르는 쪽이 채점 완료 · 이의신청 기간을 먼저 확인한다 */
export async function readExamResultQuestions(assessmentId: number, submissionId: number): Promise<ExamResultQuestion[]> {
  const pool = await getPool();
  const r = await pool.request().input("a", sql.Int, assessmentId).input("s", sql.Int, submissionId).query<Omit<ExamResultQuestion, "images"> & { images: string | null }>(`
    SELECT CAST(${PAPER_NO("@s")} AS INT) AS no, q.question_type AS type, q.content, q.choices,
      CASE WHEN q.question_type IN (N'객관식', N'단답형') THEN q.answer END AS answer,
      CAST(q.score AS FLOAT) AS points, q.explanation, q.images_json AS images,
      sa.answer AS myAnswer, CAST(sa.score AS FLOAT) AS myScore, sa.is_correct AS isCorrect, sa.feedback
    FROM dbo.assessment_questions q
    LEFT JOIN dbo.submission_answers sa ON sa.submission_id = @s AND sa.question_id = q.question_id
    -- 무작위 출제(DB 041)면 내 시험지에 나온 문항만, 시험지 순서로
    WHERE q.assessment_id = @a AND ${ON_PAPER("@s")}
    ORDER BY ${PAPER_NO("@s")}, q.question_id`);
  return r.recordset.map((q) => {
    const images = parseQuestionImages(q.images);
    if (q.type === "서술형") delete images.a;
    return { ...q, images };
  });
}
