/**
 * 성적 기준 (DB 047 — 옛 LECT_SC · STD_SC). 세 사이트(홈페이지 · 관리자 · 교강사)가 같은 내용으로 가진다 — 고치면 세 곳 다.
 *
 * 과목마다 한 줄 course_grading (옛 LECT_SC — 관리자 과목 관리 · 실습과목 관리 「성적 기준」):
 *   수료 가능 출석률 · 수료 점수 · (실습) 출석미달 차시 수, 반영 비율(합 100)
 *     이론  출석 · 중간고사 · 기말고사 · 과제 · 퀴즈 · 생각나눔(토론) · 탐구활동(학습심화활동)
 *     실습  출석 · 오프라인 출석 · 과제 · 현장방문 · 실습일지 · 실습평가
 * 수강마다 그 기준을 복사한 enrollment_grading (옛 STD_SC — pay_run 이 결제 때 복사, 다시 쓰지 않음):
 *   결제 · 입금 확인 · 과목 변경 때 syncEnrollmentGradingSql 로 만든다(이미 있으면 그대로, 다른 과목 것이면 새 과목 것으로).
 *   성적 계산은 모두 GRADING_APPLY 의 gw.w_* 를 쓴다 — 수강 복사본 → 과목 기준 → 기본값 순.
 * 수료 판정(F)은 옛 사이트처럼 고정값(진도 80 · 총점 60)으로 하고, 수료 기준 칸은 보여 주기만 한다(옛 stdView).
 */

export type GradingKey =
  | "attend"
  | "mid"
  | "final"
  | "homework"
  | "quiz"
  | "discussion"
  | "activity"
  | "offline"
  | "site"
  | "journal"
  | "eval";

export const GRADING_KEYS: readonly GradingKey[] = [
  "attend",
  "mid",
  "final",
  "homework",
  "quiz",
  "discussion",
  "activity",
  "offline",
  "site",
  "journal",
  "eval",
];

export type GradingWeights = Record<GradingKey, number>;

/** 이론 과목 칸 (옛 lect_sc_edit.asp 순서 — 쪽지시험은 새 사이트에 없어 뺌) */
export const THEORY_FIELDS: readonly { key: GradingKey; label: string }[] = [
  { key: "attend", label: "출석" },
  { key: "mid", label: "중간고사" },
  { key: "final", label: "기말고사" },
  { key: "homework", label: "과제" },
  { key: "quiz", label: "퀴즈" },
  { key: "discussion", label: "토론" }, // 옛 생각나눔 — 새 사이트 이름
  { key: "activity", label: "학습심화활동" }, // 옛 탐구활동
];

/** 실습 과목 칸 (옛 praLectScEdit.asp 순서) */
export const PRACTICE_FIELDS: readonly { key: GradingKey; label: string }[] = [
  { key: "attend", label: "출석" },
  { key: "offline", label: "오프라인 출석" },
  { key: "homework", label: "과제" },
  { key: "site", label: "현장방문" },
  { key: "journal", label: "실습일지" },
  { key: "eval", label: "실습평가" },
];

const ZERO: GradingWeights = {
  attend: 0,
  mid: 0,
  final: 0,
  homework: 0,
  quiz: 0,
  discussion: 0,
  activity: 0,
  offline: 0,
  site: 0,
  journal: 0,
  eval: 0,
};

/** 과목 기준이 없을 때 (047 이전 기본값과 같다) */
export const DEFAULT_THEORY_GRADING: GradingWeights = { ...ZERO, attend: 20, mid: 30, final: 40, homework: 10 };
export const DEFAULT_PRACTICE_GRADING: GradingWeights = { ...ZERO, attend: 20, site: 40, eval: 40 };

export const DEFAULT_CERT_ATTEND = 80;
export const DEFAULT_CERT_SCORE = 60;

export interface CourseGrading {
  certAttend: number;
  certScore: number;
  /** 실습 출석미달 차시 수 — 이론은 null */
  absentLimit: number | null;
  weights: GradingWeights;
}

export const defaultGrading = (isPractice: boolean): CourseGrading => ({
  certAttend: DEFAULT_CERT_ATTEND,
  certScore: DEFAULT_CERT_SCORE,
  absentLimit: null,
  weights: { ...(isPractice ? DEFAULT_PRACTICE_GRADING : DEFAULT_THEORY_GRADING) },
});

/** 화면 안내 — 「출석 20 · 중간고사 30 …」 (0 인 칸은 뺀다) */
export function gradingText(w: GradingWeights, isPractice: boolean): string {
  const fields = isPractice ? PRACTICE_FIELDS : THEORY_FIELDS;
  return fields
    .filter((f) => w[f.key] > 0)
    .map((f) => `${f.label} ${w[f.key]}`)
    .join(" · ");
}

/** 받침 있으면 a(을 · 은), 없으면 b(를 · 는) — 마지막 글자가 한글이 아니면 a */
function josa(word: string, a: string, b: string): string {
  const c = word.trim().charCodeAt(word.trim().length - 1);
  if (c < 0xac00 || c > 0xd7a3) return a;
  return (c - 0xac00) % 28 === 0 ? b : a;
}

/**
 * 입력 검사 (옛 praLectScEditRun · lect_sc_edit_run — 모든 칸 필수, 숫자만, 합 100).
 * 칸 이름: certAttend · certScore · absentLimit · w_attend … — 이론 과목은 실습 칸, 실습 과목은 이론 칸을 0 으로 둔다.
 */
export function readGradingForm(
  get: (name: string) => string | null,
  isPractice: boolean,
): { ok: true; value: CourseGrading } | { ok: false; error: string } {
  const num = (name: string, label: string, max: number): number | string => {
    const raw = (get(name) ?? "").trim();
    if (raw === "") return `${label}${josa(label, "을", "를")} 적어 주세요.`;
    if (!/^\d{1,3}$/.test(raw)) return `${label}${josa(label, "은", "는")} 0 이상 숫자만 적어 주세요.`;
    const n = Number(raw);
    if (n > max) return `${label}${josa(label, "은", "는")} ${max} 이하로 적어 주세요.`;
    return n;
  };
  const certAttend = num("certAttend", "수료 가능 출석률", 99); // 옛 입력 칸 2자리
  if (typeof certAttend === "string") return { ok: false, error: certAttend };
  const certScore = num("certScore", "수료 점수", 100);
  if (typeof certScore === "string") return { ok: false, error: certScore };
  let absentLimit: number | null = null;
  if (isPractice) {
    const a = num("absentLimit", "출석미달 차시 수", 99);
    if (typeof a === "string") return { ok: false, error: a };
    absentLimit = a;
  }
  const weights: GradingWeights = { ...ZERO };
  for (const f of isPractice ? PRACTICE_FIELDS : THEORY_FIELDS) {
    const v = num(`w_${f.key}`, `${f.label} 반영 비율`, 100);
    if (typeof v === "string") return { ok: false, error: v };
    weights[f.key] = v;
  }
  const sum = GRADING_KEYS.reduce((s, k) => s + weights[k], 0);
  if (sum !== 100) return { ok: false, error: `반영 비율의 합이 100이 되어야 해요. (지금 ${sum})` };
  return { ok: true, value: { certAttend, certScore, absentLimit, weights } };
}

const COLS = GRADING_KEYS.map((k) => `w_${k}`);

/**
 * 수강 한 줄의 반영 비율 — `OUTER APPLY (...) gw` 로 gw.w_attend … gw.cert_attend · gw.cert_score · gw.absent_limit 이 생긴다.
 * enrollment = 수강 번호 식, course = 과목 번호 식, isPractice = 실습 과목 여부 식(0/1).
 * 수강 복사본(enrollment_grading, 그 과목 것만) → 과목 기준(course_grading) → 기본값 순.
 */
export function GRADING_APPLY(enrollment: string, course: string, isPractice: string): string {
  const def = (k: GradingKey) =>
    DEFAULT_THEORY_GRADING[k] === DEFAULT_PRACTICE_GRADING[k]
      ? String(DEFAULT_THEORY_GRADING[k])
      : `CASE WHEN ${isPractice} = 1 THEN ${DEFAULT_PRACTICE_GRADING[k]} ELSE ${DEFAULT_THEORY_GRADING[k]} END`;
  const pick = (c: string, d: string) =>
    `CASE WHEN gwe.enrollment_id IS NOT NULL THEN gwe.${c} WHEN gwc.course_id IS NOT NULL THEN gwc.${c} ELSE ${d} END`;
  return `OUTER APPLY (
    SELECT ${GRADING_KEYS.map((k) => `${pick(`w_${k}`, def(k))} AS w_${k}`).join(",\n           ")},
           ${pick("cert_attend", String(DEFAULT_CERT_ATTEND))} AS cert_attend,
           ${pick("cert_score", String(DEFAULT_CERT_SCORE))} AS cert_score,
           ${pick("absent_limit", "NULL")} AS absent_limit
    FROM (SELECT 1 AS one) gw0
    LEFT JOIN dbo.enrollment_grading gwe ON gwe.enrollment_id = ${enrollment} AND gwe.course_id = ${course}
    LEFT JOIN dbo.course_grading gwc ON gwc.course_id = ${course}
  ) gw`;
}

/** 과목 기준만 (차수 · 강의계획서 등 수강이 없는 곳) — `OUTER APPLY (...) gw` */
export function COURSE_GRADING_APPLY(course: string, isPractice: string): string {
  return GRADING_APPLY("CAST(NULL AS INT)", course, isPractice);
}

/**
 * 수강의 기준 복사본 맞추기 (옛 pay_run 의 STD_SC insert). where = enrollments e 를 고르는 조건(예: `e.enrollment_id = @eid`).
 * 다른 과목 것이 남아 있으면(과목 변경으로 다른 과목 차수로 옮김) 지우고 새 과목 기준으로, 없으면 만든다. 이미 같은 과목 것이면 그대로.
 * 과목 기준이 없으면 기본값으로 만든다. 트랜잭션 안에서 enrollments 를 잡은 뒤에 부른다.
 */
export function syncEnrollmentGradingSql(where: string): string {
  const def = (k: GradingKey) =>
    `CASE WHEN co.is_practice = 1 THEN ${DEFAULT_PRACTICE_GRADING[k]} ELSE ${DEFAULT_THEORY_GRADING[k]} END`;
  return `
    DELETE eg FROM dbo.enrollment_grading eg
      JOIN dbo.enrollments e ON e.enrollment_id = eg.enrollment_id
      JOIN dbo.classes cl ON cl.class_id = e.class_id
     WHERE (${where}) AND eg.course_id <> cl.course_id;
    INSERT INTO dbo.enrollment_grading (enrollment_id, course_id, cert_attend, cert_score, absent_limit, ${COLS.join(", ")})
    SELECT e.enrollment_id, cl.course_id,
           ISNULL(cg.cert_attend, ${DEFAULT_CERT_ATTEND}), ISNULL(cg.cert_score, ${DEFAULT_CERT_SCORE}), cg.absent_limit,
           ${GRADING_KEYS.map((k) => `CASE WHEN cg.course_id IS NULL THEN ${def(k)} ELSE cg.w_${k} END`).join(",\n           ")}
      FROM dbo.enrollments e
      JOIN dbo.classes cl ON cl.class_id = e.class_id
      JOIN dbo.courses co ON co.course_id = cl.course_id
      LEFT JOIN dbo.course_grading cg ON cg.course_id = cl.course_id
     WHERE (${where})
       AND NOT EXISTS (SELECT 1 FROM dbo.enrollment_grading x WHERE x.enrollment_id = e.enrollment_id);`;
}

/**
 * 수강 취소에서 되살리거나 과목 변경으로 다시 세우는 수강은 기준을 새로 복사한다 (옛 사이트는 그때 STD_MAS · STD_SC 를 새로 만들었다).
 * 되살리기 전에 그 수강의 복사본을 지워 두면, 뒤의 syncEnrollmentGradingSql 이 지금 과목 기준으로 다시 만든다. where = enrollments e 조건
 */
export const RESET_ENROLLMENT_GRADING_SQL = (where: string): string => `
    DELETE eg FROM dbo.enrollment_grading eg
      JOIN dbo.enrollments e ON e.enrollment_id = eg.enrollment_id
     WHERE (${where});`;

/** 과목을 새로 만들 때 기본 기준 한 줄 (과목 등록 · 복사에서 원본 기준이 없을 때) — course = 과목 번호 식 */
export const insertDefaultCourseGradingSql = (course: string): string => `
  IF NOT EXISTS (SELECT 1 FROM dbo.course_grading WHERE course_id = ${course})
    INSERT INTO dbo.course_grading (course_id, cert_attend, cert_score, absent_limit, ${COLS.join(", ")})
    SELECT co.course_id, ${DEFAULT_CERT_ATTEND}, ${DEFAULT_CERT_SCORE}, NULL,
           ${GRADING_KEYS.map((k) => `CASE WHEN co.is_practice = 1 THEN ${DEFAULT_PRACTICE_GRADING[k]} ELSE ${DEFAULT_THEORY_GRADING[k]} END`).join(", ")}
      FROM dbo.courses co WHERE co.course_id = ${course};`;

/** 과목 복사 때 성적 기준도 복사 (옛 lect_copy · praLectCpy 의 LECT_SC) — from · to = 과목 번호 식 */
export const copyCourseGradingSql = (from: string, to: string): string => `
  INSERT INTO dbo.course_grading (course_id, cert_attend, cert_score, absent_limit, ${COLS.join(", ")})
  SELECT ${to}, cert_attend, cert_score, absent_limit, ${COLS.join(", ")}
    FROM dbo.course_grading WHERE course_id = ${from}
     AND NOT EXISTS (SELECT 1 FROM dbo.course_grading x WHERE x.course_id = ${to});
  ${insertDefaultCourseGradingSql(to)}`;
