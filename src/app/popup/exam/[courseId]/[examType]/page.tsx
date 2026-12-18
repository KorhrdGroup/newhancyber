import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PopupShell from "@/components/my-classroom/PopupShell";
import ExamSheet from "@/components/my-classroom/popups/ExamSheet";
import { examRules, getCourse, getExamQuestions } from "@/components/my-classroom/classroomData";
import { blockedReason, getMyAssessment } from "@/lib/classroom";
import { getCurrentMember } from "@/lib/memberAuth";
import { checkPcGate } from "@/lib/pcGate";
import { roomBlockedFor } from "@/lib/roomGate";
import { readExamClock, readQuestions } from "@/lib/db/assessments";

export const metadata: Metadata = { title: "시험 응시" };

/**
 * 시험지. DB: ?a=평가 번호 — 「응시 중」인 본 응시가 있을 때만 (아니면 유의사항으로 돌려보낸다). 정답은 내보내지 않는다.
 * 제한 시간(DB 034)이 있으면 서버의 시작 시각으로 센 남은 초부터 세고, 0 이 되면 자동 제출. 저장해 둔 답으로 이어서 푼다.
 * 샘플: 샘플 문항 · 60분 타이머.
 */
export default async function ExamPopup({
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
    const notice = `/popup/exam/${courseId}/${examType}/notice?a=${la.assessmentId}`;
    if (la.submissionStatus !== "응시 중" || blockedReason(la)) redirect(notice);
    const member = await getCurrentMember();
    if (member && (await checkPcGate(member.memberId)) !== "ok") redirect(notice); // 유의사항이 막힌 까닭을 보여 준다
    if (member && (await roomBlockedFor(member.memberId, la.classId, "study", { skipPeriod: la.isRetest }))) redirect(notice); // 강의실 들어가기(roomGate.ts)도 같게
    const [questions, clock] = await Promise.all([
      readQuestions(la.assessmentId, la.submissionId ?? null),
      member ? readExamClock(member.memberId, la.classId, la.assessmentId) : null,
    ]);
    return (
      <PopupShell title={la.isRetest ? `${la.title} (추가 시험)` : la.title} sub={la.courseName} footer={null}>
        <ExamSheet
          questions={questions.map((q) => ({ no: q.no, text: q.content, options: q.choices, id: q.questionId, type: q.type, score: q.score, images: q.images }))}
          submitLabel="답안 제출"
          db={{ classId: la.classId, assessmentId: la.assessmentId }}
          secondsLeft={clock?.secondsLeft ?? undefined}
          saved={clock?.saved}
        />
      </PopupShell>
    );
  }

  // 샘플
  const course = getCourse(courseId);
  const title = examType === "final" ? "기말고사" : "중간고사";
  return (
    <PopupShell title={title} sub={course.title} footer={null}>
      <ExamSheet questions={getExamQuestions()} minutes={examRules.minutes} submitLabel="답안 제출" />
    </PopupShell>
  );
}
