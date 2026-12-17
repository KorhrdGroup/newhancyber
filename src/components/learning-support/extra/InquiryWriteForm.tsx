"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createInquiry } from "@/app/learning-support/inquiry/actions";
import { INQUIRY_CONTENT_MAX, INQUIRY_TITLE_MAX } from "@/app/learning-support/inquiry/limits";
import { QNA_FILE_ACCEPT, qnaFileTooBig } from "@/lib/qnaRules";

const LIST = "/learning-support/inquiry";

/**
 * 1:1 문의 쓰기 (제목·내용) — 서버 액션 createInquiry 가 board_posts(qna)에 넣는다.
 * 첨부파일 한 개(옛 usr_board_in.asp, DB 052) — 관리자 1:1 문의 상세에서 받는다.
 * edit 가 있으면 답변 전 내 문의 고치기(DB 064).
 */
export default function InquiryWriteForm({ edit }: { edit?: { postId: number; title: string; content: string; fileName: string | null } }) {
  const router = useRouter();
  const [title, setTitle] = useState(edit?.title ?? "");
  const [body, setBody] = useState(edit?.content ?? "");
  const [pending, startTransition] = useTransition();
  // 알림창(alert) 대신 등록 버튼 위 안내 — n 은 같은 문장이 다시 와도 새로 읽히게
  const [notice, setNotice] = useState<{ text: string; n: number } | null>(null);
  const say = (text: string) => setNotice((prev) => ({ text, n: (prev?.n ?? 0) + 1 }));

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    if (!title.trim()) {
      say("제목을 입력해 주세요.");
      document.getElementById("inquiry-title")?.focus();
      return;
    }
    if (!body.trim()) {
      say("내용을 입력해 주세요.");
      document.getElementById("inquiry-body")?.focus();
      return;
    }
    if (qnaFileTooBig(e.currentTarget)) {
      say("첨부는 4MB 까지 올릴 수 있어요.");
      document.getElementById("inquiry-file")?.focus();
      return;
    }
    const data = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        const result = await createInquiry(data);
        // 등록되면 목록으로 넘어가니 안내 없이 — 목록 맨 위에 새 글이 보인다
        if (!result.ok) say(result.message);
        if (result.ok) {
          router.push(LIST);
          router.refresh();
        } else if (result.needLogin) {
          router.push(`/member/login?next=${encodeURIComponent(`/learning-support/inquiry/write${edit ? `?edit=${edit.postId}` : ""}`)}`);
        } else if (result.field) {
          document.getElementById(result.field)?.focus();
        }
      } catch {
        say("지금은 문의를 등록할 수 없어요. 잠시 뒤 다시 시도해 주세요.");
      }
    });
  };

  return (
    <form method="post" className="lx-panel lx-form" onSubmit={handleSubmit}>
      {edit && <input type="hidden" name="postId" value={edit.postId} />}
      <div className="lx-field">
        <label className="ds-label" htmlFor="inquiry-title">
          제목
        </label>
        <input
          id="inquiry-title"
          name="title"
          type="text"
          className="ds-input"
          placeholder="제목을 입력해 주세요."
          maxLength={INQUIRY_TITLE_MAX}
          value={title}
          onChange={(e) => {
            setNotice(null);
            setTitle(e.target.value);
          }}
        />
      </div>

      <div className="lx-field">
        <label className="ds-label" htmlFor="inquiry-body">
          내용
        </label>
        <textarea
          id="inquiry-body"
          name="content"
          className="ds-textarea lx-textarea"
          placeholder="문의 내용을 자세히 적어 주세요. (수강 과목, 차수 등)"
          maxLength={INQUIRY_CONTENT_MAX}
          value={body}
          onChange={(e) => {
            setNotice(null);
            setBody(e.target.value);
          }}
        />
      </div>

      <div className="lx-field">
        <label className="ds-label" htmlFor="inquiry-file">
          첨부파일 (한 개 · 4MB 까지)
        </label>
        <input id="inquiry-file" name="file" type="file" accept={QNA_FILE_ACCEPT} className="ds-input" onChange={() => setNotice(null)} />
        {edit?.fileName && (
          <p className="lx-post-meta">
            지금 첨부: {edit.fileName} — 새로 고르면 바꿔요.{" "}
            <label>
              <input type="checkbox" name="removeFile" value="1" /> 이 파일 빼기
            </label>
          </p>
        )}
      </div>

      {notice && (
        <p key={notice.n} className="ds-text-danger" role="alert">
          {notice.text}
        </p>
      )}
      <div className="lx-actions">
        <Link href={LIST} className="ds-btn ds-btn--secondary ds-btn--lg">
          취소
        </Link>
        <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={pending}>
          {edit ? (pending ? "고치는 중…" : "고치기") : pending ? "등록 중…" : "등록"}
        </button>
      </div>
    </form>
  );
}
