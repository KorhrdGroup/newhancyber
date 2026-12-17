"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteDiscussionAction, submitWritingAction } from "@/app/popup/exam/actions";

const TITLE_MAX = 200;

/**
 * 토론 글쓰기 — 옛 user/stdMng/disRsIn.asp · disRsEdit.asp: 제목 + 내용, 회차마다 글 하나. 낸 뒤에도 채점 전 · 기간 안이면
 * 고치거나 지운다(disRsDel). 다른 학습자 댓글이 달린 글은 서버가 막는다. 지우기는 확인 창 대신 화면 안에서 한 번 더 묻는다. 결과도 화면 안에.
 */
export default function DiscussionWriteForm({
  classId,
  assessmentId,
  initialTitle,
  initialBody,
}: {
  classId: number;
  assessmentId: number;
  initialTitle?: string;
  initialBody?: string;
}) {
  const hasPost = initialBody !== undefined;
  const [title, setTitle] = useState(initialTitle ?? "");
  const [body, setBody] = useState(initialBody ?? "");
  const [askDelete, setAskDelete] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSending, startSending] = useTransition();
  const router = useRouter();

  const after = (r: { ok: boolean; message: string; needLogin?: boolean }) => {
    if (r.needLogin) {
      router.push(`/member/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    setMessage({ ok: r.ok, text: r.message });
    if (r.ok) {
      window.opener?.location.reload(); // 강의실 「참여 완료」 표시
      router.refresh(); // 이 창의 글 목록 · 내 글
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setAskDelete(false);
    if (!title.trim()) return setMessage({ ok: false, text: "제목을 적어 주세요." });
    if (!body.trim()) return setMessage({ ok: false, text: "내용을 적어 주세요." });
    setMessage(null);
    startSending(async () => {
      try {
        after(await submitWritingAction(classId, assessmentId, body, title));
      } catch {
        setMessage({ ok: false, text: "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });
  };

  const remove = () => {
    setMessage(null);
    startSending(async () => {
      try {
        const r = await deleteDiscussionAction(classId, assessmentId);
        setAskDelete(false); // 거절돼도 「지울까요?」를 거둔다 (안내와 반대되는 말이 함께 남지 않게)
        if (r.ok) {
          setTitle("");
          setBody("");
        }
        after(r);
      } catch {
        setAskDelete(false);
        setMessage({ ok: false, text: "지우지 못했어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });
  };

  return (
    <form onSubmit={submit}>
      <h3 className="pp-box-title">{hasPost ? "내 글" : "글쓰기"}</h3>
      <div className="pp-field">
        <label className="ds-label" htmlFor="dis-title">
          제목
        </label>
        <input id="dis-title" className="ds-input" value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="pp-field">
        <label className="ds-label" htmlFor="dis-body">
          내용
        </label>
        <textarea id="dis-body" className="ds-textarea" placeholder="토론 주제에 대한 내 생각을 적어 주세요." value={body} onChange={(e) => setBody(e.target.value)} />
        <p className="pp-note ds-mt-4 ds-text-right">{body.length}자</p>
      </div>
      {message && (
        <p className={message.ok ? "pp-note" : "ds-text-danger"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      {askDelete && (
        <p className="ds-text-danger" role="alert">
          글을 지울까요? 이 글에 단 내 댓글도 함께 지워져요. (다른 학습자 댓글이 달린 글은 지울 수 없어요.)
        </p>
      )}
      <div className="pp-actions">
        {hasPost &&
          (askDelete ? (
            <>
              <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={() => setAskDelete(false)} disabled={isSending}>
                취소
              </button>
              <button type="button" className="ds-btn ds-btn--danger ds-btn--lg" onClick={remove} disabled={isSending}>
                지우기
              </button>
            </>
          ) : (
            <button type="button" className="ds-btn ds-btn--danger ds-btn--lg" onClick={() => setAskDelete(true)} disabled={isSending}>
              글 지우기
            </button>
          ))}
        {!askDelete && (
          <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={isSending}>
            {hasPost ? "고쳐서 다시 내기" : "글 올리기"}
          </button>
        )}
      </div>
    </form>
  );
}
