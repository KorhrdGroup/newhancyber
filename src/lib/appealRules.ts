/**
 * 이의신청 — 화면과 서버가 같이 쓰는 규칙. 구분 이름은 dbo.appeals.kind CHECK · 교강사 사이트(src/lib/study.ts)와 같다.
 */
export type AppealGroup = "exam" | "etc";

/** 성적 이의신청 — 시험 문항 (교강사 「이의신청 관리」) */
export const EXAM_APPEAL_KINDS = ["중간고사", "기말고사", "퀴즈"] as const;
/** 기타 이의신청 (교강사 「기타 이의신청 관리」) */
export const ETC_APPEAL_KINDS = ["과제", "토론", "학습심화활동", "진도", "출석", "기타"] as const;
export type EtcAppealKind = (typeof ETC_APPEAL_KINDS)[number];

export const APPEAL_TITLE_MAX = 100;
/** 내용 글자 수 (DB 는 NVARCHAR(MAX) — 교강사 화면이 읽기 좋게 줄인다) */
export const APPEAL_CONTENT_MAX = 2000;

/** 성적 이의신청은 제목 칸이 DB 에 없어 내용 첫 줄로 넣는다 (사용자 결정 11/30) */
export const examAppealContent = (title: string, body: string) => `제목: ${title}\n${body}`;
