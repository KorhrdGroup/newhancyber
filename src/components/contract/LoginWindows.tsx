"use client";

import { useState } from "react";
import ScreenDialog, { ChoiceGrid } from "./ScreenDialog";

const STORES = ["브라우저", "하드디스크 · 이동식", "휴대폰", "보안 토큰"] as const;
const SAMPLE_CERTS = [
  { owner: "예시 사용자 (은행 · 보험용)", issuer: "예시 인증기관", until: "2027-06-30" },
  { owner: "예시 사용자 (범용)", issuer: "예시 인증기관", until: "2027-11-15" },
];

/** 공동 인증서 고르기 창 모양 — 옛 사이트의 인증서 창(KICA SecuKit) 자리. 비밀번호 칸은 막아 둔다 */
export function CertWindow({ onClose }: { onClose: () => void }) {
  const [store, setStore] = useState<string>(STORES[0]);
  const [picked, setPicked] = useState<number | null>(null);
  const [notice, setNotice] = useState(false);
  return (
    <ScreenDialog
      title="공동 인증서 로그인"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={onClose}>
            취소
          </button>
          <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" disabled={picked === null} onClick={() => setNotice(true)}>
            확인
          </button>
        </>
      }
    >
      <ChoiceGrid
        label="인증서 위치"
        items={STORES}
        value={store}
        onSelect={(v) => {
          setStore(v);
          setPicked(null);
          setNotice(false);
        }}
      />
      <fieldset className="cs-choices">
        <legend className="ds-label">사용할 인증서 (예시)</legend>
        <div className="cs-certs">
          {SAMPLE_CERTS.map((c, i) => (
            <label key={c.owner} className={`cs-cert${picked === i ? " is-active" : ""}`}>
              <input type="radio" name="csCert" checked={picked === i} onChange={() => setPicked(i)} />
              <span>
                <strong>{c.owner}</strong>
                {c.issuer} · {c.until}까지
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="pp-field">
        <label className="ds-label" htmlFor="csCertPw">
          인증서 비밀번호
        </label>
        <input id="csCertPw" className="ds-input" disabled placeholder="연결 전이라 입력할 수 없어요" />
      </div>
      {notice && (
        <p className="cs-note" role="status">
          아직 인증서 모듈을 연결하지 않아 로그인되지 않아요. 일반 로그인을 이용해 주세요.
        </p>
      )}
    </ScreenDialog>
  );
}

const APPS = ["카카오톡", "네이버", "PASS", "토스", "KB국민인증서", "신한인증서"] as const;

/** 간편 인증 창 모양 — 인증 앱 고르기 → 앱에서 인증 기다리기 */
export function SimpleAuthWindow({ onClose }: { onClose: () => void }) {
  const [app, setApp] = useState("");
  const [name, setName] = useState("");
  const [birth, setBirth] = useState("");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [notice, setNotice] = useState(false);
  const ready = app !== "" && name.trim() !== "" && /^\d{8}$/.test(birth) && /^\d{10,11}$/.test(phone) && agreed;

  return (
    <ScreenDialog
      title="간편 인증 로그인"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="ds-btn ds-btn--secondary ds-btn--lg"
            onClick={() => {
              if (!isWaiting) return onClose();
              setIsWaiting(false);
              setNotice(false);
            }}
          >
            {isWaiting ? "이전" : "취소"}
          </button>
          {isWaiting ? (
            <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" onClick={() => setNotice(true)}>
              인증을 마쳤어요
            </button>
          ) : (
            <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" disabled={!ready} onClick={() => setIsWaiting(true)}>
              인증 요청
            </button>
          )}
        </>
      }
    >
      {isWaiting ? (
        <>
          <p className="cs-wait">
            <strong>{app}에서 인증해 주세요</strong>
            휴대폰에 온 인증 요청을 확인한 뒤 「인증을 마쳤어요」를 눌러 주세요.
          </p>
          <p className="cs-note" role="status">
            {notice ? "아직 간편 인증을 연결하지 않아 로그인되지 않아요. 일반 로그인을 이용해 주세요." : "지금은 앱에 요청을 보내지 않았어요."}
          </p>
        </>
      ) : (
        <>
          <ChoiceGrid label="인증 앱" items={APPS} value={app} onSelect={setApp} />
          <div className="pp-field">
            <label className="ds-label" htmlFor="csSimpleName">
              이름
            </label>
            <input id="csSimpleName" className="ds-input" value={name} maxLength={20} autoComplete="off" onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="pp-field">
            <label className="ds-label" htmlFor="csSimpleBirth">
              생년월일
            </label>
            <input
              id="csSimpleBirth"
              className="ds-input"
              value={birth}
              maxLength={8}
              inputMode="numeric"
              placeholder="8자리 숫자 예) 19900101"
              autoComplete="off"
              onChange={(e) => setBirth(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          <div className="pp-field">
            <label className="ds-label" htmlFor="csSimplePhone">
              휴대폰 번호
            </label>
            <input
              id="csSimplePhone"
              className="ds-input"
              value={phone}
              maxLength={11}
              inputMode="numeric"
              placeholder="숫자만 입력해 주세요"
              autoComplete="off"
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          <label className="ds-check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            (필수) 개인정보 이용 · 제3자 제공에 동의합니다.
          </label>
        </>
      )}
    </ScreenDialog>
  );
}
