import type { Metadata } from "next";
import { connection } from "next/server";
import FaqList from "@/components/learning-support/FaqList";
import { practiceFaqs } from "@/components/practice-support/faqData";
import { loadFaqs } from "@/lib/publicBoards";
import { isDbConfigured } from "@/lib/db/client";
import "@/styles/classroom.css";
import "@/styles/learning-extra.css";

export const metadata: Metadata = { title: "FAQ" };

/**
 * 실습지원 FAQ — 관리자 「게시판 관리 › 자주 묻는 질문」 가운데 분류 「실습」 글(board_posts.faq · category, 12/8 사용자 결정).
 * 예전 화면 예시 7개는 12/8 board_posts 로 옮겼다(분류 실습). 학점은행제 FAQ 와 같은 규칙:
 * 예시(faqData)는 DB 를 쓰지 않는 환경에서만, DB 를 읽었는데 0개면 「등록된 질문이 없습니다」, 읽기 실패면 안내.
 */
const CATEGORY = "실습";

export default async function PracticeFaqPage() {
  await connection(); // 빌드 때 굳히지 않고 요청마다 DB 에서 읽는다
  const { rows, failed } = await loadFaqs();
  const items = rows
    .filter((r) => r.category?.trim() === CATEGORY)
    .map((r) => ({ question: r.title, answer: (r.content ?? "").replace(/\r\n?/g, "\n").split("\n") }));
  const useSample = !isDbConfigured();
  const unavailable = failed && !useSample;

  return (
    <main className="wrapper">
      <FaqList
        title="실습지원 FAQ"
        desc="실습 일정·시간·기관에 대해 자주 묻는 질문입니다. 찾는 답이 없으면 1:1 문의를 남겨 주세요."
        sections={unavailable ? [] : [{ title: "실습지원", items: useSample ? practiceFaqs : items }]}
        unavailable={unavailable ? "지금은 질문을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요." : undefined}
      />
    </main>
  );
}
