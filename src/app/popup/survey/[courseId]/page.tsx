import type { Metadata } from "next";
import Link from "next/link";
import PopupShell from "@/components/my-classroom/PopupShell";
import CourseSurveyForm from "@/components/my-classroom/popups/CourseSurveyForm";
import SurveyForm from "@/components/my-classroom/popups/SurveyForm";
import SurveyAnswers from "@/components/my-classroom/popups/SurveyAnswers";
import { getCourse, surveyQuestions, surveyScale } from "@/components/my-classroom/classroomData";
import { getMyCourseSurvey } from "@/lib/classroom";
import { surveyBlockedReason } from "@/lib/db/surveys";
import { safeSamePath } from "@/lib/safePath";

export const metadata: Metadata = { title: "강의 평가" };

/**
 * 강의 평가 팝업. DB: 과목에 연결된 과목 만족도 설문(LMS 설문 관리) — 답은 LMS 설문 결과에 바로 보인다 (src/lib/db/surveys.ts).
 * 샘플: 5점 척도 문항.
 */
export default async function SurveyPopup({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { courseId } = await params;
  // 14주차 학습 · 기말고사 창에서 평가하러 왔으면 마친 뒤 그 창으로 돌아간다 (이 과목의 학습 · 시험 창만)
  const asked = safeSamePath((await searchParams).next);
  const next = [`/popup/lesson/${courseId}/`, `/popup/exam/${courseId}/`].some((p) => asked.startsWith(p)) ? asked : null;
  const s = await getMyCourseSurvey(courseId, `/popup/survey/${courseId}${next ? `?next=${encodeURIComponent(next)}` : ""}`);

  if (s) {
    // 이미 응답했으면 내 응답 보기 (옛 user/stdMng/lectSurvList.asp → survRs.asp: 고른 보기를 표시만, 고칠 수 없음)
    if (s.respondedAt && s.myAnswers) {
      return (
        <PopupShell title="강의 평가" sub={s.courseName} footer={null}>
          <div className="pp-box">
            {s.title && <h2 className="pp-box-title">{s.title}</h2>}
            <p className="pp-note">참여 일시 {s.respondedAt} · 낸 응답은 고칠 수 없어요.</p>
          </div>
          <SurveyAnswers questions={s.questions} answers={s.myAnswers} />
          <div className="pp-actions">
            <Link href={next ?? `/popup/grade/${s.classId}`} className="ds-btn ds-btn--primary">
              {next ? (next.startsWith("/popup/exam/") ? "시험으로 돌아가기" : "학습으로 돌아가기") : "성적 보기"}
            </Link>
          </div>
        </PopupShell>
      );
    }
    const blocked = surveyBlockedReason(s);
    return (
      <PopupShell title="강의 평가" sub={s.courseName} footer={null}>
        {blocked ? (
          <div className="pp-box">
            <p className="pp-text">{blocked}</p>
            {(s.respondedAt || s.surveyId === null || !s.isActive) && (
              <div className="pp-actions">
                <Link href={next ?? `/popup/grade/${s.classId}`} className="ds-btn ds-btn--primary">
                  {next ? (next.startsWith("/popup/exam/") ? "시험으로 돌아가기" : "학습으로 돌아가기") : "성적 보기"}
                </Link>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="pp-box">
              {s.title && <h2 className="pp-box-title">{s.title}</h2>}
              <p className="pp-text" style={{ whiteSpace: "pre-line" }}>
                {s.intro?.trim() || "강의 평가는 이름 없이 모아서 강의를 고치는 데만 씁니다."}
              </p>
              <p className="pp-note ds-mt-8">
                평가를 마쳐야 14주차 학습 · 기말고사 · 성적 보기를 할 수 있어요.{s.endDate ? ` 참여 기간: ${s.startDate ?? ""} ~ ${s.endDate}` : ""}
              </p>
            </div>
            <CourseSurveyForm classId={s.classId} questions={s.questions} next={next} />
          </>
        )}
      </PopupShell>
    );
  }

  const course = getCourse(courseId);
  return (
    <PopupShell title="강의 평가" sub={course.title} footer={null}>
      <p className="pp-text ds-mb-16">
        강의 평가는 이름 없이 모아서 강의를 고치는 데만 씁니다. 평가를 마쳐야 성적을 볼 수 있습니다.
      </p>
      <SurveyForm questions={surveyQuestions} scale={surveyScale} />
    </PopupShell>
  );
}
