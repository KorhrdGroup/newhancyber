"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitAssignmentFileAction } from "@/app/popup/exam/actions";
import FileField from "@/components/common/FileField";
import { closePopup } from "../PopupActions";

/** 받는 파일 — 옛 사이트 hwParser.asp 「확장자 : doc, docx, hwp, txt」 (서버 actions.ts 와 같게) */
const EXTS = ["hwp", "doc", "docx", "txt"];
const MAX = 4 * 1024 * 1024;

/**
 * 과제 파일 제출 — 옛 user/stdMng/hwParser.asp 처럼 「첨부파일」 칸 하나(필수).
 * 채점 전 · 기간 안이면 다시 내서 바꿔 끼운다. 결과는 알림 창 대신 화면 안에.
 */
export default function AssignmentFileForm({ classId, assessmentId, resubmit }: { classId: number; assessmentId: number; resubmit: boolean }) {
  const [fieldKey, setFieldKey] = useState(0); // 낸 뒤 파일 칸을 비운다(FileField 를 새로 그림)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSending, startSending] = useTransition();
  const router = useRouter();

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setMessage({ ok: false, text: "제출할 파일을 골라 주세요." });
      return;
    }
    fd.set("classId", String(classId));
    fd.set("assessmentId", String(assessmentId));
    setMessage(null);
    startSending(async () => {
      let r: Awaited<ReturnType<typeof submitAssignmentFileAction>>;
      try {
        r = await submitAssignmentFileAction(fd);
      } catch {
        // 응답 자체가 실패(용량 초과 · 네트워크 끊김) — 오류 화면 대신 안내
        setMessage({ ok: false, text: "제출하지 못했어요. 파일 크기(4MB)와 인터넷 연결을 확인한 뒤 다시 시도해 주세요." });
        return;
      }
      if (r.needLogin) {
        router.push(`/member/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) {
        setFieldKey((k) => k + 1);
        window.opener?.location.reload(); // 강의실을 「참여 완료」로
        router.refresh(); // 이 창의 낸 파일 · 낸 때
      }
    });
  };

  return (
    <form onSubmit={submit} onChange={() => setMessage((m) => (m && !m.ok ? null : m))}>
      <div className="pp-field">
        <label className="ds-label" htmlFor="assignment-file">
          첨부파일
        </label>
        <FileField
          key={fieldKey}
          id="assignment-file"
          name="file"
          accept=".hwp,.doc,.docx,.txt"
          validate={(f) => {
            const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
            if (!EXTS.includes(ext)) return "과제는 한글(.hwp) · 워드(.doc, .docx) · 텍스트(.txt) 파일만 낼 수 있어요.";
            if (f.size === 0) return "빈 파일은 낼 수 없어요.";
            if (f.size > MAX) return "파일은 4MB 까지 낼 수 있어요.";
            return "";
          }}
        />
        <p className="pp-note ds-mt-4">첨부파일 최대 용량 : 4MB / 확장자 : hwp, doc, docx, txt</p>
      </div>
      {message && (
        <p className={message.ok ? "pp-note" : "ds-text-danger"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <div className="pp-actions">
        {message?.ok && (
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={closePopup}>
            닫기
          </button>
        )}
        <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={isSending}>
          {resubmit ? "다시 내기" : "제출하기"}
        </button>
      </div>
    </form>
  );
}
