import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import { ExceptionLoginNeeded, ExceptionUnavailable } from "@/components/my-page/a/ExceptionPageBody";
import { ExceptionResultDetail, ExceptionResultList } from "@/components/my-page/a/ExceptionResults";
import { getMyException, listMyExceptions, type ExceptionDetail, type ExceptionListRow } from "@/lib/db/exceptions";
import { MENU_KINDS, menuOfKind, RESULTS_PATH, type ExceptionMenu } from "@/lib/exceptionOptions";
import { myPageAbsenceTabs, myPageExceptionTabs } from "@/lib/navigation";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";
import { callCentersOf, getLayoutSite } from "@/lib/site";

/**
 * 「각종 예외 신청」 · 「공결 신청」 메뉴의 신청 결과 화면 (12/9 회의로 메뉴를 나눔 — 같은 표 · 같은 화면 모양, 구분만 다르다).
 * 로그인 회원 자기 신청만.
 */
export const MENU_SHELL: Record<ExceptionMenu, { title: string; desc: string; tabs: typeof myPageExceptionTabs }> = {
  exceptions: {
    title: "각종 예외 신청",
    desc: "학습 규칙을 지키기 어려운 사정이 있을 때 신청합니다. 담당자가 확인한 뒤 결과를 알려 드립니다.",
    tabs: myPageExceptionTabs,
  },
  absence: {
    title: "공결 신청",
    desc: "부득이한 사정으로 학습 · 시험에 참여하지 못했을 때 공결이나 추가시험을 신청합니다. 담당자가 확인한 뒤 결과를 알려 드립니다.",
    tabs: myPageAbsenceTabs,
  },
};

function Shell({ menu, children }: { menu: ExceptionMenu; children: React.ReactNode }) {
  const s = MENU_SHELL[menu];
  return (
    <MyPageShell title={s.title} desc={s.desc}>
      <PageTabs items={s.tabs} />
      {children}
    </MyPageShell>
  );
}

/** 신청 결과 목록 — 이 메뉴의 구분만 */
export async function ExceptionResultsScreen({ menu }: { menu: ExceptionMenu }) {
  await connection(); // 회원마다 다른 화면 — 요청마다 그린다
  const member = await loadCurrentMember();
  const { support } = callCentersOf((await getLayoutSite()).info);
  let requests: ExceptionListRow[] | null = null;
  if (member && member !== "failed") {
    try {
      requests = await listMyExceptions(member.memberId, MENU_KINDS[menu]);
    } catch (err) {
      console.error("예외 신청 결과 읽기 실패", errorSummary(err));
    }
  }
  return (
    <Shell menu={menu}>
      {member === null ? <ExceptionLoginNeeded /> : !requests ? <ExceptionUnavailable /> : <ExceptionResultList requests={requests} resultsPath={RESULTS_PATH[menu]} supportPhone={support.phone} />}
    </Shell>
  );
}

/** 신청 상세 — 다른 메뉴의 신청이면 그 메뉴의 주소로 보낸다(예전 「각종 예외 신청 › 신청 결과」에 있던 공결 신청 링크도 이어지게) */
export async function ExceptionResultScreen({ menu, id }: { menu: ExceptionMenu; id: string }) {
  if (!/^\d{1,9}$/.test(id)) notFound();
  const member = await loadCurrentMember();
  let r: ExceptionDetail | null | "failed" = "failed";
  if (member && member !== "failed") {
    try {
      r = await getMyException(member.memberId, Number(id));
    } catch (err) {
      console.error("예외 신청 상세 읽기 실패", errorSummary(err));
    }
  }
  if (member && member !== "failed" && r === null) notFound();
  if (member === null) return <Shell menu={menu}><ExceptionLoginNeeded /></Shell>;
  if (!r || r === "failed") return <Shell menu={menu}><ExceptionUnavailable /></Shell>;
  const own = menuOfKind(r.kind);
  if (own !== menu) redirect(`${RESULTS_PATH[own]}/${r.exceptionId}`);
  return (
    <Shell menu={menu}>
      <ExceptionResultDetail r={r} listHref={RESULTS_PATH[menu]} />
    </Shell>
  );
}
