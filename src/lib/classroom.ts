import "server-only";
import { notFound, redirect } from "next/navigation";
import {
  getAssessments,
  getAttendance,
  getCourse,
  getFinishedCourses,
  getLessons,
  getOngoingCourses,
  type Assessment,
  type AssessmentType,
  type AttendanceMark,
  type Course,
  type GradeItem,
  type Lesson,
  type Syllabus,
} from "@/components/my-classroom/classroomData";
import { finalizeExpiredExams, readLearnerAssessment, type LearnerAssessment } from "./db/assessments";
import {
  readAssessments,
  readClassAvgProgress,
  readConfirmedGrade,
  readEnrollments,
  readReferenceFileId,
  readSyllabus,
  type AssessmentRow,
  type ConfirmedGradeRow,
  type EnrollmentRow,
} from "./db/classroom";
import { readLessonSummaries } from "./db/lessons";
import { readAppealWindow, readExamResultHead, readExamResultQuestions, RESULT_KINDS, type AppealWindow, type ExamResultHead, type ExamResultQuestion } from "./db/examResult";
import { readCourseSurvey, readMySurveyAnswers, surveyGatesGrade, type CourseSurvey, type MySurveyAnswer } from "./db/surveys";
import { isDbConfigured } from "./db/client";
import { getCurrentMember, isAdminViewing } from "./memberAuth";
import { weekEnded } from "./weeks";
import { appealRange } from "./annualSchedule";
import { reviewBlocked, studyBlocked } from "./roomGate";

/**
 * 나의 강의실 화면 데이터 — 로그인한 회원의 수강(Azure DB)을 화면 모양(classroomData.ts 의 타입)으로. DB 설정이 없으면 샘플.
 * 진행 중 = 수강 대기 · 수강 중, 종료 = 수료 · 미수료 (LMS · 교강사 사이트의 수강 상태).
 * DB 에 없는 것은 지어내지 않는다:
 *   - 차시 상태 · 학습 시간은 학습 기록(lesson_progress — CDMS → LMS → 홈페이지 학습창)으로 (src/lib/db/lessons.ts)
 *   - 주차별 출석 표가 없어 출석은 합계(출석 n회 · 결석 n회)로
 */

export interface AttendSummary {
  attend: number;
  absent: number;
  total: number;
}

export interface CourseRoomData {
  course: Course;
  lessons: Lesson[];
  /** 샘플만 — 주차별 출석 */
  attendance: AttendanceMark[] | null;
  /** DB — 출석 합계 */
  attendSummary: AttendSummary | null;
  assessments: Assessment[];
  /** 과목 참고 자료 파일 번호 (DB 057) — 없으면 null */
  referenceFileId: number | null;
}

const KIND_TYPE: Record<string, AssessmentType> = {
  중간고사: "midterm",
  기말고사: "final",
  과제: "assignment",
  퀴즈: "quiz",
  토론: "discussion",
  학습심화활동: "activity",
};


/** 성적 항목 — 성적 기준(수강의 enrollment_grading, DB 047)의 비율이 있고 점수가 있는 것만 */
function gradeItems(e: EnrollmentRow): GradeItem[] {
  const pairs: [string, number | null, number | null][] = [
    ["중간고사", e.wMid, e.midScore],
    ["기말고사", e.wFinal, e.finalScore],
    ["과제", e.wHomework, e.homeworkScore],
    ["퀴즈", e.wQuiz, e.quizScore],
    ["토론", e.wDiscussion, e.discussionScore],
    ["학습심화활동", e.wActivity, e.activityScore],
  ];
  return pairs
    .filter(([, w, s]) => (w ?? 0) > 0 && s !== null)
    .map(([label, w, s]) => ({ label, weight: w ?? 0, score: Math.round((s ?? 0) * 10) / 10 }));
}

/** 실습 일정 — 관리자가 넣은 칸만 (DB 036) */
function practiceSchedule(
  e: Pick<
    EnrollmentRow,
    "practiceOtAt" | "practiceMidEvalAt" | "practiceFinalEvalAt" | "practiceJournalStart" | "practiceJournalEnd" | "practicePeriodStart" | "practicePeriodEnd"
  >,
): { label: string; value: string }[] {
  const range = (a: string | null, b: string | null) => (a && b ? `${a} ~ ${b}` : null);
  const rows: [string, string | null][] = [
    ["OT", e.practiceOtAt],
    ["중간 평가회", e.practiceMidEvalAt],
    ["최종 평가회", e.practiceFinalEvalAt],
    ["실습일지 제출", range(e.practiceJournalStart, e.practiceJournalEnd)],
    ["실습 인정 기간", range(e.practicePeriodStart, e.practicePeriodEnd)],
  ];
  return rows.filter((r): r is [string, string] => r[1] !== null).map(([label, value]) => ({ label, value }));
}

/** 실습 강의실 카드 (옛 stdPraView.asp) — 출석은 출석 표시 또는 출석 날짜(옛 pra_*_date)가 있으면 */
function practiceRoom(e: EnrollmentRow): Course["practice"] {
  const meeting = (attended: boolean | null, date: string | null, at: string | null) => ({
    attended: attended === true || date !== null,
    date: date ?? undefined,
    at: at ?? undefined,
  });
  return {
    social: e.practiceType === "사회복지",
    ot: meeting(e.otAttended, e.otDate, e.practiceOtAt),
    mid: meeting(e.midAttended, e.midDate, e.practiceMidEvalAt),
    final: meeting(e.finalAttended, e.finalDate, e.practiceFinalEvalAt),
    siteScore: e.siteScore,
    evalScore: e.evalScore,
    journalDone: e.journalStatus === "완료",
    journalScore: e.journalScore,
    journalStatus: e.journalStatus,
    homeworkWeight: e.wHomework ?? 0,
  };
}

function toCourse(e: EnrollmentRow): Course {
  const finished = e.status === "수료" || e.status === "미수료";
  return {
    id: String(e.classId),
    term: e.semester,
    title: e.courseName,
    classNo: `${e.classNo}반`,
    // 화면 배지 — DB 에는 전공구분 칸이 없어 실습 · 카테고리 이름으로
    category: (e.isPractice ? "실습" : (e.category ?? "교양")) as Course["category"],
    credit: e.credit,
    // 반이 배정되지 않았으면 옛 목록처럼 「반 미배정」 (stdList.asp — cls_div_idx 가 비면)
    instructor: e.hasDivision ? (e.teacherName ?? "-") : "반 미배정",
    studyStart: e.studyStart,
    studyEnd: e.studyEnd,
    reviewStart: e.reviewStart ?? undefined,
    reviewEnd: e.reviewEnd ?? undefined,
    entryBlocked: studyBlocked(e, { allowRetest: true }) ?? undefined,
    reviewBlocked: reviewBlocked(e) ?? undefined,
    hasDivision: e.hasDivision,
    practice: e.isPractice ? practiceRoom(e) : undefined,
    progress: Math.max(0, Math.min(100, Math.round(e.progress))),
    creditRecognition: e.creditApplyDate ? `${e.creditApplyDate} 신청` : "-",
    degreeTiming: e.degreeApplyDate ? `${e.degreeApplyDate} 신청` : "-",
    isPractice: e.isPractice,
    practiceDocsDone: e.practiceDocsDone,
    practiceSchedule: e.isPractice ? practiceSchedule(e) : undefined,
    status: e.status,
    // 결제하면 개강 전에도 「수강 중」이라 상태가 아니라 학기 시작 날짜로 본다
    notStarted: !e.inStudyPeriod && !e.studyEnded,
    grade:
      finished && e.totalScore !== null
        ? { total: Math.round(e.totalScore * 10) / 10, letter: e.grade ?? "-", items: gradeItems(e), passed: e.status === "수료", confirmed: e.gradeConfirmed }
        : undefined,
  };
}

function toAssessment(a: AssessmentRow): Assessment {
  const done = a.submissionStatus === "제출 완료" || a.submissionStatus === "채점 완료";
  return {
    id: String(a.assessmentId),
    type: KIND_TYPE[a.kind] ?? "assignment",
    round: a.roundNo,
    // 추가 시험이 부여되면 제목 뒤에 붙여 기간이 추가 시험 기간임을 알린다 (DB 042)
    title: a.isRetest ? `${a.title} (추가 시험)` : a.title,
    start: a.openAt ?? "-",
    end: a.closeAt ?? "-",
    status: done ? "참여 완료" : a.phase === "before" ? "기간 전" : a.phase === "closed" ? "기간 종료" : "참여 전",
    score: a.score ?? undefined,
    maxScore: a.maxScore,
    takenOn: a.submissionStatus && a.submissionStatus !== "응시 중" ? (a.takenOn ?? undefined) : undefined,
    gradedOn: a.gradedOn ?? undefined,
  };
}

/** 로그인한 회원 — 없으면 로그인 화면으로 (돌아올 주소 next) */
async function requireMember(next: string) {
  const member = await getCurrentMember();
  if (!member) redirect(`/member/login?next=${encodeURIComponent(next)}`);
  return member;
}

/** 나의 강의실 목록 검색 (주소 ?s=학기 번호 · q=과목명 · st=수강 상태 · sd · ed=수강 기간 시작 · 끝 YYYY-MM-DD) */
export interface CourseListFilter {
  s?: string;
  q?: string;
  st?: string;
  sd?: string;
  ed?: string;
}

export interface CourseListTab {
  semesterId: number;
  label: string;
}

export interface CourseList {
  /** 고른 학기 탭 · 검색에 맞는 과목 */
  courses: Course[];
  /** 학기 탭 (옛 stdList.asp · stdFinList.asp — 「2026년도 2학기 4차」, 이른 학기부터) */
  tabs: CourseListTab[];
  activeTab: number | null;
  /** 탭 · 검색과 상관없이 이 목록의 모든 과목 (위 요약 숫자) */
  all: Course[];
}

/** 진행 중 목록의 수강 상태 고르기 · 종료 목록의 수료 여부 고르기 (옛 sch_std_stat) */
export const ONGOING_STATUSES = ["수강 대기", "수강 중"] as const;
export const FINISHED_STATUSES = ["미수료", "수료"] as const;

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** 주소 검색 값 → 거르기 (모르는 값은 버린다) */
export function parseCourseListFilter(sp: Record<string, string | string[] | undefined>): CourseListFilter {
  const pick = (k: string) => one(sp[k]).trim();
  return {
    s: /^\d{1,9}$/.test(pick("s")) ? pick("s") : undefined,
    q: pick("q").slice(0, 100) || undefined,
    st: pick("st") || undefined,
    sd: YMD.test(pick("sd")) ? pick("sd") : undefined,
    ed: YMD.test(pick("ed")) ? pick("ed") : undefined,
  };
}

/** 학기 탭 — 그 목록에 든 수강의 학기, 이른 학기부터 (옛 seme_yy · seme_num · lect_cls_num 오름차순) */
function semesterTabs(rows: EnrollmentRow[]): CourseListTab[] {
  const seen = new Map<number, { label: string; start: string }>();
  for (const e of rows) if (!seen.has(e.semesterId)) seen.set(e.semesterId, { label: e.semester, start: e.studyStartYmd });
  return [...seen.entries()]
    .sort(([a, x], [b, y]) => x.start.localeCompare(y.start) || a - b)
    .map(([semesterId, x]) => ({ semesterId, label: x.label }));
}

/** keep = 이 목록에 드는 수강(위 요약 숫자도 이것으로), search = 검색 칸 거르기(날짜 등 — 요약 숫자에는 안 씀) */
function courseList(
  rows: EnrollmentRow[],
  filter: CourseListFilter,
  statuses: readonly string[],
  keep: (e: EnrollmentRow) => boolean,
  search: (e: EnrollmentRow) => boolean = () => true,
): CourseList {
  const tabs = semesterTabs(rows);
  // 탭을 고르지 않았거나 없는 학기면 첫 탭 (옛 tab_idx 기본 0)
  const activeTab = tabs.find((t) => String(t.semesterId) === filter.s)?.semesterId ?? tabs[0]?.semesterId ?? null;
  const q = filter.q?.toLowerCase();
  const st = filter.st && statuses.includes(filter.st) ? filter.st : undefined;
  const courses = rows
    .filter((e) => e.semesterId === activeTab && keep(e) && search(e))
    .filter((e) => !q || e.courseName.toLowerCase().includes(q))
    .filter((e) => !st || e.status === st)
    .map(toCourse);
  return { courses, tabs, activeTab, all: rows.filter(keep).map(toCourse) };
}

/**
 * 진행 중인 과목 — 옛 user/stdMng/stdList.asp: 학기 수강 기간이 아직 안 끝난 학기를 탭으로, 그 학기의 수강 대기 · 수강 중.
 * 검색: 과목명(포함) · 수강 상태 · 수강 기간(시작 · 끝 날짜가 그 날과 같은 학기 — 옛 검색과 같이 같은 날만).
 */
export async function getMyOngoingCourses(filter: CourseListFilter = {}): Promise<CourseList> {
  if (!isDbConfigured()) {
    const courses = getOngoingCourses();
    return { courses, tabs: [], activeTab: null, all: courses };
  }
  const member = await requireMember("/my-classroom");
  // 수강 기간이 끝났어도 마감 전 추가 시험이 있으면 진행 중에 남긴다 (그 강의실에서 응시)
  const rows = (await readEnrollments(member.memberId)).filter((e) => !e.studyEnded || e.retestOpen);
  return courseList(
    rows,
    filter,
    ONGOING_STATUSES,
    (e) => e.status === "수강 대기" || e.status === "수강 중",
    (e) => (!filter.sd || e.studyStartYmd === filter.sd) && (!filter.ed || e.studyEndYmd === filter.ed),
  );
}

/**
 * 종료된 과목 — 옛 user/stdMng/stdFinList.asp: 학기 수강 기간이 끝난 학기를 탭으로, 수강 취소를 뺀 모든 수강(수강 중이면 「학습 종료」).
 * 검색: 과목명(포함) · 수료 여부(미수료 · 수료). 옛 화면의 복습 기간 날짜 칸은 검색에 쓰이지 않아(옛 SQL 이 다른 칸을 봄) 만들지 않았다.
 */
export async function getMyFinishedCourses(filter: CourseListFilter = {}): Promise<CourseList> {
  if (!isDbConfigured()) {
    const courses = getFinishedCourses();
    return { courses, tabs: [], activeTab: null, all: courses };
  }
  const member = await requireMember("/my-classroom/finished");
  const rows = (await readEnrollments(member.memberId)).filter((e) => e.studyEnded);
  return courseList(rows, filter, FINISHED_STATUSES, () => true);
}

/** 과목 강의실 — 그 회원의 수강이 아니면 404 */
export async function getMyCourseRoom(courseId: string, mode: "study" | "review"): Promise<CourseRoomData> {
  if (!isDbConfigured()) {
    const course = getCourse(courseId);
    return {
      course,
      lessons: getLessons(course.id),
      attendance: getAttendance(course.id),
      attendSummary: null,
      assessments: getAssessments(course.id),
      referenceFileId: null,
    };
  }
  const classId = Number(courseId);
  if (!Number.isSafeInteger(classId) || classId <= 0) notFound();
  const member = await requireMember(mode === "review" ? `/my-classroom/finished/${classId}` : `/my-classroom/${classId}`);
  const e = (await readEnrollments(member.memberId, classId))[0];
  if (!e) notFound();
  await settleExams(member.memberId, classId);
  const [summaries, assessmentRows, referenceFileId] = await Promise.all([
    e.contentId ? readLessonSummaries(e.enrollmentId) : Promise.resolve([]),
    readAssessments(classId, e.enrollmentId),
    readReferenceFileId(classId),
  ]);
  // 차시 상태 — 학습 기록(lesson_progress, 80% 시청 = 완료)으로. 수강 대기(개강 전) · 열리기 전은 예정, 영상이 없는 차시는 준비 중(학습 가능 대신)
  const lessons: Lesson[] = summaries.map((l) => {
    const open = e.status !== "수강 대기" && l.isOpen;
    const status: Lesson["status"] = !open
      ? "예정"
      : l.pageCount === 0
        ? "학습 가능"
        : l.completedPages === l.pageCount
          ? "완료"
          : l.watchedSeconds > 0
            ? "학습 중"
            : "미학습";
    return {
      id: String(l.lessonId),
      week: l.weekNo,
      order: l.lessonNo,
      title: l.title,
      minutes: Math.round(l.totalSeconds / 60),
      studied: Math.round(l.watchedSeconds / 60),
      status,
      openDate: l.opensOn,
      endDate: l.endsOn,
      ended: l.isEnded,
    };
  });
  return {
    course: toCourse(e),
    lessons,
    attendance: null,
    attendSummary: { attend: e.attendCount, absent: e.absentCount, total: e.totalSessions },
    assessments: assessmentRows.map(toAssessment),
    referenceFileId,
  };
}

/**
 * 시간 · 마감이 지났는데 창을 닫아 「응시 중」으로 남은 시험을 저장된 답으로 마무리 (finalizeExpiredExams).
 * 강의실 · 시험 창 · 성적 보기를 열 때 먼저 부른다 — 실패해도 화면은 그대로 연다.
 */
async function settleExams(memberId: number, classId: number): Promise<void> {
  try {
    if (!(await isAdminViewing())) await finalizeExpiredExams(memberId, classId);
  } catch (err) {
    console.error("시간 지난 시험 마무리 실패", err instanceof Error ? err.message : String(err));
  }
}

// ── 시험 · 과제 팝업 ─────────────────────────────────────

/** 평가 종류 → 화면 종류 · 이름 (팝업 주소 /popup/exam/{과목}/{midterm|final|quiz} · /popup/assessments/{과목}/{type}) */
export const KIND_TO_TYPE = KIND_TYPE;

/** 주소의 번호가 DB INT 번호가 될 수 있나 — 범위를 넘으면 mssql 이 오류를 던지니 404 로 */
const dbId = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647;

/**
 * 시험 · 과제 팝업이 여는 평가 — 주소의 과목(차수 번호)과 ?a=평가 번호. 로그인한 회원 자신의 수강 · 그 차수의 평가가 아니면 404.
 * DB 설정이 없으면 null (샘플 화면).
 */
export async function getMyAssessment(courseId: string, a: string | string[] | undefined, next: string): Promise<LearnerAssessment | null> {
  if (!isDbConfigured()) return null;
  const classId = Number(courseId);
  const assessmentId = Number(Array.isArray(a) ? a[0] : a);
  if (!dbId(classId) || !dbId(assessmentId)) notFound();
  const member = await requireMember(next);
  await settleExams(member.memberId, classId);
  const la = await readLearnerAssessment(member.memberId, classId, assessmentId);
  if (!la) notFound();
  return la;
}

/** 지금 참여할 수 없는 까닭 (참여할 수 있으면 null) — 화면 안내용. 서버 액션이 잠근 뒤 같은 조건을 다시 본다 */
export function blockedReason(la: LearnerAssessment): string | null {
  if (la.enrollmentStatus !== "수강 중") return la.enrollmentStatus === "수강 대기" ? "개강한 뒤(수강 중)에 참여할 수 있어요." : "수강이 끝난 과목이에요.";
  if (la.phase === "before") return `참여 기간 전이에요 (${la.openAt ?? "-"}부터).`;
  if (la.phase === "closed") return "참여 기간이 끝났어요.";
  return null;
}

// ── 강의 평가 · 성적 · 강의계획서 · 출석 팝업 ─────────────────

const classIdOf = (courseId: string) => {
  const classId = Number(courseId);
  if (!dbId(classId)) notFound();
  return classId;
};

/**
 * 강의 평가 팝업 — 로그인한 회원 자신의 수강이 아니면 404. DB 설정이 없으면 null (샘플).
 * 이미 응답했으면 내 답(myAnswers)도 — 옛 survRs.asp 「내 응답 보기」 (그 회원 · 그 수강의 응답만)
 */
export async function getMyCourseSurvey(courseId: string, next: string): Promise<(CourseSurvey & { myAnswers: MySurveyAnswer[] | null }) | null> {
  if (!isDbConfigured()) return null;
  const classId = classIdOf(courseId);
  const member = await requireMember(next);
  const s = await readCourseSurvey(member.memberId, classId);
  if (!s) notFound();
  const myAnswers = s.respondedAt && s.surveyId !== null ? await readMySurveyAnswers(member.memberId, s.surveyId, s.enrollmentId) : null;
  return { ...s, myAnswers };
}

export interface MyGrade {
  course: Course;
  survey: CourseSurvey;
  /** 지금 참여할 수 있는 강의 평가가 남아 성적을 가린다 */
  needSurvey: boolean;
  /** 최종 성적의 항목별 반영 점수 (weight = 반영 비율, 실습 항목은 비율을 모르면 null) */
  items: { label: string; weight: number | null; score: number }[];
  attend: AttendSummary;
  /** 채점이 끝난 평가 (최종 성적 전) */
  scored: Assessment[];
  /** 차수의 모든 평가 — 응시일 · 채점일 · 점수 (옛 gradeResult.asp 「성적」 표: 미응시 「-」, 채점 전 「미채점」) */
  rows: Assessment[];
  /** 학습자 평균 진도 (옛 gradeResult.asp avg_prog — 같은 차수 반 배정 수강 · 수강 중 · 미수료 · 수료, 소수 한 자리) */
  avgProgress: number | null;
  /** 학기 이의신청 기간 — 안이면 채점 끝난 시험 · 퀴즈의 「답안 보기」(정답 · 해설)를 연다 (옛 gradeResult.asp) */
  appeal: AppealWindow | null;
  /** 「답안 보기」를 열 평가 번호 — 시험 · 퀴즈 · 채점 완료 · 마감 지남 · 이의신청 기간 안 */
  resultIds: string[];
}

/** LMS 이론 기본 반영 비율 (성적 기준이 없을 때 — gradingCriteria.ts DEFAULT_THEORY_GRADING) */
const DEFAULT_WEIGHTS = { attend: 20, mid: 30, final: 40, homework: 10, quiz: 0, discussion: 0, activity: 0 };
const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * 항목별 반영 점수 — LMS 가 확정한 값(conf_grades)이 있으면 그대로, 없으면 같은 식으로 계산
 * (반영 = 원점수 × 비율 / 100, 출석 = 진도율 × 출석 비율 / 100).
 */
function reflectedItems(e: EnrollmentRow, conf: ConfirmedGradeRow | null): MyGrade["items"] {
  const w = {
    attend: e.wAttend ?? DEFAULT_WEIGHTS.attend,
    mid: e.wMid ?? DEFAULT_WEIGHTS.mid,
    final: e.wFinal ?? DEFAULT_WEIGHTS.final,
    homework: e.wHomework ?? DEFAULT_WEIGHTS.homework,
    quiz: e.wQuiz ?? DEFAULT_WEIGHTS.quiz,
    discussion: e.wDiscussion ?? DEFAULT_WEIGHTS.discussion,
    activity: e.wActivity ?? DEFAULT_WEIGHTS.activity,
  };
  // 실습 — 과목 성적 기준(수강 복사본)의 6칸, 확정 성적이 있으면 그 반영 점수, 없으면 원점수 × 비율 (관리자 실습 성적 보고와 같은 식)
  if (e.isPractice) {
    const pc = conf?.kind === "실습" ? conf : null;
    const practice: [string, number, number | null, number | null][] = [
      ["출석", e.wAttend ?? 0, pc?.attend ?? null, e.progress],
      ["오프라인 출석", e.wOffline ?? 0, pc?.offline ?? null, e.offlineScore],
      ["과제", e.wHomework ?? 0, pc?.homework ?? null, e.homeworkScore],
      ["현장방문", e.wSite ?? 0, pc?.site ?? null, e.siteScore],
      ["실습일지", e.wJournal ?? 0, pc?.journal ?? null, e.journalScore],
      ["실습평가", e.wEval ?? 0, pc?.evalScore ?? null, e.evalScore],
    ];
    return practice
      .filter(([, weight]) => weight > 0)
      .map(([label, weight, confirmed, raw]) => ({ label, weight, score: r2(confirmed ?? ((raw ?? 0) * weight) / 100) }));
  }
  const rows: [string, number, number | null, number | null][] = [
    ["출석", w.attend, conf?.attend ?? null, e.progress],
    ["중간고사", w.mid, conf?.mid ?? null, e.midScore],
    ["기말고사", w.final, conf?.final ?? null, e.finalScore],
    ["과제", w.homework, conf?.homework ?? null, e.homeworkScore],
    ["퀴즈", w.quiz, conf?.quiz ?? null, e.quizScore],
    ["토론", w.discussion, conf?.discussion ?? null, e.discussionScore],
    ["학습심화활동", w.activity, conf?.activity ?? null, e.activityScore],
  ];
  return rows
    .filter(([, weight]) => weight > 0)
    .map(([label, weight, confirmed, raw]) => ({ label, weight, score: r2(confirmed ?? ((raw ?? 0) * weight) / 100) }));
}

/** 성적 보기 — 최종 성적은 수료 · 미수료(LMS 성적 확정)일 때, 그 전에는 채점 끝난 평가만. 평가를 마쳐야 볼 수 있다 */
export async function getMyGrade(courseId: string): Promise<MyGrade | null> {
  if (!isDbConfigured()) return null;
  const classId = classIdOf(courseId);
  const member = await requireMember(`/popup/grade/${classId}`);
  const [e] = await readEnrollments(member.memberId, classId);
  if (!e) notFound();
  await settleExams(member.memberId, classId);
  const [survey, rows, conf, appeal, avgProgress] = await Promise.all([
    readCourseSurvey(member.memberId, classId),
    readAssessments(classId, e.enrollmentId),
    readConfirmedGrade(e.enrollmentId),
    readAppealWindow(classId),
    readClassAvgProgress(classId),
  ]);
  if (!survey) notFound();
  return {
    course: toCourse(e),
    survey,
    needSurvey: surveyGatesGrade(survey),
    items: reflectedItems(e, conf),
    attend: { attend: e.attendCount, absent: e.absentCount, total: e.totalSessions },
    scored: rows.map(toAssessment).filter((a) => a.score !== undefined),
    rows: rows.map(toAssessment),
    avgProgress,
    appeal,
    resultIds: appeal?.appealOpen
      ? rows.filter((r) => RESULT_KINDS.some((k) => k === r.kind) && r.submissionStatus === "채점 완료" && r.phase === "closed").map((r) => String(r.assessmentId))
      : [],
  };
}

export type MyExamResult =
  | { course: Course; head: ExamResultHead; confirmed: boolean; blocked: string; needSurvey: boolean }
  | { course: Course; head: ExamResultHead; confirmed: boolean; blocked: null; needSurvey: false; questions: ExamResultQuestion[] };

/**
 * 시험 · 퀴즈 내 답안 보기 (옛 popQuizRs · popMidRs · popFinalRs) — 내 수강 · 그 차수의 시험 · 퀴즈만.
 * 정답 · 해설은 채점이 끝났고, 시험 마감이 지났고, 오늘(한국 날짜)이 이의신청 기간 안일 때만. 아니면 까닭만.
 * 성적 보기처럼 강의 평가가 남았으면 점수 대신 평가 안내.
 */
export async function getMyExamResult(courseId: string, assessmentId: string): Promise<MyExamResult | null> {
  if (!isDbConfigured()) return null;
  const classId = classIdOf(courseId);
  const aid = Number(assessmentId);
  if (!/^\d{1,9}$/.test(assessmentId) || !Number.isSafeInteger(aid) || aid <= 0) notFound();
  const member = await requireMember(`/popup/exam-result/${classId}/${aid}`);
  const [e] = await readEnrollments(member.memberId, classId);
  if (!e) notFound();
  const [head, survey] = await Promise.all([readExamResultHead(classId, e.enrollmentId, aid), readCourseSurvey(member.memberId, classId)]);
  if (!head || !survey) notFound();
  const course = toCourse(e);
  const confirmed = e.gradeConfirmed;
  const block = (blocked: string, needSurvey = false): MyExamResult => ({ course, head, confirmed, blocked, needSurvey });
  if (surveyGatesGrade(survey)) return block("강의 평가를 마쳐야 성적과 답안을 볼 수 있어요. 강의 평가는 이름 없이 모아서 강의를 고치는 데만 씁니다.", true);
  if (head.status !== "채점 완료" || head.submissionId === null) return block("채점이 끝난 뒤 이의신청 기간에 볼 수 있어요.");
  if (!head.closed) return block("시험 기간이 끝난 뒤 이의신청 기간에 볼 수 있어요.");
  if (!head.appealOpen) {
    const when = head.appealStart && head.appealEnd ? ` (${head.appealStart.replaceAll("-", ".")} ~ ${head.appealEnd.replaceAll("-", ".")})` : "";
    return block(`정답 · 해설은 이의신청 기간${when}에만 볼 수 있어요.`);
  }
  return { course, head, confirmed, blocked: null, needSurvey: false, questions: await readExamResultQuestions(aid, head.submissionId) };
}

export interface MyAttendanceWeek {
  week: number;
  lessons: number;
  completed: number;
  studied: number;
  minutes: number;
  /** 출석 = 그 주 차시를 모두 완료 · 결석 = 학습 기간이 끝났는데 덜 들음 · 미완료 = 기간 안인데 덜 들음 · 미진행 = 아직 안 열림 */
  mark: "출석" | "결석" | "미완료" | "미진행";
  opensOn: string | null;
}

/** 주차별 출석 — 학습 기록(lesson_progress)으로 주마다 완료 차시를 센다. 합계는 수강의 출석 · 결석 횟수 (LMS 와 같은 값) */
export async function getMyAttendance(courseId: string): Promise<{ course: Course; summary: AttendSummary; weeks: MyAttendanceWeek[] } | null> {
  if (!isDbConfigured()) return null;
  const room = await getMyCourseRoom(courseId, "study");
  const byWeek = new Map<number, Lesson[]>();
  // 영상이 없는 차시(「학습 가능」 — 들을 것이 없다)는 세지 않는다
  for (const l of room.lessons.filter((x) => x.status !== "학습 가능")) byWeek.set(l.week, [...(byWeek.get(l.week) ?? []), l]);
  const weeks = [...byWeek.entries()]
    .sort(([a], [b]) => a - b)
    .map(([week, ls]): MyAttendanceWeek => {
      const completed = ls.filter((l) => l.status === "완료").length;
      const open = ls.some((l) => l.status !== "예정");
      return {
        week,
        lessons: ls.length,
        completed,
        studied: ls.reduce((s, l) => s + l.studied, 0),
        minutes: ls.reduce((s, l) => s + l.minutes, 0),
        mark: !open
          ? "미진행"
          : completed === ls.length
            ? "출석"
            : ls[0]?.openDate && weekEnded(week, ls[0].openDate)
              ? "결석"
              : "미완료",
        opensOn: ls[0]?.openDate ?? null,
      };
    });
  return { course: room.course, summary: room.attendSummary ?? { attend: 0, absent: 0, total: 0 }, weeks };
}

/** LMS 편집기 글(HTML 일 수 있다) → 글자만. 줄 바꿈 태그는 줄로, 나머지 태그는 지우고 흔한 문자 참조만 푼다 */
const plainText = (html: string | null) =>
  (html ?? "")
    .replace(/<\s*(br|\/p|\/div|\/li|\/h\d)\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const lines = (text: string | null) =>
  plainText(text)
    .split(/\r?\n/)
    .map((s) => s.replace(/^\s*[-·•*\d.)]+\s*/, "").trim())
    .filter(Boolean);

/** 회차를 늘 붙이는 평가 (과제 1 · 퀴즈 1 …) */
const ROUND_KINDS = new Set(["과제", "퀴즈"]);

/** 강의계획서 — 과목 안내라 로그인 없이 본다 (장바구니 · 수강신청에서도 연다). DB 설정이 없으면 null (샘플) */
export async function getClassSyllabus(courseId: string): Promise<Syllabus | null> {
  if (!isDbConfigured()) return null;
  const data = await readSyllabus(classIdOf(courseId));
  if (!data) notFound();
  const { head: h, periods, lessons } = data;
  // 과목 성적 기준 (DB 047 — 옛 LECT_SC). 실습 과목은 실습 칸
  const weights: [string, number | null][] = h.isPractice
    ? [
        ["출석", h.wAttend],
        ["오프라인 출석", h.wOffline],
        ["과제", h.wHomework],
        ["현장방문", h.wSite],
        ["실습일지", h.wJournal],
        ["실습평가", h.wEval],
      ]
    : [
        ["출석", h.wAttend ?? DEFAULT_WEIGHTS.attend],
        ["중간고사", h.wMid ?? DEFAULT_WEIGHTS.mid],
        ["기말고사", h.wFinal ?? DEFAULT_WEIGHTS.final],
        ["과제", h.wHomework ?? DEFAULT_WEIGHTS.homework],
        ["퀴즈", h.wQuiz],
        ["토론", h.wDiscussion],
        ["학습심화활동", h.wActivity],
      ];
  const weekMap = new Map<number, string[]>();
  for (const l of lessons) weekMap.set(l.weekNo, [...(weekMap.get(l.weekNo) ?? []), l.title]);
  return {
    overview: [
      { label: "과목명", value: h.courseName },
      { label: "이수 구분", value: h.isPractice ? "실습" : (h.category ?? "-") },
      { label: "학점", value: `${h.credit}학점` },
      { label: "차수", value: `${h.semester} · ${h.classNo}반` },
      { label: "수강 기간", value: `${h.studyStart} ~ ${h.studyEnd}` },
      { label: "교강사", value: h.teacherName ?? "-" },
      ...(h.isPractice && h.practiceType ? [{ label: "실습 구분", value: h.practiceType }] : []),
      ...(h.bachelorMajors?.trim() ? [{ label: "관련 전공 (학사)", value: h.bachelorMajors.trim() }] : []),
      ...(h.associateMajors?.trim() ? [{ label: "관련 전공 (전문학사)", value: h.associateMajors.trim() }] : []),
    ],
    notOpen: !h.isOpen,
    intro: plainText(h.intro),
    introHtml: h.introHtml ?? undefined,
    goals: lines(h.goal),
    goalHtml: h.goalHtml ?? undefined,
    practice: h.isPractice ? practiceSchedule(h) : [],
    periods: [
      ...periods.map((p) => ({
        label: ROUND_KINDS.has(p.kind) ? `${p.kind} ${p.roundNo}` : p.roundNo > 1 ? `${p.kind} ${p.roundNo}` : p.kind,
        value: p.openAt || p.closeAt ? `${p.openAt ?? ""} ~ ${p.closeAt ?? ""}` : "추후 안내",
      })),
      // 이의신청은 일반 과목만 (옛 study_plan.asp · appealList.asp) — 학기에 정한 날짜가 없으면 연간 학사일정과 같은 자동 날짜
      ...(h.isPractice ? [] : [{ label: "성적 이의신청", value: appealRange(h.appealStart, h.appealEnd, h.studyStartYmd).replace(/-/g, ".") }]),
    ],
    criteria: weights.filter(([, w]) => (w ?? 0) > 0).map(([label, w]) => ({ label, weight: w ?? 0, note: "" })),
    weeks: [...weekMap.entries()].sort(([a], [b]) => a - b).map(([week, titles]) => ({ week, topic: titles[0] ?? "", lessons: titles })),
    instructor: {
      name: h.teacherName ?? "-",
      career: lines(h.teacherIntro).slice(0, 10),
      photo: h.teacherPhotoVersion ? `/popup/syllabus/${h.classId}/photo?v=${encodeURIComponent(h.teacherPhotoVersion)}` : undefined,
    },
  };
}
