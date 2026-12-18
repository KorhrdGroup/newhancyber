import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import type { SurveyFormQuestion } from "@/components/my-classroom/popups/CourseSurveyForm";
import MyPageShell from "@/components/my-page/MyPageShell";
import DemandSurveyForm from "@/components/my-page/a/DemandSurveyForm";
import { SurveyLoginNeeded, SurveyUnavailable } from "@/components/my-page/a/SurveyStates";
import { getDemandSurvey, surveyTabs, type DemandQuestion } from "@/components/my-page/myPageDataA";
import { isDbConfigured } from "@/lib/db/client";
import { demandBlockedReason, readDemandSurvey, type DemandSurvey } from "@/lib/db/demandSurveys";
import { readMySurveyAnswers, type MySurveyAnswer } from "@/lib/db/surveys";
import SurveyAnswers from "@/components/my-classroom/popups/SurveyAnswers";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "수요 조사 응답 - 설문조사 - 마이페이지" };

const LIST_HREF = "/my-page/surveys/demand";

/** 샘플 문항을 DB 문항 모양으로 (DB 설정이 없을 때만) */
const fromSample = (q: DemandQuestion, i: number): SurveyFormQuestion => ({
  questionId: i + 1,
  questionType: q.type === "radio" ? "하나" : q.type === "checkbox" ? "여럿" : "글",
  title: q.text,
  options: q.type === "textarea" ? [] : q.options,
  isRequired: q.type !== "textarea",
});

function Head({ title, intro, start, end }: { title: string; intro: string | null; start: string; end: string }) {
  return (
    <div className="pp-box">
      <h3 className="pp-box-title">{title}</h3>
      {/* 안내 글은 LMS 에서 쓴 글자 그대로 (줄바꿈만 살림) */}
      {intro && <p className="pp-text mp-pre-wrap">{intro}</p>}
      <p className="pp-note ds-mt-8">
        조사 기간 {start} ~ {end}
      </p>
    </div>
  );
}

/** U30 설문조사 — 수요 조사 응답 (원본 /stdMng/survRs.asp). DB: LMS 설문 관리의 수요 조사, 한 사람 한 번 */
export default async function DemandSurveyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const shell = (body: React.ReactNode) => (
    <MyPageShell title="설문조사" desc="여러분의 의견은 이름 없이 모아 강의와 학습 환경을 고치는 데 씁니다.">
      <PageTabs items={surveyTabs} />
      {body}
    </MyPageShell>
  );

  if (!isDbConfigured()) {
    const survey = getDemandSurvey(id);
    if (!survey) notFound();
    return shell(
      <>
        <Head title={survey.title} intro={survey.intro} start={survey.start} end={survey.end} />
        <DemandSurveyForm questions={survey.questions.map(fromSample)} />
      </>,
    );
  }

  await connection();
  const surveyId = Number(id);
  if (!Number.isSafeInteger(surveyId) || surveyId <= 0) notFound();
  const member = await loadCurrentMember();
  if (member === null) return shell(<SurveyLoginNeeded next={`${LIST_HREF}/${surveyId}`} />);
  if (member === "failed") return shell(<SurveyUnavailable />);
  let survey: DemandSurvey | null;
  let myAnswers: MySurveyAnswer[] | null = null;
  try {
    survey = await readDemandSurvey(member.memberId, surveyId);
    // 이미 응답했으면 내 응답 보기 (옛 survList.asp → survRs.asp — 이 회원의 수요 조사 응답만)
    if (survey?.respondedAt) myAnswers = await readMySurveyAnswers(member.memberId, survey.surveyId, null);
  } catch (err) {
    console.error("수요 조사 읽기 실패", errorSummary(err));
    return shell(<SurveyUnavailable />);
  }
  if (!survey) notFound();
  if (survey.respondedAt && myAnswers) {
    return shell(
      <>
        <Head title={survey.title} intro={survey.intro} start={survey.startDate} end={survey.endDate} />
        <p className="pp-note ds-mb-16">참여 일시 {survey.respondedAt} · 낸 응답은 고칠 수 없어요.</p>
        <SurveyAnswers questions={survey.questions} answers={myAnswers} />
        <p className="ds-mt-16">
          <Link href={LIST_HREF} className="ds-btn ds-btn--secondary">
            수요 조사 목록
          </Link>
        </p>
      </>,
    );
  }
  const blocked = demandBlockedReason(survey);
  return shell(
    <>
      <Head title={survey.title} intro={survey.intro} start={survey.startDate} end={survey.endDate} />
      {blocked ? (
        <div className="cr-empty">
          <p>{blocked}</p>
          <p className="ds-mt-16">
            <Link href={LIST_HREF} className="ds-btn ds-btn--secondary">
              수요 조사 목록
            </Link>
          </p>
        </div>
      ) : (
        <DemandSurveyForm surveyId={survey.surveyId} questions={survey.questions} />
      )}
    </>,
  );
}
