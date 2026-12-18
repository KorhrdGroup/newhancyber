import type { Metadata } from "next";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import PopupButton from "@/components/my-classroom/PopupButton";
import StatusBadge from "@/components/my-page/a/StatusBadge";
import { SurveyLoginNeeded, SurveyUnavailable } from "@/components/my-page/a/SurveyStates";
import { getCourse } from "@/components/my-classroom/classroomData";
import { satisfactionSurveys, surveyTabs } from "@/components/my-page/myPageDataA";
import { isDbConfigured } from "@/lib/db/client";
import { listMyCourseSurveys, type MyCourseSurveyRow } from "@/lib/db/demandSurveys";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "과정 만족도 조사 - 설문조사 - 마이페이지" };

/** 목록 — DB(내 수강 과목에 걸린 과목 만족도 설문), DB 설정이 없으면 샘플 */
async function SatisfactionList() {
  let surveys: MyCourseSurveyRow[];
  if (!isDbConfigured()) {
    surveys = satisfactionSurveys.map((s) => {
      const course = getCourse(s.courseId);
      return { classId: 0, courseName: course.title, classNo: Number.parseInt(course.classNo, 10) || 1, semester: course.term, startDate: s.start, endDate: s.end, status: s.status };
    });
  } else {
    const member = await loadCurrentMember();
    if (member === null) return <SurveyLoginNeeded next="/my-page/surveys" />;
    if (member === "failed") return <SurveyUnavailable />;
    try {
      surveys = await listMyCourseSurveys(member.memberId);
    } catch (err) {
      console.error("과정 만족도 목록 읽기 실패", errorSummary(err));
      return <SurveyUnavailable />;
    }
  }
  if (surveys.length === 0) return <p className="cr-empty">참여할 과정 만족도 조사가 없습니다.</p>;
  return (
    <table className="ds-table ds-table--stack">
      <thead>
        <tr>
          <th className="is-left">과목</th>
          <th>학기</th>
          <th>조사 기간</th>
          <th>상태</th>
          <th>참여</th>
        </tr>
      </thead>
      <tbody>
        {surveys.map((s, i) => (
          <tr key={s.classId || i}>
            <td className="ds-table-stack-head is-left">
              <span>
                {s.courseName} <span className="pp-note">{s.classNo}반</span>
              </span>
            </td>
            <td className="mp-nowrap" data-label="학기">
              {s.semester}
            </td>
            <td className="mp-nowrap" data-label="조사 기간">
              {s.startDate || s.endDate ? `${s.startDate ?? ""} ~ ${s.endDate ?? ""}` : "수강 중 1회"}
            </td>
            <td data-label="상태">
              <StatusBadge>{s.status}</StatusBadge>
            </td>
            <td data-label="참여">
              {s.status === "참여 전" && s.classId > 0 ? (
                <PopupButton href={`/popup/survey/${s.classId}`} className="ds-btn ds-btn--primary ds-btn--sm">
                  참여하기
                </PopupButton>
              ) : s.status === "참여 완료" && s.classId > 0 ? (
                // 옛 lectSurvList.asp → survRs.asp: 참여한 설문은 내 응답을 보기만
                <PopupButton href={`/popup/survey/${s.classId}`} className="ds-btn ds-btn--secondary ds-btn--sm">
                  내 응답 보기
                </PopupButton>
              ) : (
                <button type="button" className="ds-btn ds-btn--sm" disabled>
                  {s.status === "참여 완료" ? "참여 완료" : s.status === "참여 전" ? "참여하기" : "참여 불가"}
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** U30 설문조사 — 과정 만족도 조사 (참여는 강의 평가 팝업) */
export default async function SatisfactionSurveysPage() {
  // 회원마다 다른 화면 — 요청마다 그린다
  await connection();
  return (
    <MyPageShell title="설문조사" desc="여러분의 의견은 이름 없이 모아 강의와 학습 환경을 고치는 데 씁니다.">
      <PageTabs items={surveyTabs} />
      <SatisfactionList />
      <p className="pp-note ds-mt-12">참여할 수 있는 과정 만족도 조사가 있으면, 조사를 마쳐야 그 과목의 성적을 볼 수 있습니다.</p>
    </MyPageShell>
  );
}
