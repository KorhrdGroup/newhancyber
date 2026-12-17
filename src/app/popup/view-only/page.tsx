import type { Metadata } from "next";
import PopupShell from "@/components/my-classroom/PopupShell";
import BackButton from "@/components/my-classroom/BackButton";

export const metadata: Metadata = { title: "보기 전용" };

/** 관리자가 「회원 화면 보기」(DB 067)에서 저장 · 신청 · 시험을 눌렀을 때 (proxy.ts) */
export default function ViewOnlyPage() {
  return (
    <PopupShell title="보기 전용 화면이에요">
      <div className="pp-box">
        <p>관리자가 회원 화면을 보는 중이라 저장 · 신청 · 결제 · 시험은 할 수 없어요. 방금 누른 것은 저장하지 않았어요.</p>
        <div className="pp-actions pp-actions--sm">
          <BackButton />
        </div>
      </div>
    </PopupShell>
  );
}
