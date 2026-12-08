/**
 * 실습 사전 서류 — 화면과 서버가 같이 쓰는 규칙 (DB 031 practicum_files · 011 practicum_records).
 * 서류 이름(dbName)은 교강사 사이트 실습 수강 관리 · DB CHECK 와 같다.
 *   1차 사전 제출(pre1_status): 성적증명서 · 개인정보동의서 · 실습생 프로파일
 *   2차 사전 제출(pre2_status): 실습 일정표 · 실습 기관 현황서
 * 원본에 있던 「기본정보」는 DB 에 둘 곳이 없어 빠졌다 — 회원 정보(마이페이지)로 대신한다.
 */
export const PRACTICE_DOCS = [
  { id: "transcript", dbName: "성적증명서", label: "성적증명서", group: 1, column: "doc_transcript", description: "사회복지 필수 과목 이수가 보이는 성적증명서", how: "출신 학교 또는 학점은행에서 발급", hasForm: false },
  { id: "privacy", dbName: "개인정보동의서", label: "개인정보활용동의서", group: 1, column: "doc_privacy", description: "실습기관 배정을 위한 개인정보 제공 동의", how: "서식을 내려받아 서명 후 스캔", hasForm: true },
  { id: "profile", dbName: "실습생 프로파일", label: "실습생 프로파일", group: 1, column: "doc_profile", description: "자기소개와 실습 목표", how: "서식에 작성", hasForm: true },
  { id: "schedule", dbName: "실습 일정표", label: "실습일정표", group: 2, column: "doc_schedule", description: "실습 기간과 요일별 시간", how: "실습기관과 정한 일정을 서식에 작성", hasForm: true },
  { id: "agency", dbName: "실습 기관 현황서", label: "실습기관현황서", group: 2, column: "doc_agency", description: "실습기관 정보와 실습지도자 자격", how: "실습기관에서 작성·직인", hasForm: true },
] as const;

export type PracticeDocId = (typeof PRACTICE_DOCS)[number]["id"];
export type PracticeDocDbName = (typeof PRACTICE_DOCS)[number]["dbName"];
export const practiceDocById = (id: string) => PRACTICE_DOCS.find((d) => d.id === id);

/** 한 파일 4MB — Vercel 서버 액션 한도(4.5MB, next.config) 안. DB 는 10MB 까지 받는다 */
export const PRACTICE_FILE_MAX = 4 * 1024 * 1024;
export const PRACTICE_FILE_EXTENSIONS = ["pdf", "jpg", "jpeg", "png", "hwp", "hwpx"] as const;
export const PRACTICE_FILE_ACCEPT = PRACTICE_FILE_EXTENSIONS.map((e) => `.${e}`).join(",");
export const PRACTICE_FILE_NOTE = `파일은 ${PRACTICE_FILE_EXTENSIONS.filter((e) => e !== "jpeg").join(" · ")} 형식으로, 한 파일에 4MB까지 올릴 수 있어요.`;

/** 고를 때 바로 하는 검사 (서버가 파일 앞머리까지 다시 본다) — 통과하면 빈 문자열 */
export function checkPracticeFile(file: File): string {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!(PRACTICE_FILE_EXTENSIONS as readonly string[]).includes(ext)) return "pdf · jpg · png · hwp · hwpx 파일만 올릴 수 있어요.";
  if (file.size === 0) return "빈 파일은 올릴 수 없어요.";
  if (file.size > PRACTICE_FILE_MAX) return "파일은 4MB 까지 올릴 수 있어요.";
  return "";
}

/** 사전 제출 묶음 상태 (DB pre1_status · pre2_status) */
export type PreStatus = "미제출" | "진행 중" | "완료";

/**
 * 서류 하나의 학습자 쪽 상태.
 *  확인 완료      — 그 묶음을 교강사가 「완료」로 (더 올릴 수 없음)
 *  제출 완료      — 제출 표시(doc_*)가 켜져 있음 (파일을 냈거나 교강사가 확인)
 *  다시 올려 주세요 — 파일은 냈는데 교강사가 제출 표시를 끔
 *  미제출
 */
export type PracticeDocState = "확인 완료" | "제출 완료" | "다시 올려 주세요" | "미제출";
export function practiceDocState(groupStatus: PreStatus, checked: boolean, hasFile: boolean): PracticeDocState {
  if (groupStatus === "완료") return "확인 완료";
  if (checked) return "제출 완료";
  if (hasFile) return "다시 올려 주세요";
  return "미제출";
}

/** 실습 서류를 낼 수 있는 수강 상태 */
export const PRACTICE_OPEN_STATUSES = ["수강 대기", "수강 중"] as const;
