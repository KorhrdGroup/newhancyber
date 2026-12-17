"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { findMyLoginId } from "@/app/member/find-user/actions";
import IdentityWindow from "@/components/contract/IdentityWindow";
import { FOUND_ID_MAX, type FindIdResult } from "@/lib/findId";
import "@/styles/classroom.css";
import "@/styles/extra-pages.css";

/**
 * 아이디 찾기 · 비밀번호 재발급 (PC 2칸, 휴대폰은 세로로).
 * - 아이디 찾기: 옛 사이트처럼 이름 + 이메일로 찾아 화면에 보여 준다.
 * - 비밀번호 재발급: 본인 인증 · 문자 발송 업체와 연결하기 전이라 전화 문의 안내만. preview 면 본인 인증 창 → 예시 결과까지 모양을 보인다
 *   (src/lib/previewScreens.ts). 옛 사이트는 임시 비밀번호를 화면에 바로 보여 줘서, 남이 이름 · 이메일만 알면 계정을 가져갈 수 있어 옮기지 않았다.
 */
export default function FindUserForms({ preview = false }: { preview?: boolean }) {
  const router = useRouter();
  const [result, setResult] = useState<FindIdResult | null>(null);
  const [isFinding, startFinding] = useTransition();
  const [isIdentityOpen, setIsIdentityOpen] = useState(false);
  const [pwNotice, setPwNotice] = useState(0);
  // 다시 조회할 때 넣었던 값을 남기고, 화면이 바뀌면 커서를 새 화면으로 옮긴다
  const [typed, setTyped] = useState({ name: "", email: "" });
  const titleRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const isFound = Boolean(result?.ok && result.ids);
  const wasFound = useRef(false);
  useEffect(() => {
    if (isFound) titleRef.current?.focus();
    else if (wasFound.current) nameRef.current?.focus();
    wasFound.current = isFound;
  }, [isFound]);

  const handleFindId = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (isFinding) return;
    const data = new FormData(form);
    setTyped({ name: String(data.get("findIdName") ?? ""), email: String(data.get("findIdEmail") ?? "") });
    setResult(null);
    startFinding(async () => {
      let next: FindIdResult;
      try {
        next = await findMyLoginId(data);
      } catch {
        next = { ok: false, message: "연결이 끊겨 찾지 못했어요. 잠시 뒤 다시 시도해 주세요." };
      }
      setResult(next);
      if (next.field) form.querySelector<HTMLInputElement>(`[name="${next.field}"]`)?.focus();
    });
  };

  const handleFindPassword = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (preview) setIsIdentityOpen(true);
    else setPwNotice((n) => n + 1);
  };

  if (result?.ok && result.ids) {
    return (
      <div className="ex-find-card">
        <h2 className="ex-find-title" tabIndex={-1} ref={titleRef}>
          회원님의 아이디를 찾았어요
        </h2>
        {result.isSample && <p className="ex-find-desc">샘플 화면이라 예시 아이디를 보여 드려요.</p>}
        {result.ids.map((found) => (
          <div key={found.loginId} className="ex-find-value">
            <p className="ex-find-id">{found.loginId}</p>
            <p className="ex-find-meta">가입일 {found.joinedAt}</p>
          </div>
        ))}
        {result.more && <p className="ex-find-desc">계정이 더 있어요. 최근에 가입한 {FOUND_ID_MAX}개만 보여 드려요.</p>}
        <div className="ex-actions">
          <Link href="/member/login" className="ds-btn ds-btn--primary ds-btn--lg">
            로그인
          </Link>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={() => setResult(null)}>
            다시 조회하기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="member-cols member-cols--2">
      <section className="member-col">
        <h2 className="member-col-title">아이디 찾기</h2>
        <form method="post" className="member-form" onSubmit={handleFindId}>
          <input
            type="text"
            id="findIdName"
            ref={nameRef}
            defaultValue={typed.name}
            name="findIdName"
            className="ds-input"
            placeholder="이름을 입력해주세요."
            aria-label="이름"
            autoComplete="name"
            maxLength={50}
            required
          />
          <input
            type="email"
            id="findIdEmail"
            defaultValue={typed.email}
            name="findIdEmail"
            className="ds-input"
            placeholder="이메일을 입력해주세요."
            aria-label="이메일"
            autoComplete="email"
            maxLength={100}
            required
          />
          <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg member-submit" disabled={isFinding}>
            {isFinding ? "찾는 중…" : "확인"}
          </button>
          {result?.message && (
            <p className="login-error" role="alert">
              {result.message}
            </p>
          )}
        </form>
        <p className="member-note">
          회원 정보에 등록된 이름과 이메일을 입력하시면,
          <br />
          아이디를 바로 보여 드립니다.
        </p>
      </section>

      <section className="member-col">
        <h2 className="member-col-title">비밀번호 재발급</h2>
        <form method="post" className="member-form" onSubmit={handleFindPassword}>
          <input type="text" id="findPwName" name="findPwName" className="ds-input" placeholder="이름을 입력해주세요." aria-label="이름" required />
          <input
            type="text"
            id="findPwUserId"
            name="findPwUserId"
            className="ds-input"
            placeholder="아이디를 입력해주세요."
            aria-label="아이디"
            required
          />
          <input
            type="tel"
            id="findPwPhone"
            name="findPwPhone"
            className="ds-input"
            placeholder="핸드폰 번호를 입력해주세요."
            aria-label="핸드폰 번호"
            required
          />
          <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg member-submit">
            확인
          </button>
          {pwNotice > 0 && (
            <p key={pwNotice} className="login-error" role="status">
              비밀번호 재발급은 아직 준비 중이에요. 아래 학습지원센터로 전화해 주시면 도와드릴게요.
            </p>
          )}
        </form>
        <p className="member-note">
          {preview ? "이름 · 아이디 · 핸드폰 번호를 입력하시면," : "비밀번호 재발급은 준비 중이에요."}
          <br />
          {preview ? "핸드폰 번호로 임시 비밀번호를 전송해드립니다." : "아래 학습지원센터로 전화해 주세요."}
        </p>
      </section>
      {isIdentityOpen && (
        <IdentityWindow purpose="비밀번호 재발급" onDone={() => router.push("/member/find-user/result")} onClose={() => setIsIdentityOpen(false)} />
      )}
    </div>
  );
}
