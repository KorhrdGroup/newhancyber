import type { Metadata } from "next";
import InquiryWriteForm from "@/components/learning-support/extra/InquiryWriteForm";
import { InquiryLoginNeeded, InquiryUnavailable, QuestionNotEditable } from "@/components/learning-support/extra/MemberInquiries";
import { loadCurrentMember, loadMyQuestion } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "1:1 문의하기" };

/** 1:1 문의하기 — 로그인한 회원만 쓴다(저장은 서버 액션이 로그인을 한 번 더 본다) */
export default async function LearningInquiryWritePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const member = await loadCurrentMember();
  const editRaw = (await searchParams).edit;
  // ?edit=글 번호 — 답변 전 내 문의 고치기 (DB 064)
  const edit = editRaw !== undefined && member && member !== "failed" ? await loadMyQuestion(member.memberId, "qna", editRaw) : undefined;
  return (
    <main className="wrapper">
      <div className="container lx-page lx-page--top lx-page--plain">
        <h1 className="page-title">{editRaw !== undefined ? "1:1 문의 고치기" : "1:1 문의하기"}</h1>
        <p className="lx-desc">답변이 등록되면 1:1 문의 목록에서 확인하실 수 있습니다.</p>
        {member === null ? <InquiryLoginNeeded /> : member === "failed" ? <InquiryUnavailable /> : edit === "failed" ? <InquiryUnavailable /> : edit === null ? <QuestionNotEditable listHref="/learning-support/inquiry" /> : <InquiryWriteForm edit={edit} />}
      </div>
    </main>
  );
}
