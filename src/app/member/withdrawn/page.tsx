import type { Metadata } from "next";
import Link from "next/link";
import "@/styles/classroom.css";

export const metadata: Metadata = { title: "회원 탈퇴 완료" };

/** 회원 탈퇴 완료 — 탈퇴 액션이 로그아웃시킨 뒤 보낸다 (누구나 열 수 있는 안내 화면, 개인정보 없음) */
export default function WithdrawnPage() {
  return (
    <main className="wrapper">
      <div className="container member-page">
        <h1 className="member-title">회원 탈퇴</h1>
        <div className="signup-panel signup-done">
          <h2 className="signup-done-title">
            회원 탈퇴가 <span className="signup-done-highlight">완료</span>되었습니다.
          </h2>
          <p className="signup-done-desc">그동안 한평생원격교육원을 이용해 주셔서 감사합니다.</p>
          <div className="signup-actions">
            <Link href="/" className="ds-btn ds-btn--primary ds-btn--lg signup-submit">
              홈으로 돌아가기
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
