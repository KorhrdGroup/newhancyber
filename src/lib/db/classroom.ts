import "server-only";
import { ATTEND_ABSENT, ATTEND_APPLY, ATTEND_DONE, ATTEND_TOTAL } from "./attendSql";
import { COURSE_GRADING_APPLY, GRADING_APPLY } from "../gradingCriteria";
import { getPool, sql } from "./client";

/**
 * 나의 강의실 (읽기) — 그 회원의 수강(dbo.enrollments)과 차수 · 학기 · 과목 · 교강사 · 콘텐츠 차시 · 평가 · 제출 · 성적 기준.
 * 수강 · 평가 · 채점은 LMS 관리자 · 교강사 사이트가 만든다 (수강 대기 → 수강 중 → 수료 / 미수료).
 * 강의실 열쇠는 차수 번호(class_id) — 회원 · 차수당 수강은 한 줄(UQ_enrollments_class_member)이라 그 회원 안에서 하나로 정해진다.
 * 「수강 취소」 수강은 보이지 않는다. 모든 조회는 member_id 로 거른다 (다른 회원 차수 번호를 넣어도 빈 결과).
 * 날짜는 한국 날짜 「2026.12.10」, 시각은 「2026.12.10 09:00」(UTC 로 저장된 칸은 +9시간).
 */

const DOT = (col: string) => `REPLACE(CONVERT(CHAR(10), ${col}, 23), '-', '.')`;
const DOT_TIME = (col: string) => `REPLACE(CONVERT(VARCHAR(16), DATEADD(HOUR, 9, ${col}), 120), '-', '.')`;
/** 오늘 (한국 날짜) */
const KST_TODAY = "CAST(DATEADD(HOUR, 9, SYSUTCDATETIME()) AS DATE)";

/**
 * 강의실에 들어갈 수 있는지 볼 칸 (옛 stdList.asp goStd · stdView.asp · stdPraView.asp) — e = enrollments, cl = classes, s = semesters,
 * dv = 배정된 반(class_divisions, 지운 반은 빼고 붙인 것). 판단은 src/lib/roomGate.ts.
 *   hasDivision     반이 배정됐나 (옛 STD_MAS.cls_div_idx)
 *   preDocsComplete 실습 사전 서류 1 · 2차 묶음이 모두 「완료」인가 (옛 pra_f_stat · pra_s_stat = 080004 — 교강사 · 관리자가 서류를 다 「완료」로 하면 됨)
 *   inStudyPeriod   오늘이 학기 수강 기간(study_start ~ study_end) 안인가 · studyEnded 수강 기간이 지났나
 *   inReview        오늘이 복습 기간(review_start ~ review_end) 안인가 — 빈 쪽은 보지 않음(옛 dateBetweenChk 는 빈 날짜면 통과)
 *   retestOpen      아직 마감 전인 추가 시험이 부여돼 있나 (옛 stdFinView.asp — 수강 기간이 끝나도 추가 시험은 응시)
 */
const GATE_COLS = `CAST(CASE WHEN dv.division_id IS NULL THEN 0 ELSE 1 END AS BIT) AS hasDivision,
      CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.practicum_records pg WHERE pg.enrollment_id = e.enrollment_id
                               AND pg.pre1_status = N'완료' AND pg.pre2_status = N'완료') THEN 1 ELSE 0 END AS BIT) AS preDocsComplete,
      CAST(CASE WHEN ${KST_TODAY} BETWEEN s.study_start AND s.study_end THEN 1 ELSE 0 END AS BIT) AS inStudyPeriod,
      CAST(CASE WHEN ${KST_TODAY} > s.study_end THEN 1 ELSE 0 END AS BIT) AS studyEnded,
      CAST(CASE WHEN (cl.review_start IS NULL OR ${KST_TODAY} >= cl.review_start) AND (cl.review_end IS NULL OR ${KST_TODAY} <= cl.review_end)
                THEN 1 ELSE 0 END AS BIT) AS inReview,
      CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.retest_grants rg WHERE rg.enrollment_id = e.enrollment_id AND rg.close_at >= SYSUTCDATETIME())
                THEN 1 ELSE 0 END AS BIT) AS retestOpen`;

/** 강의실 들어가기 판단에 쓰는 수강 칸 (readEnrollments · readRoomGate) */
export interface RoomGateRow {
  status: string;
  isPractice: boolean;
  hasDivision: boolean;
  preDocsComplete: boolean;
  inStudyPeriod: boolean;
  studyEnded: boolean;
  inReview: boolean;
  retestOpen: boolean;
}

/** 그 회원 · 그 차수 수강의 들어가기 칸 — 수강이 없으면(수강 취소 포함) null */
export async function readRoomGate(memberId: number, classId: number): Promise<RoomGateRow | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).query<RoomGateRow>(`
    SELECT e.status, co.is_practice AS isPractice, ${GATE_COLS}
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters s ON s.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    LEFT JOIN dbo.class_divisions dv ON dv.division_id = e.division_id AND dv.is_deleted = 0
    WHERE e.member_id = @m AND e.class_id = @c AND e.status <> N'수강 취소'`);
  return r.recordset[0] ?? null;
}


/** 반영 비율 · 수료 기준 칸 (GRADING_APPLY 의 gw) */
const GRADING_COLS = `CAST(gw.w_attend AS INT) AS wAttend, CAST(gw.w_mid AS INT) AS wMid, CAST(gw.w_final AS INT) AS wFinal, CAST(gw.w_homework AS INT) AS wHomework,
      CAST(gw.w_quiz AS INT) AS wQuiz, CAST(gw.w_discussion AS INT) AS wDiscussion, CAST(gw.w_activity AS INT) AS wActivity,
      CAST(gw.w_offline AS INT) AS wOffline, CAST(gw.w_site AS INT) AS wSite, CAST(gw.w_journal AS INT) AS wJournal, CAST(gw.w_eval AS INT) AS wEval,
      CAST(gw.cert_attend AS INT) AS certAttend, CAST(gw.cert_score AS INT) AS certScore`;
export interface EnrollmentRow extends RoomGateRow {
  classId: number;
  enrollmentId: number;
  status: string;
  semesterId: number;
  semester: string;
  courseName: string;
  courseNo: string;
  classNo: number;
  credit: number;
  isPractice: boolean;
  category: string | null;
  teacherName: string | null;
  studyStart: string;
  studyEnd: string;
  /** YYYY-MM-DD (계산용) */
  studyStartYmd: string;
  studyEndYmd: string;
  reviewStart: string | null;
  reviewEnd: string | null;
  creditApplyDate: string | null;
  degreeApplyDate: string | null;
  progress: number;
  attendCount: number;
  absentCount: number;
  totalSessions: number;
  totalScore: number | null;
  grade: string | null;
  midScore: number | null;
  finalScore: number | null;
  homeworkScore: number | null;
  quizScore: number | null;
  discussionScore: number | null;
  activityScore: number | null;
  wAttend: number | null;
  wMid: number | null;
  wFinal: number | null;
  wHomework: number | null;
  wQuiz: number | null;
  wDiscussion: number | null;
  wActivity: number | null;
  /** 실습 반영 비율 · 수료 기준 (DB 047 — 수강의 성적 기준, 옛 STD_SC) */
  wOffline: number | null;
  wSite: number | null;
  wJournal: number | null;
  wEval: number | null;
  certAttend: number | null;
  certScore: number | null;
  /** 실습 점수 원점수 (practicum_records — 실습 과목만, 확정 전 성적 보기) */
  offlineScore: number | null;
  siteScore: number | null;
  journalScore: number | null;
  evalScore: number | null;
  /** 실습 강의실 카드 (옛 stdPraView.asp) — 과목 실습 구분(사회복지 · 평생교육) · 평가회 출석 · 출석 날짜 · 실습일지 상태 */
  practiceType: string | null;
  otAttended: boolean | null;
  midAttended: boolean | null;
  finalAttended: boolean | null;
  otDate: string | null;
  midDate: string | null;
  finalDate: string | null;
  journalStatus: string | null;
  contentId: number | null;
  /** 관리자 「성적 보고」에서 확정했는지 (conf_grades.confirmed_at) — 성적증명서는 확정된 것만 */
  gradeConfirmed: boolean;
  /** 실습 사전 서류를 다 냈는지 — 1 · 2차 묶음마다 「완료」거나 그 묶음 체크가 모두 켜짐(팝업 n/5 와 같은 기준, 실습 과목이 아니면 0) */
  practiceDocsDone: boolean;
  /** 실습 차수 일정 (DB 036, 관리자 차수 관리에서 넣음 — 일시는 한국 시각 그대로 「YYYY.MM.DD HH:mm」), 비면 null */
  practiceOtAt: string | null;
  practiceMidEvalAt: string | null;
  practiceFinalEvalAt: string | null;
  practiceJournalStart: string | null;
  practiceJournalEnd: string | null;
  practicePeriodStart: string | null;
  practicePeriodEnd: string | null;
}

/** 한국 시각 그대로 저장한 일시(DB 036 실습 일정) — 「YYYY.MM.DD HH:mm」 */
const DOT_KST = (col: string) => `REPLACE(CONVERT(VARCHAR(16), ${col}, 120), '-', '.')`;

/** 그 회원의 수강 (classId 를 주면 그 차수 하나) — 최근 학기부터 */
export async function readEnrollments(memberId: number, classId: number | null = null): Promise<EnrollmentRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).query<EnrollmentRow>(`
    SELECT cl.class_id AS classId, e.enrollment_id AS enrollmentId, e.status, s.semester_id AS semesterId, s.name AS semester,
      co.name AS courseName, co.course_no AS courseNo, CAST(cl.class_no AS INT) AS classNo, CAST(co.credit AS INT) AS credit,
      co.is_practice AS isPractice, cc.name AS category, t.name AS teacherName,
      ${DOT("s.study_start")} AS studyStart, ${DOT("s.study_end")} AS studyEnd, CONVERT(CHAR(10), s.study_start, 23) AS studyStartYmd,
      CONVERT(CHAR(10), s.study_end, 23) AS studyEndYmd, ${DOT("cl.review_start")} AS reviewStart, ${DOT("cl.review_end")} AS reviewEnd, ${DOT("s.credit_apply_date")} AS creditApplyDate, ${DOT("s.degree_apply_date")} AS degreeApplyDate,
      -- 출석 · 결석 · 전체 차시는 옛 사이트 계산(attendSql.ts — 교강사 · 관리자 화면과 같은 값)
      CAST(e.progress AS FLOAT) AS progress, CAST(${ATTEND_DONE} AS INT) AS attendCount, CAST(${ATTEND_ABSENT} AS INT) AS absentCount,
      CAST(${ATTEND_TOTAL} AS INT) AS totalSessions,
      CAST(e.total_score AS FLOAT) AS totalScore, e.grade,
      CAST(e.mid_score AS FLOAT) AS midScore, CAST(e.final_score AS FLOAT) AS finalScore, CAST(e.homework_score AS FLOAT) AS homeworkScore,
      CAST(e.quiz_score AS FLOAT) AS quizScore, CAST(e.discussion_score AS FLOAT) AS discussionScore, CAST(e.activity_score AS FLOAT) AS activityScore,
      ${GRADING_COLS},
      CAST(prs.offline_attend_score AS FLOAT) AS offlineScore, CAST(prs.site_score AS FLOAT) AS siteScore,
      CAST(prs.journal_score AS FLOAT) AS journalScore, CAST(prs.eval_score AS FLOAT) AS evalScore,
      co.practice_type AS practiceType, prs.ot_attended AS otAttended, prs.mid_meeting_attended AS midAttended,
      prs.final_meeting_attended AS finalAttended, ${DOT("prs.ot_date")} AS otDate, ${DOT("prs.mid_meeting_date")} AS midDate,
      ${DOT("prs.final_meeting_date")} AS finalDate, prs.journal_status AS journalStatus,
      co.content_id AS contentId,
      CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.conf_grades cg WHERE cg.enrollment_id = e.enrollment_id AND cg.confirmed_at IS NOT NULL)
                THEN 1 ELSE 0 END AS BIT) AS gradeConfirmed,
      CAST(CASE WHEN co.is_practice = 1 AND EXISTS (
                  SELECT 1 FROM dbo.practicum_records pr WHERE pr.enrollment_id = e.enrollment_id
                    AND (pr.pre1_status = N'완료' OR (pr.doc_transcript = 1 AND pr.doc_privacy = 1 AND pr.doc_profile = 1))
                    AND (pr.pre2_status = N'완료' OR (pr.doc_schedule = 1 AND pr.doc_agency = 1)))
                THEN 1 ELSE 0 END AS BIT) AS practiceDocsDone,
      ${DOT_KST("cl.practice_ot_at")} AS practiceOtAt, ${DOT_KST("cl.practice_mid_eval_at")} AS practiceMidEvalAt,
      ${DOT_KST("cl.practice_final_eval_at")} AS practiceFinalEvalAt,
      ${DOT("cl.practice_journal_start")} AS practiceJournalStart, ${DOT("cl.practice_journal_end")} AS practiceJournalEnd,
      ${DOT("cl.practice_period_start")} AS practicePeriodStart, ${DOT("cl.practice_period_end")} AS practicePeriodEnd,
      ${GATE_COLS}
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters s ON s.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    LEFT JOIN dbo.course_categories cc ON cc.category_id = co.category_id
    -- 교강사 = 내가 배정된 반의 교강사 (DB 046 — 옛 CLS_DIV.tea_idx), 미배정이면 대표 교강사
    LEFT JOIN dbo.class_divisions dv ON dv.division_id = e.division_id AND dv.is_deleted = 0
    LEFT JOIN dbo.teachers t ON t.teacher_id = CASE WHEN dv.division_id IS NOT NULL THEN dv.teacher_id ELSE cl.teacher_id END
    ${GRADING_APPLY("e.enrollment_id", "cl.course_id", "co.is_practice")}
    OUTER APPLY (SELECT p.offline_attend_score, p.site_score, p.journal_score, p.eval_score, p.ot_attended, p.mid_meeting_attended,
                        p.final_meeting_attended, p.ot_date, p.mid_meeting_date, p.final_meeting_date, p.journal_status
                   FROM dbo.practicum_records p WHERE p.enrollment_id = e.enrollment_id AND co.is_practice = 1) prs
    ${ATTEND_APPLY}
    WHERE e.member_id = @m AND e.status <> N'수강 취소' AND (@c IS NULL OR cl.class_id = @c)
    ORDER BY s.study_start DESC, co.name, cl.class_no`);
  return r.recordset;
}

export interface LessonRow {
  lessonId: number;
  weekNo: number;
  lessonNo: number;
  title: string;
}

/** 과목 콘텐츠의 차시 (주차 · 차시 순) */
export async function readLessons(contentId: number): Promise<LessonRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("ct", sql.Int, contentId).query<LessonRow>(`
    SELECT lesson_id AS lessonId, CAST(week_no AS INT) AS weekNo, CAST(lesson_no AS INT) AS lessonNo, title
    FROM dbo.content_lessons WHERE content_id = @ct
    ORDER BY week_no, sort_order, lesson_no, lesson_id`);
  return r.recordset;
}

export interface AssessmentRow {
  assessmentId: number;
  kind: string;
  roundNo: number;
  title: string;
  maxScore: number;
  openAt: string | null;
  closeAt: string | null;
  /** 지금 기준 — before · open · closed (기간이 비면 open) */
  phase: "before" | "open" | "closed";
  /** 본 응시 제출 상태 (없으면 null = 미응시) */
  submissionStatus: string | null;
  score: number | null;
  /** 추가 시험이 부여된 시험 (DB 042) — 기간 · 제출은 추가 시험 것 */
  isRetest: boolean;
  /** 응시일 · 채점일 (한국 날짜 「YYYY.MM.DD」, 없으면 null) — 옛 gradeResult.asp 의 sdate · sc_date */
  takenOn: string | null;
  gradedOn: string | null;
}

/**
 * 그 차수의 평가와 이 수강의 제출 — 추가 시험이 부여됐으면(retest_grants, DB 042) 추가 시험 기간 · 추가 시험 응시(없으면 미응시),
 * 아니면 본 응시 (교강사 · 관리자 점수 계산과 같게 — 부여되면 첫 응시는 세지 않는다)
 */
export async function readAssessments(classId: number, enrollmentId: number): Promise<AssessmentRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("c", sql.Int, classId).input("e", sql.Int, enrollmentId).query<AssessmentRow>(`
    SELECT a.assessment_id AS assessmentId, a.kind, CAST(a.round_no AS INT) AS roundNo, a.title, CAST(a.max_score AS FLOAT) AS maxScore,
      ${DOT_TIME("p.open_at")} AS openAt, ${DOT_TIME("p.close_at")} AS closeAt,
      CASE WHEN p.open_at IS NOT NULL AND SYSDATETIME() < p.open_at THEN 'before'
           WHEN p.close_at IS NOT NULL AND SYSDATETIME() > p.close_at THEN 'closed' ELSE 'open' END AS phase,
      sb.status AS submissionStatus, CAST(CASE WHEN sb.status = N'채점 완료' THEN sb.score END AS FLOAT) AS score,
      CAST(CASE WHEN g.grant_id IS NULL THEN 0 ELSE 1 END AS BIT) AS isRetest,
      ${DOT("DATEADD(HOUR, 9, ISNULL(sb.started_at, sb.submitted_at))")} AS takenOn,
      ${DOT("CASE WHEN sb.status = N'채점 완료' THEN DATEADD(HOUR, 9, sb.graded_at) END")} AS gradedOn
    FROM dbo.assessments a
    LEFT JOIN dbo.retest_grants g ON g.assessment_id = a.assessment_id AND g.enrollment_id = @e
                                 AND a.kind IN (N'중간고사', N'기말고사', N'퀴즈')
    CROSS APPLY (SELECT CASE WHEN g.grant_id IS NULL THEN a.open_at ELSE g.open_at END AS open_at,
                        CASE WHEN g.grant_id IS NULL THEN a.close_at ELSE g.close_at END AS close_at) p
    OUTER APPLY (SELECT TOP 1 x.status, x.score, x.started_at, x.submitted_at, x.graded_at FROM dbo.submissions x
                 WHERE x.assessment_id = a.assessment_id AND x.enrollment_id = @e
                   AND (g.grant_id IS NULL OR x.is_retest = 1)
                 ORDER BY x.is_retest DESC) sb
    WHERE a.class_id = @c
    ORDER BY CASE a.kind WHEN N'중간고사' THEN 1 WHEN N'기말고사' THEN 2 WHEN N'과제' THEN 3 WHEN N'퀴즈' THEN 4
                         WHEN N'토론' THEN 5 ELSE 6 END, a.round_no`);
  return r.recordset;
}

/**
 * 학습자 평균 진도 (옛 gradeResult.asp avg_prog) — 그 차수의 반(지운 반 빼고)에 배정된 수강 가운데 수강 중 · 미수료 · 수료의
 * 진도율 평균, 소수 한 자리. 수강이 없으면 null. 이름 · 번호는 내보내지 않는다(평균 숫자만).
 */
export async function readClassAvgProgress(classId: number): Promise<number | null> {
  const pool = await getPool();
  const r = await pool.request().input("c", sql.Int, classId).query<{ avg: number | null }>(`
    SELECT CAST(ROUND(AVG(CAST(e.progress AS FLOAT)), 1) AS FLOAT) AS avg
    FROM dbo.enrollments e
    JOIN dbo.class_divisions dv ON dv.division_id = e.division_id AND dv.class_id = @c AND dv.is_deleted = 0
    WHERE e.class_id = @c AND e.status IN (N'수강 중', N'미수료', N'수료')`);
  return r.recordset[0]?.avg ?? null;
}

export interface SyllabusRow {
  classId: number;
  courseName: string;
  credit: number;
  isPractice: boolean;
  category: string | null;
  semester: string;
  classNo: number;
  studyStart: string;
  studyEnd: string;
  studyStartYmd: string;
  /** 사용 중인 차수 · 학기 · 과목인지 — 아니면 화면에 안내 (관리자 · 교강사가 만들면서 미리 봄) */
  isOpen: boolean;
  intro: string | null;
  goal: string | null;
  /** 편집기 글 (DB 062) — 예전에 글자로 쓴 과목은 NULL */
  introHtml: string | null;
  goalHtml: string | null;
  bachelorMajors: string | null;
  associateMajors: string | null;
  appealStart: string | null;
  appealEnd: string | null;
  practiceType: string | null;
  practiceOtAt: string | null;
  practiceMidEvalAt: string | null;
  practiceFinalEvalAt: string | null;
  practiceJournalStart: string | null;
  practiceJournalEnd: string | null;
  practicePeriodStart: string | null;
  practicePeriodEnd: string | null;
  teacherName: string | null;
  teacherIntro: string | null;
  /** 교강사 사진 바뀐 때 — 사진이 없으면 null (DB 036) */
  teacherPhotoVersion: string | null;
  contentId: number | null;
  wAttend: number | null;
  wMid: number | null;
  wFinal: number | null;
  wHomework: number | null;
  wQuiz: number | null;
  wDiscussion: number | null;
  wActivity: number | null;
  /** 실습 반영 비율 · 수료 기준 (DB 047 — 수강의 성적 기준, 옛 STD_SC) */
  wOffline: number | null;
  wSite: number | null;
  wJournal: number | null;
  wEval: number | null;
  certAttend: number | null;
  certScore: number | null;
}

/**
 * 강의계획서 교강사 사진 (DB 036) — 차수 번호로만 찾는다(교강사 번호를 주소에 두지 않음).
 * 사용 중인 교강사만 — 차수는 강의계획서처럼 사용 여부를 따지지 않는다.
 */
export async function readSyllabusPhoto(classId: number): Promise<{ data: Buffer; type: string } | null> {
  const pool = await getPool();
  const r = await pool.request().input("c", sql.Int, classId).query<{ data: Buffer; type: string }>(`
    SELECT t.photo AS data, t.photo_type AS type
    FROM dbo.classes cl
    JOIN dbo.courses co ON co.course_id = cl.course_id
    JOIN dbo.teachers t ON t.teacher_id = COALESCE(cl.teacher_id, co.teacher_id)
    WHERE cl.class_id = @c AND t.is_active = 1 AND t.photo IS NOT NULL`);
  return r.recordset[0] ?? null;
}

export interface SyllabusPeriodRow {
  kind: string;
  roundNo: number;
  openAt: string | null;
  closeAt: string | null;
}

/**
 * 강의계획서 — 과목 소개 · 목표(courses.intro · goal, LMS 과목 관리) · 성적 기준(과목 course_grading — DB 047) · 평가 기간(assessments) ·
 * 주차별 차시(CDMS 콘텐츠) · 교강사(teachers). 과목 안내라 회원 정보는 없다.
 * 옛 inc/study_plan.asp 처럼 미사용 차수도 열린다 — 관리자 · 교강사 차수 목록의 「미리보기」가 이 화면이다.
 */
export async function readSyllabus(classId: number): Promise<{ head: SyllabusRow; periods: SyllabusPeriodRow[]; lessons: LessonRow[] } | null> {
  const pool = await getPool();
  const req = () => pool.request().input("c", sql.Int, classId);
  const [head, periods] = await Promise.all([
    req().query<SyllabusRow>(`
      SELECT cl.class_id AS classId, co.name AS courseName, CAST(co.credit AS INT) AS credit, co.is_practice AS isPractice, cc.name AS category,
        s.name AS semester, CAST(cl.class_no AS INT) AS classNo, ${DOT("s.study_start")} AS studyStart, ${DOT("s.study_end")} AS studyEnd,
        CONVERT(CHAR(10), s.study_start, 23) AS studyStartYmd,
        CAST(CASE WHEN cl.is_active = 1 AND s.is_active = 1 AND co.is_active = 1 THEN 1 ELSE 0 END AS BIT) AS isOpen,
        co.intro, co.goal, co.intro_html AS introHtml, co.goal_html AS goalHtml,
        co.bachelor_majors AS bachelorMajors, co.associate_majors AS associateMajors,
        ${DOT("s.appeal_start")} AS appealStart, ${DOT("s.appeal_end")} AS appealEnd, co.practice_type AS practiceType,
        ${DOT_KST("cl.practice_ot_at")} AS practiceOtAt, ${DOT_KST("cl.practice_mid_eval_at")} AS practiceMidEvalAt,
        ${DOT_KST("cl.practice_final_eval_at")} AS practiceFinalEvalAt,
        ${DOT("cl.practice_journal_start")} AS practiceJournalStart, ${DOT("cl.practice_journal_end")} AS practiceJournalEnd,
        ${DOT("cl.practice_period_start")} AS practicePeriodStart, ${DOT("cl.practice_period_end")} AS practicePeriodEnd,
        t.name AS teacherName, t.intro AS teacherIntro, co.content_id AS contentId,
        CASE WHEN t.photo IS NULL OR t.is_active = 0 THEN NULL ELSE CONVERT(VARCHAR(20), ISNULL(t.updated_at, t.created_at), 126) END AS teacherPhotoVersion,
        ${GRADING_COLS}
      FROM dbo.classes cl
      JOIN dbo.semesters s ON s.semester_id = cl.semester_id
      JOIN dbo.courses co ON co.course_id = cl.course_id
      LEFT JOIN dbo.course_categories cc ON cc.category_id = co.category_id
      LEFT JOIN dbo.teachers t ON t.teacher_id = COALESCE(cl.teacher_id, co.teacher_id)
      ${COURSE_GRADING_APPLY("cl.course_id", "co.is_practice")}
      WHERE cl.class_id = @c`),
    req().query<SyllabusPeriodRow>(`
      SELECT a.kind, CAST(a.round_no AS INT) AS roundNo, ${DOT_TIME("a.open_at")} AS openAt, ${DOT_TIME("a.close_at")} AS closeAt
      FROM dbo.assessments a WHERE a.class_id = @c
      ORDER BY CASE a.kind WHEN N'중간고사' THEN 1 WHEN N'기말고사' THEN 2 WHEN N'과제' THEN 3 WHEN N'퀴즈' THEN 4 WHEN N'토론' THEN 5 ELSE 6 END, a.round_no`),
  ]);
  const h = head.recordset[0];
  if (!h) return null;
  return { head: h, periods: periods.recordset, lessons: h.contentId ? await readLessons(h.contentId) : [] };
}

export interface ConfirmedGradeRow {
  kind: string;
  attend: number | null;
  mid: number | null;
  final: number | null;
  homework: number | null;
  quiz: number | null;
  discussion: number | null;
  activity: number | null;
  offline: number | null;
  site: number | null;
  journal: number | null;
  evalScore: number | null;
}

/**
 * LMS 성적 보고에서 확정한 항목별 반영 점수 (conf_grades, 확정된 것만). 반영 점수 = 원점수 × 반영 비율 / 100,
 * 출석 = 진도율 × 출석 비율 / 100 (newhancyber-lms src/lib/gradeReport.ts reflectTheory). 없으면 null.
 */
export async function readConfirmedGrade(enrollmentId: number): Promise<ConfirmedGradeRow | null> {
  const pool = await getPool();
  const r = await pool.request().input("e", sql.Int, enrollmentId).query<ConfirmedGradeRow>(`
    SELECT kind, CAST(attend_score AS FLOAT) AS attend, CAST(mid_score AS FLOAT) AS mid, CAST(final_score AS FLOAT) AS final,
      CAST(homework_score AS FLOAT) AS homework, CAST(quiz_score AS FLOAT) AS quiz, CAST(discussion_score AS FLOAT) AS discussion,
      CAST(activity_score AS FLOAT) AS activity, CAST(offline_score AS FLOAT) AS offline, CAST(site_score AS FLOAT) AS site,
      CAST(journal_score AS FLOAT) AS journal, CAST(eval_score AS FLOAT) AS evalScore
    FROM dbo.conf_grades WHERE enrollment_id = @e AND confirmed_at IS NOT NULL`);
  return r.recordset[0] ?? null;
}

// ── 과목 참고 자료 (DB 057, 옛 LECT.up_ref_nm) ──────────────

/** 강의실 「참고자료」 — 그 차수 과목의 지금 참고 자료 번호 (없으면 null). 보조 교재는 옛 사이트처럼 학습자에게 주지 않는다 */
export async function readReferenceFileId(classId: number): Promise<number | null> {
  const pool = await getPool();
  const r = await pool.request().input("c", sql.Int, classId).query<{ fileId: number }>(`
    SELECT f.file_id AS fileId
    FROM dbo.course_files f JOIN dbo.classes cl ON cl.course_id = f.course_id
    WHERE cl.class_id = @c AND f.kind = N'참고 자료' AND f.deleted_at IS NULL`);
  return r.recordset[0]?.fileId ?? null;
}

/** 참고 자료 내려받기 — 그 과목을 수강(수강 취소 빼고)하는 회원만, 지운 파일 · 보조 교재는 안 됨 */
export async function readReferenceFile(memberId: number, fileId: number): Promise<{ fileName: string; data: Buffer } | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("f", sql.Int, fileId).query<{ fileName: string; data: Buffer }>(`
    SELECT f.file_name AS fileName, f.data
    FROM dbo.course_files f
    WHERE f.file_id = @f AND f.kind = N'참고 자료' AND f.deleted_at IS NULL
      AND EXISTS (
        SELECT 1 FROM dbo.enrollments e JOIN dbo.classes cl ON cl.class_id = e.class_id
        WHERE cl.course_id = f.course_id AND e.member_id = @m AND e.status <> N'수강 취소')`);
  return r.recordset[0] ?? null;
}
