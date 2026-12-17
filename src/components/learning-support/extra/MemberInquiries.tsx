import Link from "next/link";
import type { InquiryRow } from "@/lib/db/boardPosts";
import type { MyReply } from "@/lib/db/myQuestions";
import { kstDate } from "../DbBoard";
import type { Inquiry } from "./InquiryList";

/** DB 줄 → 1:1 문의 목록(InquiryList) 모양. 답변은 answer_content 가 있을 때만, 관리자 공지는 답변 없이 「공지」 */
export function toInquiries(rows: InquiryRow[], replies?: Map<number, MyReply[]>): Inquiry[] {
  return rows.map((r) => ({
    id: String(r.postId),
    notice: r.isNotice,
    title: r.title,
    date: kstDate(r.createdAt),
    body: r.content ?? "",
    file: r.fileId && r.fileName ? { id: r.fileId, name: r.fileName } : null,
    answer: r.answerContent?.trim()
      ? {
          date: r.answeredAt ? kstDate(r.answeredAt) : "",
          body: r.answerContent,
          title: r.answerTitle,
          file: r.answerFileId && r.answerFileName ? { id: r.answerFileId, name: r.answerFileName } : null,
        }
      : undefined,
    more: toReplies(replies?.get(r.postId)),
  }));
}

/** 이어진 답변(DB 064) → 펼침 목록 모양 */
export const toReplies = (rows: MyReply[] | undefined): Inquiry["more"] =>
  (rows ?? []).map((x) => ({ id: x.replyId, date: kstDate(x.createdAt), title: x.title, body: x.content, by: x.by, file: x.fileId && x.fileName ? { id: x.fileId, name: x.fileName } : null }));

/** 로그인하지 않았을 때 1:1 문의 자리 — 목록 대신 로그인 안내 */
export function InquiryLoginNeeded() {
  return (
    <div className="cr-empty">
      <p>1:1 문의는 로그인한 뒤 이용할 수 있어요. 내가 남긴 문의와 답변도 로그인하면 볼 수 있습니다.</p>
      <p className="ds-mt-16">
        <Link href="/member/login" className="ds-btn ds-btn--primary">
          로그인
        </Link>
      </p>
    </div>
  );
}

/** 로그인 상태를 읽지 못했을 때 (DB 장애 등) */
export function InquiryUnavailable() {
  return <p className="cr-empty">지금은 문의를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>;
}

/** 고치려는 글에 답변이 달렸거나 지워졌을 때 */
export function QuestionNotEditable({ listHref }: { listHref: string }) {
  return (
    <div className="cr-empty">
      <p>고칠 수 없는 글이에요. 답변이 달린 글은 고칠 수 없어요.</p>
      <p className="ds-mt-16">
        <Link href={listHref} className="ds-btn ds-btn--primary">
          목록으로
        </Link>
      </p>
    </div>
  );
}
