import { acceptsZip, fileAcceptFor, fileExtensionsFor, fileKindsText, fileSlotsFor } from "@/lib/practicumDocs";

/**
 * 실습 사전 서류 — 화면과 서버가 같이 쓰는 규칙 (DB 031 practicum_files · 011 practicum_records · 044 practicum_docs).
 * 서류 상태 · 다시 세기 SQL 은 관리자 · 교강사 사이트와 같은 src/lib/practicumDocs.ts (세 곳 같은 파일).
 * 서류 이름(dbName)은 교강사 사이트 실습 수강 관리 · DB CHECK 와 같다.
 *   1차 사전 제출(pre1_status): 성적증명서 · 개인정보동의서 · 실습생 프로파일
 *   2차 사전 제출(pre2_status): 실습 일정표 · 실습 기관 현황서
 * 원본에 있던 「기본정보」는 DB 에 둘 곳이 없어 빠졌다 — 회원 정보(마이페이지)로 대신한다.
 */
export const PRACTICE_DOCS = [
  { id: "transcript", dbName: "성적증명서", label: "성적증명서", group: 1, column: "doc_transcript", description: "선이수 과목이 보이는 성적증명서와 이수 과목 체크", how: "출신 학교 또는 학점은행에서 발급", hasForm: false },
  { id: "privacy", dbName: "개인정보동의서", label: "개인정보활용동의서", group: 1, column: "doc_privacy", description: "실습기관 배정을 위한 개인정보 제공 동의", how: "서식을 내려받아 서명 후 스캔", hasForm: true },
  { id: "profile", dbName: "실습생 프로파일", label: "실습생 프로파일", group: 1, column: "doc_profile", description: "자기소개와 실습 목표", how: "서식에 작성", hasForm: true },
  { id: "schedule", dbName: "실습 일정표", label: "실습일정표", group: 2, column: "doc_schedule", description: "실습 기간과 요일별 시간", how: "실습기관과 정한 일정을 서식에 작성", hasForm: true },
  { id: "agency", dbName: "실습 기관 현황서", label: "실습기관현황서", group: 2, column: "doc_agency", description: "실습기관 현황서 · 실습 기관 선정 확인서 · 실습 지도자 자격증 사본", how: "실습기관에서 작성·직인 (파일 3개)", hasForm: true },
] as const;

/**
 * 실습일지 (DB 045 — 옛 PRA_CONT 078008 · popPraReport) — 사전 서류와 같은 서류 줄 하나지만 묶음 밖.
 * 교강사 · 관리자가 「완료」로 하면 점수 · 피드백이 붙고, 학습자는 그때 본다. zip 도 받는다.
 */
export const PRACTICE_JOURNAL = {
  id: "journal", dbName: "실습일지", label: "실습일지", group: 0, column: null,
  description: "실습 기간 동안 쓴 실습일지 (여러 파일이면 zip 으로 묶어서)", how: "실습일지 서식에 작성", hasForm: false,
} as const;
/** 서류 창이 다루는 모든 서류 (사전 서류 5 + 실습일지) */
export const PRACTICE_ALL_DOCS = [...PRACTICE_DOCS, PRACTICE_JOURNAL] as const;

export type PracticeDocId = (typeof PRACTICE_ALL_DOCS)[number]["id"];
export type PracticeDocDbName = (typeof PRACTICE_ALL_DOCS)[number]["dbName"];
export const practiceDocById = (id: string) => PRACTICE_ALL_DOCS.find((d) => d.id === id);
export const isPracticeJournal = (d: { id: string } | null | undefined) => d?.id === PRACTICE_JOURNAL.id;

/** 한 파일 4MB — Vercel 서버 액션 한도(4.5MB, next.config) 안. DB 는 10MB 까지 받는다 */
export const PRACTICE_FILE_MAX = 4 * 1024 * 1024;
/** 그 서류에서 받는 확장자 · 고르기 칸 accept · 안내 — 관리자 · 교강사와 같은 규칙(src/lib/practicumDocs.ts, 옛 extChk · extChkWithZip) */
type DocRef = { id: string } | null | undefined;
const keyOf = (d: DocRef) => (d ? { key: d.id } : null);
export const practiceExtensionsFor = (d: DocRef): readonly string[] => fileExtensionsFor(keyOf(d));
export const practiceAcceptFor = (d: DocRef) => fileAcceptFor(keyOf(d));
export const practiceFileNoteFor = (d: DocRef) =>
  `파일은 ${fileKindsText(keyOf(d))} 형식으로, 한 파일에 4MB까지 올릴 수 있어요.${acceptsZip(keyOf(d)) ? " 여러 파일이면 zip 으로 묶고, 4MB 가 넘으면 pdf 로 줄여 주세요." : ""}`;
/** 서류 전체 안내 (표 위) */
export const PRACTICE_FILE_NOTE = `파일은 ${fileKindsText(null)} 형식으로, 한 파일에 4MB까지 올릴 수 있어요. 성적증명서 · 실습생 프로파일 · 실습일정표 · 실습일지는 zip 도 돼요.`;

/** 고를 때 바로 하는 검사 (서버가 파일 앞머리까지 다시 본다) — 통과하면 빈 문자열 */
export function checkPracticeFile(file: File, doc: DocRef): string {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!practiceExtensionsFor(doc).includes(ext)) return `${fileKindsText(keyOf(doc))} 파일만 올릴 수 있어요.`;
  if (file.size === 0) return "빈 파일은 올릴 수 없어요.";
  if (file.size > PRACTICE_FILE_MAX) return "파일은 4MB 까지 올릴 수 있어요.";
  return "";
}

/** 서류 창에서만 내는 서류 — 성적증명서(이수 과목 체크) · 실습기관현황서(파일 세 개). 표에서 바로 올리지 않는다 */
export const uploadsInWindow = (d: { id: string }) => d.id === "transcript" || d.id === "agency";

/** 그 서류의 파일 칸 — 실습기관현황서만 셋 (DB 056) */
export const practiceSlotsFor = (d: { id: string; dbName: string; label: string }) => fileSlotsFor({ key: d.id, docType: d.dbName, label: d.label });

/** 실습 예정 지역 길이 (DB practicum_records.sido · gugun) */
export const PRACTICE_SIDO_MAX = 20;
export const PRACTICE_GUGUN_MAX = 30;

/** 사전 제출 묶음 상태 (DB pre1_status · pre2_status) */
export type PreStatus = "미제출" | "진행 중" | "완료";

/**
 * 서류 하나의 학습자 쪽 상태 — DB 044 practicum_docs.status 를 학습자 말로 (줄이 없으면 미제출).
 *  제출 · 재제출 — 냈고 교강사 · 관리자가 확인할 차례
 *  수정 요청    — 교강사 · 관리자가 고쳐 내라고 함 (다시 올리면 재제출)
 *  확인 완료    — 교강사 · 관리자가 완료로 (더 올릴 수 없음)
 */
export type PracticeDocState = "미제출" | "제출" | "수정 요청" | "재제출" | "확인 완료";
export function practiceDocState(status: string | null | undefined): PracticeDocState {
  if (status === "완료") return "확인 완료";
  if (status === "수정요청") return "수정 요청";
  if (status === "제출" || status === "재제출") return status;
  return "미제출";
}

/** 학습자가 서류와 함께 적는 내용 (옛 contents) — DB note 1,000자 */
export const PRACTICE_NOTE_MAX = 1000;
/** 서류 댓글 (DB 044 practicum_doc_comments) — 2,000자 */
export const PRACTICE_COMMENT_MAX = 2000;

/** 실습 서류를 낼 수 있는 수강 상태 */
export const PRACTICE_OPEN_STATUSES = ["수강 대기", "수강 중"] as const;
