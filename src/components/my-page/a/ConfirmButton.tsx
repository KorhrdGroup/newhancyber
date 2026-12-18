"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export interface ConfirmResult {
  ok: boolean;
  message: string;
  needLogin?: boolean;
}

/**
 * 한 번 더 묻고 하는 버튼 (환불 취소 · 장학 삭제 · 예외 신청 삭제 · 이의신청 삭제 · 첨부 삭제 등).
 * 옛 사이트의 confirm() 대신 화면 안에서 「예 / 아니오」를 묻는다(알림창 안 씀). 되면 화면을 새로 읽거나 doneHref 로 간다.
 * action 은 서버 액션 — 서버가 본인 것인지 · 지금 상태에서 되는지 다시 본다.
 */
export default function ConfirmButton({
  label,
  question,
  action,
  id,
  doneHref,
  refreshOpener = false,
  className = "ds-btn ds-btn--secondary ds-btn--sm",
}: {
  label: string;
  question: string;
  action: (id: number) => Promise<ConfirmResult>;
  id: number;
  doneHref?: string;
  /** 팝업 안에서 쓸 때 — 되면 뒤 창(목록)도 새로 읽는다 */
  refreshOpener?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      try {
        const r = await action(id);
        setMessage({ ok: r.ok, text: r.message });
        setAsking(false);
        if (r.needLogin) router.push(`/member/login?next=${encodeURIComponent(location.pathname + location.search)}`);
        else if (r.ok) {
          if (doneHref) router.push(doneHref);
          else router.refresh();
          if (refreshOpener) {
            try {
              window.opener?.location.reload();
            } catch {
              // 뒤 창이 다른 사이트로 옮겨 갔으면 새로 고칠 수 없음 — 지우기는 이미 됐다
            }
          }
        }
      } catch {
        setMessage({ ok: false, text: "지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });

  return (
    <span className="mp-confirm">
      {asking ? (
        <span role="group" aria-label={question}>
          <span className="pp-note">{question}</span>{" "}
          <button type="button" className="ds-btn ds-btn--primary ds-btn--sm" onClick={run} disabled={pending}>
            {pending ? "처리 중…" : "예"}
          </button>{" "}
          <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => setAsking(false)} disabled={pending}>
            아니오
          </button>
        </span>
      ) : (
        <button type="button" className={className} onClick={() => setAsking(true)}>
          {label}
        </button>
      )}
      {message && (
        <span className={`pp-note ${message.ok ? "ds-text-success" : "ds-text-danger"}`} role={message.ok ? "status" : "alert"}>
          {" "}
          {message.text}
        </span>
      )}
    </span>
  );
}
