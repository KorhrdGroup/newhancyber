"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import ScreenDialog from "@/components/contract/ScreenDialog";
import { formatMobile } from "@/lib/phone";
import { isOurCenter, rememberAdSource, RESIDENCES, sendApply, type ApplyKind } from "./applyApi";

export interface ApplyOrg {
  no: string;
  name: string;
  /** 「서울 종로구」 */
  city: string;
}

/** 광고 링크로 들어왔으면 매체 값을 기억한다 — 실습기관 목록 · 상세 화면에 하나씩 */
export function RememberAdSource() {
  useEffect(() => rememberAdSource(window.location.search), []);
  return null;
}

/** 「실습 신청」 버튼 + 창 (옛 stdSup/practiceOrg_apply.asp, 2026-12-15) */
export default function OrgApplyButton({ org, phone, className, children }: { org: ApplyOrg; /** 접수가 안 될 때 안내할 번호 */ phone: string; className: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-label={`${org.name} 실습 신청`} onClick={() => setOpen(true)}>
        {children}
      </button>
      {/* 창은 body 에 그린다 — 버튼 자리(휴대폰 · PC 목록)가 화면을 돌려 숨어도 창은 남게 */}
      {open && createPortal(<ApplyDialog org={org} phone={phone} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

const KINDS: { value: ApplyKind; title: string; desc: string }[] = [
  { value: "student", title: "한평생원격교육원 재학생이에요", desc: "재학생 실습 섭외 신청으로 이어집니다" },
  { value: "other", title: "다른 교육원에서 수강 중이에요", desc: "교육원 이름을 적어 주세요" },
  { value: "none", title: "아직 수강 중인 교육원이 없어요", desc: "실습 과목 수강부터 안내해 드립니다" },
];

const CONTACT_TEXT = { loading: "불러오는 중…", failed: "불러오지 못했습니다", busy: "여러 번 조회해 잠시 멈췄어요. 10분 뒤 다시 봐 주세요." };

type Step = "pick" | "contact" | "form" | "done";

function ApplyDialog({ org, phone, onClose }: { org: ApplyOrg; phone: string; onClose: () => void }) {
  const [step, setStep] = useState<Step>("pick");
  const [kind, setKind] = useState<ApplyKind | null>(null);
  const [center, setCenter] = useState("");
  const [contact, setContact] = useState<{ tel: string; fee: string } | "loading" | "failed" | "busy">("loading");
  const [error, setError] = useState<{ text: string; field?: string; n: number } | null>(null);
  /** 신청서에 적은 값 — 「이전으로」 갔다 와도 남게 */
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const topRef = useRef<HTMLParagraphElement>(null);

  const fail = (text: string, field?: string) => {
    setError((prev) => ({ text, field, n: (prev?.n ?? 0) + 1 }));
    if (field) (formRef.current?.elements.namedItem(field) as HTMLElement | null)?.focus?.();
  };
  const invalid = (field: string) => error?.field === field || undefined;
  const go = (next: Step) => {
    if (step === "form" && formRef.current) {
      setDraft(Object.fromEntries([...new FormData(formRef.current)].map(([k, v]) => [k, String(v)])));
    }
    setError(null);
    setStep(next);
  };
  // 단계가 바뀌면 새 안내부터 읽히게
  useEffect(() => topRef.current?.focus(), [step]);

  const loadContact = async () => {
    setContact("loading");
    try {
      const r = await fetch("/practice-support/organizations/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ no: org.no }),
      });
      const j = (await r.json()) as { ok: boolean; busy?: boolean; tel?: string; fee?: string };
      setContact(j.ok ? { tel: j.tel ?? "", fee: j.fee ?? "" } : j.busy ? "busy" : "failed");
    } catch {
      setContact("failed");
    }
  };

  const submitPick = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!kind) return fail("수강 중인 교육원을 선택해 주세요.");
    if (kind === "other" && !center.trim()) return fail("수강 중인 교육원 이름을 적어 주세요.", "edu_center");
    if (kind === "other" && isOurCenter(center)) {
      setKind("student");
      return go("form");
    }
    if (kind === "other") {
      void loadContact();
      return go("contact");
    }
    go("form");
  };

  const submitForm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending || !kind) return;
    const fd = new FormData(e.currentTarget);
    const text = (key: string) => String(fd.get(key) ?? "").trim();
    // 「+82 10-…」 · 점으로 나눈 번호도 받는다 (옛 창과 같음)
    const mobile = formatMobile(text("phone").replace(/^\+82[\s.-]*0?/, "0").replace(/\./g, "-"));
    if (!text("name")) return fail("성함을 입력해 주세요.", "name");
    if (!mobile) return fail("휴대폰 번호를 확인해 주세요.", "phone");
    if (kind !== "none" && !text("residence")) return fail("거주지를 선택해 주세요.", "residence");
    if (!fd.get("agreed")) return fail("개인정보 수집·이용에 동의해 주세요.", "agreed");
    setError(null);
    setSending(true);
    const failed = await sendApply({
      kind,
      org_no: org.no,
      org_name: org.name,
      org_area: org.city,
      name: text("name"),
      phone: mobile,
      agreed: true,
      ...(kind === "other" && { edu_center: center.trim() }),
      ...(kind !== "none" && {
        residence: text("residence"),
        hope_year: text("hope_year"),
        hope_month: text("hope_month"),
        available_now: fd.get("available_now") !== null,
      }),
    });
    setSending(false);
    if (failed === null) return go("done");
    fail(failed || `접수하지 못했습니다. 잠시 뒤 다시 눌러 주세요. 계속 안 되면 ${phone}로 전화해 주세요.`);
  };

  const isNew = kind === "none";
  const title = {
    pick: "잠깐! 사회복지현장실습은 실습 과목(세미나) 수강이 필수입니다",
    contact: `${org.name} 연락처와 실습비입니다`,
    form: kind === "student" ? "재학생 실습 섭외 신청" : isNew ? "실습 과목 수강과 실습 연결을 함께 도와드립니다" : "실습지원팀이 실습 진행을 도와드립니다",
    done: "신청이 접수되었습니다",
  }[step];
  const sub = {
    pick: "기관 실습만으로는 자격 취득에 인정되지 않습니다. 실습 과목을 수강 중인 교육원을 알려주세요.",
    contact: "실습 가능 여부·모집 일정 확인이 번거로우시면 한평생 실습지원팀이 대신 도와드립니다.",
    form: isNew
      ? `한평생원격교육원에서 실습 과목 수강과 ${org.name} 실습 연결을 함께 안내해 드립니다. 연락처를 남겨 주세요.`
      : `${org.name}에 실습이 가능한지 확인한 뒤 연락드리겠습니다.`,
    done: `한평생 실습지원팀이 ${org.name} 실습을 확인한 뒤 연락드리겠습니다.`,
  }[step];
  const items = isNew ? "성함, 연락처" : kind === "other" ? "성함, 연락처, 거주지, 실습 희망 시기, 수강 교육원" : "성함, 연락처, 거주지, 실습 희망 시기";
  const year = new Date().getFullYear();
  const back = (to: Step) => (
    <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" disabled={sending} onClick={() => go(to)}>
      이전으로
    </button>
  );
  const footer = {
    pick: (
      <button type="submit" form="poaPick" className="ds-btn ds-btn--primary ds-btn--lg">
        다음
      </button>
    ),
    contact: (
      <>
        {back("pick")}
        <button type="button" className="ds-btn ds-btn--primary ds-btn--lg poa-wide" onClick={() => go("form")}>
          전문 실습지원팀 지원받아 진행하기
        </button>
      </>
    ),
    form: (
      <>
        {back(kind === "other" ? "contact" : "pick")}
        <button type="submit" form="poaForm" className="ds-btn ds-btn--primary ds-btn--lg" disabled={sending}>
          {sending ? "접수 중…" : isNew ? "실습 상담 신청하기" : "실습 신청하기"}
        </button>
      </>
    ),
    done: (
      <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" onClick={onClose}>
        확인
      </button>
    ),
  }[step];
  const errorLine = error && (
    <p key={error.n} className="ex-pay-error" role="alert">
      {error.text}
    </p>
  );

  return (
    <ScreenDialog title={title} preview={false} locked={sending} onClose={onClose} footer={footer}>
      <p className="cs-note" ref={topRef} tabIndex={-1}>
        <strong>{org.name}</strong> 실습 신청
        <br />
        {sub}
      </p>

      {step === "pick" && (
        <form method="post" id="poaPick" ref={formRef} className="cs-certs" role="radiogroup" aria-label="수강 중인 교육원" noValidate onSubmit={submitPick}>
          {KINDS.map((k) => (
            <div key={k.value} className="cs-certs">
              <label className={`cs-cert${kind === k.value ? " is-active" : ""}`}>
                <input
                  type="radio"
                  name="kind"
                  value={k.value}
                  checked={kind === k.value}
                  onChange={() => {
                    setKind(k.value);
                    setError(null);
                  }}
                />
                <span>
                  <strong>{k.title}</strong>
                  {k.desc}
                </span>
              </label>
              {k.value === "other" && kind === "other" && (
                <div className="pp-field">
                  <label className="ds-label" htmlFor="poaCenter">
                    수강 중인 교육원 이름 (필수)
                  </label>
                  <input type="text" id="poaCenter" name="edu_center" className="ds-input" maxLength={50} autoComplete="off" aria-invalid={invalid("edu_center")} value={center} onChange={(e) => setCenter(e.target.value)} />
                </div>
              )}
            </div>
          ))}
          {errorLine}
        </form>
      )}

      {step === "contact" && (
        <dl className="cs-order" aria-live="polite">
          <div>
            <dt>연락처</dt>
            <dd>
              {typeof contact === "string" ? (
                CONTACT_TEXT[contact]
              ) : contact.tel ? (
                <a className="po-tel" href={`tel:${contact.tel.replace(/[^0-9+]/g, "")}`}>
                  {contact.tel}
                </a>
              ) : (
                "-"
              )}
            </dd>
          </div>
          <div>
            <dt>실습비</dt>
            <dd>{typeof contact === "string" ? CONTACT_TEXT[contact] : contact.fee}</dd>
          </div>
        </dl>
      )}

      {step === "form" && (
        <form method="post" id="poaForm" ref={formRef} className="cs-form" noValidate onSubmit={submitForm}>
          <div className="pp-field">
            <label className="ds-label" htmlFor="poaName">
              성함 (필수)
            </label>
            <input type="text" id="poaName" name="name" className="ds-input" maxLength={50} autoComplete="name" aria-invalid={invalid("name")} defaultValue={draft.name} />
          </div>
          <div className="pp-field">
            <label className="ds-label" htmlFor="poaPhone">
              연락처 (필수)
            </label>
            <input type="tel" id="poaPhone" name="phone" className="ds-input" maxLength={20} placeholder="010-0000-0000" autoComplete="tel-national" aria-invalid={invalid("phone")} defaultValue={draft.phone} />
          </div>
          {!isNew && (
            <>
              <div className="pp-field">
                <label className="ds-label" htmlFor="poaResidence">
                  거주지 (필수)
                </label>
                <select id="poaResidence" name="residence" className="ds-select" aria-invalid={invalid("residence")} defaultValue={draft.residence ?? ""}>
                  <option value="">선택해 주세요</option>
                  {RESIDENCES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <fieldset className="cs-choices">
                <legend className="ds-label">실습 희망 시기 (선택)</legend>
                <div className="poa-hope">
                  <select name="hope_year" className="ds-select" aria-label="희망 연도" defaultValue={draft.hope_year ?? ""}>
                    <option value="">연도</option>
                    {[year, year + 1, year + 2].map((y) => (
                      <option key={y} value={y}>
                        {y}년
                      </option>
                    ))}
                  </select>
                  <select name="hope_month" className="ds-select" aria-label="희망 월" defaultValue={draft.hope_month ?? ""}>
                    <option value="">월</option>
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}월
                      </option>
                    ))}
                  </select>
                  <label className="ds-check">
                    <input type="checkbox" name="available_now" defaultChecked={"available_now" in draft} />
                    바로 가능
                  </label>
                </div>
              </fieldset>
            </>
          )}
          <div>
            <label className="ds-check">
              <input type="checkbox" name="agreed" aria-invalid={invalid("agreed")} defaultChecked={"agreed" in draft} />
              개인정보 수집·이용에 동의합니다. (필수)
            </label>
            <p className="poa-agree">
              수집 주체: 한평생원격교육원 / 목적: 실습 상담 / 항목: {items} / 보유 기간: 신청일부터 3년
              <br />
              동의하지 않으실 수 있으며, 이 경우 신청이 어렵습니다.{" "}
              <a href="/footer/privacy" target="_blank" rel="noopener">
                개인정보처리방침
              </a>
            </p>
          </div>
          {errorLine}
        </form>
      )}
    </ScreenDialog>
  );
}
