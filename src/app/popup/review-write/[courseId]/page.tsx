import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { reviewHref } from "@/components/course-registration/reviewData";
import PopupShell from "@/components/my-classroom/PopupShell";
import ReviewForm from "@/components/my-classroom/popups/ReviewForm";
import { getCourse } from "@/components/my-classroom/classroomData";
import { isDbConfigured } from "@/lib/db/client";
import { getReviewTarget, type ReviewTarget } from "@/lib/db/reviews";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "수강후기 쓰기" };

const NOTE = "쓴 후기는 수강신청 > 수강후기에 올라갑니다. 욕설이나 광고가 있으면 지워질 수 있습니다.";

/**
 * 수강후기 쓰기 — courseId = 나의 강의실 「종료된 과목」의 차수 번호(class_id). DB: 그 회원의 수강(수강 취소 빼고 — 옛 bbsIn.asp), 한 과목 한 편.
 * DB 설정이 없으면 샘플(classroomData).
 */
export default async function ReviewWritePopup({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  if (!isDbConfigured()) {
    const course = getCourse(courseId);
    return (
      <PopupShell title="수강후기 쓰기" sub={course.title} footer={null}>
        <p className="pp-text ds-mb-16">{NOTE}</p>
        <ReviewForm />
      </PopupShell>
    );
  }

  await connection();
  const classId = Number(courseId);
  const member = await loadCurrentMember();
  if (member === null) {
    return (
      <PopupShell title="수강후기 쓰기">
        <p className="pp-text">수강후기는 로그인한 뒤 쓸 수 있어요.</p>
        <p className="ds-mt-16">
          <Link href={`/member/login?next=${encodeURIComponent(`/popup/review-write/${courseId}`)}`} className="ds-btn ds-btn--primary">
            로그인
          </Link>
        </p>
      </PopupShell>
    );
  }
  let target: ReviewTarget | null = null;
  let failed = member === "failed";
  if (!failed && member !== "failed" && Number.isInteger(classId) && classId > 0) {
    try {
      target = await getReviewTarget(member.memberId, classId);
    } catch (err) {
      console.error("수강후기 — 과목 읽기 실패", errorSummary(err));
      failed = true;
    }
  }
  if (failed) {
    return (
      <PopupShell title="수강후기 쓰기">
        <p className="pp-text">지금은 후기 쓰기 화면을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>
      </PopupShell>
    );
  }
  if (!target) {
    return (
      <PopupShell title="수강후기 쓰기">
        <p className="pp-text">수강한 과목에만 후기를 쓸 수 있어요.</p>
      </PopupShell>
    );
  }
  if (target.postId) {
    return (
      <PopupShell title="수강후기 쓰기" sub={target.courseName}>
        <p className="pp-text">이 과목에는 이미 후기를 썼어요.</p>
        <p className="ds-mt-16">
          <a href={reviewHref(target.postId)} target="_blank" rel="noreferrer" className="ds-btn ds-btn--secondary">
            쓴 후기 보기
          </a>
        </p>
      </PopupShell>
    );
  }
  return (
    <PopupShell title="수강후기 쓰기" sub={target.courseName} footer={null}>
      <p className="pp-text ds-mb-16">{NOTE}</p>
      <ReviewForm classId={classId} />
    </PopupShell>
  );
}
