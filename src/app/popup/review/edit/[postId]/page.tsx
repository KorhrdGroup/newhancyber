import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import ReviewBoardForm from "@/components/course-registration/ReviewBoardForm";
import PopupShell from "@/components/my-classroom/PopupShell";
import { isDbConfigured } from "@/lib/db/client";
import { readMyReview, type MyReview } from "@/lib/db/reviews";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "수강후기 수정" };

/** 내 수강후기 고치기 (옛 user/bbs/bbsEdit.asp) — 쓴 사람만(남의 글 · 지운 글은 404) */
export default async function ReviewEditPopup({ params }: { params: Promise<{ postId: string }> }) {
  const { postId } = await params;
  if (!/^\d{1,9}$/.test(postId)) notFound();
  await connection();
  const member = await loadCurrentMember();
  if (member === null) {
    return (
      <PopupShell title="수강후기 수정">
        <p className="pp-text">로그인 후에 이용 할 수 있습니다.</p>
        <p className="ds-mt-16">
          <Link href={`/member/login?next=${encodeURIComponent(`/popup/review/edit/${postId}`)}`} className="ds-btn ds-btn--primary">
            로그인
          </Link>
        </p>
      </PopupShell>
    );
  }
  let review: MyReview | null | "failed" = "failed";
  if (isDbConfigured() && member !== "failed") {
    try {
      review = await readMyReview(member.memberId, Number(postId));
    } catch (err) {
      console.error("수강후기 수정 — 읽기 실패", errorSummary(err));
    }
  }
  if (review === null) notFound();
  if (review === "failed") {
    return (
      <PopupShell title="수강후기 수정">
        <p className="pp-text">지금은 후기를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>
      </PopupShell>
    );
  }
  // 036 전 후기는 별점이 본문 첫 줄에 있다(rating 비어 있음) — 고칠 때 별점을 새로 고르게 둔다
  return (
    <PopupShell title="수강후기 수정" footer={null}>
      <ReviewBoardForm
        edit={{ postId: review.postId, courseName: review.courseName, title: review.title, body: review.content, rating: review.rating, file: review.file }}
      />
    </PopupShell>
  );
}
