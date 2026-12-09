import "server-only";
import { getPool, sql } from "./client";
import { RECALC_PROGRESS_SQL } from "./progressSql";

/**
 * 시험 · 과제 참여 (학습자) — dbo.assessments · assessment_questions · submissions · submission_answers.
 * 평가 · 문항은 교강사 사이트 · LMS 가 만들고, 채점 · 성적 반영은 교강사 · LMS 가 한다 (newhancyber-lms src/lib/db/studyGrading.ts).
 * 홈페이지가 하는 일:
 *   - 시험(중간 · 기말 · 퀴즈) 응시 시작 → 「응시 중」, 답안 제출 → submission_answers + 자동 채점
 *       객관식: 답(1부터 세는 보기 번호)이 문항 answer 와 같으면 그 문항 점수 · 아니면 0
 *       단답형: 앞뒤 공백 · 가운데 공백 · 대소문자를 무시하고 같으면 점수 · 아니면 0
 *       서술형: 점수 비움 (교강사 채점) — 서술형이 하나라도 있으면 「제출 완료」, 없으면 「채점 완료」 + 점수 합
 *       (LMS 주석 「홈페이지가 자동 채점한 퀴즈」 — 수강 점수 칸 반영은 LMS · 교강사 채점 때 refreshScores 가 한다)
 *   - 과제 · 토론 · 학습심화활동 글 제출 → 「제출 완료」 + content (채점 전 · 기간 안이면 고쳐 낼 수 있다)
 * 참여할 수 있는 수강: 그 회원의 「수강 중」 (LMS 수강 관리는 수강 대기 · 수강 취소를 다루지 않는다). 기간(open_at ~ close_at, UTC) 안.
 * 본 응시만 다룬다 (is_retest = 0). 정답(answer)은 화면에 내보내지 않는다.
 */

export const EXAM_KINDS = ["중간고사", "기말고사", "퀴즈"] as const;
export const WRITING_KINDS = ["과제", "토론", "학습심화활동"] as const;

const DOT_TIME = (col: string) => `REPLACE(CONVERT(VARCHAR(16), DATEADD(HOUR, 9, ${col}), 120), '-', '.')`;

export interface LearnerAssessment {
  assessmentId: number;
  classId: number;
  enrollmentId: number;
  enrollmentStatus: string;
  courseName: string;
  kind: string;
  roundNo: number;
  title: string;
  description: string | null;
  maxScore: number;
  openAt: string | null;
  closeAt: string | null;
  phase: "before" | "open" | "closed";
  questionCount: number;
  questionScoreSum: number;
  /** 본 응시 제출 (없으면 null) */
  submissionId: number | null;
  submissionStatus: string | null;
  submittedAt: string | null;
  score: number | null;
  content: string | null;
  feedback: string | null;
  /** 과제 모사율(%) — 교강사 · 관리자가 모사 검사를 돌린 뒤에만 (옛 사이트처럼 학습자도 자기 숫자를 봄, 짝 · 비교 화면은 안 보임) */
  similarity: number | null;
  similarityChecked: boolean;
}

/** 그 회원 · 그 차수의 평가 하나 — 회원이 그 차수를 수강하지 않거나 평가가 그 차수 것이 아니면 null */
export async function readLearnerAssessment(memberId: number, classId: number, assessmentId: number): Promise<LearnerAssessment | null> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("a", sql.Int, assessmentId)
    .query<LearnerAssessment>(`
      SELECT a.assessment_id AS assessmentId, a.class_id AS classId, e.enrollment_id AS enrollmentId, e.status AS enrollmentStatus,
        co.name AS courseName, a.kind, CAST(a.round_no AS INT) AS roundNo, a.title, a.description, CAST(a.max_score AS FLOAT) AS maxScore,
        ${DOT_TIME("a.open_at")} AS openAt, ${DOT_TIME("a.close_at")} AS closeAt,
        CASE WHEN a.open_at IS NOT NULL AND SYSDATETIME() < a.open_at THEN 'before'
             WHEN a.close_at IS NOT NULL AND SYSDATETIME() > a.close_at THEN 'closed' ELSE 'open' END AS phase,
        (SELECT COUNT(*) FROM dbo.assessment_questions q WHERE q.assessment_id = a.assessment_id) AS questionCount,
        (SELECT CAST(ISNULL(SUM(q.score), 0) AS FLOAT) FROM dbo.assessment_questions q WHERE q.assessment_id = a.assessment_id) AS questionScoreSum,
        sb.submission_id AS submissionId, sb.status AS submissionStatus, ${DOT_TIME("sb.submitted_at")} AS submittedAt,
        CAST(CASE WHEN sb.status = N'채점 완료' THEN sb.score END AS FLOAT) AS score, sb.content,
        CASE WHEN sb.status = N'채점 완료' THEN sb.feedback END AS feedback,
        CAST(sb.similarity AS FLOAT) AS similarity, CAST(CASE WHEN sb.similarity_checked_at IS NULL THEN 0 ELSE 1 END AS BIT) AS similarityChecked
      FROM dbo.assessments a
      JOIN dbo.enrollments e ON e.class_id = a.class_id AND e.member_id = @m AND e.status <> N'수강 취소'
      JOIN dbo.classes cl ON cl.class_id = a.class_id
      JOIN dbo.courses co ON co.course_id = cl.course_id
      LEFT JOIN dbo.submissions sb ON sb.assessment_id = a.assessment_id AND sb.enrollment_id = e.enrollment_id AND sb.is_retest = 0
      WHERE a.assessment_id = @a AND a.class_id = @c`);
  return r.recordset[0] ?? null;
}

export interface LearnerQuestion {
  questionId: number;
  no: number;
  type: string;
  content: string;
  /** 객관식 보기 (줄마다 하나) — 단답형 · 서술형은 빈 배열 */
  choices: string[];
  score: number;
}

/** 시험지 — 정답은 빼고 */
export async function readQuestions(assessmentId: number): Promise<LearnerQuestion[]> {
  const pool = await getPool();
  const r = await pool.request().input("a", sql.Int, assessmentId).query<Omit<LearnerQuestion, "choices"> & { choices: string | null }>(`
    SELECT question_id AS questionId, CAST(question_no AS INT) AS no, question_type AS type, content, choices, CAST(score AS FLOAT) AS score
    FROM dbo.assessment_questions WHERE assessment_id = @a ORDER BY question_no, question_id`);
  return r.recordset.map((q) => ({
    ...q,
    choices: q.type === "객관식" ? (q.choices ?? "").replace(/\r\n?/g, "\n").split("\n").map((c) => c.trim()).filter(Boolean) : [],
  }));
}

/**
 * 시험 · 글 제출 공통 — 그 회원의 수강 중 수강 · 기간 안 · 종류가 맞는지 (잠근 상태에서).
 * afterClose: 이미 「응시 중」인 시험은 마감 뒤 여유(@grace 초) 안까지 통과 — 마감에 맞춘 자동 제출이 조금 늦게 도착해도 받는다.
 * 여유가 지나면 옛 사이트처럼 「응시 가능 기간 초과」로 받지 않는다. 새로 시작 · 답 저장은 마감 뒤에 안 된다. @grace 가 있어야 한다.
 */
const GUARD_SQL = (kinds: readonly string[], afterClose = false) => `
  DECLARE @eid INT, @kind NVARCHAR(10);
  SELECT @eid = e.enrollment_id, @kind = a.kind
    FROM dbo.assessments a
    JOIN dbo.enrollments e WITH (UPDLOCK, HOLDLOCK) ON e.class_id = a.class_id AND e.member_id = @m AND e.status = N'수강 중'
    WHERE a.assessment_id = @a AND a.class_id = @c
      AND (a.open_at IS NULL OR SYSDATETIME() >= a.open_at)
      AND (a.close_at IS NULL OR SYSDATETIME() <= a.close_at${afterClose ? `
           OR (SYSDATETIME() <= DATEADD(SECOND, @grace, a.close_at)
               AND EXISTS (SELECT 1 FROM dbo.submissions ps WHERE ps.assessment_id = a.assessment_id AND ps.enrollment_id = e.enrollment_id
                             AND ps.is_retest = 0 AND ps.status = N'응시 중'))` : ""})
      AND a.kind IN (${kinds.map((k) => `N'${k}'`).join(", ")});
  IF @eid IS NULL
  BEGIN ROLLBACK TRANSACTION; SELECT N'notAllowed' AS result, CAST(NULL AS FLOAT) AS score; RETURN; END`;

// ── 시험 시간 (DB 034 assessments.time_limit_min — 옛 사이트 term_time · quiz_time) ──

/** 제한 시간이 지나고도 제출을 그대로 받아 주는 여유 (초) — 자동 제출이 네트워크에서 조금 늦는 것을 봐준다 */
export const EXAM_GRACE_SECONDS = 120;

/**
 * @limit = 그 평가의 제한 시간(분, 없으면 NULL). 034 가 없는 DB 에서도 돌게 칸이 있을 때만 동적 SQL 로 읽는다.
 * @a(평가 번호)가 있어야 한다.
 */
const LIMIT_SQL = `
      DECLARE @limit INT = NULL;
      IF COL_LENGTH(N'dbo.assessments', N'time_limit_min') IS NOT NULL
        EXEC sp_executesql N'SELECT @l = time_limit_min FROM dbo.assessments WHERE assessment_id = @a',
          N'@a INT, @l INT OUTPUT', @a = @a, @l = @limit OUTPUT;`;

export interface ExamClock {
  /** 제한 시간 (분) — 없으면 null (참여 기간으로만 막는다) */
  limitMin: number | null;
  /** 응시 중이면 남은 초 (0 이면 끝남), 아니면 null */
  secondsLeft: number | null;
  /** 응시 중에 저장해 둔 답 — 문항 번호(question_id) → 답 (객관식은 보기 번호 1부터) */
  saved: Record<number, string>;
}

/** 그 회원의 그 평가 시험 시간 · 남은 시간 · 저장해 둔 답 (남은 시간은 서버의 시작 시각으로 센다 — 창을 닫아도 흐른다) */
export async function readExamClock(memberId: number, classId: number, assessmentId: number): Promise<ExamClock> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).input("a", sql.Int, assessmentId).query(`
      ${LIMIT_SQL}
      DECLARE @sid INT, @elapsed INT;
      SELECT @sid = sb.submission_id, @elapsed = DATEDIFF(SECOND, sb.started_at, SYSDATETIME())
        FROM dbo.submissions sb
        JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id AND e.member_id = @m AND e.class_id = @c
        WHERE sb.assessment_id = @a AND sb.is_retest = 0 AND sb.status = N'응시 중';
      -- 남은 시간 = 제한 시간에서 지난 시간을 뺀 것, 마감(close_at)이 더 먼저 오면 마감까지
      -- 제한 시간이 없어도 마감이 있으면 마감까지 세서, 화면이 마감에 자동 제출한다
      DECLARE @left INT = CASE WHEN @limit IS NULL OR @sid IS NULL THEN NULL ELSE @limit * 60 - ISNULL(@elapsed, 0) END;
      DECLARE @toClose INT = (SELECT DATEDIFF(SECOND, SYSDATETIME(), close_at) FROM dbo.assessments WHERE assessment_id = @a AND close_at IS NOT NULL);
      IF @sid IS NOT NULL AND @toClose IS NOT NULL AND (@left IS NULL OR @toClose < @left) SET @left = @toClose;
      SELECT @limit AS limitMin, CASE WHEN @left < 0 THEN 0 ELSE @left END AS secondsLeft;
      SELECT question_id AS questionId, answer FROM dbo.submission_answers WHERE submission_id = @sid AND answer IS NOT NULL;`);
  const sets = r.recordsets as unknown as [{ limitMin: number | null; secondsLeft: number | null }[], { questionId: number; answer: string }[]];
  const head = sets[0]?.[0];
  const saved: Record<number, string> = {};
  for (const row of sets[1] ?? []) saved[row.questionId] = row.answer;
  return { limitMin: head?.limitMin ?? null, secondsLeft: head?.secondsLeft ?? null, saved };
}

export type SaveDraftResult = "ok" | "notAllowed" | "notStarted" | "late";

/**
 * 제한 시간(034)이 다 됐는데 창을 닫아 자동 제출이 안 된 시험(「응시 중」)을 그때까지 저장된 답으로 마무리한다.
 * 옛 사이트(midParser.asp)처럼 **참여 기간 안에** 다시 들어오면 저장된 답으로 자동 제출하고, 기간이 지난 것은 건드리지 않는다
 * (「비정상 종료」로 남고 관리자가 재응시 · 추가 시험으로 처리 — 정할것 1). submitExam 의 늦은 제출만(lateOnly) 길로 채점.
 * 학습자가 강의실 · 시험 창 · 성적 보기를 열 때 부른다. 실패해도 화면은 그대로 (기록만). 034 가 없으면 아무것도 안 한다.
 */
export async function finalizeExpiredExams(memberId: number, classId: number): Promise<number> {
  const pool = await getPool();
  const kinds = EXAM_KINDS.map((k) => `N'${k}'`).join(", ");
  const pick = `
      SELECT DISTINCT sb.assessment_id AS assessmentId
      FROM dbo.submissions sb
      JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id AND e.member_id = @m AND e.class_id = @c AND e.status = N'수강 중'
      JOIN dbo.assessments a ON a.assessment_id = sb.assessment_id AND a.class_id = e.class_id AND a.kind IN (${kinds})
      WHERE sb.is_retest = 0 AND sb.status = N'응시 중'
        AND a.time_limit_min IS NOT NULL AND DATEDIFF(SECOND, sb.started_at, SYSDATETIME()) > a.time_limit_min * 60 + @grace
        AND (a.close_at IS NULL OR SYSDATETIME() <= DATEADD(SECOND, @grace, a.close_at))`;
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("grace", sql.Int, EXAM_GRACE_SECONDS)
    .query<{ assessmentId: number }>(`
      IF COL_LENGTH(N'dbo.assessments', N'time_limit_min') IS NOT NULL
        EXEC sp_executesql N'${pick.replace(/'/g, "''")}', N'@m INT, @c INT, @grace INT', @m = @m, @c = @c, @grace = @grace;
      ELSE
        SELECT CAST(NULL AS INT) AS assessmentId WHERE 1 = 0;`);
  let done = 0;
  for (const { assessmentId } of r.recordset) {
    const s = await submitExam(memberId, classId, assessmentId, {}, true);
    if (s.ok) done += 1;
  }
  return done;
}

/**
 * 응시 중 답 저장 (옛 ajaxMidIn · ajaxFinalin — 고를 때마다 저장) — 채점하지 않고 답만. 제출하면 submitExam 이 다시 채점한다.
 * 제한 시간 + 여유가 지나면 저장하지 않는다 (late).
 */
export async function saveExamDraft(memberId: number, classId: number, assessmentId: number, answers: Record<string, string>): Promise<SaveDraftResult> {
  const json = JSON.stringify(
    Object.entries(answers)
      .map(([qid, ans]) => ({ q: Number(qid), a: String(ans ?? "").slice(0, 4000) }))
      .filter((x) => Number.isSafeInteger(x.q) && x.q > 0),
  );
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("a", sql.Int, assessmentId)
    .input("grace", sql.Int, EXAM_GRACE_SECONDS)
    .input("answers", sql.NVarChar(sql.MAX), json)
    .query<{ result: string }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      ${GUARD_SQL(EXAM_KINDS)}
      ${LIMIT_SQL}
      DECLARE @sid INT, @elapsed INT;
      SELECT @sid = submission_id, @elapsed = DATEDIFF(SECOND, started_at, SYSDATETIME())
        FROM dbo.submissions WITH (UPDLOCK, HOLDLOCK)
        WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0 AND status = N'응시 중';
      IF @sid IS NULL BEGIN ROLLBACK TRANSACTION; SELECT N'notStarted' AS result; RETURN; END
      IF @limit IS NOT NULL AND @elapsed > @limit * 60 + @grace BEGIN ROLLBACK TRANSACTION; SELECT N'late' AS result; RETURN; END
      DELETE FROM dbo.submission_answers WHERE submission_id = @sid;
      INSERT INTO dbo.submission_answers (submission_id, question_id, answer)
        SELECT @sid, q.question_id, NULLIF(LTRIM(RTRIM(x.a)), N'')
        FROM dbo.assessment_questions q
        JOIN (SELECT q, MAX(a) AS a FROM OPENJSON(@answers) WITH (q INT '$.q', a NVARCHAR(MAX) '$.a') GROUP BY q) x ON x.q = q.question_id
        WHERE q.assessment_id = @a AND NULLIF(LTRIM(RTRIM(x.a)), N'') IS NOT NULL;
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "notStarted" || res === "late" ? res : "notAllowed";
}

export type StartExamResult = "ok" | "notAllowed" | "done";

/** 시험 시작 — 「응시 중」 본 응시를 만든다 (이미 응시 중이면 그대로, 제출했으면 done) */
export async function startExam(memberId: number, classId: number, assessmentId: number): Promise<StartExamResult> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).input("a", sql.Int, assessmentId)
    .query<{ result: string }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      ${GUARD_SQL(EXAM_KINDS)}
      DECLARE @status NVARCHAR(10);
      SELECT @status = status FROM dbo.submissions WITH (UPDLOCK, HOLDLOCK) WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0;
      IF @status IS NOT NULL AND @status <> N'응시 중' AND @status <> N'미응시'
      BEGIN ROLLBACK TRANSACTION; SELECT N'done' AS result; RETURN; END
      IF @status IS NULL
        INSERT INTO dbo.submissions (assessment_id, enrollment_id, is_retest, status, started_at, is_abnormal_end)
          VALUES (@a, @eid, 0, N'응시 중', SYSDATETIME(), 0);
      ELSE IF @status = N'미응시'
        UPDATE dbo.submissions SET status = N'응시 중', started_at = SYSDATETIME()
          WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0;
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "done" ? res : "notAllowed";
}

export type SubmitExamResult =
  | { ok: true; graded: boolean; score: number | null; maxScore: number; late: boolean }
  | { ok: false; reason: "notAllowed" | "notStarted" };

/**
 * 답안 제출 — 응시 중인 본 응시에 문항마다 답을 남기고 자동 채점한다 (머리 주석). 문항에 없는 번호는 버린다.
 * answers: { 문항 번호(question_id): 답 } — 객관식은 보기 번호(1부터), 단답 · 서술은 글.
 */
export async function submitExam(
  memberId: number,
  classId: number,
  assessmentId: number,
  answers: Record<string, string>,
  lateOnly = false,
): Promise<SubmitExamResult> {
  const json = JSON.stringify(
    Object.entries(answers)
      .map(([qid, ans]) => ({ q: Number(qid), a: String(ans ?? "").slice(0, 4000) }))
      .filter((x) => Number.isSafeInteger(x.q) && x.q > 0),
  );
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("a", sql.Int, assessmentId)
    .input("answers", sql.NVarChar(sql.MAX), json)
    .input("grace", sql.Int, EXAM_GRACE_SECONDS)
    .input("lateOnly", sql.Bit, lateOnly)
    .query<{ result: string; score: number | null; graded: boolean | null; maxScore: number | null; late: boolean | null }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      ${GUARD_SQL(EXAM_KINDS, true)}
      DECLARE @sid INT;
      SELECT @sid = submission_id FROM dbo.submissions WITH (UPDLOCK, HOLDLOCK)
        WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0 AND status = N'응시 중';
      IF @sid IS NULL
      BEGIN ROLLBACK TRANSACTION; SELECT N'notStarted' AS result, CAST(NULL AS FLOAT) AS score, CAST(NULL AS BIT) AS graded, CAST(NULL AS FLOAT) AS maxScore; RETURN; END

      -- 제한 시간 + 여유가 지났으면 보낸 답 대신 시간 안에 저장해 둔 답(saveExamDraft)으로 채점한다 (034)
      ${LIMIT_SQL}
      DECLARE @late BIT = CASE WHEN @limit IS NOT NULL
        AND DATEDIFF(SECOND, (SELECT started_at FROM dbo.submissions WHERE submission_id = @sid), SYSDATETIME()) > @limit * 60 + @grace
        THEN 1 ELSE 0 END;
      -- 시간 지난 시험 마무리(finalizeExpiredExams)는 늦은 제출일 때만 — 그사이 시간이 늘어났으면 빈 답으로 채점하지 않고 그만둔다
      IF @lateOnly = 1 AND @late = 0
      BEGIN ROLLBACK TRANSACTION; SELECT N'notLate' AS result, CAST(NULL AS FLOAT) AS score, CAST(NULL AS BIT) AS graded, CAST(NULL AS FLOAT) AS maxScore; RETURN; END

      -- 문항마다 답 (안 푼 문항은 빈 답) · 자동 채점
      DECLARE @ans TABLE (question_id INT PRIMARY KEY, answer NVARCHAR(MAX));
      IF @late = 1
        INSERT INTO @ans (question_id, answer)
          SELECT question_id, answer FROM dbo.submission_answers WHERE submission_id = @sid;
      ELSE
        INSERT INTO @ans (question_id, answer)
          SELECT q, MAX(a) FROM OPENJSON(@answers) WITH (q INT '$.q', a NVARCHAR(MAX) '$.a') GROUP BY q;

      DELETE FROM dbo.submission_answers WHERE submission_id = @sid;
      INSERT INTO dbo.submission_answers (submission_id, question_id, answer, score, is_correct)
        SELECT @sid, q.question_id, NULLIF(LTRIM(RTRIM(x.answer)), N''),
          CASE WHEN q.question_type = N'서술형' THEN NULL WHEN m.ok = 1 THEN q.score ELSE 0 END,
          CASE WHEN q.question_type = N'서술형' THEN NULL ELSE m.ok END
        FROM dbo.assessment_questions q
        LEFT JOIN @ans x ON x.question_id = q.question_id
        CROSS APPLY (SELECT CAST(CASE
            WHEN q.question_type = N'객관식' AND LTRIM(RTRIM(ISNULL(x.answer, N''))) = LTRIM(RTRIM(ISNULL(q.answer, N'')))
                 AND ISNULL(q.answer, N'') <> N'' THEN 1
            WHEN q.question_type = N'단답형' AND ISNULL(q.answer, N'') <> N''
                 AND LOWER(REPLACE(REPLACE(REPLACE(ISNULL(x.answer, N''), N' ', N''), NCHAR(9), N''), NCHAR(10), N''))
                   = LOWER(REPLACE(REPLACE(REPLACE(q.answer, N' ', N''), NCHAR(9), N''), NCHAR(10), N'')) THEN 1
            ELSE 0 END AS BIT) AS ok) m
        WHERE q.assessment_id = @a;

      DECLARE @essay BIT = CASE WHEN EXISTS (SELECT 1 FROM dbo.assessment_questions WHERE assessment_id = @a AND question_type = N'서술형') THEN 1 ELSE 0 END;
      DECLARE @total DECIMAL(9,2) = (SELECT ISNULL(SUM(score), 0) FROM dbo.submission_answers WHERE submission_id = @sid);
      UPDATE dbo.submissions
        SET status = CASE WHEN @essay = 1 THEN N'제출 완료' ELSE N'채점 완료' END,
            submitted_at = SYSDATETIME(),
            score = CASE WHEN @essay = 1 THEN NULL ELSE @total END,
            graded_at = CASE WHEN @essay = 1 THEN NULL ELSE SYSDATETIME() END,
            -- 시간 · 마감이 지나 저장된 답으로 낸 것은 교강사 화면 「비정상 종료」로 보인다
            is_abnormal_end = CASE WHEN @late = 1 THEN 1 ELSE is_abnormal_end END
        WHERE submission_id = @sid;
      -- 중간 · 기말을 내면 진도율에 출석 한 번으로 들어간다 (옛 사이트 attendUpdate — progressSql.ts)
      IF EXISTS (SELECT 1 FROM dbo.assessments WHERE assessment_id = @a AND kind IN (N'중간고사', N'기말고사'))
      BEGIN
${RECALC_PROGRESS_SQL}
      END
      COMMIT TRANSACTION;
      SELECT N'ok' AS result, CASE WHEN @essay = 1 THEN NULL ELSE CAST(@total AS FLOAT) END AS score,
        CAST(CASE WHEN @essay = 1 THEN 0 ELSE 1 END AS BIT) AS graded,
        (SELECT CAST(max_score AS FLOAT) FROM dbo.assessments WHERE assessment_id = @a) AS maxScore, @late AS late;`);
  const row = r.recordset[0];
  if (row?.result === "ok") return { ok: true, graded: !!row.graded, score: row.score, maxScore: row.maxScore ?? 0, late: !!row.late };
  return { ok: false, reason: row?.result === "notStarted" ? "notStarted" : "notAllowed" };
}

export type SubmitWritingResult = "ok" | "notAllowed" | "graded";

/** 과제 · 토론 · 학습심화활동 — 글 제출 (채점 전이면 고쳐 낸다) */
export async function submitWriting(memberId: number, classId: number, assessmentId: number, content: string): Promise<SubmitWritingResult> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("a", sql.Int, assessmentId)
    .input("content", sql.NVarChar(sql.MAX), content)
    .query<{ result: string }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      ${GUARD_SQL(WRITING_KINDS)}
      DECLARE @status NVARCHAR(10);
      SELECT @status = status FROM dbo.submissions WITH (UPDLOCK, HOLDLOCK) WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0;
      IF @status = N'채점 완료'
      BEGIN ROLLBACK TRANSACTION; SELECT N'graded' AS result; RETURN; END
      IF @status IS NULL
        INSERT INTO dbo.submissions (assessment_id, enrollment_id, is_retest, status, started_at, submitted_at, content, is_abnormal_end)
          VALUES (@a, @eid, 0, N'제출 완료', SYSDATETIME(), SYSDATETIME(), @content, 0);
      ELSE
      BEGIN
        -- 다시 내면 지난 글로 잰 모사율은 지운다 (교강사 · 관리자가 다시 검출해야 새 값). 짝 칸(DB 035)은 있을 때만
        UPDATE dbo.submissions SET status = N'제출 완료', submitted_at = SYSDATETIME(), content = @content,
               similarity = NULL, similarity_checked_at = NULL
          WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0;
        IF COL_LENGTH(N'dbo.submissions', N'similarity_pair_id') IS NOT NULL
          EXEC sp_executesql N'UPDATE dbo.submissions SET similarity_pair_id = NULL WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0',
            N'@a INT, @eid INT', @a = @a, @eid = @eid;
      END
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "graded" ? res : "notAllowed";
}

export interface DiscussionPost {
  author: string;
  date: string;
  body: string;
  mine: boolean;
}

/** 토론 — 같은 평가에 올라온 글 (이름은 가운데를 가린다: 김** ) */
export async function readDiscussionPosts(assessmentId: number, myEnrollmentId: number): Promise<DiscussionPost[]> {
  const pool = await getPool();
  const r = await pool.request().input("a", sql.Int, assessmentId).input("e", sql.Int, myEnrollmentId).query<{
    name: string;
    date: string;
    body: string;
    mine: boolean;
  }>(`
    SELECT m.name, REPLACE(CONVERT(CHAR(10), DATEADD(HOUR, 9, sb.submitted_at), 23), '-', '.') AS date, sb.content AS body,
      CAST(CASE WHEN sb.enrollment_id = @e THEN 1 ELSE 0 END AS BIT) AS mine
    FROM dbo.submissions sb
    JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id
    JOIN dbo.members m ON m.member_id = e.member_id
    WHERE sb.assessment_id = @a AND sb.is_retest = 0 AND sb.status IN (N'제출 완료', N'채점 완료') AND ISNULL(sb.content, N'') <> N''
    ORDER BY sb.submitted_at`);
  return r.recordset.map((p) => ({
    author: p.mine ? "나" : `${p.name.slice(0, 1)}${"*".repeat(Math.max(1, p.name.length - 1))}`,
    date: p.date,
    body: p.body,
    mine: p.mine,
  }));
}
