"use client";

import { useState, useTransition, type FormEvent } from "react";
import { applyConsultation } from "@/app/consult/actions";
import ScreenDialog from "@/components/contract/ScreenDialog";
import { consultTimeOptions, interestOptions } from "./homeData";
import PrivacyConsentPopup from "./PrivacyConsentPopup";

/**
 * 간편 상담신청 창 — 메인 「회원가입 없이 간편상담」과 같은 칸 · 같은 접수(src/app/consult/actions.ts → 관리자 간편 상담 관리).
 * 수강신청 화면의 장학 안내 버튼이 연다 (옛 lectClsList.asp lclOpenConsult, 2026-12-14).
 */
export default function ConsultDialog({ onClose }: { onClose: () => void }) {
  const [terms, setTerms] = useState<"privacy" | "marketing" | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean; n: number } | null>(null);
  const [pending, start] = useTransition();

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const n = (message?.n ?? 0) + 1;
    start(async () => {
      try {
        const result = await applyConsultation(data);
        setMessage({ text: result.message, ok: result.ok, n });
        if (result.ok) form.reset();
        else if (result.field) (form.elements.namedItem(result.field) as HTMLElement | null)?.focus?.();
      } catch {
        setMessage({ text: "지금은 상담 신청을 받을 수 없어요. 잠시 뒤 다시 시도해 주세요.", ok: false, n });
      }
    });
  };

  return (
    <ScreenDialog
      title="장학 상담신청"
      preview={false}
      locked={pending}
      // 약관을 보는 중에 Esc 를 누르면 약관만 닫는다 — 적은 내용이 사라지지 않게
      onClose={() => (terms ? setTerms(null) : onClose())}
      footer={
        <>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" disabled={pending} onClick={onClose}>
            닫기
          </button>
          <button type="submit" form="consultDialogForm" className="ds-btn ds-btn--primary ds-btn--lg" disabled={pending}>
            {pending ? "신청 중…" : "상담 신청하기"}
          </button>
        </>
      }
    >
      <p className="cs-note">회원가입 없이 1분이면 돼요. 남겨 주신 번호로 담당 선생님이 받을 수 있는 장학 혜택을 안내해 드려요.</p>
      <form method="post" id="consultDialogForm" className="cs-form" onSubmit={handleSubmit}>
        <div className="pp-field">
          <label className="ds-label" htmlFor="cdName">
            이름
          </label>
          <input type="text" id="cdName" name="name" className="ds-input" required maxLength={50} autoComplete="name" />
        </div>
        <div className="pp-field">
          <label className="ds-label" htmlFor="cdPhone">
            연락처
          </label>
          <input type="tel" id="cdPhone" name="phone" className="ds-input" required maxLength={13} placeholder="010-1234-5678" autoComplete="tel" />
        </div>
        <div className="pp-field">
          <label className="ds-label" htmlFor="cdInterest">
            관심분야
          </label>
          <select id="cdInterest" name="interest" className="ds-select" required defaultValue="">
            <option value="" disabled>
              관심분야를 골라 주세요
            </option>
            {interestOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="pp-field">
          <label className="ds-label" htmlFor="cdTime">
            상담 희망 시간
          </label>
          <select id="cdTime" name="time" className="ds-select" required defaultValue="">
            <option value="" disabled>
              시간을 골라 주세요
            </option>
            {consultTimeOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {/* 자동 등록 프로그램 거르기 — 사람에게는 안 보이고 탭 이동에서도 빠진다 */}
        <div aria-hidden="true" className="cs-hidden">
          <label htmlFor="cdExtra">이 칸은 비워 두세요</label>
          <input type="text" id="cdExtra" name="sh-extra" tabIndex={-1} autoComplete="off" defaultValue="" />
        </div>
        <div className="cs-agree">
          <label className="ds-check">
            <input type="checkbox" name="privacy" required />
            개인정보 수집·이용 동의
          </label>
          <button type="button" onClick={() => setTerms("privacy")}>
            내용보기
          </button>
        </div>
        <div className="cs-agree">
          <label className="ds-check">
            <input type="checkbox" name="marketing" required />
            마케팅 수신 정보 확인
          </label>
          <button type="button" onClick={() => setTerms("marketing")}>
            내용보기
          </button>
        </div>
      </form>
      {message && (
        <p key={message.n} className={message.ok ? "cs-note" : "ex-pay-error"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <PrivacyConsentPopup inline isOpen={terms === "privacy"} onClose={() => setTerms(null)} />
      <PrivacyConsentPopup inline kind="marketing" isOpen={terms === "marketing"} onClose={() => setTerms(null)} />
    </ScreenDialog>
  );
}
