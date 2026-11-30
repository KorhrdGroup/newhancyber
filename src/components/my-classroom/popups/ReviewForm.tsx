"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { writeReview } from "@/app/popup/review-write/actions";
import { reviewHref } from "@/components/course-registration/reviewData";
import { REVIEW_BODY_MAX, REVIEW_BODY_MIN, REVIEW_TITLE_MAX } from "@/lib/reviewRules";
import { closePopup } from "../PopupActions";

/**
 * 수강후기 쓰기 — 저장은 서버 액션(src/app/popup/review-write/actions.ts) → board_posts(review).
 * classId 가 없으면 DB 설정이 없는 샘플 화면(등록 버튼을 누르지 못한다). 안내는 화면 안에(alert 쓰지 않음).
 */
export default function ReviewForm({ classId }: { classId?: number }) {
  const router = useRouter();
  const [stars, setStars] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string; postId?: number; field?: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const sample = classId === undefined;
  /** 오류가 난 칸 — 그 칸에 aria-invalid 와 안내 문구 연결 */
  const bad = (field: string) => (message && !message.ok && message.field === field ? { "aria-invalid": true, "aria-describedby": "review-msg" } : {});

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending || sample) return;
    const form = e.currentTarget;
    // 오류 문구 · aria-invalid 가 그려진 뒤에 초점을 옮긴다(옮길 때 안내가 함께 읽히게)
    const focus = (field: string) =>
      requestAnimationFrame(() => form.querySelector<HTMLElement>(field === "stars" ? ".pp-star" : `[name="${field}"]`)?.focus());
    const local = !stars ? "stars" : !title.trim() ? "title" : body.trim().length < REVIEW_BODY_MIN ? "body" : null;
    if (local) {
      setMessage({ ok: false, field: local, text: local === "stars" ? "별점을 골라 주세요." : local === "title" ? "제목을 적어 주세요." : `후기는 ${REVIEW_BODY_MIN}자 이상 적어 주세요.` });
      focus(local);
      return;
    }
    const data = new FormData(form);
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await writeReview(data);
        if (result.needLogin) {
          router.push(`/member/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        setMessage({ ok: result.ok, text: result.message, postId: result.postId, field: result.field });
        if (result.field) focus(result.field);
      } catch {
        setMessage({ ok: false, text: "지금은 후기를 올릴 수 없어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });
  };

  if (message?.postId) {
    return (
      <div className="pp-box">
        <p className="pp-text" role="status">
          {message.text}
        </p>
        <div className="pp-actions pp-actions--sm">
          <a href={reviewHref(message.postId)} target="_blank" rel="noreferrer" className="ds-btn ds-btn--secondary">
            올린 후기 보기
          </a>
          <button type="button" className="ds-btn ds-btn--primary" onClick={closePopup}>
            닫기
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="pp-box" noValidate>
      {classId !== undefined && <input type="hidden" name="classId" value={classId} />}
      <input type="hidden" name="stars" value={stars || ""} />
      <div className="pp-field">
        <span className="ds-label" id="review-stars-label">별점</span>
        <div className="pp-stars" role="radiogroup" aria-labelledby="review-stars-label" {...bad("stars")}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n}점`} className={`pp-star${n <= stars ? " is-on" : ""}`} onClick={() => setStars(n)}>
              {/* 같은 색 굵은 테두리 + 둥근 이음으로 꼭짓점을 둥글게 */}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6-4.4-4.3 6.1-.9z" fill="currentColor" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
              </svg>
            </button>
          ))}
        </div>
      </div>
      <div className="pp-field">
        <label className="ds-label" htmlFor="review-title">
          제목
        </label>
        <input id="review-title" name="title" {...bad("title")} className="ds-input" maxLength={REVIEW_TITLE_MAX} placeholder="한 줄로 적어 주세요." value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="pp-field">
        <label className="ds-label" htmlFor="review-body">
          후기
        </label>
        <textarea
          id="review-body"
          name="body"
          {...bad("body")}
          className="ds-textarea"
          maxLength={REVIEW_BODY_MAX}
          placeholder={`강의가 어땠는지 다른 학습자에게 알려 주세요. (${REVIEW_BODY_MIN}자 이상)`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <p className="pp-note ds-mt-4 ds-text-right">
          {body.length} / {REVIEW_BODY_MAX}자
        </p>
      </div>
      {message && (
        <p id="review-msg" className={message.ok ? "pp-note" : "ds-text-danger"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      {sample && <p className="pp-note">샘플 화면이라 후기를 올릴 수 없어요.</p>}
      <div className="pp-actions pp-actions--sm">
        <button type="button" className="ds-btn ds-btn--secondary" onClick={closePopup}>
          취소
        </button>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending || sample}>
          {pending ? "올리는 중…" : "후기 등록"}
        </button>
      </div>
    </form>
  );
}
