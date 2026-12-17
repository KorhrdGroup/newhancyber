/**
 * 각종 예외 신청 — 화면과 서버가 같이 쓰는 규칙. DB 는 member_exceptions · member_exception_files (DB 007 · 009),
 * 관리자 「회원 관리 › 예외처리 관리」가 보고 승인 · 미승인한다(관리자 src/lib/db/memberExceptions.ts).
 * 이름 · 상태 값은 관리자 · DB CHECK 와 같다. 상태는 DB 값 그대로 보인다(사용자 결정 11/16): 신청 · 승인 · 미승인.
 */
import type { ExceptionType } from "@/components/my-page/myPageDataA";

/** DB kind — 공결 신청서는 신청 종류(공결 / 추가시험)로 나뉜다 */
export const EXCEPTION_KINDS = ["공인인증서 예외", "중복 PC 등록", "공결", "추가 시험 신청"] as const;
export type ExceptionKind = (typeof EXCEPTION_KINDS)[number];

export const kindOf = (type: ExceptionType, absenceKind: string): ExceptionKind | null => {
  if (type === "cert") return "공인인증서 예외";
  if (type === "duplicate-pc") return "중복 PC 등록";
  if (absenceKind === "공결") return "공결";
  if (absenceKind === "추가시험") return "추가 시험 신청";
  return null;
};

/** 결과 목록의 구분 — 신청서 이름으로 보인다 */
export const KIND_LABELS: Record<ExceptionKind, string> = {
  "공인인증서 예외": "공인인증서 예외",
  "중복 PC 등록": "중복 PC 등록",
  공결: "공결",
  "추가 시험 신청": "추가시험",
};

/**
 * 마이페이지 메뉴별 구분 (12/9 회의 「예외처리는 IP·MAC 만, 공결은 별도 메뉴에서 학생이 신청」)
 * - 각종 예외 신청 (/my-page/exceptions): 공인인증서 예외 · 중복 PC 등록
 * - 공결 신청 (/my-page/absence): 공결 · 추가 시험 신청 (옛 「공결 및 추가시험 신청」 한 신청서)
 * 관리자 「예외처리 관리」의 두 탭과 같은 나눔이다(관리자 src/lib/db/memberExceptions.ts EXCEPTION_TABS).
 */
export const MENU_KINDS = {
  exceptions: ["공인인증서 예외", "중복 PC 등록"],
  absence: ["공결", "추가 시험 신청"],
} as const satisfies Record<string, readonly ExceptionKind[]>;
export type ExceptionMenu = keyof typeof MENU_KINDS;
export const menuOfKind = (kind: ExceptionKind): ExceptionMenu =>
  (MENU_KINDS.absence as readonly ExceptionKind[]).includes(kind) ? "absence" : "exceptions";
/** 메뉴별 신청 결과 주소 */
export const RESULTS_PATH: Record<ExceptionMenu, string> = {
  exceptions: "/my-page/exceptions/results",
  absence: "/my-page/absence/results",
};

export const EXCEPTION_STATUSES = ["신청", "승인", "미승인"] as const;
export type ExceptionStatusValue = (typeof EXCEPTION_STATUSES)[number];

/** 중복 PC 등록 — 경우와 그에 맞는 서류 (DB 009 case_type · doc_type) */
export const CASE_TYPES = ["가족", "직장", "기타"] as const;
export type CaseType = (typeof CASE_TYPES)[number];
export const CASE_DOCS: Record<CaseType, string> = { 가족: "가족관계증명서", 직장: "재직증명서", 기타: "사유서" };

/** 글 칸 길이 (content 는 NVARCHAR(2000) — 학기 · 과목 · 주차와 함께 들어간다) */
export const EXCEPTION_REASON_MAX = 1000;
/** 중복 PC 허용 인원(나 포함) — DB 036 CHECK 2~10 (12/9 회의 3) */
export const ALLOWED_COUNT_MIN = 2;
export const ALLOWED_COUNT_MAX = 10;

export const PARTNER_ID_MAX = 50;

/**
 * 증빙 서류 — 한 개, 4MB 까지. Vercel 이 한 번에 받는 양(4.5MB, next.config serverActions.bodySizeLimit) 안에 들게.
 * (DB 는 10MB 까지 받지만 보내는 길이 더 좁다.) 종류는 관리자가 그대로 내려받아 줄 수 있는 것 + 원본 신청서가 받던 오피스 문서
 * + 휴대폰 사진(HEIC · HEIF, 12/9 회의 — 아이폰 기본 사진 형식).
 */
export const EXCEPTION_FILE_MAX = 4 * 1024 * 1024;
export const EXCEPTION_FILE_EXTENSIONS = ["pdf", "jpg", "jpeg", "png", "heic", "heif", "gif", "hwp", "hwpx", "doc", "docx", "xls", "xlsx"] as const;
/** 확장자 + 그림 종류 — 종류(image/…)를 함께 적어야 휴대폰에서 「사진 보관함」이 열린다 */
export const EXCEPTION_FILE_ACCEPT = [
  ...EXCEPTION_FILE_EXTENSIONS.map((e) => `.${e}`),
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "application/pdf",
].join(",");
export const EXCEPTION_FILE_NOTE = `(첨부파일 최대 용량 : 4MB / 확장자 : ${EXCEPTION_FILE_EXTENSIONS.join(", ")})`;

/** 고를 때 바로 하는 검사 (서버가 파일 앞머리까지 다시 본다) — 통과하면 빈 문자열 */
export function checkExceptionFile(file: File): string {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!(EXCEPTION_FILE_EXTENSIONS as readonly string[]).includes(ext)) return "올릴 수 없는 파일 형식입니다. 아래 확장자의 파일만 올릴 수 있습니다.";
  if (file.size === 0) return "빈 파일은 올릴 수 없어요.";
  if (file.size > EXCEPTION_FILE_MAX) return "파일은 4MB 까지 올릴 수 있어요.";
  return "";
}

/** 신청 기간으로 고를 수 있는 범위 YYYY-MM-DD — 오늘(한국 날짜) 앞뒤 366일. 화면(min/max)과 서버 검사가 같이 쓴다 */
export function exceptionDateRange(nowMs: number = Date.now()): { min: string; max: string } {
  const kst = nowMs + 9 * 3600 * 1000;
  const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
  return { min: ymd(kst - 366 * 86400 * 1000), max: ymd(kst + 366 * 86400 * 1000) };
}
