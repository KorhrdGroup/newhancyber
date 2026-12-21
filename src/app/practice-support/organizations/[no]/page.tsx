import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import MobilePageBanner from "@/components/layout/MobilePageBanner";
import OrgApplyButton, { RememberAdSource } from "@/components/practice-support/OrgApply";
import OrgHelp from "@/components/practice-support/OrgHelp";
import { InfoTable, RefNotes } from "@/components/practice-support/PracticeParts";
import { isDbConfigured } from "@/lib/db/client";
import { getOrg } from "@/lib/db/practiceOrgs";
import { errorSummary } from "@/lib/publicBoards";
import { callCentersOf, getLayoutSite } from "@/lib/site";
import "@/styles/learning-support.css";
import "@/styles/learning-extra.css";

export const metadata: Metadata = { title: "실습기관 상세" };

/**
 * 원본 /stdSup/practiceOrgView.asp — 실습기관 한 곳의 정보 + 같은 시·군의 다른 기관.
 * 관리자 「실습기관 · 서식 관리」의 목록(DB 066)에서 읽는다.
 */
export default async function PracticeOrganizationDetailPage({ params }: { params: Promise<{ no: string }> }) {
  const { no } = await params;
  if (!/^[0-9A-Za-z-]{1,30}$/.test(no)) notFound();
  let found: Awaited<ReturnType<typeof getOrg>> | "failed" = "failed";
  if (isDbConfigured()) {
    try {
      found = await getOrg(no);
    } catch (err) {
      console.error("실습기관 읽기 실패", errorSummary(err));
    }
  }
  if (found === null) notFound();
  if (found === "failed") {
    return (
      <main className="wrapper">
        <div className="container lx-page lx-page--plain po-page po-view">
          <p className="cr-empty" role="alert">
            지금은 기관 정보를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.
          </p>
        </div>
      </main>
    );
  }
  const { org, near } = found;
  const phone = callCentersOf((await getLayoutSite()).info).registration.phone;

  return (
    <>
      <MobilePageBanner name="notice-detail" text="실습기관 안내" />
      <main className="wrapper">
        <div className="container lx-page lx-page--plain po-page po-view">
          <RememberAdSource />
          <OrgHelp />
          <p className="po-view-cat">{org.city} · 사회복지현장실습 선정기관</p>
          <h1 className="page-title">{org.name}</h1>

          <InfoTable
            rows={[
              { label: "지역", lines: [org.city] },
              { label: "기관유형", lines: [org.orgType ?? "-"] },
              {
                label: "주소",
                lines: [
                  !org.address ? "-" : <span key="addr" className="po-addr">
                    {org.address}
                    <a className="ds-btn ds-btn--secondary ds-btn--sm" href={`https://map.naver.com/p/search/${encodeURIComponent(org.address)}`} target="_blank" rel="noopener noreferrer nofollow">
                      지도 보기
                    </a>
                  </span>,
                ],
              },
              { label: "실습지도자", lines: [org.supervisors ?? "-"] },
              { label: "선정 유효기간", lines: [org.validFrom || org.validTo ? `${org.validFrom ?? ""} ~ ${org.validTo ?? ""}` : "-"] },
              { label: "선정 관리번호", lines: [org.no] },
            ]}
          />
          <div className="po-help po-cta">
            <p>
              <strong>이 기관에서 실습하고 싶으신가요?</strong>
              한평생 실습지원팀이 기관 확인부터 실습 신청까지 도와드립니다.
            </p>
            <OrgApplyButton org={{ no: org.no, name: org.name, city: org.city }} phone={phone} className="ds-btn ds-btn--primary ds-btn--lg">
              이 기관으로 실습 신청하기
            </OrgApplyButton>
          </div>
          <RefNotes
            items={[
              `보건복지부 사회복지현장실습 선정기관 현황(기준일 ${org.baseDate})을 바탕으로 한 안내입니다.`,
              <>
                실습 가능 여부·모집 시기는 바뀔 수 있어, 신청하시면 실습지원팀이 기관에 확인한 뒤 안내해 드립니다. 최신 선정 여부는{" "}
                <a href="https://www.welfare.net/lic/" target="_blank" rel="noopener noreferrer">
                  사회복지사 자격관리센터
                </a>
                에서 확인할 수 있습니다.
              </>,
            ]}
          />

          <div className="po-view-btns">
            <Link href={`/practice-support/organizations?area=${encodeURIComponent(org.area)}`} className="ds-btn ds-btn--primary">
              {org.area} 실습기관 목록
            </Link>
            <Link href="/practice-support/organizations" className="ds-btn ds-btn--secondary">
              전체 목록
            </Link>
          </div>

          {near.length > 0 && (
            <section className="lx-panel po-near">
              <h2 className="lx-section-title">{org.city}의 다른 실습기관</h2>
              <ul>
                {near.map((o) => (
                  <li key={o.no}>
                    <Link href={`/practice-support/organizations/${o.no}`}>{o.name}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
