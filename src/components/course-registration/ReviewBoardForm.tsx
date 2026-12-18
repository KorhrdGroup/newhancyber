"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { editBoardReview, writeBoardReview } from "@/app/course-registration/reviews/actions";
import { reviewHref } from "@/components/course-registration/reviewData";
import { closePopup } from "@/components/my-classroom/PopupActions";
import type { ReviewCourseOption } from "@/lib/db/reviews";
import { QNA_FILE_ACCEPT, QNA_FILE_MAX } from "@/lib/qnaRules";
import { REVIEW_BODY_MAX, REVIEW_BODY_MIN, REVIEW_TITLE_MAX } from "@/lib/reviewRules";

/**
 * 수강후기 쓰기 · 고치기 (옛 user/bbs/bbsIn.asp · bbsEdit.asp — 과목 · 제목 · 내용 · 첨부 1개 · 별점).
 * 쓰기는 courses(내 수강 과목 — 수강 취소 빼고), 고치기는 edit(과목은 그대로). 안내는 화면 안에(alert 쓰지 않음).
 */
export default function ReviewBoardForm({
  courses,
  edit,
}: {
  courses?: ReviewCourseOption[];
  edit?: { postId: number; courseName: string | null; title: string; body: string; rating: number | null; file: { fileId: number; fileName: string } | null };
}) {
  const router = useRouter();
  const writable = (courses ?? []).filter((c) => !c.postId);
  const [classId, setClassId] = useState("");
  const [stars, setStars] = useState(edit?.rating ?? 0);
  const [title, setTitle] = useState(edit?.title ?? "");
  const [body, setBody] = useState(edit?.body ?? "");
  const [removeFile, setRemoveFile] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string; postId?: number; field?: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const bad = (field: string) => (message && !message.ok && message.field === field ? { "aria-invalid": true, "aria-describedby": "review-msg" } : {});

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const form = e.currentTarget;
    const focus = (field: string) =>
      requestAnimationFrame(() => form.querySelector<HTMLElement>(field === "stars" ? ".pp-star" : `[name="${field}"]`)?.focus());
    const fileInput = form.querySelector<HTMLInputElement>('input[name="file"]');
    const picked = fileInput?.files?.[0];
    const local = !edit && !classId ? "classId" : !stars ? "stars" : !title.trim() ? "title" : body.trim().length < REVIEW_BODY_MIN ? "body" : picked && picked.size > QNA_FILE_MAX ? "file" : null;
    if (local) {
      const text: Record<string, string> = {
        classId: "후기를 쓸 과목을 골라 주세요.",
        stars: "별점을 골라 주세요.",
        title: "제목을 적어 주세요.",
        body: `후기는 ${REVIEW_BODY_MIN}자 이상 적어 주세요.`,
        file: "첨부는 4MB 까지 올릴 수 있어요.",
      };
      setMessage({ ok: false, field: local, text: text[local] });
      focus(local);
      return;
    }
    const data = new FormData(form);
    setMessage(null);
    startTransition(async () => {
      try {
        const r = edit ? await editBoardReview(data) : await writeBoardReview(data);
        if (r.needLogin) return router.push(`/member/login?next=${encodeURIComponent(window.location.pathname)}`);
        setMessage({ ok: r.ok, text: r.message, postId: r.ok ? r.postId : undefined, field: r.field });
        if (r.ok) window.opener?.location.reload();
        else if (r.field) focus(r.field);
      } catch {
        setMessage({ ok: false, text: "지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });
  };

  if (message?.ok && message.postId) {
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

  if (!edit && writable.length === 0) {
    return (
      <div className="pp-box">
        <p className="pp-text">{(courses ?? []).length === 0 ? "수강한 과목이 없어 후기를 쓸 수 없어요." : "수강한 모든 과목에 이미 후기를 썼어요."}</p>
        <div className="pp-actions pp-actions--sm">
          <button type="button" className="ds-btn ds-btn--primary" onClick={closePopup}>
            닫기
          </button>
        </div>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={submit} className="pp-box" noValidate>
      {edit && <input type="hidden" name="postId" value={edit.postId} />}
      <input type="hidden" name="stars" value={stars || ""} />
      {removeFile && <input type="hidden" name="removeFile" value="1" />}
      <div className="pp-field">
        <label className="ds-label" htmlFor="review-class">
          과목
        </label>
        {edit ? (
          <p className="pp-text">{edit.courseName ?? "-"}</p>
        ) : (
          <select id="review-class" name="classId" className="ds-select" {...bad("classId")} value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">과목을 골라 주세요</option>
            {writable.map((c) => (
              <option key={c.classId} value={c.classId}>
                [{c.semester}] {c.courseName}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="pp-field">
        <span className="ds-label" id="review-stars-label">
          별점
        </span>
        <div className="pp-stars" role="radiogroup" aria-labelledby="review-stars-label" {...bad("stars")}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n}점`} className={`pp-star${n <= stars ? " is-on" : ""}`} onClick={() => setStars(n)}>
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
          내용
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
      <div className="pp-field">
        <label className="ds-label" htmlFor="review-file">
          첨부파일
        </label>
        {edit?.file && !removeFile && (
          <p className="pp-note">
            {edit.file.fileName}{" "}
            <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => setRemoveFile(true)}>
              삭제
            </button>
          </p>
        )}
        {edit?.file && removeFile && (
          <p className="pp-note">
            저장하면 「{edit.file.fileName}」 파일이 지워져요.{" "}
            <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => setRemoveFile(false)}>
              되돌리기
            </button>
          </p>
        )}
        <input id="review-file" name="file" type="file" accept={QNA_FILE_ACCEPT} {...bad("file")} />
        <p className="pp-note ds-mt-4">한 개, 4MB 까지{edit?.file ? " (새 파일을 올리면 앞 파일과 바뀌어요)" : ""}</p>
      </div>
      {message && (
        <p id="review-msg" className={message.ok ? "pp-note" : "ds-text-danger"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <div className="pp-actions pp-actions--sm">
        <button type="button" className="ds-btn ds-btn--secondary" onClick={closePopup}>
          취소
        </button>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending}>
          {pending ? "저장하는 중…" : edit ? "수정" : "등록"}
        </button>
      </div>
    </form>
  );
}
