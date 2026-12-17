/**
 * 회원 추가 정보의 고르는 값 · 검사 (DB 058, 옛 USER_ADD_INFO — 코드 026 · 027 · 028 · 030).
 * 홈페이지(회원가입 · 내 정보 수정)와 관리자(회원 상세)가 **같은 파일**을 쓴다 — 고치면 두 곳 다 고친다.
 * DB 에는 화면 글자를 그대로 저장한다.
 */

/** 최종학력 — 「기타」는 새 홈페이지가 받던 값이라 남긴다 */
export const EDUCATION_LEVELS = ["고등학교", "전문대학(2년)", "전문대학(3년)", "대학교", "대학원", "기타"] as const;
export const EDUCATION_STATUSES = ["졸업", "중퇴", "휴학", "재학"] as const;
export const DEGREE_PURPOSES = ["학위취득", "대학원 진학", "시험응시자격충족", "기타"] as const;
export const HOPE_MAJORS = ["경영학", "사회복지학", "상담학", "심리학", "아동학", "청소년학", "회계학", "교양", "기타"] as const;
/** 직접 쓰는 칸이 열리는 값 */
export const ETC = "기타";
export const EXTRA_TEXT_MAX = 100;

export interface MemberExtra {
  educationStatus: string | null;
  /** 졸업 일자 YYYY-MM-DD */
  graduatedOn: string | null;
  degreePurpose: string | null;
  degreePurposeEtc: string | null;
  hopeMajor: string | null;
  hopeMajorEtc: string | null;
  qualifications: string | null;
}

/** 폼 칸 이름 — 오류가 난 칸을 가리킬 때도 쓴다 */
export type MemberExtraKey = keyof MemberExtra;
export const MEMBER_EXTRA_KEYS: readonly MemberExtraKey[] = [
  "educationStatus",
  "graduatedOn",
  "degreePurpose",
  "degreePurposeEtc",
  "hopeMajor",
  "hopeMajorEtc",
  "qualifications",
];

/** 「대학교 · 졸업」 — 없으면 "-" */
export const educationText = (level: string | null, status: string | null): string => [level, status].filter(Boolean).join(" · ") || "-";

/** 「기타 — 직접 쓴 글」 */
export const withEtc = (value: string | null, etc: string | null): string => (value ? (etc ? `${value} — ${etc}` : value) : "-");

const oneOf = (list: readonly string[], v: string) => v === "" || list.includes(v);

/** 실제로 있는 날짜이고 1900년 이후 · 오늘(한국)까지인지 */
function isPastDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) return false;
  const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return iso >= "1900-01-01" && iso <= today;
}

/** 폼에서 온 값(글자)을 검사해 저장할 값으로. 모두 선택 칸이고, 「기타」가 아니면 직접 쓴 글은 버린다 */
export function readMemberExtra(get: (key: MemberExtraKey) => unknown): { value: MemberExtra } | { error: string; field: MemberExtraKey } {
  const t = (key: MemberExtraKey) => String(get(key) ?? "").trim();
  const educationStatus = t("educationStatus");
  if (!oneOf(EDUCATION_STATUSES, educationStatus)) return { error: "최종학력 상태를 다시 골라 주세요.", field: "educationStatus" };
  const graduatedOn = t("graduatedOn");
  if (graduatedOn && !isPastDate(graduatedOn)) return { error: "졸업 일자를 확인해 주세요. 오늘까지의 날짜만 넣을 수 있어요.", field: "graduatedOn" };
  const degreePurpose = t("degreePurpose");
  if (!oneOf(DEGREE_PURPOSES, degreePurpose)) return { error: "학위 취득 목적을 다시 골라 주세요.", field: "degreePurpose" };
  const hopeMajor = t("hopeMajor");
  if (!oneOf(HOPE_MAJORS, hopeMajor)) return { error: "희망 전공을 다시 골라 주세요.", field: "hopeMajor" };
  const degreePurposeEtc = degreePurpose === ETC ? t("degreePurposeEtc") : "";
  const hopeMajorEtc = hopeMajor === ETC ? t("hopeMajorEtc") : "";
  const qualifications = t("qualifications");
  const texts = [
    ["degreePurposeEtc", "학위 취득 목적", degreePurposeEtc],
    ["hopeMajorEtc", "희망 전공", hopeMajorEtc],
    ["qualifications", "보유 자격증", qualifications],
  ] as const;
  for (const [field, label, v] of texts) {
    if (v.length > EXTRA_TEXT_MAX) return { error: `${label} 칸은 ${EXTRA_TEXT_MAX}자 이내로 써 주세요.`, field };
  }
  return {
    value: {
      educationStatus: educationStatus || null,
      graduatedOn: graduatedOn || null,
      degreePurpose: degreePurpose || null,
      degreePurposeEtc: degreePurposeEtc || null,
      hopeMajor: hopeMajor || null,
      hopeMajorEtc: hopeMajorEtc || null,
      qualifications: qualifications || null,
    },
  };
}
