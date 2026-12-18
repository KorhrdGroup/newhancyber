import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMyAssessment } from "@/lib/classroom";
import { readDiscussionPost } from "@/lib/db/discussions";
import { getCurrentMember } from "@/lib/memberAuth";
import { checkPcGate } from "@/lib/pcGate";
import PopupShell from "@/components/my-classroom/PopupShell";
import PcGateNotice from "@/components/my-classroom/PcGateNotice";
import RoomGateNotice from "@/components/my-classroom/RoomGateNotice";
import { roomBlockedFor } from "@/lib/roomGate";
import DiscussionComments from "@/components/my-classroom/popups/DiscussionComments";

export const metadata: Metadata = { title: "토론 글" };

/**
 * 토론 글 보기 — 옛 user/stdMng/disRsView.asp: 제목 · 등록자 · 등록일 · 조회수 · 내용, 아래 댓글.
 * 열 때마다 조회수 1 (본인 글도 — 옛것과 같음). 그 차수 수강생만, 그 토론의 낸 글만 (DB 049).
 */
export default async function DiscussionPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string; type: string; postId: string }>;
  searchParams: Promise<{ a?: string | string[] }>;
}) {
  const { courseId, type, postId } = await params;
  const { a } = await searchParams;
  if (type !== "discussion") notFound();
  const submissionId = Number(postId);
  if (!Number.isSafeInteger(submissionId) || submissionId <= 0 || submissionId > 2147483647) notFound(); // DB INT 범위
  const la = await getMyAssessment(courseId, a, `/popup/assessments/${courseId}/discussion/post/${postId}?a=${a ?? ""}`);
  if (!la || la.kind !== "토론") notFound();
  const listHref = `/popup/assessments/${courseId}/discussion?a=${la.assessmentId}`;

  const member = await getCurrentMember(); // getMyAssessment 가 로그인을 이미 확인함
  if (!member) notFound();
  // 강의실 · 학습창 · 시험과 같은 기기 · 같은 IP 확인
  const gate = await checkPcGate(member.memberId);
  if (gate !== "ok") {
    return (
      <PopupShell title="토론" sub={la.courseName} footer={null}>
        <PcGateNotice gate={gate} />
      </PopupShell>
    );
  }
  // 강의실 들어가기와 같은 확인 (src/lib/roomGate.ts)
  const roomBlocked = await roomBlockedFor(member.memberId, la.classId, "study");
  if (roomBlocked) {
    return (
      <PopupShell title="토론" sub={la.courseName} footer={null}>
        <RoomGateNotice message={roomBlocked} courseId={String(la.classId)} inPopup />
      </PopupShell>
    );
  }
  const post = await readDiscussionPost(member.memberId, la.classId, la.assessmentId, submissionId, !member.viewer);
  if (!post) {
    // 그사이 지워졌거나 볼 수 없는 글 — 404 대신 목록으로
    return (
      <PopupShell title="토론" sub={la.courseName} footer={null}>
        <div className="pp-box">
          <p className="pp-text">글을 찾을 수 없어요. 지워졌거나 볼 수 없는 글이에요.</p>
          <div className="pp-actions pp-actions--sm">
            <Link href={listHref} className="ds-btn ds-btn--secondary ds-btn--lg">
              목록
            </Link>
          </div>
        </div>
      </PopupShell>
    );
  }

  return (
    <PopupShell title="토론" sub={la.courseName} footer={null}>
      <div className="pp-box">
        <p className="pp-note">{la.title}</p>
        <div className="pp-dis-head ds-mt-8">
          <h2>{post.title}</h2>
          <div className="pp-dis-meta">
            <span>
              등록자 <span className={post.mine ? "pp-mine" : undefined}>{post.author}</span>
            </span>
            <span>등록일 {post.date}</span>
            <span>조회수 {post.viewCount.toLocaleString("ko-KR")}</span>
          </div>
        </div>
        <p className="pp-post-body ds-mt-16">{post.body}</p>
        {post.mine && <p className="pp-note ds-mt-16">내 글은 토론 창(목록)의 「내 글」에서 고치거나 지울 수 있어요.</p>}
        <div className="pp-actions pp-actions--sm">
          <Link href={listHref} className="ds-btn ds-btn--secondary ds-btn--lg">
            목록
          </Link>
        </div>
      </div>
      <DiscussionComments
        classId={la.classId}
        assessmentId={la.assessmentId}
        submissionId={post.submissionId}
        comments={post.comments}
        canComment={post.canComment}
      />
    </PopupShell>
  );
}
