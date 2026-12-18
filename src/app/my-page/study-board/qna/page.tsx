import type { Metadata } from "next";
import Link from "next/link";
import PageTabs from "@/components/common/PageTabs";
import InquiryList, { type Inquiry } from "@/components/learning-support/extra/InquiryList";
import { kstDate } from "@/components/learning-support/DbBoard";
import { toReplies } from "@/components/learning-support/extra/MemberInquiries";
import ListFilter, { paramOf } from "@/components/my-page/a/ListFilter";
import MyPageShell from "@/components/my-page/MyPageShell";
import { isDbConfigured } from "@/lib/db/client";
import { listMyReplies, type MyReply } from "@/lib/db/myQuestions";
import { listMyQna, QNA_LIST_MAX, type QnaRow } from "@/lib/db/studyQna";
import { myPageBoardTabs } from "@/lib/navigation";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "학습 Q&A - 학습 게시판 - 마이페이지" };

const DESC = "수강 중인 과목의 공지와 학습 자료, 내 질문과 1:1 문의를 모아 볼 수 있습니다.";

/** DB 줄 → 펼침 목록 모양. 답변은 answer_content 가 있을 때만 */
const toItems = (rows: QnaRow[], replies: Map<number, MyReply[]>): Inquiry[] =>
  rows.map((r) => ({
    id: String(r.postId),
    tag: r.course,
    title: r.title,
    date: kstDate(r.createdAt),
    body: r.content ?? "",
    file: r.fileId && r.fileName ? { id: r.fileId, name: r.fileName } : null,
    answer: r.answerContent
      ? {
          date: r.answeredAt ? kstDate(r.answeredAt) : "",
          body: r.answerContent,
          by: r.answeredBy,
          title: r.answerTitle,
          file: r.answerFileId && r.answerFileName ? { id: r.answerFileId, name: r.answerFileName } : null,
        }
      : undefined,
    more: toReplies(replies.get(r.postId)),
  }));

/**
 * U28 학습 게시판 — 학습 Q&A. 옛 /stdMng/stdQuestionList 처럼 내가 수강 과목 교강사에게 남긴 질문과 답변만 (src/lib/db/studyQna.ts).
 * 답은 교강사 사이트 「학습 Q&A」 · 관리자 「학습 게시판 관리」가 단다. 목록은 1:1 문의와 같은 펼침 목록.
 */
export default async function StudyBoardQnaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const search = { title: paramOf(sp.tit), content: paramOf(sp.content) };
  const searching = search.title !== "" || search.content !== "";
  const member = isDbConfigured() ? await loadCurrentMember() : "failed";
  let rows: QnaRow[] | null = null;
  let replies = new Map<number, MyReply[]>();
  if (member && member !== "failed") {
    try {
      [rows, replies] = await Promise.all([listMyQna(member.memberId, search), listMyReplies(member.memberId, "study_qna")]);
    } catch (err) {
      console.error("학습 Q&A 목록 읽기 실패", errorSummary(err));
    }
  }
  const items = rows ? toItems(rows, replies) : [];

  return (
    <MyPageShell title="학습 게시판" desc={DESC}>
      <PageTabs items={myPageBoardTabs} />
      {rows && (
        <ListFilter
          action="/my-page/study-board/qna"
          fields={[
            { kind: "text", name: "tit", label: "제목", value: search.title },
            { kind: "text", name: "content", label: "내용", value: search.content },
          ]}
        />
      )}
      <div className="lx-board-bar">
        {rows ? (
          <p className="lx-board-count">
            {items.length >= QNA_LIST_MAX ? "최근 " : "총 "}
            <strong>{items.length}</strong>건
          </p>
        ) : (
          <span />
        )}
        <Link href="/my-page/study-board/qna/write" className="ds-btn ds-btn--primary">
          질문하기
        </Link>
      </div>
      {member === null ? (
        <div className="cr-empty">
          <p>학습 Q&A 는 로그인한 뒤 이용할 수 있어요. 내가 남긴 질문과 답변도 로그인하면 볼 수 있습니다.</p>
          <p className="ds-mt-16">
            <Link href={`/member/login?next=${encodeURIComponent("/my-page/study-board/qna")}`} className="ds-btn ds-btn--primary">
              로그인
            </Link>
          </p>
        </div>
      ) : !rows ? (
        <p className="cr-empty">지금은 질문을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>
      ) : (
        <InquiryList items={items} board="study_qna" editBase="/my-page/study-board/qna/write" emptyText={searching ? "검색 결과가 없습니다." : "남긴 질문이 없습니다."} waitingText="담당 교강사가 확인한 뒤 답해 드려요." />
      )}
    </MyPageShell>
  );
}
