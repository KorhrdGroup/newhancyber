/** 학습 Q&A 글자 수 — 쓰기 화면(maxLength)과 서버 검사가 같이 쓴다. 제목은 DB NVARCHAR(200) 안 */
export const QNA_TITLE_MAX = 100;
export const QNA_CONTENT_MAX = 5000;

/** 1:1 문의 · 학습 Q&A 질문 첨부 (DB 052) — 한 개 · 4MB. 서버 검사는 src/lib/qnaUpload.ts */
export const QNA_FILE_MAX = 4 * 1024 * 1024;
export const QNA_FILE_EXTS = ["pdf", "hwp", "hwpx", "doc", "docx", "xls", "xlsx", "txt", "jpg", "jpeg", "png", "gif", "zip"] as const;
export const QNA_FILE_ACCEPT = QNA_FILE_EXTS.map((e) => `.${e}`).join(",");
/** 보내기 전에 브라우저에서 보는 크기 — 서버 한도(4.5MB)를 넘으면 안내 대신 요청이 끊겨 쓴 글이 사라지므로 */
export const qnaFileTooBig = (form: HTMLFormElement) => {
  const f = (form.elements.namedItem("file") as HTMLInputElement | null)?.files?.[0];
  return Boolean(f && f.size > QNA_FILE_MAX);
};
