import type { Metadata } from "next";
import Link from "next/link";
import PopupShell from "@/components/my-classroom/PopupShell";
import SecureExamBox from "@/components/contract/SecureExamBox";
import { previewScreens } from "@/lib/previewScreens";
import ExamNoticeStart from "@/components/my-classroom/popups/ExamNoticeStart";
import { examRules, getAssessments, getCourse } from "@/components/my-classroom/classroomData";
import { blockedReason, getMyAssessment } from "@/lib/classroom";
import PcGateNotice from "@/components/my-classroom/PcGateNotice";
import RoomGateNotice from "@/components/my-classroom/RoomGateNotice";
import { roomBlockedFor } from "@/lib/roomGate";
import { getCurrentMember } from "@/lib/memberAuth";
import { checkPcGate } from "@/lib/pcGate";
import { readExamClock } from "@/lib/db/assessments";
import { readCourseSurvey, surveyGatesGrade } from "@/lib/db/surveys";
import { callCentersOf, getLayoutSite } from "@/lib/site";

export const metadata: Metadata = { title: "시험 유의사항" };

/** 제한 시간(DB 034)이 있는 시험의 안내 — 옛 사이트 유의사항과 같은 뜻 */
const timeNotices = (min: number) => [
  `제한 시간은 ${min}분이에요. 시작한 때부터 시간이 흐르고, 창을 닫거나 새로고침해도 멈추지 않아요.`,
  "고른 답은 그때그때 저장돼요. 창이 닫혀도 다시 열면 저장된 답으로 이어서 풀 수 있어요.",
  "시간이 다 되면 그때까지 저장된 답으로 자동 제출돼요.",
];

const dbNotices = (supportPhone: string) => [
  "시험은 한 번만 응시할 수 있어요. 시작한 뒤에는 답안을 내기 전까지 같은 시험지로 이어서 볼 수 있어요.",
  "참여 기간이 끝나면 답안을 낼 수 없어요. 기간 안에 꼭 제출해 주세요.",
  "답안을 내면 자동으로 채점돼요. 교강사가 채점할 문항이 있으면 채점이 끝난 뒤 점수가 나와요.",
  "다른 창을 열거나 자료를 찾아보는 행위는 부정행위로 처리될 수 있어요.",
  `인터넷 연결이 불안정하면 응시 전에 1:1 원격지원(${supportPhone})을 요청하세요.`,
];

/**
 * 시험 유의사항 → 응시 시작. DB: ?a=평가 번호 (중간 · 기말 · 퀴즈), 로그인한 회원 자신의 수강만. 샘플: 주소의 종류로.
 */
export default async function ExamNoticePopup({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string; examType: string }>;
  searchParams: Promise<{ a?: string | string[] }>;
}) {
  const { courseId, examType } = await params;
  const { a } = await searchParams;
  const la = await getMyAssessment(courseId, a, `/popup/exam/${courseId}/${examType}/notice?a=${a ?? ""}`);

  if (la) {
    const member = await getCurrentMember();
    const gate = member ? await checkPcGate(member.memberId) : "ok";
    if (gate !== "ok") {
      return (
        <PopupShell title={`${la.title}${la.isRetest ? " (추가 시험)" : ""} 유의사항`} sub={la.courseName}>
          <PcGateNotice gate={gate} />
        </PopupShell>
      );
    }
    // 강의실 들어가기와 같은 확인 (src/lib/roomGate.ts) — 추가 시험은 학기 수강 기간 대신 부여된 응시 기간으로
    const roomBlocked = member ? await roomBlockedFor(member.memberId, la.classId, "study", { skipPeriod: la.isRetest }) : null;
    if (roomBlocked) {
      return (
        <PopupShell title={`${la.title}${la.isRetest ? " (추가 시험)" : ""} 유의사항`} sub={la.courseName}>
          <RoomGateNotice message={roomBlocked} courseId={String(la.classId)} inPopup />
        </PopupShell>
      );
    }
    const blocked = blockedReason(la);
    const { support } = callCentersOf((await getLayoutSite()).info);
    const clock = member ? await readExamClock(member.memberId, la.classId, la.assessmentId) : null;
    const limit = clock?.limitMin ?? null;
    // 기말고사는 강의 평가 먼저 (옛 사이트와 같음 — 서버는 startExam 이 다시 막는다). 이미 응시 중이면 이어서 본다
    const survey = member && la.kind === "기말고사" && la.submissionStatus !== "응시 중" ? await readCourseSurvey(member.memberId, la.classId) : null;
    const needSurvey = survey !== null && surveyGatesGrade(survey);
    const done = la.submissionStatus === "제출 완료" || la.submissionStatus === "채점 완료";
    return (
      <PopupShell title={`${la.title}${la.isRetest ? " (추가 시험)" : ""} 유의사항`} sub={la.courseName} footer={null}>
        <div className="pp-box">
          <table className="ds-table ds-table--info">
            <tbody>
              <tr>
                <th>시험 기간</th>
                <td>
                  {la.openAt ?? "-"} ~ {la.closeAt ?? "-"}
                </td>
              </tr>
              {limit !== null && (
                <tr>
                  <th>시험 시간</th>
                  <td>
                    {limit}분
                    {clock?.extended && " (시간 연장 적용)"}
                    {clock?.secondsLeft !== null && clock?.secondsLeft !== undefined && ` (남은 시간 ${Math.floor(clock.secondsLeft / 60)}분 ${clock.secondsLeft % 60}초)`}
                  </td>
                </tr>
              )}
              <tr>
                <th>문항 수</th>
                <td>{la.questionCount}문항</td>
              </tr>
              <tr>
                <th>배점</th>
                <td>{la.maxScore}점</td>
              </tr>
              {la.isRetest && (
                <tr>
                  <th>추가 시험</th>
                  <td>{la.retestPenalty ? "추가 시험이에요. 받은 점수의 85%가 성적에 반영돼요." : "추가 시험이에요. 받은 점수가 그대로 반영돼요."} 처음 본 시험은 성적에 들지 않으니, 기간 안에 보지 않으면 이 시험은 0점이에요.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {done ? (
          <div className="pp-box">
            <p>
              이미 답안을 냈어요.{" "}
              {la.submissionStatus === "채점 완료" ? `점수는 ${la.score ?? 0}점 / ${la.maxScore}점이에요.` : "채점이 끝나면 점수가 나와요."}
            </p>
          </div>
        ) : blocked || la.questionCount === 0 ? (
          <div className="pp-box">
            <p>{blocked ?? "아직 시험 문항이 없어요. 교강사에게 문의해 주세요."}</p>
          </div>
        ) : needSurvey ? (
          <div className="pp-box">
            <h2 className="pp-box-title">강의 평가를 먼저 해 주세요</h2>
            <p>기말고사는 강의 평가를 마친 뒤에 볼 수 있어요. 시험 기간 안에 평가와 시험을 모두 마쳐 주세요.</p>
            <div className="pp-actions pp-actions--sm">
              <Link
                href={`/popup/survey/${la.classId}?next=${encodeURIComponent(`/popup/exam/${la.classId}/${examType}/notice?a=${la.assessmentId}`)}`}
                className="ds-btn ds-btn--primary"
              >
                강의 평가하기
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="pp-box">
              <h2 className="pp-box-title">꼭 읽어 주세요</h2>
              <ol className="pp-list pp-list--num">
                {[...(limit !== null ? timeNotices(limit) : []), ...dbNotices(support.phone)].map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ol>
            </div>
            {/* 옛 사이트처럼 중간 · 기말고사만 (퀴즈는 보안 프로그램 없이) */}
            {previewScreens() && la.kind !== "퀴즈" && <SecureExamBox />}
            {la.submissionStatus === "응시 중" && <p className="pp-note ds-mt-8">응시 중인 시험이에요. 시작을 누르면 이어서 볼 수 있어요.</p>}
            <ExamNoticeStart
              startHref={`/popup/exam/${courseId}/${examType}?a=${la.assessmentId}`}
              db={{ classId: la.classId, assessmentId: la.assessmentId }}
            />
          </>
        )}
      </PopupShell>
    );
  }

  // 샘플
  const course = getCourse(courseId);
  const type = examType === "final" ? "final" : "midterm";
  const exam = getAssessments(course.id).find((x) => x.type === type)!;
  return (
    <PopupShell title={`${exam.title} 유의사항`} sub={course.title} footer={null}>
      <div className="pp-box">
        <table className="ds-table ds-table--info">
          <tbody>
            <tr>
              <th>시험 기간</th>
              <td>
                {exam.start} ~ {exam.end}
              </td>
            </tr>
            <tr>
              <th>시험 시간</th>
              <td>{examRules.minutes}분</td>
            </tr>
            <tr>
              <th>문항 수</th>
              <td>객관식 {examRules.questions}문항</td>
            </tr>
            <tr>
              <th>배점</th>
              <td>총점의 {exam.maxScore}%</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="pp-box">
        <h2 className="pp-box-title">꼭 읽어 주세요</h2>
        <ol className="pp-list pp-list--num">
          {examRules.notices.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ol>
      </div>
      {previewScreens() && <SecureExamBox />}
      <ExamNoticeStart startHref={`/popup/exam/${course.id}/${type}`} />
    </PopupShell>
  );
}
