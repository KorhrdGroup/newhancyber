import type { Metadata } from "next";
import { redirect } from "next/navigation";
import MobilePageBanner from "@/components/layout/MobilePageBanner";
import OrgBoard, { ExtArrow } from "@/components/practice-support/OrgBoard";
import { RememberAdSource } from "@/components/practice-support/OrgApply";
import OrgHelp from "@/components/practice-support/OrgHelp";
import { orgListHref, readOrgParams } from "@/components/practice-support/orgData";
import { isDbConfigured } from "@/lib/db/client";
import { listOrgs, ORG_PAGE_SIZE } from "@/lib/db/practiceOrgs";
import { errorSummary } from "@/lib/publicBoards";
import { callCentersOf, getLayoutSite } from "@/lib/site";
// 모바일 목록 · 파란 제목 띠 스타일은 학습지원 CSS 에만 있어서 같이 불러온다 (실습공지사항과 같음)
import "@/styles/learning-support.css";
import "@/styles/classroom.css";
import "@/styles/learning-extra.css";

export const metadata: Metadata = { title: "실습기관 안내" };

/** 원본 /stdSup/practiceOrgList.asp — 보건복지부 사회복지현장실습 선정기관 목록 (DB 066, 관리자 「실습기관 · 서식 관리」에서 바꿈) */
export default async function PracticeOrganizationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = readOrgParams(await searchParams);
  let list: Awaited<ReturnType<typeof listOrgs>> | null = null;
  if (isDbConfigured()) {
    try {
      list = await listOrgs(params);
    } catch (err) {
      console.error("실습기관 목록 읽기 실패", errorSummary(err));
    }
  }
  const phone = callCentersOf((await getLayoutSite()).info).registration.phone;
  const last = Math.max(1, Math.ceil((list?.total ?? 0) / ORG_PAGE_SIZE));
  if (list && list.total > 0 && params.page > last) redirect(orgListHref({ ...params, page: last }));
  return (
    <>
      <MobilePageBanner name="notice" text="실습기관 안내" />
      <main className="wrapper">
        <div className="container lx-page lx-page--plain po-page">
          <div className="po-head">
            <div>
              <h1 className="page-title">사회복지현장실습 선정기관 안내</h1>
              <p className="lx-desc">
                {list && list.all > 0 ? (
                  <>
                    보건복지부 사회복지현장실습 선정기관 중 현재 정상 선정된 기관 <strong>{list.all.toLocaleString()}곳</strong>을 지역별로
                    안내합니다. (기준일 {list.baseDate})
                  </>
                ) : (
                  "보건복지부 사회복지현장실습 선정기관을 지역별로 안내합니다."
                )}
                <br />
                실습 가능 여부·모집 시기는 기관마다 달라요. 「실습 신청」을 누르면 실습지원팀이 기관에 확인한 뒤 안내해 드립니다.
              </p>
            </div>
            <a className="ds-btn ds-btn--secondary po-ext" href="https://www.welfare.net/lic/" target="_blank" rel="noopener noreferrer">
              사회복지사 자격관리센터
              <ExtArrow />
            </a>
          </div>
          <RememberAdSource />
          <OrgHelp />
          <OrgBoard rows={list?.rows ?? []} total={list?.total ?? 0} params={params} failed={list === null} phone={phone} />
        </div>
      </main>
    </>
  );
}
