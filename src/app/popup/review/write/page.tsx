import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import ReviewBoardForm from "@/components/course-registration/ReviewBoardForm";
import PopupShell from "@/components/my-classroom/PopupShell";
import { isDbConfigured } from "@/lib/db/client";
import { listReviewCourses, type ReviewCourseOption } from "@/lib/db/reviews";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "수강후기 작성" };

/**
 * 수강후기 목록 「후기 작성」 (옛 user/bbs/bbsIn.asp) — 로그인 회원의 수강 과목(수강 취소 빼고)을 골라 쓴다.
 * 이미 후기를 쓴 과목은 고르기에서 뺀다(한 과목 한 편).
 */
export default async function ReviewWritePopup() {
  await connection();
  const member = await loadCurrentMember();
  if (member === null) {
    return (
      <PopupShell title="수강후기 작성">
        <p className="pp-text">로그인 후에 이용 할 수 있습니다.</p>
        <p className="ds-mt-16">
          <Link href={`/member/login?next=${encodeURIComponent("/popup/review/write")}`} className="ds-btn ds-btn--primary">
            로그인
          </Link>
        </p>
      </PopupShell>
    );
  }
  let courses: ReviewCourseOption[] | null = null;
  if (isDbConfigured() && member !== "failed") {
    try {
      courses = await listReviewCourses(member.memberId);
    } catch (err) {
      console.error("수강후기 작성 — 과목 읽기 실패", errorSummary(err));
    }
  }
  if (!courses) {
    return (
      <PopupShell title="수강후기 작성">
        <p className="pp-text">지금은 후기 쓰기 화면을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>
      </PopupShell>
    );
  }
  return (
    <PopupShell title="수강후기 작성" footer={null}>
      <p className="pp-text ds-mb-16">쓴 후기는 수강신청 &gt; 수강후기에 올라갑니다. 욕설이나 광고가 있으면 지워질 수 있습니다.</p>
      <ReviewBoardForm courses={courses} />
    </PopupShell>
  );
}
