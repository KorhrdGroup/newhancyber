"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { discussionCommentAction } from "@/app/popup/exam/actions";

const COMMENT_MAX = 2000;

type Comment = { commentId: number; author: string; date: string; content: string; edited: boolean; mine: boolean };

/**
 * 토론 글의 댓글 — 옛 disRsView.asp 아래 「댓글 n · 등록」, 자기 댓글은 수정(그 자리에서) · 삭제.
 * 삭제는 확인 창 대신 그 줄에서 한 번 더 묻는다. 결과는 화면 안에.
 */
export default function DiscussionComments({
  classId,
  assessmentId,
  submissionId,
  comments,
  canComment,
}: {
  classId: number;
  assessmentId: number;
  submissionId: number;
  comments: Comment[];
  canComment: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [askDeleteId, setAskDeleteId] = useState<number | null>(null);
  /** 안내를 어디에 보일지 — 댓글 쓰기 칸 아래(null) 또는 그 댓글 줄 아래 */
  const [messageAt, setMessageAt] = useState<number | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSending, startSending] = useTransition();
  const router = useRouter();

  const run = (target: { submissionId: number } | { commentId: number }, content: string | null, done: () => void) => {
    setMessage(null);
    const at = "commentId" in target ? target.commentId : null;
    setMessageAt(at);
    startSending(async () => {
      try {
        const r = await discussionCommentAction(classId, assessmentId, target, content);
        if (r.needLogin) {
          router.push(`/member/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          return;
        }
        // 지운 댓글은 줄이 사라지니 성공 안내는 위에, 거절 · 오류는 그 줄 아래에
        if (r.ok && content === null) setMessageAt(null);
        setMessage({ ok: r.ok, text: r.message });
        setAskDeleteId(null);
        if (r.ok) {
          done();
          router.refresh();
        }
      } catch {
        setAskDeleteId(null);
        setMessage({ ok: false, text: "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) {
      setMessageAt(null);
      return setMessage({ ok: false, text: "댓글을 적어 주세요." });
    }
    run({ submissionId }, draft, () => setDraft(""));
  };

  return (
    <div className="pp-box">
      <h3 className="pp-box-title">댓글 {comments.length}</h3>
      {canComment ? (
        <form onSubmit={add}>
          <label className="ds-label" htmlFor="dis-comment">
            댓글 쓰기
          </label>
          <textarea id="dis-comment" className="ds-textarea" value={draft} maxLength={COMMENT_MAX} onChange={(e) => setDraft(e.target.value)} />
          <div className="pp-row pp-row--between ds-mt-8">
            <span className="pp-note">
              {draft.length.toLocaleString("ko-KR")} / {COMMENT_MAX.toLocaleString("ko-KR")}자
            </span>
            <button type="submit" className="ds-btn ds-btn--primary ds-btn--sm" disabled={isSending}>
              등록
            </button>
          </div>
        </form>
      ) : (
        <p className="pp-note">수강 중인 학습자만 댓글을 쓸 수 있어요.</p>
      )}
      {message && messageAt === null && (
        <p className={`ds-mt-8 ${message.ok ? "pp-note" : "ds-text-danger"}`} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      {comments.length === 0 && <p className="pp-note ds-mt-12">아직 댓글이 없어요.</p>}
      {comments.map((c) => (
        <div key={c.commentId} className="pp-post">
          <div className="pp-post-head">
            <span className={c.mine ? "pp-mine" : undefined}>{c.author}</span>
            <span>
              {c.date}
              {c.edited && " (수정됨)"}
            </span>
          </div>
          {editId === c.commentId ? (
            <div className="ds-mt-8">
              <label className="ds-label" htmlFor={`dis-edit-${c.commentId}`}>
                댓글 고치기
              </label>
              <textarea
                id={`dis-edit-${c.commentId}`}
                className="ds-textarea"
                value={editText}
                maxLength={COMMENT_MAX}
                onChange={(e) => setEditText(e.target.value)}
              />
              <div className="pp-comment-tools ds-mt-8">
                <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setEditId(null)} disabled={isSending}>
                  취소
                </button>
                <button
                  type="button"
                  className="ds-btn ds-btn--primary ds-btn--sm"
                  disabled={isSending}
                  onClick={() => {
                    if (!editText.trim()) {
                      setMessageAt(c.commentId);
                      return setMessage({ ok: false, text: "댓글을 적어 주세요." });
                    }
                    run({ commentId: c.commentId }, editText, () => setEditId(null));
                  }}
                >
                  완료
                </button>
              </div>
            </div>
          ) : (
            <p className="pp-post-body">{c.content}</p>
          )}
          {message && messageAt === c.commentId && (
            <p className={`ds-mt-8 ${message.ok ? "pp-note" : "ds-text-danger"}`} role={message.ok ? "status" : "alert"}>
              {message.text}
            </p>
          )}
          {c.mine && canComment && editId !== c.commentId && (
            <div className="pp-comment-tools ds-mt-8">
              {askDeleteId === c.commentId ? (
                <>
                  <span className="ds-text-danger pp-note">이 댓글을 지울까요?</span>
                  <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setAskDeleteId(null)} disabled={isSending}>
                    취소
                  </button>
                  <button
                    type="button"
                    className="ds-btn ds-btn--danger ds-btn--sm"
                    disabled={isSending}
                    onClick={() => run({ commentId: c.commentId }, null, () => setAskDeleteId(null))}
                  >
                    지우기
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="ds-btn ds-btn--ghost ds-btn--sm"
                    onClick={() => {
                      setEditId(c.commentId);
                      setEditText(c.content);
                      setAskDeleteId(null);
                    }}
                  >
                    수정
                  </button>
                  <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => setAskDeleteId(c.commentId)}>
                    삭제
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
