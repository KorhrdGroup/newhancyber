"use server";

import { isDbConfigured } from "@/lib/db/client";
import { deleteMyQuestion } from "@/lib/db/myQuestions";
import { getCurrentMember } from "@/lib/memberAuth";
import { errorSummary } from "@/lib/publicBoards";

const FAILED = "지금은 지울 수 없어요. 잠시 뒤 다시 시도해 주세요.";

/** 내 1:1 문의 · 학습 Q&A 지우기 — 답변 전 자기 글만 (DB 064) */
export async function deleteMyQuestionAction(board: "qna" | "study_qna", postId: number): Promise<{ ok: boolean; message: string }> {
  if ((board !== "qna" && board !== "study_qna") || !Number.isSafeInteger(postId) || postId <= 0 || postId > 2147483647) return { ok: false, message: "잘못된 요청이에요." };
  if (!isDbConfigured()) return { ok: false, message: FAILED };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, message: "로그인이 풀렸어요. 다시 로그인한 뒤 지워 주세요." };
    const r = await deleteMyQuestion(member.memberId, board, postId);
    if (r === "answered") return { ok: false, message: "그사이 답변이 달려 지울 수 없어요. 새로 고침하면 답변을 볼 수 있어요." };
    if (r === "notFound") return { ok: false, message: "이미 지운 글이에요. 새로 고침해 주세요." };
    return { ok: true, message: "지웠어요." };
  } catch (err) {
    console.error("내 질문 지우기 실패", errorSummary(err));
    return { ok: false, message: FAILED };
  }
}
