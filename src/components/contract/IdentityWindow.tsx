"use client";

import { useState } from "react";
import ScreenDialog, { ChoiceGrid } from "./ScreenDialog";

const CARRIERS = ["SKT", "KT", "LG U+", "SKT 알뜰폰", "KT 알뜰폰", "LG U+ 알뜰폰"] as const;
const WAYS = ["PASS 앱 인증", "문자 인증"] as const;
const TERMS = ["개인정보 이용 동의", "고유식별정보 처리 동의", "서비스 이용약관 동의", "통신사 이용약관 동의"];

type Step = "info" | "wait" | "done";

/**
 * 휴대폰 본인 인증 창 모양 — 회원가입 · 비밀번호 재발급에서 쓴다.
 * 인증 업체(NICE · PASS 등)와 연결하면 이 자리에 업체 창이 뜬다. 인증했다고 어디에도 남기지 않는다.
 */
export default function IdentityWindow({ purpose, onDone, onClose }: { purpose: string; onDone: () => void; onClose: () => void }) {
  const [step, setStep] = useState<Step>("info");
  const [way, setWay] = useState<string>(WAYS[0]);
  const [carrier, setCarrier] = useState("");
  const [name, setName] = useState("");
  const [birth, setBirth] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [agreed, setAgreed] = useState(false);

  const isSms = way === "문자 인증";
  const infoReady = carrier !== "" && name.trim() !== "" && /^\d{8}$/.test(birth) && /^\d{10,11}$/.test(phone) && agreed;

  const footer =
    step === "info" ? (
      <>
        <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={onClose}>
          취소
        </button>
        <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" disabled={!infoReady} onClick={() => setStep("wait")}>
          {isSms ? "인증번호 받기" : "PASS 앱으로 요청"}
        </button>
      </>
    ) : step === "wait" ? (
      <>
        <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={() => setStep("info")}>
          이전
        </button>
        <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" disabled={isSms && !/^\d{6}$/.test(code)} onClick={() => setStep("done")}>
          {isSms ? "확인" : "인증을 마쳤어요"}
        </button>
      </>
    ) : (
      <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" onClick={onDone}>
        다음
      </button>
    );

  return (
    <ScreenDialog title="휴대폰 본인 인증" onClose={onClose} footer={footer}>
      <p className="cs-purpose">
        {purpose}
        <span>
          {step === "info" ? 1 : step === "wait" ? 2 : 3} / 3
        </span>
      </p>

      {step === "info" && (
        <>
          <ChoiceGrid label="인증 방법" items={WAYS} value={way} onSelect={setWay} />
          <ChoiceGrid label="통신사" items={CARRIERS} value={carrier} onSelect={setCarrier} />
          <div className="pp-field">
            <label className="ds-label" htmlFor="csName">
              이름
            </label>
            <input id="csName" className="ds-input" value={name} maxLength={20} autoComplete="off" onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="pp-field">
            <label className="ds-label" htmlFor="csBirth">
              생년월일
            </label>
            <input
              id="csBirth"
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
            <label className="ds-label" htmlFor="csPhone">
              휴대폰 번호
            </label>
            <input
              id="csPhone"
              className="ds-input"
              value={phone}
              maxLength={11}
              inputMode="numeric"
              placeholder="숫자만 입력해 주세요"
              autoComplete="off"
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          <div className="cs-terms">
            <label className="ds-check">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              본인 인증 약관에 모두 동의합니다.
            </label>
            <ul>
              {TERMS.map((t) => (
                <li key={t}>(필수) {t}</li>
              ))}
            </ul>
          </div>
        </>
      )}

      {step === "wait" &&
        (isSms ? (
          <>
            <div className="pp-field">
              <label className="ds-label" htmlFor="csCode">
                인증번호 6자리
              </label>
              <input
                id="csCode"
                className="ds-input"
                value={code}
                maxLength={6}
                inputMode="numeric"
                autoComplete="off"
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
              <p className="pp-note ds-mt-8">문자로 받은 번호를 3분 안에 넣어 주세요.</p>
            </div>
            <p className="cs-note">지금은 문자를 보내지 않았어요. 아무 숫자 6자리를 넣으면 다음 화면을 볼 수 있어요.</p>
          </>
        ) : (
          <>
            <p className="cs-wait">
              <strong>PASS 앱에서 인증해 주세요</strong>
              휴대폰에 온 알림을 눌러 인증한 뒤 「인증을 마쳤어요」를 눌러 주세요.
            </p>
            <p className="cs-note">지금은 앱에 요청을 보내지 않았어요. 버튼을 누르면 다음 화면을 볼 수 있어요.</p>
          </>
        ))}

      {step === "done" && (
        <>
          <p className="cs-wait">
            <strong>본인 인증이 끝나면 보이는 화면이에요</strong>
            「다음」을 누르면 하던 일로 돌아가요.
          </p>
          <p className="cs-note">실제로 인증한 것은 아니에요. 인증 기록도 남지 않아요.</p>
        </>
      )}
    </ScreenDialog>
  );
}
