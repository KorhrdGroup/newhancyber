import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import StatusBadge from "@/components/my-page/a/StatusBadge";
import { SurveyLoginNeeded, SurveyUnavailable } from "@/components/my-page/a/SurveyStates";
import { demandSurveys, surveyTabs } from "@/components/my-page/myPageDataA";
import { isDbConfigured } from "@/lib/db/client";
import { listDemandSurveys, type DemandSurveyRow } from "@/lib/db/demandSurveys";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "수요 조사 - 설문조사 - 마이페이지" };

const HREF = "/my-page/surveys/demand";

/** 목록 — DB(LMS 설문 관리의 수요 조사), DB 설정이 없으면 샘플 */
async function DemandList() {
  let surveys: DemandSurveyRow[];
  if (!isDbConfigured()) {
    surveys = demandSurveys.map((s, i) => ({ surveyId: -(i + 1), title: s.title, startDate: s.start, endDate: s.end, status: s.status }));
  } else {
    const member = await loadCurrentMember();
    if (member === null) return <SurveyLoginNeeded next={HREF} />;
    if (member === "failed") return <SurveyUnavailable />;
    try {
      surveys = await listDemandSurveys(member.memberId);
    } catch (err) {
      console.error("수요 조사 목록 읽기 실패", errorSummary(err));
      return <SurveyUnavailable />;
    }
  }
  if (surveys.length === 0) return <p className="cr-empty">진행 중인 수요 조사가 없습니다.</p>;
  return (
    <table className="ds-table ds-table--stack">
      <thead>
        <tr>
          <th className="is-left">설문 제목</th>
          <th>조사 기간</th>
          <th>상태</th>
          <th>참여</th>
        </tr>
      </thead>
      <tbody>
        {surveys.map((s) => (
          <tr key={s.surveyId}>
            <td className="ds-table-stack-head is-left">{s.title}</td>
            <td className="mp-nowrap" data-label="조사 기간">
              {s.startDate} ~ {s.endDate}
            </td>
            <td data-label="상태">
              <StatusBadge>{s.status}</StatusBadge>
            </td>
            <td data-label="참여">
              {s.status === "진행 중" && s.surveyId > 0 ? (
                <Link href={`${HREF}/${s.surveyId}`} className="ds-btn ds-btn--primary ds-btn--sm">
                  참여하기
                </Link>
              ) : s.status === "참여 완료" && s.surveyId > 0 ? (
                // 옛 survList.asp → survRs.asp: 참여한 설문은 내 응답을 보기만
                <Link href={`${HREF}/${s.surveyId}`} className="ds-btn ds-btn--secondary ds-btn--sm">
                  내 응답 보기
                </Link>
              ) : (
                <button type="button" className="ds-btn ds-btn--sm" disabled>
                  {s.status === "진행 중" ? "참여하기" : s.status === "기간 전" ? "기간 전" : s.status}
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** U30 설문조사 — 수요 조사 목록 */
export default async function DemandSurveysPage() {
  // 회원마다 다른 화면 — 요청마다 그린다
  await connection();
  return (
    <MyPageShell title="설문조사" desc="여러분의 의견은 이름 없이 모아 강의와 학습 환경을 고치는 데 씁니다.">
      <PageTabs items={surveyTabs} />
      <DemandList />
    </MyPageShell>
  );
}
