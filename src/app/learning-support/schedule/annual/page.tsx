import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import SectionTabs, { scheduleTabs } from "@/components/learning-support/extra/SectionTabs";
import MobilePageBanner from "@/components/layout/MobilePageBanner";
import { getAnnualSchedule } from "@/lib/annualSchedule";
import { callCentersOf, getLayoutSite } from "@/lib/site";

export const metadata: Metadata = { title: "연간 학사일정" };

/** 연간 학사일정 — LMS 학사일정 관리(semesters) · 시험 기간은 그 학기 차수들의 중간 · 기말고사 기간 (src/lib/annualSchedule.ts) */
export default async function LearningAnnualSchedulePage() {
  const { support } = callCentersOf((await getLayoutSite()).info);
  await connection(); // 빌드 때 예시 값으로 굳히지 않고 요청마다(1분 캐시) DB 에서 읽는다
  const { source, groups } = await getAnnualSchedule();
  return (
    <>
      <MobilePageBanner name="schedule" text="연간 학사일정" />
      <main className="wrapper">
        <SectionTabs items={scheduleTabs} />
        <div className="container lx-page lx-page--plain">
          <h1 className="page-title">연간 학사일정</h1>
          <ul className="lx-notes">
            <li className="page-list-item">아래의 연간 학사일정은 교육원 사정에 의해 변경될 수 있습니다.</li>
            <li className="page-list-item">
              중간고사 · 기말고사는 그 학기 과목들의 시험 기간을 모은 것이에요. 과목마다 날짜가 다를 수 있으니 나의 강의실의 평가 일정을 확인해 주세요.
            </li>
            {/* 원본은 상담실 번호가 비어 있다 ("상담실(-)") — 원격지원 화면과 같은 대표번호를 넣었다 */}
            <li className="page-list-item">
              차수별 개설 예정 과목 등 자세한 학사일정은 학습지원센터({support.phone})로 연락하시면 확인할 수 있습니다.
            </li>
          </ul>

          {groups.length === 0 && (
            <p className="lx-empty" role={source === "error" ? "alert" : undefined}>
              {source === "error"
                ? "학사일정을 불러오지 못했어요. 잠시 뒤 다시 확인해 주세요."
                : `지금 안내할 학사일정이 없어요. 학습지원센터(${support.phone})로 문의해 주세요.`}
            </p>
          )}
          {groups.map((group) => (
            <section key={group.year} className="lx-year">
              <h2 className="lx-section-title">{group.year}</h2>
              <div className="lx-term-grid">
                {group.terms.map((term) => (
                  <div key={term.semesterId ?? term.term} className={`lx-term${term.open ? " is-open" : ""}`}>
                    <div className="lx-term-head">
                      <h3 className="lx-term-title">{term.term}</h3>
                      {term.open ? (
                        <Link href="/course-registration/register" className="ds-btn ds-btn--primary ds-btn--sm">
                          수강신청
                        </Link>
                      ) : term.upcoming ? (
                        <span className="ds-badge ds-badge--neutral">접수 예정</span>
                      ) : (
                        <span className="ds-badge ds-badge--neutral">수강불가</span>
                      )}
                    </div>
                    <dl className="lx-term-list">
                      {term.rows.map((row) => (
                        <div key={row.label} className="lx-term-row">
                          <dt>{row.label}</dt>
                          <dd>{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
