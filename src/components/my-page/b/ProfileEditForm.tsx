"use client";

import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, useTransition } from "react";
import { saveProfile, type ProfileInput } from "@/app/my-page/profile/actions";
import MemberExtraFields, { EducationStatusRadios, GraduatedOnField } from "@/components/member/MemberExtraFields";
import ResidentNoInput from "@/components/member/ResidentNoInput";
import { MEMBER_EXTRA_KEYS, type MemberExtra } from "@/lib/memberExtra";
import { EDUCATION_LEVELS } from "@/lib/signupOptions";
import { emailDomains, phonePrefixes } from "../myPageDataB";

const DAUM_POSTCODE_SRC = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

/** 수정 화면에 처음 채울 값 (서버가 회원 정보에서 만든다) */
export interface ProfileFormMember {
  userId: string;
  name: string;
  birth: string;
  phone: [string, string, string];
  emailId: string;
  emailDomain: string;
  postalCode: string;
  address: string;
  addressDetail: string;
  /** EDUCATION_LEVELS 의 value (모르는 값이면 "") */
  education: string;
  schoolName: string;
  major: string;
  /** 최종학력 상태 · 졸업일 · 학위 취득 목적 · 희망 전공 · 보유 자격증 (DB 058) */
  extra?: MemberExtra;
  smsConsent: boolean;
  emailConsent: boolean;
  /** 저장된 주민번호의 가린 모양 「900101-1******」 (없으면 null) */
  residentMasked: string | null;
  /** 비어 있어서 지금 한 번 입력할 수 있는지 */
  residentEditable: boolean;
}

/** 필수 칸 표시 */
const Req = () => <span className="mp-req">*</span>;

/** 거절된 칸과 까닭 — 그 칸 바로 아래에 보인다 (회원가입과 같음, 고치기 시작하면 사라진다) */
const FieldErrorContext = createContext<{ field: string | null; text: string; clear: () => void }>({ field: null, text: "", clear: () => {} });

/** 한 칸: 위에 항목 이름, 아래 값·입력 칸 (다른 신청서와 같은 모양). errorFor = 이 칸 아래에 까닭을 보일 입력 칸 id 들 (없으면 htmlFor) */
function Field({
  label,
  htmlFor,
  req,
  errorFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  req?: boolean;
  errorFor?: string[];
  children: React.ReactNode;
}) {
  const error = useContext(FieldErrorContext);
  const mine = error.field !== null && (errorFor ?? (htmlFor ? [htmlFor] : [])).includes(error.field);
  const name = (
    <>
      {label}
      {req && <Req />}
    </>
  );
  return (
    <div className="pp-field" onInput={mine ? error.clear : undefined} onChange={mine ? error.clear : undefined}>
      {htmlFor ? (
        <label className="ds-label" htmlFor={htmlFor}>
          {name}
        </label>
      ) : (
        <span className="ds-label">{name}</span>
      )}
      {children}
      {mine && (
        <p className="ds-text-danger ds-mt-8" role="alert">
          {error.text}
        </p>
      )}
    </div>
  );
}

/** 까닭을 그 칸 아래에 보여 줄 수 있는 입력 칸 (그 밖은 저장 버튼 위에) */
const INLINE_FIELDS = new Set([
  "edit-phone",
  "edit-email",
  "edit-postal",
  "edit-address-detail",
  "edit-education",
  "edit-school",
  "edit-new-password",
  "edit-new-password-confirm",
  ...MEMBER_EXTRA_KEYS,
]);

/**
 * U35 내 정보 수정 2단계 — 회원 정보 수정 (항목 · 검사는 회원가입과 같음). 저장은 서버 액션 saveProfile 이
 * 다시 검사하고, 1단계 확인(10분)이 끝났으면 1단계로 돌려보낸다. 알림 창 대신 화면 안에 안내한다.
 */
export default function ProfileEditForm({ member }: { member: ProfileFormMember }) {
  const router = useRouter();
  const [phone, setPhone] = useState(member.phone);
  const [emailId, setEmailId] = useState(member.emailId);
  const knownDomain = (emailDomains as readonly string[]).includes(member.emailDomain);
  const [emailDomain, setEmailDomain] = useState(knownDomain ? member.emailDomain : "");
  const [emailDomainInput, setEmailDomainInput] = useState(knownDomain ? "" : member.emailDomain);
  const [postalCode, setPostalCode] = useState(member.postalCode);
  const [address, setAddress] = useState(member.address);
  const [addressDetail, setAddressDetail] = useState(member.addressDetail);
  const [education, setEducation] = useState(member.education);
  const [schoolName, setSchoolName] = useState(member.schoolName);
  const [major, setMajor] = useState(member.major);
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [smsConsent, setSmsConsent] = useState(member.smsConsent);
  const [emailConsent, setEmailConsent] = useState(member.emailConsent);
  const [notice, setNotice] = useState<{ ok: boolean; text: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  const detailRef = useRef<HTMLInputElement>(null);

  const setPhonePart = (i: 0 | 1 | 2, v: string) => {
    const next = [...phone] as ProfileFormMember["phone"];
    next[i] = i === 0 ? v : v.replace(/\D/g, "");
    setPhone(next);
  };

  const findPostcode = () => {
    if (!window.daum?.Postcode) {
      setNotice({ ok: false, text: "주소 검색을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요." });
      return;
    }
    new window.daum.Postcode({
      oncomplete: (data) => {
        setPostalCode(data.zonecode);
        setAddress(data.userSelectedType === "R" ? data.roadAddress : data.jibunAddress);
        setAddressDetail("");
        setNotice((n) => (n?.field === "edit-postal" ? null : n));
        detailRef.current?.focus();
      },
    }).open();
  };

  const fail = (text: string, field?: string) => {
    setNotice({ ok: false, text, field });
    if (field) document.getElementById(field)?.focus();
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (!phone[1] || !phone[2]) return fail("휴대폰 번호를 입력해 주세요.", "edit-phone");
    if (!emailId || !(emailDomain || emailDomainInput)) return fail("이메일을 입력해 주세요.", "edit-email");
    if (newPassword && newPassword !== newPasswordConfirm) return fail("새 비밀번호 확인이 새 비밀번호와 달라요.", "edit-new-password-confirm");
    // noValidate 라 날짜를 덜 쓰면 빈 값으로 넘어가 저장된 졸업일이 지워진다 — 여기서 막는다
    const graduated = e.currentTarget.elements.namedItem("graduatedOn");
    if (graduated instanceof HTMLInputElement && graduated.validity.badInput) {
      return fail("졸업일을 연 · 월 · 일까지 모두 입력하거나 비워 주세요.", graduated.id);
    }
    const input: ProfileInput = {
      phonePrefix: phone[0],
      phoneMiddle: phone[1],
      phoneLast: phone[2],
      emailLocal: emailId,
      emailDomain: emailDomain || emailDomainInput,
      postalCode,
      address,
      addressDetail,
      education,
      schoolName,
      major,
      extra: Object.fromEntries(MEMBER_EXTRA_KEYS.map((k) => [k, String(form.get(k) ?? "")])),
      newPassword,
      newPasswordConfirm,
      smsAgree: smsConsent,
      emailAgree: emailConsent,
    };
    setNotice(null);
    start(async () => {
      const r = await saveProfile(input);
      if (r.expired) {
        router.push("/my-page/profile");
        return;
      }
      if (r.ok) {
        setNewPassword("");
        setNewPasswordConfirm("");
        setNotice({ ok: true, text: r.message });
        router.refresh();
      } else fail(r.message, r.field);
    });
  };

  const inline = notice?.field && INLINE_FIELDS.has(notice.field) ? notice.field : null;

  return (
    <FieldErrorContext.Provider value={{ field: inline, text: notice?.text ?? "", clear: () => setNotice(null) }}>
      {/* 주민번호는 자기 「저장」 버튼으로 따로 저장한다 — 아래 프로필 폼 밖에 두어 프로필 「저장」과 헷갈리지 않게 (Opus 리뷰) */}
      {member.residentEditable && !member.residentMasked && (
        <section className="pp-box mp-form rn-profile-box" aria-labelledby="profile-resident-title">
          <h3 className="pp-box-title" id="profile-resident-title">
            주민등록번호 입력
          </h3>
          <p className="pp-note mq-form-desc">수강신청 결제 전에 꼭 필요해요. 옆의 「저장」을 누르면 이 칸만 저장돼요.</p>
          <ResidentNoInput idPrefix="profile-resident" />
        </section>
      )}
    <form onSubmit={submit} noValidate>
      <Script src={DAUM_POSTCODE_SRC} strategy="afterInteractive" />
      <section className="pp-box mp-form">
        <div className="mp-form-head">
          <h3 className="pp-box-title">기본 정보</h3>
          <p className="pp-note">
            <Req /> 표시는 필수 입력 사항입니다.
          </p>
        </div>
        <p className="pp-note mq-form-desc">아이디·이름·생년월일은 바꿀 수 없어요. 이름이 바뀌었다면 학습지원센터로 문의해 주세요.</p>
        <Field label="아이디">
          <p className="mp-static">{member.userId}</p>
        </Field>
        <Field label="이름">
          <p className="mp-static">{member.name}</p>
        </Field>
        <Field label="생년월일">
          <p className="mp-static">{member.birth || "-"}</p>
        </Field>
        <Field label="주민등록번호">
          <p className="mp-static">{member.residentMasked ?? (member.residentEditable ? "아직 입력하지 않았어요 (위 칸에서 입력)" : "-")}</p>
          {member.residentMasked && <p className="pp-note ds-mt-8">잘못 들어갔다면 학습지원센터로 문의해 주세요.</p>}
        </Field>
      </section>

      <section className="pp-box mp-form">
        <h3 className="pp-box-title mq-form-title">연락처·주소</h3>
        <Field label="휴대폰" htmlFor="edit-phone" req>
          <div className="mq-phone">
            <select id="edit-phone" className="ds-select" value={phone[0]} onChange={(e) => setPhonePart(0, e.target.value)}>
              {phonePrefixes.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <input className="ds-input" inputMode="numeric" maxLength={4} aria-label="휴대폰 가운데 번호" value={phone[1]} onChange={(e) => setPhonePart(1, e.target.value)} />
            <input className="ds-input" inputMode="numeric" maxLength={4} aria-label="휴대폰 끝 번호" value={phone[2]} onChange={(e) => setPhonePart(2, e.target.value)} />
          </div>
        </Field>
        <Field label="이메일" htmlFor="edit-email" req>
          <div className="mq-inline">
            <input id="edit-email" className="ds-input" value={emailId} onChange={(e) => setEmailId(e.target.value)} />
            <span className="mq-at">@</span>
            <select className="ds-select" aria-label="이메일 도메인" value={emailDomain} onChange={(e) => setEmailDomain(e.target.value)}>
              <option value="">직접 입력</option>
              {emailDomains.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            {!emailDomain && (
              <input className="ds-input" placeholder="직접 입력" aria-label="이메일 도메인 직접 입력" value={emailDomainInput} onChange={(e) => setEmailDomainInput(e.target.value)} />
            )}
          </div>
        </Field>
        <Field label="주소" htmlFor="edit-postal" errorFor={["edit-postal", "edit-address-detail"]} req>
          <div className="mq-inline">
            <input id="edit-postal" className="ds-input mq-postal" value={postalCode} readOnly placeholder="우편번호" />
            <button type="button" className="ds-btn ds-btn--secondary mq-fixed" onClick={findPostcode}>
              우편번호 찾기
            </button>
          </div>
          <input className="ds-input ds-mt-8" value={address} readOnly placeholder="주소" aria-label="주소" />
          <input
            id="edit-address-detail"
            ref={detailRef}
            className="ds-input ds-mt-8"
            value={addressDetail}
            placeholder="상세주소"
            aria-label="상세주소"
            maxLength={200}
            onChange={(e) => setAddressDetail(e.target.value)}
          />
        </Field>
        <Field label="최종학력" htmlFor="edit-education" errorFor={["edit-education", "educationStatus"]} req>
          <select id="edit-education" className="ds-select" value={education} onChange={(e) => setEducation(e.target.value)}>
            <option value="">최종학력을 선택해 주세요.</option>
            {EDUCATION_LEVELS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
          <EducationStatusRadios value={member.extra?.educationStatus ?? null} />
        </Field>
        <Field label="학교명" htmlFor="edit-school" req>
          <input id="edit-school" className="ds-input" maxLength={100} value={schoolName} onChange={(e) => setSchoolName(e.target.value)} />
        </Field>
        <Field label="전공" htmlFor="edit-major">
          <input id="edit-major" className="ds-input" maxLength={100} value={major} onChange={(e) => setMajor(e.target.value)} />
        </Field>
        <GraduatedOnField Field={Field} value={member.extra?.graduatedOn ?? null} />
        <MemberExtraFields Field={Field} initial={member.extra} />
      </section>

      <section className="pp-box mp-form">
        <h3 className="pp-box-title mq-form-title">비밀번호 변경</h3>
        <p className="pp-note mq-form-desc">바꿀 때만 입력하세요. 비워 두면 지금 비밀번호를 그대로 써요. 바꾸면 다른 기기에서는 다시 로그인해야 해요.</p>
        <Field label="새 비밀번호" htmlFor="edit-new-password">
          <input
            id="edit-new-password"
            type="password"
            className="ds-input"
            placeholder="8~20자 이내의 영문/숫자/특수문자"
            autoComplete="new-password"
            maxLength={20}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </Field>
        <Field label="새 비밀번호 확인" htmlFor="edit-new-password-confirm">
          <input
            id="edit-new-password-confirm"
            type="password"
            className="ds-input"
            placeholder="새 비밀번호를 한 번 더 입력해 주세요."
            autoComplete="new-password"
            maxLength={20}
            value={newPasswordConfirm}
            onChange={(e) => setNewPasswordConfirm(e.target.value)}
          />
        </Field>
      </section>

      <section className="pp-box mp-form">
        <h3 className="pp-box-title mq-form-title">마케팅 수신 동의</h3>
        <div className="mq-checks">
          <label className="ds-check">
            <input type="checkbox" checked={smsConsent} onChange={(e) => setSmsConsent(e.target.checked)} />
            문자(SMS)
          </label>
          <label className="ds-check">
            <input type="checkbox" checked={emailConsent} onChange={(e) => setEmailConsent(e.target.checked)} />
            이메일
          </label>
        </div>
        <p className="pp-note ds-mt-8">
          동의하지 않으면 개강 안내, 학사일정, 할인 정보 같은 안내를 받지 못할 수 있어요. 출석·시험처럼 꼭 필요한 학습 안내는 동의와 관계없이 보내 드려요.
        </p>
      </section>

      {notice && !inline && (
        <p className={notice.ok ? "ds-text-success" : "ds-text-danger"} role={notice.ok ? "status" : "alert"}>
          {notice.text}
        </p>
      )}
      <div className="pp-actions">
        <Link href="/my-page/certificates" className="ds-btn ds-btn--secondary">
          취소
        </Link>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending}>
          {pending ? "저장하는 중…" : "저장"}
        </button>
      </div>
      <p className="mq-withdraw">
        <Link href="/my-page/profile/withdraw" className="ds-btn ds-btn--ghost ds-btn--sm">
          회원 탈퇴
        </Link>
      </p>
    </form>
    </FieldErrorContext.Provider>
  );
}
