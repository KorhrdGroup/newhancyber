import type { Metadata } from "next";
import Link from "next/link";
import PageTabs from "@/components/common/PageTabs";
import { QuestionNotEditable } from "@/components/learning-support/extra/MemberInquiries";
import MyPageShell from "@/components/my-page/MyPageShell";
import QnaWriteForm from "@/components/my-page/a/QnaWriteForm";
import { isDbConfigured } from "@/lib/db/client";
import { listMyQnaClasses, type QnaClassOption } from "@/lib/db/studyQna";
import { myPageBoardTabs } from "@/lib/navigation";
import { errorSummary, loadCurrentMember, loadMyQuestion } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "학습 Q&A 질문하기 - 마이페이지" };

const SELF = "/my-page/study-board/qna/write";

/** U28 학습 게시판 — 학습 Q&A 질문하기. 과목은 내 「수강 중」 차수만, ?c=차수 번호면 그 과목을 미리 골라 둔다 */
export default async function QnaWritePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const c = sp.c;
  const wanted = Number(Array.isArray(c) ? c[0] : c);
  const member = isDbConfigured() ? await loadCurrentMember() : "failed";
  let classes: QnaClassOption[] | null = null;
  if (member && member !== "failed") {
    try {
      classes = await listMyQnaClasses(member.memberId);
    } catch (err) {
      console.error("학습 Q&A 과목 읽기 실패", errorSummary(err));
    }
  }

  // ?edit=글 번호 — 답변 전 내 질문 고치기 (DB 064)
  const edit = sp.edit !== undefined && member && member !== "failed" ? await loadMyQuestion(member.memberId, "study_qna", sp.edit) : undefined;

  return (
    <MyPageShell title="학습 게시판" desc="수강 중인 과목의 공지와 학습 자료, 내 질문과 1:1 문의를 모아 볼 수 있습니다.">
      <PageTabs items={myPageBoardTabs} />
      {member === null ? (
        <div className="cr-empty">
          <p>질문은 로그인한 뒤 남길 수 있어요.</p>
          <p className="ds-mt-16">
            <Link href={`/member/login?next=${encodeURIComponent(SELF)}`} className="ds-btn ds-btn--primary">
              로그인
            </Link>
          </p>
        </div>
      ) : !classes || edit === "failed" ? (
        <p className="cr-empty">지금은 질문을 남길 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>
      ) : edit === null ? (
        <QuestionNotEditable listHref="/my-page/study-board/qna" />
      ) : (
        <QnaWriteForm edit={edit} classes={classes} defaultClassId={Number.isSafeInteger(wanted) ? wanted : null} />
      )}
    </MyPageShell>
  );
}
