import type { Metadata } from "next";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import ExceptionPageBody from "@/components/my-page/a/ExceptionPageBody";
import { MENU_SHELL } from "@/components/my-page/a/ExceptionResultPages";

export const metadata: Metadata = { title: "공결 및 추가시험 신청 - 공결 신청 - 마이페이지" };

/**
 * 공결 신청 — 공결 및 추가시험 신청서 (원본 /stdMng/absentApply.asp).
 * 12/9 회의 「예외처리는 IP·MAC 만, 공결은 별도 메뉴에서 학생이 신청」으로 각종 예외 신청에서 따로 뺐다.
 * 저장은 같은 표(member_exceptions, 구분 공결 · 추가 시험 신청) · 같은 서버 액션 · 같은 첨부 검사.
 */
export default async function AbsencePage() {
  const s = MENU_SHELL.absence;
  return (
    <MyPageShell title={s.title} desc={s.desc}>
      <PageTabs items={s.tabs} />
      <ExceptionPageBody type="absence" />
    </MyPageShell>
  );
}
