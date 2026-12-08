import type { Metadata } from "next";
import { connection } from "next/server";
import FaqList from "@/components/learning-support/FaqList";
import { creditBankFaqs } from "@/components/credit-bank/faqData";
import { loadFaqs } from "@/lib/publicBoards";
import { isDbConfigured } from "@/lib/db/client";
import "@/styles/classroom.css";
import "@/styles/learning-extra.css";

export const metadata: Metadata = { title: "FAQ" };

/**
 * 학점은행제 FAQ — 관리자 「게시판 관리 › 자주 묻는 질문」 가운데 분류 「학점은행제」 글(board_posts.faq · category).
 * 예전 화면 FAQ 11개는 12/8 board_posts 로 옮겼다(이미 있던 1개는 빼고 10개, 분류 학점은행제).
 * 학습지원 FAQ 의 「학점은행제」 탭과 같은 글이다. 분류가 하나라 위쪽 분류 탭은 없다.
 * 예전 FAQ(faqData)는 DB 를 쓰지 않는 환경(빌드 · DB 없는 로컬)에서만 보인다 — 관리자가 글을 모두 지웠는데
 * 지운 예시가 다시 뜨지 않게, DB 를 읽었는데 0개면 「등록된 질문이 없습니다」.
 */
const CATEGORY = "학점은행제";

export default async function CreditBankFaqPage() {
  await connection(); // 빌드 때 굳히지 않고 요청마다 DB 에서 읽는다
  const { rows, failed } = await loadFaqs();
  const items = rows
    .filter((r) => r.category?.trim() === CATEGORY)
    .map((r) => ({ question: r.title, answer: (r.content ?? "").replace(/\r\n?/g, "\n").split("\n") }));
  const useSample = !isDbConfigured();
  // DB 가 설정됐는데 못 읽었으면 「불러올 수 없음」 — 예시를 실제 글처럼 보이지 않게
  const unavailable = failed && !useSample;

  return (
    <main className="wrapper">
      <FaqList
        title="학점은행제 FAQ"
        desc="학점은행제 제도와 학위 취득에 대해 자주 묻는 질문입니다. 찾는 답이 없으면 1:1 문의를 남겨 주세요."
        sections={unavailable ? [] : [{ title: CATEGORY, items: useSample ? creditBankFaqs : items }]}
        unavailable={unavailable ? "지금은 질문을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요." : undefined}
      />
    </main>
  );
}
