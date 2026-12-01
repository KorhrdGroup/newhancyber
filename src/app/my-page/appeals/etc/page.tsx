import type { Metadata } from "next";
import MyPageShell from "@/components/my-page/MyPageShell";
import AppealList from "@/components/my-page/b/AppealList";

export const metadata: Metadata = { title: "기타 이의신청 - 마이페이지" };

/** U34 성적 이의신청 — 기타 이의신청 목록 */
export default function EtcAppealsPage() {
  return (
    <MyPageShell title="기타 이의신청" desc="과제 · 토론 · 학습심화활동 · 진도 · 출석 처리에 이의가 있으면 신청해 주세요.">
      <AppealList group="etc" />
    </MyPageShell>
  );
}
