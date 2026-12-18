import "server-only";
import { paperImages, type QuestionImages } from "../questionImages";
import { getPool, sql } from "./client";
import { DRAW_PAPER_SQL, ON_PAPER, PAPER_COUNT, PAPER_NO, PAPER_SUM } from "./examPaper";
import { SURVEY_PENDING_SQL } from "./surveys";
import { RECALC_PROGRESS_SQL } from "./progressSql";

/**
 * 시험 · 과제 참여 (학습자) — dbo.assessments · assessment_questions · submissions · submission_answers.
 * 평가 · 문항은 교강사 사이트 · LMS 가 만들고, 채점 · 성적 반영은 교강사 · LMS 가 한다 (newhancyber-lms src/lib/db/studyGrading.ts).
 * 홈페이지가 하는 일:
 *   - 시험(중간 · 기말 · 퀴즈) 응시 시작 → 「응시 중」, 답안 제출 → submission_answers + 자동 채점
 *       객관식: 답(1부터 세는 보기 번호)이 문항 answer 와 같으면 그 문항 점수 · 아니면 0
 *       주관식(단답형 · 서술형): 빈칸 · 줄바꿈 · 대소문자를 무시하고 정답(모범 답안)이나 유사 답안(DB 054)과 같으면 점수 (옛 isSameAnswer).
 *         다르면 점수를 비워 교강사 채점을 기다린다(옛 midSub · finalSub) — 퀴즈의 단답형만 0점(옛 퀴즈는 늘 바로 채점)
 *       점수가 빈 문항이 있으면 「제출 완료」, 없으면 「채점 완료」 + 점수 합
 *       (LMS 주석 「홈페이지가 자동 채점한 퀴즈」 — 수강 점수 칸 반영은 LMS · 교강사 채점 때 refreshScores 가 한다)
 *   - 과제 · 토론 · 학습심화활동 글 제출 → 「제출 완료」 + content (채점 전 · 기간 안이면 고쳐 낼 수 있다)
 * 참여할 수 있는 수강: 그 회원의 「수강 중」 (LMS 수강 관리는 수강 대기 · 수강 취소를 다루지 않는다). 기간(open_at ~ close_at, UTC) 안.
 * 시험은 관리자가 추가 시험을 부여했으면(retest_grants — DB 042) 추가 시험 응시(is_retest = 1)를 그 부여 기간(open_at ~ close_at)에 다룬다.
 * 부여가 없으면 본 응시(is_retest = 0). 과제 · 토론 · 학습심화활동은 늘 본 응시. 정답(answer)은 화면에 내보내지 않는다.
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
  /** 토론 글 제목 (DB 049 submissions.title — 옛 DIS_RS_DE.user_tit) */
  postTitle: string | null;
  feedback: string | null;
  /** 과제 모사율(%) — 교강사 · 관리자가 모사 검사를 돌린 뒤에만 (옛 사이트처럼 학습자도 자기 숫자를 봄, 짝 · 비교 화면은 안 보임) */
  similarity: number | null;
  similarityChecked: boolean;
  /** 추가 시험이 부여된 시험 — 기간 · 제출은 추가 시험 것 (DB 042) */
  isRetest: boolean;
  /** 추가 시험 감점(×0.85) */
  retestPenalty: boolean;
  /** 과제 — 지금 낸 파일 (DB 048 submission_files, 없으면 null) */
  fileId: number | null;
  fileName: string | null;
  fileSize: number | null;
  /** 과제 — 파일 안 글을 읽었나 (못 읽으면 모사 검사에서 빠짐) */
  fileTextRead: boolean;
  /** 과제 안내 파일 (DB 048 assessment_files — 교강사 · 관리자가 붙인 것, 옛 CLS_HW_BANK.desc_up_img) */
  guideFileId: number | null;
  guideFileName: string | null;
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
        ${DOT_TIME("p.open_at")} AS openAt, ${DOT_TIME("p.close_at")} AS closeAt,
        CASE WHEN p.open_at IS NOT NULL AND SYSDATETIME() < p.open_at THEN 'before'
             WHEN p.close_at IS NOT NULL AND SYSDATETIME() > p.close_at THEN 'closed' ELSE 'open' END AS phase,
        CAST(CASE WHEN g.grant_id IS NULL THEN 0 ELSE 1 END AS BIT) AS isRetest, CAST(ISNULL(g.is_penalty, 0) AS BIT) AS retestPenalty,
        ${PAPER_COUNT("a")} AS questionCount,
        ${PAPER_SUM("a")} AS questionScoreSum,
        sb.submission_id AS submissionId, sb.status AS submissionStatus, ${DOT_TIME("sb.submitted_at")} AS submittedAt,
        CAST(CASE WHEN sb.status = N'채점 완료' THEN sb.score END AS FLOAT) AS score, sb.content, sb.title AS postTitle,
        CASE WHEN sb.status = N'채점 완료' THEN sb.feedback END AS feedback,
        CAST(sb.similarity AS FLOAT) AS similarity, CAST(CASE WHEN sb.similarity_checked_at IS NULL THEN 0 ELSE 1 END AS BIT) AS similarityChecked,
        sf.file_id AS fileId, sf.file_name AS fileName, sf.file_size AS fileSize, CAST(ISNULL(sf.text_read, 0) AS BIT) AS fileTextRead,
        af.file_id AS guideFileId, af.file_name AS guideFileName
      FROM dbo.assessments a
      JOIN dbo.enrollments e ON e.class_id = a.class_id AND e.member_id = @m AND e.status <> N'수강 취소'
      JOIN dbo.classes cl ON cl.class_id = a.class_id
      JOIN dbo.courses co ON co.course_id = cl.course_id
      LEFT JOIN dbo.retest_grants g ON g.assessment_id = a.assessment_id AND g.enrollment_id = e.enrollment_id
                                   AND a.kind IN (N'중간고사', N'기말고사', N'퀴즈')
      CROSS APPLY (SELECT CASE WHEN g.grant_id IS NULL THEN a.open_at ELSE g.open_at END AS open_at,
                          CASE WHEN g.grant_id IS NULL THEN a.close_at ELSE g.close_at END AS close_at) p
      LEFT JOIN dbo.submissions sb ON sb.assessment_id = a.assessment_id AND sb.enrollment_id = e.enrollment_id
                                  AND sb.is_retest = CASE WHEN g.grant_id IS NULL THEN 0 ELSE 1 END
      LEFT JOIN dbo.submission_files sf ON sf.submission_id = sb.submission_id AND sf.replaced_at IS NULL
      LEFT JOIN dbo.assessment_files af ON af.assessment_id = a.assessment_id AND af.deleted_at IS NULL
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
  /** 문제 · 보기 그림 열쇠 (DB 063) — 정답 · 해설 그림은 여기서 뺀다 */
  images: QuestionImages;
}

/** 시험지 — 정답은 빼고. 무작위 출제면 그 응시(submissionId)에 뽑힌 문항만 시험지 순서로 (DB 041) */
export async function readQuestions(assessmentId: number, submissionId: number | null): Promise<LearnerQuestion[]> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("a", sql.Int, assessmentId)
    .input("s", sql.Int, submissionId ?? 0)
    .query<Omit<LearnerQuestion, "choices" | "images"> & { choices: string | null; images: string | null }>(`
    SELECT q.question_id AS questionId, CAST(${PAPER_NO("@s")} AS INT) AS no, q.question_type AS type, q.content, q.choices, CAST(q.score AS FLOAT) AS score, q.images_json AS images
    FROM dbo.assessment_questions q WHERE q.assessment_id = @a AND ${ON_PAPER("@s")}
    ORDER BY ${PAPER_NO("@s")}, q.question_id`);
  return r.recordset.map((q) => ({
    ...q,
    choices: q.type === "객관식" ? (q.choices ?? "").replace(/\r\n?/g, "\n").split("\n").map((c) => c.trim()).filter(Boolean) : [],
    images: paperImages(q.images),
  }));
}

/**
 * 시험 · 글 제출 공통 — 그 회원의 수강 중 수강 · 기간 안 · 종류가 맞는지 (잠근 상태에서).
 * afterClose: 이미 「응시 중」인 시험은 마감 뒤 여유(@grace 초) 안까지 통과 — 마감에 맞춘 자동 제출이 조금 늦게 도착해도 받는다.
 * 여유가 지나면 옛 사이트처럼 「응시 가능 기간 초과」로 받지 않는다. 새로 시작 · 답 저장은 마감 뒤에 안 된다. @grace 가 있어야 한다.
 */
const GUARD_SQL = (kinds: readonly string[], afterClose = false) => `
  DECLARE @eid INT, @kind NVARCHAR(10), @rt BIT, @open DATETIME2(0), @close DATETIME2(0);
  -- 추가 시험 부여(retest_grants)가 있으면 추가 시험 응시(@rt = 1)를 부여 기간에, 없으면 본 응시를 평가 기간에
  SELECT @eid = e.enrollment_id, @kind = a.kind,
         @rt = CASE WHEN g.grant_id IS NULL THEN 0 ELSE 1 END,
         @open = CASE WHEN g.grant_id IS NULL THEN a.open_at ELSE g.open_at END,
         @close = CASE WHEN g.grant_id IS NULL THEN a.close_at ELSE g.close_at END
    FROM dbo.assessments a
    JOIN dbo.enrollments e WITH (UPDLOCK, HOLDLOCK) ON e.class_id = a.class_id AND e.member_id = @m AND e.status = N'수강 중'
    -- 부여 · 취소와 엇갈리지 않게 잠금 읽기 (RCSI 에서 잠금 없이 읽으면 문장 시작 때 값을 본다)
    LEFT JOIN dbo.retest_grants g WITH (READCOMMITTEDLOCK) ON g.assessment_id = a.assessment_id AND g.enrollment_id = e.enrollment_id
                                 AND a.kind IN (${EXAM_KINDS.map((k) => `N'${k}'`).join(", ")})
    WHERE a.assessment_id = @a AND a.class_id = @c
      AND a.kind IN (${kinds.map((k) => `N'${k}'`).join(", ")});
  -- 성적 보고에서 확정한 수강은 응시 · 제출하지 않는다 (관리자가 상태를 「수강 중」으로 되돌려도)
  IF @eid IS NOT NULL AND EXISTS (SELECT 1 FROM dbo.conf_grades cg WHERE cg.enrollment_id = @eid AND cg.confirmed_at IS NOT NULL)
    SET @eid = NULL;
  IF @eid IS NOT NULL AND NOT (
       (@open IS NULL OR SYSDATETIME() >= @open)
       AND (@close IS NULL OR SYSDATETIME() <= @close${afterClose ? `
            OR (SYSDATETIME() <= DATEADD(SECOND, @grace, @close)
                AND EXISTS (SELECT 1 FROM dbo.submissions ps WHERE ps.assessment_id = @a AND ps.enrollment_id = @eid
                              AND ps.is_retest = @rt AND ps.status = N'응시 중'))` : ""}))
    SET @eid = NULL;
  IF @eid IS NULL
  BEGIN ROLLBACK TRANSACTION; SELECT N'notAllowed' AS result, CAST(NULL AS FLOAT) AS score; RETURN; END`;

// ── 시험 시간 (DB 034 assessments.time_limit_min — 옛 사이트 term_time · quiz_time) ──

/** 장애인 회원 시간 1.5배를 받는 시험 (옛 사이트: 중간 · 기말만) — LIMIT_SQL · finalizeExpiredExams 가 같이 쓴다 */
const EXTENDED_KINDS = ["중간고사", "기말고사"] as const;
const EXTENDED_KINDS_SQL = EXTENDED_KINDS.map((k) => `N'${k}'`).join(", ");
/** 동적 SQL 문자열 안에 넣을 때 — 작은따옴표를 두 번 쓴다 */
const DISABLED_KINDS_SQL = EXTENDED_KINDS_SQL.replace(/'/g, "''");

/** 제한 시간이 지나고도 제출을 그대로 받아 주는 여유 (초) — 자동 제출이 네트워크에서 조금 늦는 것을 봐준다 */
export const EXAM_GRACE_SECONDS = 120;

/**
 * @limit = 그 회원이 그 평가에 쓸 수 있는 제한 시간(분, 없으면 NULL). 034 가 없는 DB 에서도 돌게 칸이 있을 때만 동적 SQL 로 읽는다.
 * 장애인 회원(036 members.is_disabled = 1)은 중간 · 기말고사 시간이 1.5배(올림) — 옛 사이트와 같음. 퀴즈는 그대로.
 * @a(평가 번호) · @m(회원 번호)이 있어야 한다.
 */
const LIMIT_SQL = `
      DECLARE @limit INT = NULL;
      IF COL_LENGTH(N'dbo.assessments', N'time_limit_min') IS NOT NULL
        EXEC sp_executesql N'SELECT @l = time_limit_min FROM dbo.assessments WHERE assessment_id = @a',
          N'@a INT, @l INT OUTPUT', @a = @a, @l = @limit OUTPUT;
      DECLARE @baseLimit INT = @limit;
      IF @limit IS NOT NULL AND COL_LENGTH(N'dbo.members', N'is_disabled') IS NOT NULL
        EXEC sp_executesql N'SELECT @l = CASE WHEN m.is_disabled = 1 AND a.kind IN (${DISABLED_KINDS_SQL}) THEN CEILING(@l * 1.5) ELSE @l END
            FROM dbo.assessments a JOIN dbo.members m ON m.member_id = @m WHERE a.assessment_id = @a',
          N'@a INT, @m INT, @l INT OUTPUT', @a = @a, @m = @m, @l = @limit OUTPUT;`;

export interface ExamClock {
  /** 제한 시간 (분) — 없으면 null (참여 기간으로만 막는다) */
  limitMin: number | null;
  /** 장애인 회원이라 시험 시간을 1.5배로 늘렸으면 true (화면 안내용) */
  extended: boolean;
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
      DECLARE @sid INT, @elapsed INT, @grantClose DATETIME2(0), @rt BIT = 0;
      -- 추가 시험 부여(042)가 있으면 추가 시험 응시 · 부여 마감으로 센다
      SELECT @rt = 1, @grantClose = g.close_at
        FROM dbo.retest_grants g JOIN dbo.enrollments e ON e.enrollment_id = g.enrollment_id AND e.member_id = @m AND e.class_id = @c
        WHERE g.assessment_id = @a;
      SELECT @sid = sb.submission_id, @elapsed = DATEDIFF(SECOND, sb.started_at, SYSDATETIME())
        FROM dbo.submissions sb
        JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id AND e.member_id = @m AND e.class_id = @c
        WHERE sb.assessment_id = @a AND sb.is_retest = @rt AND sb.status = N'응시 중';
      -- 남은 시간 = 제한 시간에서 지난 시간을 뺀 것, 마감(close_at)이 더 먼저 오면 마감까지
      -- 제한 시간이 없어도 마감이 있으면 마감까지 세서, 화면이 마감에 자동 제출한다
      DECLARE @left INT = CASE WHEN @limit IS NULL OR @sid IS NULL THEN NULL ELSE @limit * 60 - ISNULL(@elapsed, 0) END;
      -- 마감이 68년 넘게 남으면 INT 초가 넘친다 — 큰 수로 센 뒤 INT 최댓값에서 자른다
      DECLARE @closeAt DATETIME2(0) = CASE WHEN @rt = 1 THEN @grantClose ELSE (SELECT close_at FROM dbo.assessments WHERE assessment_id = @a) END;
      DECLARE @toClose INT = CASE WHEN @closeAt IS NULL THEN NULL
                                  WHEN DATEDIFF_BIG(SECOND, SYSDATETIME(), @closeAt) > 2147483647 THEN 2147483647
                                  ELSE CAST(DATEDIFF_BIG(SECOND, SYSDATETIME(), @closeAt) AS INT) END;
      IF @sid IS NOT NULL AND @toClose IS NOT NULL AND (@left IS NULL OR @toClose < @left) SET @left = @toClose;
      SELECT @limit AS limitMin, CAST(CASE WHEN @limit > @baseLimit THEN 1 ELSE 0 END AS BIT) AS extended,
        CASE WHEN @left < 0 THEN 0 ELSE @left END AS secondsLeft;
      SELECT question_id AS questionId, answer FROM dbo.submission_answers WHERE submission_id = @sid AND answer IS NOT NULL;`);
  const sets = r.recordsets as unknown as [{ limitMin: number | null; extended: boolean; secondsLeft: number | null }[], { questionId: number; answer: string }[]];
  const head = sets[0]?.[0];
  const saved: Record<number, string> = {};
  for (const row of sets[1] ?? []) saved[row.questionId] = row.answer;
  return { limitMin: head?.limitMin ?? null, extended: head?.extended === true, secondsLeft: head?.secondsLeft ?? null, saved };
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
  // 장애인 1.5배 (036) — 칸이 있는 DB 에서만 (LIMIT_SQL 과 같은 계산)
  const limitExpr = (d: boolean) =>
    d ? `CASE WHEN mb.is_disabled = 1 AND a.kind IN (${EXTENDED_KINDS_SQL}) THEN CEILING(a.time_limit_min * 1.5) ELSE a.time_limit_min END` : "a.time_limit_min";
  const pick = (disabled: boolean) => `
      SELECT DISTINCT sb.assessment_id AS assessmentId
      FROM dbo.submissions sb
      JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id AND e.member_id = @m AND e.class_id = @c AND e.status = N'수강 중'
      JOIN dbo.assessments a ON a.assessment_id = sb.assessment_id AND a.class_id = e.class_id AND a.kind IN (${kinds})
      ${disabled ? "JOIN dbo.members mb ON mb.member_id = e.member_id" : ""}
      LEFT JOIN dbo.retest_grants g ON g.assessment_id = a.assessment_id AND g.enrollment_id = e.enrollment_id
      WHERE sb.is_retest = CASE WHEN g.grant_id IS NULL THEN 0 ELSE 1 END AND sb.status = N'응시 중'
        AND a.time_limit_min IS NOT NULL AND DATEDIFF(SECOND, sb.started_at, SYSDATETIME()) > ${limitExpr(disabled)} * 60 + @grace
        AND (CASE WHEN g.grant_id IS NULL THEN a.close_at ELSE g.close_at END IS NULL
             OR SYSDATETIME() <= DATEADD(SECOND, @grace, CASE WHEN g.grant_id IS NULL THEN a.close_at ELSE g.close_at END))`;
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("grace", sql.Int, EXAM_GRACE_SECONDS)
    .query<{ assessmentId: number }>(`
      IF COL_LENGTH(N'dbo.assessments', N'time_limit_min') IS NOT NULL AND COL_LENGTH(N'dbo.members', N'is_disabled') IS NOT NULL
        EXEC sp_executesql N'${pick(true).replace(/'/g, "''")}', N'@m INT, @c INT, @grace INT', @m = @m, @c = @c, @grace = @grace;
      ELSE IF COL_LENGTH(N'dbo.assessments', N'time_limit_min') IS NOT NULL
        EXEC sp_executesql N'${pick(false).replace(/'/g, "''")}', N'@m INT, @c INT, @grace INT', @m = @m, @c = @c, @grace = @grace;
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
        WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = @rt AND status = N'응시 중';
      IF @sid IS NULL BEGIN ROLLBACK TRANSACTION; SELECT N'notStarted' AS result; RETURN; END
      IF @limit IS NOT NULL AND @elapsed > @limit * 60 + @grace BEGIN ROLLBACK TRANSACTION; SELECT N'late' AS result; RETURN; END
      DELETE FROM dbo.submission_answers WHERE submission_id = @sid;
      INSERT INTO dbo.submission_answers (submission_id, question_id, answer)
        SELECT @sid, q.question_id, NULLIF(LTRIM(RTRIM(x.a)), N'')
        FROM dbo.assessment_questions q
        JOIN (SELECT q, MAX(a) AS a FROM OPENJSON(@answers) WITH (q INT '$.q', a NVARCHAR(MAX) '$.a') GROUP BY q) x ON x.q = q.question_id
        WHERE q.assessment_id = @a AND NULLIF(LTRIM(RTRIM(x.a)), N'') IS NOT NULL AND ${ON_PAPER("@sid")};
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "notStarted" || res === "late" ? res : "notAllowed";
}

/** 접속 IP 칸 값 (DB 054 submissions.submit_ip NVARCHAR(45)) — 모르면 null */
const ipValue = (ip: string | null) => (ip ? ip.slice(0, 45) : null);

/** survey = 강의 평가를 먼저 해야 시작할 수 있음 (기말고사) */
export type StartExamResult = "ok" | "notAllowed" | "done" | "survey";

/** 시험 시작 — 「응시 중」 본 응시를 만든다 (이미 응시 중이면 그대로, 제출했으면 done) */
export async function startExam(memberId: number, classId: number, assessmentId: number, ip: string | null = null): Promise<StartExamResult> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).input("a", sql.Int, assessmentId)
    .input("ip", sql.NVarChar(45), ipValue(ip))
    .query<{ result: string }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      ${GUARD_SQL(EXAM_KINDS)}
      DECLARE @status NVARCHAR(10);
      SELECT @status = status FROM dbo.submissions WITH (UPDLOCK, HOLDLOCK) WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = @rt;
      IF @status IS NOT NULL AND @status <> N'응시 중' AND @status <> N'미응시'
      BEGIN ROLLBACK TRANSACTION; SELECT N'done' AS result; RETURN; END
      -- 기말고사는 강의 평가를 먼저 (옛 stdView.asp 「기말고사 응시 전 설문조사를 제출 후 …」) — 새로 시작할 때만, 응시 중이면 이어서 본다
      IF (@status IS NULL OR @status = N'미응시') AND @kind = N'기말고사'
         AND ${SURVEY_PENDING_SQL("(SELECT co.survey_id FROM dbo.classes cl JOIN dbo.courses co ON co.course_id = cl.course_id WHERE cl.class_id = @c)", "@eid")}
      BEGIN ROLLBACK TRANSACTION; SELECT N'survey' AS result; RETURN; END
      -- 문항이 없는 시험은 시작하지 않는다 (화면도 막지만 서버에서 한 번 더 — 관리자가 문항을 넣는 중일 수 있다)
      IF (@status IS NULL OR @status = N'미응시')
         AND NOT EXISTS (SELECT 1 FROM dbo.assessment_questions WITH (HOLDLOCK) WHERE assessment_id = @a)
      BEGIN ROLLBACK TRANSACTION; SELECT N'notAllowed' AS result; RETURN; END
      IF @status IS NULL
        INSERT INTO dbo.submissions (assessment_id, enrollment_id, is_retest, status, started_at, is_abnormal_end, submit_ip)
          VALUES (@a, @eid, @rt, N'응시 중', SYSDATETIME(), 0, @ip);
      ELSE IF @status = N'미응시'
        UPDATE dbo.submissions SET status = N'응시 중', started_at = SYSDATETIME(), submit_ip = @ip
          WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = @rt;
      -- 무작위 출제면 이 학습자의 시험지를 뽑는다 (새로 시작할 때만 — 응시 중에 다시 들어오면 같은 시험지)
      IF @status IS NULL OR @status = N'미응시'
      BEGIN
        DECLARE @sid INT = (SELECT submission_id FROM dbo.submissions WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = @rt);
        ${DRAW_PAPER_SQL}
        IF @drawShort = 1 BEGIN ROLLBACK TRANSACTION; SELECT N'notAllowed' AS result; RETURN; END
      END
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "done" || res === "survey" ? res : "notAllowed";
}

/** 주관식 답을 견주는 모양 — 옛 isSameAnswer: 빈칸 · 전각 빈칸 · 탭 · 줄바꿈 · 대소문자 무시 (관리자 evaluation.ts sameAnswerKey 와 같게) */
const ANSWER_KEY = (col: string) =>
  `LOWER(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(ISNULL(${col}, N''), N' ', N''), NCHAR(12288), N''), NCHAR(9), N''), NCHAR(13), N''), NCHAR(10), N''))`;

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
  /** 제출한 접속 IP (DB 054) — null 이면 시작할 때 IP 를 그대로 둔다 */
  ip: string | null = null,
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
    .input("ip", sql.NVarChar(45), ipValue(ip))
    .query<{ result: string; score: number | null; graded: boolean | null; maxScore: number | null; late: boolean | null }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      ${GUARD_SQL(EXAM_KINDS, true)}
      DECLARE @sid INT;
      SELECT @sid = submission_id FROM dbo.submissions WITH (UPDLOCK, HOLDLOCK)
        WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = @rt AND status = N'응시 중';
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
          CASE WHEN m.ok = 1 THEN q.score WHEN w.waits = 1 THEN NULL ELSE 0 END,
          CASE WHEN m.ok = 1 THEN 1 WHEN w.waits = 1 THEN NULL ELSE 0 END
        FROM dbo.assessment_questions q
        LEFT JOIN @ans x ON x.question_id = q.question_id
        CROSS APPLY (SELECT CAST(CASE
            WHEN q.question_type = N'객관식' AND LTRIM(RTRIM(ISNULL(x.answer, N''))) = LTRIM(RTRIM(ISNULL(q.answer, N'')))
                 AND ISNULL(q.answer, N'') <> N'' THEN 1
            WHEN q.question_type <> N'객관식' AND ${ANSWER_KEY("x.answer")} <> N''
                 AND (${ANSWER_KEY("x.answer")} = ${ANSWER_KEY("q.answer")}
                      OR EXISTS (SELECT 1 FROM STRING_SPLIT(q.similar_answers, NCHAR(10)) s WHERE ${ANSWER_KEY("s.value")} = ${ANSWER_KEY("x.answer")})) THEN 1
            ELSE 0 END AS BIT) AS ok) m
        -- 맞지 않은 주관식은 교강사 채점을 기다린다 (퀴즈의 단답형은 바로 0점)
        CROSS APPLY (SELECT CASE WHEN q.question_type = N'서술형' OR (q.question_type = N'단답형' AND @kind <> N'퀴즈') THEN 1 ELSE 0 END AS waits) w
        WHERE q.assessment_id = @a AND ${ON_PAPER("@sid")};

      -- 점수가 빈 문항이 있으면 교강사가 채점할 때까지 「제출 완료」
      DECLARE @wait BIT = CASE WHEN EXISTS (SELECT 1 FROM dbo.submission_answers WHERE submission_id = @sid AND score IS NULL) THEN 1 ELSE 0 END;
      DECLARE @total DECIMAL(9,2) = (SELECT ISNULL(SUM(score), 0) FROM dbo.submission_answers WHERE submission_id = @sid);
      -- 감점 추가 시험(042 retest_grants.is_penalty)은 합계 × 0.85 (소수 둘째 자리) — 문항별 점수는 그대로
      IF @rt = 1 AND EXISTS (SELECT 1 FROM dbo.retest_grants WHERE assessment_id = @a AND enrollment_id = @eid AND is_penalty = 1)
        SET @total = ROUND(@total * 0.85, 2);
      UPDATE dbo.submissions
        SET status = CASE WHEN @wait = 1 THEN N'제출 완료' ELSE N'채점 완료' END,
            submitted_at = SYSDATETIME(),
            score = CASE WHEN @wait = 1 THEN NULL ELSE @total END,
            graded_at = CASE WHEN @wait = 1 THEN NULL ELSE SYSDATETIME() END,
            submit_ip = ISNULL(@ip, submit_ip),
            -- 자동 채점이면 채점 IP = 제출 IP (옛 sc_ip)
            graded_ip = CASE WHEN @wait = 1 THEN NULL ELSE ISNULL(@ip, submit_ip) END,
            -- 시간 · 마감이 지나 저장된 답으로 낸 것은 교강사 화면 「비정상 종료」로 보인다
            is_abnormal_end = CASE WHEN @late = 1 THEN 1 ELSE is_abnormal_end END
        WHERE submission_id = @sid;
      -- 중간 · 기말을 내면 진도율에 출석 한 번으로 들어간다 (옛 사이트 attendUpdate — progressSql.ts)
      IF EXISTS (SELECT 1 FROM dbo.assessments WHERE assessment_id = @a AND kind IN (N'중간고사', N'기말고사'))
      BEGIN
${RECALC_PROGRESS_SQL}
      END
      COMMIT TRANSACTION;
      SELECT N'ok' AS result, CASE WHEN @wait = 1 THEN NULL ELSE CAST(@total AS FLOAT) END AS score,
        CAST(CASE WHEN @wait = 1 THEN 0 ELSE 1 END AS BIT) AS graded,
        (SELECT CAST(max_score AS FLOAT) FROM dbo.assessments WHERE assessment_id = @a) AS maxScore, @late AS late;`);
  const row = r.recordset[0];
  if (row?.result === "ok") return { ok: true, graded: !!row.graded, score: row.score, maxScore: row.maxScore ?? 0, late: !!row.late };
  return { ok: false, reason: row?.result === "notStarted" ? "notStarted" : "notAllowed" };
}

export type SubmitWritingResult = "ok" | "notAllowed" | "graded" | "noTitle";

/** 글로 내는 평가 — 과제는 옛 사이트처럼 파일로만 낸다(submitAssignmentFile) */
export const TEXT_WRITING_KINDS = ["토론", "학습심화활동"] as const;

/** 토론 · 학습심화활동 — 글 제출 (채점 전이면 고쳐 낸다) */
export async function submitWriting(
  memberId: number,
  classId: number,
  assessmentId: number,
  content: string,
  /** 토론 · 학습심화활동 글 제목 (DB 049 — 옛 user_tit, 둘 다 필수) */
  title: string | null = null,
  ip: string | null = null,
): Promise<SubmitWritingResult> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("a", sql.Int, assessmentId)
    .input("content", sql.NVarChar(sql.MAX), content)
    .input("title", sql.NVarChar(200), title)
    .input("ip", sql.NVarChar(45), ipValue(ip))
    .query<{ result: string }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      ${GUARD_SQL(TEXT_WRITING_KINDS)}
      -- 토론 · 학습심화활동은 제목이 있어야 한다 (DB 049 — 옛 disRsIn · schDisRsIn 의 user_tit)
      IF @kind IN (N'토론', N'학습심화활동') AND NULLIF(LTRIM(RTRIM(@title)), N'') IS NULL
      BEGIN ROLLBACK TRANSACTION; SELECT N'noTitle' AS result; RETURN; END
      DECLARE @status NVARCHAR(10);
      SELECT @status = status FROM dbo.submissions WITH (UPDLOCK, HOLDLOCK) WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0;
      IF @status = N'채점 완료'
      BEGIN ROLLBACK TRANSACTION; SELECT N'graded' AS result; RETURN; END
      IF @status IS NULL
        INSERT INTO dbo.submissions (assessment_id, enrollment_id, is_retest, status, started_at, submitted_at, content, title, is_abnormal_end, submit_ip)
          VALUES (@a, @eid, 0, N'제출 완료', SYSDATETIME(), SYSDATETIME(), @content, @title, 0, @ip);
      ELSE
      BEGIN
        -- 다시 내면 지난 글로 잰 모사율은 지운다 (교강사 · 관리자가 다시 검출해야 새 값). 짝 칸(DB 035)은 있을 때만
        UPDATE dbo.submissions SET status = N'제출 완료', submitted_at = SYSDATETIME(), content = @content, title = @title, submit_ip = ISNULL(@ip, submit_ip),
               similarity = NULL, similarity_checked_at = NULL
          WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0;
        IF COL_LENGTH(N'dbo.submissions', N'similarity_pair_id') IS NOT NULL
          EXEC sp_executesql N'UPDATE dbo.submissions SET similarity_pair_id = NULL WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0',
            N'@a INT, @eid INT', @a = @a, @eid = @eid;
      END
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "graded" || res === "noTitle" ? res : "notAllowed";
}

/**
 * 토론 — 내 글 지우기 (옛 user/stdMng/disRsDel.asp: 글 · 댓글 · 응시 기록을 지움). 채점 전 · 기간 안 · 수강 중만.
 * 이의신청이 그 제출을 가리키거나 다른 학습자 댓글이 달렸으면 지우지 않는다 — 남이 쓴 댓글(그 학습자 토론 채점 근거)이
 * 함께 사라지지 않게(새 사이트에서 더함). 내 댓글 · 숨긴 댓글(DB 049)만 있으면 CASCADE 로 함께 지워진다.
 * 잠금 순서: submissions → discussion_comments (댓글 달기와 같게).
 */
export async function deleteDiscussionPost(
  memberId: number,
  classId: number,
  assessmentId: number,
): Promise<"ok" | "notAllowed" | "graded" | "none" | "appealed" | "commented"> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).input("a", sql.Int, assessmentId).query<{ result: string }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      ${GUARD_SQL(["토론"])}
      DECLARE @sid INT, @status NVARCHAR(10);
      SELECT @sid = submission_id, @status = status FROM dbo.submissions WITH (UPDLOCK, HOLDLOCK) WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0;
      IF @sid IS NULL BEGIN ROLLBACK TRANSACTION; SELECT N'none' AS result; RETURN; END
      IF @status = N'채점 완료' BEGIN ROLLBACK TRANSACTION; SELECT N'graded' AS result; RETURN; END
      IF EXISTS (SELECT 1 FROM dbo.appeals WHERE submission_id = @sid) BEGIN ROLLBACK TRANSACTION; SELECT N'appealed' AS result; RETURN; END
      -- 필터 없는 색인으로 찾는다 — 숨김 색인을 쓰면 댓글 지우기(줄 → 숨김 색인)와 잠금 순서가 엇갈릴 수 있다
      IF EXISTS (SELECT 1 FROM dbo.discussion_comments dc WITH (UPDLOCK, HOLDLOCK, INDEX(IX_discussion_comments_fk)) WHERE dc.submission_id = @sid AND dc.member_id <> @m AND dc.deleted_at IS NULL)
      BEGIN ROLLBACK TRANSACTION; SELECT N'commented' AS result; RETURN; END
      DELETE FROM dbo.submissions WHERE submission_id = @sid;
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "graded" || res === "none" || res === "appealed" || res === "commented" ? res : "notAllowed";
}

/**
 * 과제 — 파일 제출 (옛 user/stdMng/hwSub.asp: 파일 하나 · 다시 내면 바꿔 끼움). DB 048.
 * 파일 안에서 읽은 글(text)을 submissions.content 에 넣어 모사 검사(035)가 견준다 — 못 읽으면 NULL(모사 검사에서 빠짐).
 * 파일 이름은 008 의 submissions.file_name 에도 둔다(관리자 · 교강사 채점 창 · 모사 화면이 이 칸을 보여 준다).
 * 다시 내면 앞 파일은 replaced_at 으로 남기고, 지난 글로 잰 모사율은 지운다. 잠금: enrollments → submissions → submission_files.
 */
export async function submitAssignmentFile(
  memberId: number,
  classId: number,
  assessmentId: number,
  file: { fileName: string; contentType: string; data: Buffer },
  text: string | null,
  ip: string,
): Promise<SubmitWritingResult> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("a", sql.Int, assessmentId)
    .input("content", sql.NVarChar(sql.MAX), text)
    .input("fileName", sql.NVarChar(200), file.fileName)
    .input("contentType", sql.NVarChar(100), file.contentType)
    .input("size", sql.Int, file.data.length)
    .input("data", sql.VarBinary(sql.MAX), file.data)
    .input("textRead", sql.Bit, text ? 1 : 0)
    .input("ip", sql.NVarChar(45), ip.slice(0, 45) || null)
    .query<{ result: string }>(`
      SET XACT_ABORT ON;
      BEGIN TRANSACTION;
      ${GUARD_SQL(["과제"])}
      DECLARE @status NVARCHAR(10), @sid INT;
      SELECT @status = status, @sid = submission_id FROM dbo.submissions WITH (UPDLOCK, HOLDLOCK)
        WHERE assessment_id = @a AND enrollment_id = @eid AND is_retest = 0;
      IF @status = N'채점 완료'
      BEGIN ROLLBACK TRANSACTION; SELECT N'graded' AS result; RETURN; END
      IF @sid IS NULL
      BEGIN
        INSERT INTO dbo.submissions (assessment_id, enrollment_id, is_retest, status, started_at, submitted_at, content, file_name, is_abnormal_end, submit_ip)
          VALUES (@a, @eid, 0, N'제출 완료', SYSDATETIME(), SYSDATETIME(), @content, @fileName, 0, @ip);
        SET @sid = SCOPE_IDENTITY();
      END
      ELSE
      BEGIN
        UPDATE dbo.submissions SET status = N'제출 완료', submitted_at = SYSDATETIME(), content = @content, file_name = @fileName, submit_ip = ISNULL(@ip, submit_ip),
               similarity = NULL, similarity_checked_at = NULL
          WHERE submission_id = @sid;
        IF COL_LENGTH(N'dbo.submissions', N'similarity_pair_id') IS NOT NULL
          EXEC sp_executesql N'UPDATE dbo.submissions SET similarity_pair_id = NULL WHERE submission_id = @sid', N'@sid INT', @sid = @sid;
      END
      UPDATE dbo.submission_files SET replaced_at = SYSDATETIME() WHERE submission_id = @sid AND replaced_at IS NULL;
      INSERT INTO dbo.submission_files (submission_id, file_name, content_type, file_size, data, text_read, upload_ip)
        VALUES (@sid, @fileName, @contentType, @size, @data, @textRead, @ip);
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "graded" ? res : "notAllowed";
}

/** 과제 파일 내려받기 — 자기 제출 파일(지금 것)만 */
export async function readMySubmissionFile(memberId: number, fileId: number) {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("f", sql.Int, fileId).query<{ fileName: string; data: Buffer }>(`
    SELECT sf.file_name AS fileName, sf.data
    FROM dbo.submission_files sf
    JOIN dbo.submissions sb ON sb.submission_id = sf.submission_id
    JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id AND e.member_id = @m
    WHERE sf.file_id = @f AND sf.replaced_at IS NULL`);
  return r.recordset[0] ?? null;
}

/** 과제 안내 파일 내려받기 — 그 차수를 수강(수강 취소 빼고)하는 회원만, 지운 파일은 안 됨 */
export async function readAssessmentGuideFile(memberId: number, fileId: number) {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("f", sql.Int, fileId).query<{ fileName: string; data: Buffer }>(`
    SELECT af.file_name AS fileName, af.data
    FROM dbo.assessment_files af
    JOIN dbo.assessments a ON a.assessment_id = af.assessment_id
    WHERE af.file_id = @f AND af.deleted_at IS NULL
      AND EXISTS (SELECT 1 FROM dbo.enrollments e WHERE e.class_id = a.class_id AND e.member_id = @m AND e.status <> N'수강 취소')`);
  return r.recordset[0] ?? null;
}

