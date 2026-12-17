"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { askQna } from "@/app/my-page/study-board/qna/actions";
import { QNA_CONTENT_MAX, QNA_TITLE_MAX, QNA_FILE_ACCEPT, qnaFileTooBig } from "@/lib/qnaRules";

const LIST = "/my-page/study-board/qna";

/** 필수 칸 표시 */
const Req = () => (
  <>
    <span className="mp-req" aria-hidden="true">
      *
    </span>
    <span className="mp-sr-only">(필수)</span>
  </>
);

/**
 * U28 학습 Q&A 질문하기 — 과목(수강 중인 차수) · 제목 · 내용. 서버 액션 askQna 가 board_posts(study_qna)에 넣는다.
 * 첨부 한 개(4MB — DB 052). 안내는 화면 안에(alert 쓰지 않음). defaultClassId = 강의실에서 들어오면 그 과목.
 * edit 가 있으면 답변 전 내 질문 고치기(DB 064) — 과목은 바꾸지 않는다.
 */
export default function QnaWriteForm({
  classes,
  defaultClassId,
  edit,
}: {
  classes: { classId: number; label: string }[];
  defaultClassId?: number | null;
  edit?: { postId: number; title: string; content: string; fileName: string | null };
}) {
  const router = useRouter();
  const [message, setMessage] = useState<{ text: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  /** 두 번 누름 막기 — pending 은 다시 그려진 뒤에야 바뀐다 */
  const sending = useRef(false);

  const bad = (field: string) => (message?.field === field ? { "aria-invalid": true, "aria-describedby": "qna-msg" } : {});
  const clearFor = (field: string) => setMessage((m) => (m?.field === field ? null : m));

  if (!edit && classes.length === 0) {
    return <p className="cr-empty">질문할 수 있는 과목이 없어요. 수강 중인 과목에 대해 질문할 수 있어요.</p>;
  }

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending || sending.current) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const focus = (field: string) => requestAnimationFrame(() => form.querySelector<HTMLElement>(`[name="${field}"]`)?.focus());
    const need: [string, string][] = [
      ...(edit ? [] : ([["course", "과목을 골라 주세요."]] as [string, string][])),
      ["title", "제목을 적어 주세요."],
      ["content", "내용을 적어 주세요."],
    ];
    const missing = need.find(([field]) => !String(data.get(field) ?? "").trim());
    if (missing) {
      setMessage({ text: missing[1], field: missing[0] });
      focus(missing[0]);
      return;
    }
    if (qnaFileTooBig(form)) {
      setMessage({ text: "첨부는 4MB 까지 올릴 수 있어요.", field: "file" });
      focus("file");
      return;
    }
    setMessage(null);
    sending.current = true;
    start(async () => {
      try {
        const r = await askQna(data);
        if (r.needLogin) {
          router.push(`/member/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          return;
        }
        if (r.ok) {
          // 화면이 넘어갈 때까지 다시 보내지 않는다 (sending 을 풀지 않음)
          router.push(LIST);
          router.refresh();
          return;
        }
        sending.current = false;
        setMessage({ text: r.message, field: r.field });
        if (r.field) focus(r.field);
      } catch {
        sending.current = false;
        setMessage({ text: "지금은 질문을 등록할 수 없어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });
  };

  const initial = defaultClassId && classes.some((c) => c.classId === defaultClassId) ? String(defaultClassId) : "";

  return (
    <form onSubmit={submit} className="pp-box mp-form" noValidate>
      {edit && <input type="hidden" name="postId" value={edit.postId} />}
      <div className="mp-form-head">
        <h3 className="pp-box-title">학습 Q&A {edit ? "질문 고치기" : "질문하기"}</h3>
        <p className="pp-note">
          <span className="mp-req" aria-hidden="true">
            *
          </span>{" "}
          표시는 필수 입력 사항입니다.
        </p>
      </div>
      <p className="pp-note">담당 교강사나 운영팀이 답하면 학습 Q&amp;A 목록에서 볼 수 있어요.</p>
      {!edit && (<div className="pp-field">
        <label className="ds-label" htmlFor="qna-course">
          과목
          <Req />
        </label>
        <select id="qna-course" name="course" className="ds-select" defaultValue={initial} {...bad("course")} onChange={() => clearFor("course")}>
          <option value="">과목을 골라 주세요.</option>
          {classes.map((c) => (
            <option key={c.classId} value={c.classId}>
              {c.label}
            </option>
          ))}
        </select>
      </div>)}
      <div className="pp-field">
        <label className="ds-label" htmlFor="qna-title">
          제목
          <Req />
        </label>
        <input
          id="qna-title"
          name="title"
          className="ds-input"
          placeholder="질문을 한 줄로 적어 주세요."
          maxLength={QNA_TITLE_MAX}
          defaultValue={edit?.title}
          {...bad("title")}
          onChange={() => clearFor("title")}
        />
      </div>
      <div className="pp-field">
        <label className="ds-label" htmlFor="qna-content">
          내용
          <Req />
        </label>
        <textarea
          id="qna-content"
          name="content"
          className="ds-textarea"
          maxLength={QNA_CONTENT_MAX}
          defaultValue={edit?.content}
          placeholder="궁금한 점을 자세히 적어 주시면 더 정확하게 답해 드릴 수 있어요. (몇 주차 몇 차시인지 등)"
          {...bad("content")}
          onChange={() => clearFor("content")}
        />
      </div>
      <div className="pp-field">
        <label className="ds-label" htmlFor="qna-file">
          첨부파일 (한 개 · 4MB 까지)
        </label>
        <input id="qna-file" name="file" type="file" accept={QNA_FILE_ACCEPT} className="ds-input" {...bad("file")} onChange={() => clearFor("file")} />
        {edit?.fileName && (
          <p className="pp-note">
            지금 첨부: {edit.fileName} — 새로 고르면 바꿔요.{" "}
            <label>
              <input type="checkbox" name="removeFile" value="1" /> 이 파일 빼기
            </label>
          </p>
        )}
      </div>

      {message && (
        <p id="qna-msg" className="ds-text-danger" role="alert">
          {message.text}
        </p>
      )}

      <div className="pp-actions">
        <Link href={LIST} className="ds-btn ds-btn--secondary">
          취소
        </Link>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending}>
          {edit ? (pending ? "고치는 중…" : "고치기") : pending ? "등록 중…" : "등록"}
        </button>
      </div>
    </form>
  );
}
