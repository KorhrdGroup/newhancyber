import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sampleFoundUser } from "@/components/course-registration/extra/extraData";
import { previewScreens } from "@/lib/previewScreens";
import "@/styles/classroom.css";
import "@/styles/contract.css";
import "@/styles/extra-pages.css";

export const metadata: Metadata = { title: "비밀번호 재발급 결과" };

/** 비밀번호 재발급 결과 — 예시 값만 보인다(문자 발송 업체와 연결하기 전). 실제 사이트에서는 보낸 것처럼 보이지 않게 앞 화면으로 돌려보낸다 */
export default function PasswordResetResultPage() {
  if (!previewScreens()) redirect("/member/find-user");

  return (
    <main className="wrapper">
      <div className="container member-page">
        <h1 className="member-title">비밀번호 재발급 결과</h1>
        <p className="cs-sns-head">
          <span className="ds-badge ds-badge--warning">연결 전 화면</span> 예시 결과예요. 실제로 문자를 보낸 것은 아니에요.
        </p>
        <div className="ex-find-card">
          <span className="ex-find-icon" aria-hidden="true">
            ✓
          </span>
          <h2 className="ex-find-title">임시 비밀번호를 보내 드렸어요</h2>
          <p className="ex-find-desc">
            <strong>{sampleFoundUser.maskedPhone}</strong> 번호로 임시 비밀번호를 문자로 보냈어요.
            <br />
            로그인한 뒤 마이페이지에서 비밀번호를 꼭 바꿔 주세요.
          </p>
          <p className="ex-note">문자가 오지 않으면 스팸 문자함을 확인하거나 잠시 뒤 다시 시도해 주세요.</p>
          <div className="ex-actions">
            <Link href="/member/login" className="ds-btn ds-btn--primary ds-btn--lg">
              로그인
            </Link>
            <Link href="/member/find-user" className="ds-btn ds-btn--secondary ds-btn--lg">
              아이디 찾기
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
