"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import MarketingText from "./terms/MarketingText";
import PrivacyCollectOptionalText from "./terms/PrivacyCollectOptionalText";
import PrivacyCollectRequiredText from "./terms/PrivacyCollectRequiredText";
import PrivacyProvideText from "./terms/PrivacyProvideText";
import TermsOfServiceText from "./terms/TermsOfServiceText";
import TermsBox from "./TermsBox";
import { SIGNUP_CONSENT_KEY, type SignupConsent } from "@/lib/signupOptions";
import "@/styles/classroom.css";

type TermKey = "terms" | "agreement1" | "agreement2" | "privacy1" | "privacy2";

/** 관리자 「약관 관리」(site_terms)에 쓴 글 — 있으면 그 칸의 코드 안 문서 대신 글자 그대로 보인다 (이용약관 · 개인정보 수집 및 이용(필수) · 마케팅) */
export type SignupTermTexts = Partial<Record<TermKey, string>>;

const terms: {
  key: TermKey;
  title: string;
  required: boolean;
  /** 동의 안 했을 때 안내 (필수 항목만) */
  message?: string;
  Text: () => React.ReactNode;
}[] = [
  {
    key: "terms",
    title: "한평생원격교육원 웹사이트의 이용약관에 동의합니다.",
    required: true,
    message: "이용약관에 동의해주세요.",
    Text: TermsOfServiceText,
  },
  {
    key: "agreement1",
    title: "개인정보 수집 및 이용에 대한 동의",
    required: true,
    message: "개인정보 수집 및 이용에 동의해주세요.",
    Text: PrivacyCollectRequiredText,
  },
  {
    key: "agreement2",
    title: "개인정보 제공 및 이용동의",
    required: true,
    message: "개인정보 제공 및 이용동의에 동의해주세요.",
    Text: PrivacyProvideText,
  },
  { key: "privacy1", title: "개인정보 수집 및 이용에 대한 동의", required: false, Text: PrivacyCollectOptionalText },
  { key: "privacy2", title: "개인정보의 마케팅 및 광고 활용", required: false, Text: MarketingText },
];

const initialChecks: Record<TermKey, boolean> = {
  terms: false,
  agreement1: false,
  agreement2: false,
  privacy1: false,
  privacy2: false,
};

/** 회원가입 1단계: 약관 동의 */
export default function SignupTerms({ texts = {} }: { texts?: SignupTermTexts }) {
  const router = useRouter();
  const [checks, setChecks] = useState(initialChecks);
  // 약관 내용은 한 번에 하나만 펼친다 (FAQ 와 같음)
  const [openKey, setOpenKey] = useState<string | null>(null);
  // 알림창(alert) 대신 「다음」 버튼 위 안내 — n 은 같은 문장이 다시 와도 새로 읽히게
  const [notice, setNotice] = useState<{ text: string; n: number } | null>(null);
  const allChecked = Object.values(checks).every(Boolean);

  const setAll = (checked: boolean) =>
    setChecks(Object.fromEntries(terms.map((t) => [t.key, checked])) as Record<TermKey, boolean>);

  const handleNext = () => {
    const missing = terms.find((t) => t.required && !checks[t.key]);
    if (missing) {
      setNotice({ text: missing.message ?? "필수 약관에 동의해 주세요.", n: (notice?.n ?? 0) + 1 });
      document.getElementById(`${missing.key}-chk`)?.focus();
      return;
    }
    // 동의 내용을 2단계로 넘긴다 — 가입할 때 함께 저장하고, 필수 동의 없이 2단계로 바로 들어오면 1단계로 돌려보낸다
    const consent: SignupConsent = { required: true, privacyOptional: checks.privacy1, marketing: checks.privacy2 };
    try {
      sessionStorage.setItem(SIGNUP_CONSENT_KEY, JSON.stringify(consent));
    } catch {
      setNotice({ text: "브라우저 저장소를 쓸 수 없어 가입을 이어갈 수 없어요. 사생활 보호 모드를 끄고 다시 시도해 주세요.", n: (notice?.n ?? 0) + 1 });
      return;
    }
    router.push("/member/signup/step2");
  };

  return (
    <div className="signup-panel">
      <label className="ds-check signup-all" htmlFor="all_chk">
        <input type="checkbox" id="all_chk" checked={allChecked} onChange={(e) => {
            setNotice(null);
            setAll(e.target.checked);
          }} />
        <span>
          <strong className="signup-all-title">모든 약관을 확인하고 모두 동의합니다.</strong>
          <span className="signup-all-desc">
            이용약관, 개인정보 수집 및 이용(필수/선택), 정보수집 및 이용(선택), 마케팅 및 광고활용(선택)에 모두 동의합니다.
          </span>
        </span>
      </label>

      <ul className="signup-terms">
        {terms.map(({ key, title, required, Text }) => (
          <TermsBox
            key={key}
            id={`${key}-chk`}
            title={title}
            required={required}
            checked={checks[key]}
            onChange={(checked) => {
              setNotice(null);
              setChecks((prev) => ({ ...prev, [key]: checked }));
            }}
            isOpen={openKey === key}
            onToggle={() => setOpenKey(openKey === key ? null : key)}
          >
            {texts[key] ? <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{texts[key]}</div> : <Text />}
          </TermsBox>
        ))}
      </ul>

      {notice && (
        <p key={notice.n} className="login-error" role="alert">
          {notice.text}
        </p>
      )}
      <div className="signup-actions">
        <button type="button" className="ds-btn ds-btn--primary ds-btn--lg signup-submit" onClick={handleNext}>
          다음
        </button>
      </div>
    </div>
  );
}
