import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { previewScreens } from "@/lib/previewScreens";
import "@/styles/classroom.css";
import "@/styles/contract.css";

export const metadata: Metadata = { title: "SNS 계정 연결", robots: { index: false } };

const NAMES: Record<string, string> = { naver: "네이버", kakao: "카카오" };

/**
 * SNS 로그인 뒤 처음 온 사람이 보는 화면 모양 — 이미 회원이면 계정을 연결하고, 처음이면 회원가입으로.
 * 네이버 · 카카오 개발자 등록 전이라 실제 로그인은 없다. 실제 사이트에서는 로그인 화면으로 돌려보낸다.
 */
export default async function SnsLinkPage({ searchParams }: { searchParams: Promise<{ provider?: string | string[] }> }) {
  const { provider } = await searchParams;
  const name = typeof provider === "string" && Object.hasOwn(NAMES, provider) ? NAMES[provider] : null;
  if (!previewScreens() || !name) redirect("/member/login");

  return (
    <main className="wrapper">
      <div className="container member-page">
        <h1 className="member-title">{name} 계정 연결</h1>
        <div className="cs-sns-head">
          {name}로 처음 로그인했어요. 한 번만 연결하면 다음부터 {name} 버튼으로 바로 들어와요.
          <p className="cs-note">
            <span className="ds-badge ds-badge--warning">연결 전 화면</span> 아직 {name}와 연결하지 않아 실제 로그인이나 계정 연결은 되지 않아요.
          </p>
        </div>
        <div className="member-cols member-cols--2">
          <section className="member-col">
            <h2 className="member-col-title">이미 한평생 회원이에요</h2>
            <div className="member-form">
              <input className="ds-input" placeholder="아이디 (연결 전이라 입력할 수 없어요)" aria-label="아이디" disabled />
              <input className="ds-input" placeholder="비밀번호 (연결 전이라 입력할 수 없어요)" aria-label="비밀번호" disabled />
              <button type="button" className="ds-btn ds-btn--primary ds-btn--lg member-submit" disabled>
                로그인하고 연결하기
              </button>
            </div>
          </section>
          <section className="member-col">
            <h2 className="member-col-title">처음이에요</h2>
            <div className="member-form">
              <p className="member-note">약관에 동의하고 회원 정보를 넣으면 가입과 함께 {name} 계정이 연결돼요.</p>
              <Link href="/member/signup" className="ds-btn ds-btn--secondary ds-btn--lg member-submit">
                회원가입하기
              </Link>
            </div>
          </section>
        </div>
        <div className="member-links">
          <Link href="/member/login" className="ds-btn ds-btn--secondary ds-btn--lg">
            로그인으로 돌아가기
          </Link>
        </div>
      </div>
    </main>
  );
}
