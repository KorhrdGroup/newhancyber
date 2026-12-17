"use client";

export default function BackButton() {
  return (
    <button type="button" className="ds-btn ds-btn--primary" onClick={() => window.history.back()}>
      이전 화면으로
    </button>
  );
}
