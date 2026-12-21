"use client";

import { useEffect, useId, useRef } from "react";
import "@/styles/classroom.css";
import "@/styles/contract.css";

/**
 * 화면 위에 뜨는 창(dialog). 열려 있을 때만 그린다 — 닫으면 넣은 값도 사라진다.
 * 업체 연결 전 화면(preview, 기본)은 「연결 전 화면」 띠를 보인다. 무통장 유의사항 · 상담신청처럼 실제로 쓰는 창은 preview={false}.
 * 연결 전 화면: 넣은 값은 어디에도 보내거나 저장하지 않는다(칸에 name 을 주지 않고 form 도 쓰지 않는다).
 */
export default function ScreenDialog({
  title,
  onClose,
  locked = false,
  preview = true,
  footer,
  children,
}: {
  title: string;
  onClose: () => void;
  /** 처리하는 동안 닫지 못하게 — 닫으면 취소된 것처럼 보이므로 */
  locked?: boolean;
  /** 업체 연결 전 화면이라는 띠를 보일지 */
  preview?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="cs-dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // Esc — 여는 쪽 상태로 닫는다
        if (!locked) onClose();
      }}
      onClose={() => {
        // 브라우저가 Esc 를 거듭 누르면 막아도 닫는다 — 화면 상태도 맞추고, 처리 중이면 다시 연다
        if (ref.current?.open) return;
        if (locked) ref.current?.showModal();
        else onClose();
      }}
    >
      <div className="cs-head">
        <h2 className="cs-title" id={titleId}>
          {title}
        </h2>
        <button type="button" className="cs-close" disabled={locked} onClick={onClose} aria-label="창 닫기">
          ×
        </button>
      </div>
      {preview && (
        <p className="cs-band">
          <span className="ds-badge ds-badge--warning">연결 전 화면</span>
          업체와 연결하기 전이라 모양만 보여요. 넣은 값은 보내거나 저장하지 않아요.
        </p>
      )}
      <div className="cs-body">{children}</div>
      {footer && <div className="cs-foot">{footer}</div>}
    </dialog>
  );
}

/** 여러 개 중 하나 고르기 (카드사 · 은행 · 통신사 · 인증 앱) */
export function ChoiceGrid({ label, items, value, onSelect }: { label: string; items: readonly string[]; value: string; onSelect: (v: string) => void }) {
  const name = useId();
  return (
    <fieldset className="cs-choices">
      <legend className="ds-label">{label}</legend>
      <div className="cs-grid">
        {items.map((v) => (
          <label key={v} className={`cs-choice${v === value ? " is-active" : ""}`}>
            <input type="radio" name={name} checked={v === value} onChange={() => onSelect(v)} />
            {v}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
