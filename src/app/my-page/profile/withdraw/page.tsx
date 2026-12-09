import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import WithdrawForm from "@/components/my-page/b/WithdrawForm";
import { isDbConfigured } from "@/lib/db/client";
import { readWithdrawState, WITHDRAW_REASONS, type WithdrawState } from "@/lib/db/withdrawal";
import { getCurrentMember } from "@/lib/memberAuth";
import { myPageAccountTabs } from "@/lib/navigation";
import { hasProfileAccess } from "@/lib/profileAccess";

export const metadata: Metadata = { title: "회원 탈퇴 - 마이페이지" };
export const dynamic = "force-dynamic";

/**
 * 회원 탈퇴 (DB 033). 내 정보 수정 1단계(비밀번호 확인, 10분)를 거쳐야 열린다.
 * 유의 사항 문구는 옛 사이트 탈퇴 창(usr_edit.asp)을 지금 처리 방식에 맞게 고친 것.
 */
export default async function WithdrawPage() {
  let state: WithdrawState | null = null;
  if (isDbConfigured()) {
    const member = await getCurrentMember();
    if (!member) redirect(`/member/login?next=${encodeURIComponent("/my-page/profile")}`);
    if (!(await hasProfileAccess(member))) redirect("/my-page/profile");
    try {
      state = await readWithdrawState(member.memberId);
    } catch (err) {
      console.error("[withdraw] read failed", (err as { name?: string })?.name ?? "error");
    }
  }

  return (
    <MyPageShell title="회원 탈퇴" desc="탈퇴 전 아래 유의 사항을 확인해 주세요.">
      <PageTabs items={myPageAccountTabs} />
      <section className="mq-guide">
        <p className="mq-guide-title">회원 탈퇴 유의 사항</p>
        <ul className="mq-withdraw-notes">
          <li>탈퇴하면 회원 정보(이름 · 연락처 · 이메일 · 주소 · 주민등록번호 · 환불 계좌 · 학력)가 바로 지워지고 되돌릴 수 없어요.</li>
          <li>수강 · 결제 · 성적 기록과 낸 서류는 법에서 정한 기간 동안 보관한 뒤 지워요.</li>
          <li>탈퇴한 아이디로는 다시 가입할 수 없어요.</li>
          <li>수강 이력 · 수료증 · 성적 · 증명서를 더 이상 마이페이지에서 볼 수 없어요. 필요한 증명서는 탈퇴 전에 출력해 두세요.</li>
          <li>가지고 있는 쿠폰은 사라지고 탈퇴 뒤에는 되살릴 수 없어요.</li>
          <li>수강 중(성적 확정 전)이거나 결제 · 환불 · 장학을 처리 중이면 끝난 뒤 탈퇴할 수 있어요.</li>
        </ul>
      </section>

      {!isDbConfigured() ? (
        <p className="pp-note ds-text-center">예시 화면이에요. 실제 탈퇴는 로그인한 회원만 할 수 있어요.</p>
      ) : !state || !state.ready ? (
        <div className="pp-box mq-waiting">
          <p className="mq-waiting-title">지금은 탈퇴를 받을 수 없어요.</p>
          <p className="pp-note">
            <Link href="/my-page/inquiries" className="mq-link">
              1:1 문의
            </Link>
            로 남겨 주시면 도와드릴게요.
          </p>
        </div>
      ) : state.blockers.length > 0 ? (
        <div className="pp-box mq-waiting">
          <p className="mq-waiting-title">지금은 탈퇴할 수 없어요.</p>
          <ul className="mq-withdraw-blockers">
            {state.blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <p className="pp-actions">
            <Link href="/my-page/profile/edit" className="ds-btn ds-btn--secondary">
              내 정보 수정으로
            </Link>
          </p>
        </div>
      ) : (
        <WithdrawForm reasons={WITHDRAW_REASONS} />
      )}
    </MyPageShell>
  );
}
