"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteMyQuestionAction } from "@/app/learning-support/inquiry/questionActions";

/** 답변 전 내 질문 — 고치기 · 지우기 (옛 usr_board_edit.asp · ajaxQnaDel.asp). 지우기는 그 자리에서 한 번 더 묻는다 */
export default function MyQuestionActions({ board, postId, editHref }: { board: "qna" | "study_qna"; postId: string; editHref: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const remove = () =>
    start(async () => {
      try {
        const r = await deleteMyQuestionAction(board, Number(postId));
        if (r.ok) router.refresh();
        else setError(r.message);
      } catch {
        setError("지금은 지울 수 없어요. 잠시 뒤 다시 시도해 주세요.");
      }
    });

  return (
    <div className="lx-question-actions">
      {error ? (
        <p className="ds-text-danger" role="alert">
          {error}
        </p>
      ) : (
        asking && <p role="alert">이 글을 지울까요? 지운 글은 되돌릴 수 없어요.</p>
      )}
      {asking ? (
        <>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => { setAsking(false); setError(null); }} disabled={pending}>
            취소
          </button>
          <button type="button" className="ds-btn ds-btn--primary ds-btn--sm" onClick={remove} disabled={pending}>
            {pending ? "지우는 중…" : "지우기"}
          </button>
        </>
      ) : (
        <>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setAsking(true)}>
            지우기
          </button>
          <Link href={editHref} className="ds-btn ds-btn--secondary ds-btn--sm">
            고치기
          </Link>
        </>
      )}
    </div>
  );
}
