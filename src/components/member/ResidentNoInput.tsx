"use client";

import { useRef, useState, useSyncExternalStore, useTransition, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { saveResidentNo } from "@/app/member/resident/actions";
import "@/styles/resident-no.css";

/**
 * 주민등록번호 입력 (앞 6자리 · 뒤 7자리) — 결제하기와 마이페이지 내 정보 수정에서 쓴다.
 * 다른 폼 안에도 들어갈 수 있게 <form> 이 아니다: 버튼은 type="button", 칸에서 Enter 는 바깥 폼을 보내지 않고 저장한다.
 * 칸에 name 이 없어 바깥 폼 값으로 섞이지 않는다. 저장하면 입력값을 지우고 화면을 새로 그린다(서버가 가린 번호를 보여 줌).
 * 뒤 7자리는 type="password" 가 아니라 글자 칸 + CSS 가리기(-webkit-text-security) — 비밀번호 칸이면 저장 뒤 칸이 사라질 때
 * 브라우저가 「비밀번호 저장」을 띄워 앞 · 뒤 자리를 비밀번호 관리자에 남길 수 있다(Opus 리뷰). 가리기를 못 하는 브라우저만 password 로.
 */
const noSubscribe = () => () => {};
const cssMaskSupported = () => typeof CSS === "undefined" || CSS.supports("-webkit-text-security", "disc");

export default function ResidentNoInput({ idPrefix = "resident" }: { idPrefix?: string }) {
  const router = useRouter();
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string; field?: "front" | "back"; n: number } | null>(null);
  const [saving, startSaving] = useTransition();
  const sending = useRef(false);
  const frontRef = useRef<HTMLInputElement>(null);
  const backRef = useRef<HTMLInputElement>(null);
  const msgId = `${idPrefix}-msg`;
  // 서버에서는 글자 칸, 브라우저에서 가리기를 못 하면 password 로 (바뀌지 않는 값이라 구독은 없음)
  const maskByCss = useSyncExternalStore(noSubscribe, cssMaskSupported, () => true);

  const save = () => {
    if (sending.current) return;
    const f = front.trim();
    const b = back.trim();
    const n = (msg?.n ?? 0) + 1;
    if (!/^\d{6}$/.test(f)) {
      setMsg({ ok: false, text: "주민등록번호 앞 6자리를 숫자로 입력해 주세요.", field: "front", n });
      frontRef.current?.focus();
      return;
    }
    if (!/^\d{7}$/.test(b)) {
      setMsg({ ok: false, text: "주민등록번호 뒤 7자리를 숫자로 입력해 주세요.", field: "back", n });
      backRef.current?.focus();
      return;
    }
    sending.current = true;
    startSaving(async () => {
      try {
        const r = await saveResidentNo(f, b);
        if (r.needLogin) {
          router.push(`/member/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          return;
        }
        setMsg({ ok: r.ok, text: r.message, field: r.field, n });
        if (r.ok || r.alreadySaved) {
          setFront("");
          setBack("");
          router.refresh();
        } else if (r.field === "back") backRef.current?.focus();
        else if (r.field === "front") frontRef.current?.focus();
      } catch {
        setMsg({ ok: false, text: "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.", n });
      } finally {
        sending.current = false;
      }
    });
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      save();
    }
  };

  const bad = (f: "front" | "back") => (msg && !msg.ok && msg.field === f ? true : undefined);

  return (
    <div className="rn-input">
      <div className="rn-row">
        <input
          ref={frontRef}
          id={`${idPrefix}-front`}
          className="ds-input rn-part"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          placeholder="앞 6자리"
          aria-label="주민등록번호 앞 6자리"
          aria-invalid={bad("front")}
          aria-describedby={msg ? msgId : undefined}
          value={front}
          onChange={(e) => {
            setFront(e.target.value.replace(/\D/g, "").slice(0, 6));
            if (msg?.field === "front") setMsg(null);
          }}
          onKeyDown={onKey}
        />
        <span className="rn-dash" aria-hidden="true">
          -
        </span>
        <input
          ref={backRef}
          id={`${idPrefix}-back`}
          className="ds-input rn-part rn-secret"
          type={maskByCss ? "text" : "password"}
          inputMode="numeric"
          autoComplete="off"
          maxLength={7}
          placeholder="뒤 7자리"
          aria-label="주민등록번호 뒤 7자리"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          aria-invalid={bad("back")}
          aria-describedby={msg ? msgId : undefined}
          value={back}
          onChange={(e) => {
            setBack(e.target.value.replace(/\D/g, "").slice(0, 7));
            if (msg?.field === "back") setMsg(null);
          }}
          onKeyDown={onKey}
        />
        <button type="button" className="ds-btn ds-btn--secondary rn-save" onClick={save} disabled={saving}>
          {saving ? "저장 중…" : "저장"}
        </button>
      </div>
      {msg && (
        <p key={msg.n} id={msgId} className={msg.ok ? "rn-msg is-ok" : "rn-msg is-error"} role={msg.ok ? "status" : "alert"}>
          {msg.text}
        </p>
      )}
      <p className="rn-note">
        학점은행제 학습자 등록과 학점인정 신청에 필요해 「학점인정 등에 관한 법률 시행령」 제19조의2에 따라 받아요. 암호화해 저장하고, 처음 한 번만
        입력할 수 있어요.
      </p>
    </div>
  );
}
