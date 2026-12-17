import { sanitizeRichText } from "@/lib/richText";

/** LMS 편집기로 쓴 글 보기 (DB 062 — 과목 소개 · 목표). 저장할 때 거른 글이지만 보여 줄 때 한 번 더 거른다. 모양은 classroom.css `.rich-text` */
export default function RichText({ html }: { html: string }) {
  return <div className="rich-text" dangerouslySetInnerHTML={{ __html: sanitizeRichText(html) }} />;
}
