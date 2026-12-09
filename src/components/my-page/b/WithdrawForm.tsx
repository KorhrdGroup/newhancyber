"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { withdrawAccount } from "@/app/my-page/profile/actions";

/** 필수 칸 표시 */
const Req = () => <span className="mp-req">*</span>;

/**
 * 회원 탈퇴 신청 — 옛 사이트 탈퇴 창(usr_edit.asp)과 같은 순서: 유의 사항 → 사유 → 「같은 아이디로 다시 가입할 수 없음」 확인.
 * 옛 confirm() 대신 확인 체크박스. 끝나면 서버가 로그아웃시키고 탈퇴 완료 화면으로 보낸다.
 */
export default function WithdrawForm({ reasons }: { reasons: readonly string[] }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [reasonText, setReasonText] = useState("");
  const [agree, setAgree] = useState(false);
  const [notice, setNotice] = useState<{ text: string; n: number; blockers?: string[] } | null>(null);
  const [pending, start] = useTransition();

  const say = (text: string, field?: string, blockers?: string[]) => {
    setNotice((prev) => ({ text, n: (prev?.n ?? 0) + 1, blockers }));
    if (field) document.getElementById(field)?.focus();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    if (!reason) return say("탈퇴 사유를 골라 주세요.", "withdraw-reason-0");
    if (reason === "기타" && !reasonText.trim()) return say("탈퇴 사유를 적어 주세요.", "withdraw-reason-text");
    if (!agree) return say("안내를 확인했다고 체크해 주세요.", "withdraw-agree");
    start(async () => {
      const r = await withdrawAccount({ reason, reasonText, agree });
      // 성공하면 서버가 탈퇴 완료 화면으로 보낸다 (여기로 돌아오지 않음)
      if (r.expired) {
        router.push("/my-page/profile");
        return;
      }
      say(r.message, r.field, r.blockers);
    });
  };

  return (
    <form onSubmit={submit} className="pp-box mp-form mq-confirm" noValidate>
      <div className="mp-form-head">
        <h3 className="pp-box-title">탈퇴 사유</h3>
      </div>
      <fieldset className="pp-field mq-withdraw-reasons">
        <legend className="ds-label">
          사유를 골라 주세요
          <Req />
        </legend>
        {reasons.map((r, i) => (
          <label key={r} className="mq-withdraw-radio">
            <input
              id={`withdraw-reason-${i}`}
              type="radio"
              name="reason"
              value={r}
              checked={reason === r}
              onChange={() => {
                setReason(r);
                setNotice(null);
              }}
            />
            <span>{r}</span>
          </label>
        ))}
      </fieldset>
      {reason === "기타" && (
        <div className="pp-field">
          <label className="ds-label" htmlFor="withdraw-reason-text">
            직접 적기
            <Req />
          </label>
          <textarea
            id="withdraw-reason-text"
            className="ds-textarea"
            rows={4}
            maxLength={500}
            placeholder="탈퇴 사유를 간단히 적어 주세요"
            value={reasonText}
            onChange={(e) => {
              setReasonText(e.target.value);
              setNotice(null);
            }}
          />
        </div>
      )}
      <label className="mq-withdraw-agree">
        <input
          id="withdraw-agree"
          type="checkbox"
          checked={agree}
          onChange={(e) => {
            setAgree(e.target.checked);
            setNotice(null);
          }}
        />
        <span>탈퇴하면 같은 아이디로 다시 가입할 수 없고, 지운 정보는 되돌릴 수 없다는 것을 확인했어요.</span>
      </label>
      {notice && (
        <div key={notice.n} className="ds-text-danger" role="alert">
          <p>{notice.text}</p>
          {notice.blockers && notice.blockers.length > 0 && (
            <ul className="mq-withdraw-blockers">
              {notice.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="pp-actions">
        <Link href="/my-page/profile/edit" className="ds-btn ds-btn--secondary">
          탈퇴 취소
        </Link>
        <button type="submit" className="ds-btn ds-btn--danger" disabled={pending}>
          {pending ? "처리하는 중…" : "회원 탈퇴"}
        </button>
      </div>
    </form>
  );
}
