import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import PopupShell from "@/components/my-classroom/PopupShell";
import ScholarshipEditForm from "@/components/my-page/a/ScholarshipEditForm";
import { isDbConfigured } from "@/lib/db/client";
import { readMyScholarship } from "@/lib/db/scholarships";
import { getCurrentMember } from "@/lib/memberAuth";

export const metadata: Metadata = { title: "장학 신청 수정" };

/**
 * 장학 신청 수정 팝업 (옛 user/stdMng/scholarshipEdit.asp) — 장학 현황 「수정」. 로그인 회원 자기 신청만(다른 번호면 404).
 * 「신청 중 · 확인 중」일 때만 고친다: 장학 구분 · 기타 사유 · 증빙 서류(더하기 · 지우기). 대상 과목은 옛것처럼 바꾸지 않는다.
 */
export default async function ScholarshipEditPopup({ params }: { params: Promise<{ scholarshipId: string }> }) {
  const { scholarshipId } = await params;
  if (!isDbConfigured() || !/^\d{1,9}$/.test(scholarshipId)) notFound();
  const id = Number(scholarshipId);
  const member = await getCurrentMember();
  if (!member) redirect(`/member/login?next=${encodeURIComponent(`/popup/scholarship/edit/${id}`)}`);
  const s = await readMyScholarship(member.memberId, id);
  if (!s) notFound();
  const editable = s.status === "신청 중" || s.status === "확인 중";

  return (
    <PopupShell title="장학 신청 수정" sub={`${s.type} 장학 · ${s.status}`} footer={null}>
      {editable ? (
        <ScholarshipEditForm scholarshipId={s.scholarshipId} type={s.type} etcReason={s.etcReason ?? ""} files={s.files} />
      ) : (
        <div className="pp-box">
          <p>담당자가 이미 처리한 신청이라 고칠 수 없어요.</p>
        </div>
      )}
    </PopupShell>
  );
}
