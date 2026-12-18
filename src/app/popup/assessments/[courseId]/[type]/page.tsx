import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Badge } from "@/components/my-classroom/ClassroomUI";
import { blockedReason, getMyAssessment, KIND_TO_TYPE } from "@/lib/classroom";
import Link from "next/link";
import { WRITING_KINDS, type LearnerAssessment } from "@/lib/db/assessments";
import { readDiscussionList } from "@/lib/db/discussions";
import DiscussionWriteForm from "@/components/my-classroom/popups/DiscussionWriteForm";
import PopupShell from "@/components/my-classroom/PopupShell";
import PcGateNotice from "@/components/my-classroom/PcGateNotice";
import RoomGateNotice from "@/components/my-classroom/RoomGateNotice";
import { roomBlockedFor } from "@/lib/roomGate";
import { getCurrentMember } from "@/lib/memberAuth";
import { checkPcGate } from "@/lib/pcGate";
import ExamSheet from "@/components/my-classroom/popups/ExamSheet";
import WriteForm from "@/components/my-classroom/popups/WriteForm";
import AssignmentFileForm from "@/components/my-classroom/popups/AssignmentFileForm";
import {
  assessmentLabels,
  getAssessments,
  getCourse,
  getExamQuestions,
  sampleDiscussionPosts,
  type AssessmentType,
} from "@/components/my-classroom/classroomData";

export const metadata: Metadata = { title: "시험·과제" };

/** 이 % 이상이면 「모사」 — 교강사 · 관리자 사이트 src/lib/mosa.ts MOSA_RATE 와 같게 (옛 솔비스 SOLCHECKER 80%) */
const MOSA_RATE = 80;

/** 과제 모사 답안 유의사항 — 옛 사이트 user/mypage/warning_info.asp 와 같은 뜻 */
const MOSA_NOTICE = [
  "모사 답안: 다른 사람의 답안을 그대로 옮기거나 일부 문구만 바꿔 낸 답안이에요.",
  "기본 정보나 개요를 묻는 문제, 답이 같을 수밖에 없는 계산형 · 실습형 문제, 학습 내용에서 그대로 가져온 부분은 모사로 보지 않아요.",
  "같은 과제를 낸 학습자끼리 글을 견줘 모사율을 재고, 모사로 확인된 답안은 0점 처리돼요.",
];

const guide: Partial<Record<AssessmentType, string>> = {
  assignment: "주어진 사례를 읽고 문제와 해결 방안을 A4 2~3장으로 정리해 올려 주세요. 다른 사람의 글을 옮겨 쓰면 0점 처리됩니다.",
  quiz: "배운 내용을 확인하는 퀴즈입니다. 기간 안에 한 번 풀 수 있습니다.",
  note: "용어를 확인하는 짧은 쪽지시험입니다.",
  discussion: "주제에 대한 생각을 올리고, 다른 학습자의 글에 의견을 남겨 주세요. 글 1개 이상 써야 점수가 인정됩니다.",
  activity: "관련 기사나 자료를 읽고 느낀 점과 현장에 쓸 수 있는 점을 정리해 주세요.",
};

/**
 * 과제 · 토론 · 학습심화활동 (+ 샘플 퀴즈 · 쪽지시험). DB: ?a=평가 번호 — 로그인한 회원 자신의 수강만,
 * 시험 종류(중간 · 기말 · 퀴즈)면 시험 유의사항으로 보낸다. 내 제출 · 점수 · 피드백, 토론은 다른 학습자 글(이름 가림)도.
 */
export default async function AssessmentPopup({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string; type: string }>;
  searchParams: Promise<{ a?: string | string[] }>;
}) {
  const { courseId, type } = await params;
  const { a } = await searchParams;
  const la = await getMyAssessment(courseId, a, `/popup/assessments/${courseId}/${type}?a=${a ?? ""}`);
  if (la) return <DbAssessment la={la} courseId={courseId} />;

  const course = getCourse(courseId);
  const items = getAssessments(course.id);
  const item = items.find((a) => a.type === type) ?? items.find((a) => a.type === "assignment")!;
  const label = assessmentLabels[item.type];
  const isTest = item.type === "quiz" || item.type === "note";

  return (
    <PopupShell title={label} sub={course.title} footer={null}>
      <div className="pp-box">
        <div className="pp-row pp-row--between">
          <h2 className="pp-box-title pp-box-title--flush">
            {item.title}
          </h2>
          <Badge>{item.status}</Badge>
        </div>
        <table className="ds-table ds-table--info ds-mt-12">
          <tbody>
            <tr>
              <th>참여 기간</th>
              <td>
                {item.start} ~ {item.end}
              </td>
            </tr>
            <tr>
              <th>배점</th>
              <td>{item.maxScore}점</td>
            </tr>
            {item.score !== undefined && (
              <tr>
                <th>받은 점수</th>
                <td>
                  <strong>{item.score}점</strong>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="pp-text ds-mt-16">
          {guide[item.type]}
        </p>
      </div>

      {item.status === "참여 완료" ? (
        <div className="pp-box">
          <p className="pp-text">이미 참여했습니다. 점수와 정답은 기간이 끝난 뒤 공개됩니다.</p>
        </div>
      ) : isTest ? (
        <div className="ds-mt-16">
          <ExamSheet questions={getExamQuestions(item.type === "note" ? 5 : 10)} submitLabel="답안 제출" />
        </div>
      ) : item.type === "discussion" ? (
        <>
          <div className="pp-box">
            <h3 className="pp-box-title">올라온 글 {sampleDiscussionPosts.length}</h3>
            {sampleDiscussionPosts.map((post, i) => (
              <div key={i} className="pp-post">
                <div className="pp-post-head">
                  <span>{post.author}</span>
                  <span>{post.date}</span>
                </div>
                <p className="pp-post-body">{post.body}</p>
              </div>
            ))}
          </div>
          <div className="pp-box">
            <WriteForm submitLabel="글 올리기" placeholder="토론 주제에 대한 내 생각을 적어 주세요." />
          </div>
        </>
      ) : (
        <div className="pp-box">
          <WriteForm withFile={item.type === "assignment"} submitLabel={`${label} 제출`} placeholder={`${label} 내용을 적어 주세요.`} />
        </div>
      )}
    </PopupShell>
  );
}

/** DB 과제 · 토론 · 학습심화활동 */
async function DbAssessment({ la, courseId }: { la: LearnerAssessment; courseId: string }) {
  const type = KIND_TO_TYPE[la.kind] ?? "assignment";
  // 시험 종류는 유의사항 → 시험지로
  if (!(WRITING_KINDS as readonly string[]).includes(la.kind)) redirect(`/popup/exam/${courseId}/${type}/notice?a=${la.assessmentId}`);
  const label = assessmentLabels[type];
  // 강의실 · 학습창 · 시험과 같은 기기 · 같은 IP 확인
  const member = await getCurrentMember();
  const gate = member ? await checkPcGate(member.memberId) : "ok";
  if (gate !== "ok") {
    return (
      <PopupShell title={label} sub={la.courseName} footer={null}>
        <PcGateNotice gate={gate} />
      </PopupShell>
    );
  }
  // 강의실 들어가기와 같은 확인 (src/lib/roomGate.ts — 실습 사전 서류 · 반 배정 · 수강 대기 · 수강 기간)
  const roomBlocked = member ? await roomBlockedFor(member.memberId, la.classId, "study") : null;
  if (roomBlocked) {
    return (
      <PopupShell title={label} sub={la.courseName} footer={null}>
        <RoomGateNotice message={roomBlocked} courseId={String(la.classId)} inPopup />
      </PopupShell>
    );
  }
  const blocked = blockedReason(la);
  const done = la.submissionStatus === "제출 완료" || la.submissionStatus === "채점 완료";
  const status = done ? "참여 완료" : la.phase === "before" ? "기간 전" : la.phase === "closed" ? "기간 종료" : "참여 전";
  const posts = type === "discussion" ? await readDiscussionList(la.assessmentId, la.enrollmentId) : [];
  const canWrite = !blocked && la.submissionStatus !== "채점 완료";

  return (
    <PopupShell title={label} sub={la.courseName} footer={null}>
      <div className="pp-box">
        <div className="pp-row pp-row--between">
          <h2 className="pp-box-title pp-box-title--flush">{la.title}</h2>
          <Badge>{status}</Badge>
        </div>
        <table className="ds-table ds-table--info ds-mt-12">
          <tbody>
            <tr>
              <th>참여 기간</th>
              <td>
                {la.openAt ?? "-"} ~ {la.closeAt ?? "-"}
              </td>
            </tr>
            <tr>
              <th>배점</th>
              <td>{la.maxScore}점</td>
            </tr>
            {la.submissionStatus === "채점 완료" && (
              <tr>
                <th>받은 점수</th>
                <td>
                  <strong>{la.score ?? 0}점</strong>
                </td>
              </tr>
            )}
            {la.submittedAt && (
              <tr>
                <th>낸 때</th>
                <td>{la.submittedAt}</td>
              </tr>
            )}
            {type === "assignment" && la.similarityChecked && la.similarity !== null && (
              <tr>
                <th>모사율</th>
                <td>
                  <strong className={la.similarity >= MOSA_RATE ? "ds-text-danger" : undefined}>{la.similarity}%</strong>
                  {la.similarity >= MOSA_RATE && <span className="pp-note"> · 모사 답안으로 확인될 수 있어요</span>}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="pp-text ds-mt-16">{la.description?.trim() || guide[type]}</p>
        {la.guideFileId && la.guideFileName && (
          <p className="pp-note ds-mt-8">
            첨부 :{" "}
            <a href={`/popup/assessments/files/guide/${la.guideFileId}`} className="ds-text-brand" download>
              {la.guideFileName}
            </a>
          </p>
        )}
        {la.feedback && <p className="pp-note ds-mt-8">교강사 의견: {la.feedback}</p>}
      </div>

      {type === "discussion" && (
        // 옛 disRsList.asp — 같은 차수 학습자 글 (번호 · 제목 · 등록자 · 등록일 · 조회수), 최근 글부터
        <div className="pp-box">
          <h3 className="pp-box-title">올라온 글 {posts.length}</h3>
          {posts.length === 0 ? (
            <p className="pp-note">아직 올라온 글이 없어요.</p>
          ) : (
            <table className="ds-table pp-dis-table">
              <thead>
                <tr>
                  <th className="pp-dis-hide-sm">번호</th>
                  <th>제목</th>
                  <th>등록자</th>
                  <th className="pp-dis-hide-sm">등록일</th>
                  <th>조회</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((p, i) => (
                  <tr key={p.submissionId}>
                    <td className="pp-dis-hide-sm">{posts.length - i}</td>
                    <td className="pp-dis-title">
                      <Link prefetch={false} href={`/popup/assessments/${courseId}/discussion/post/${p.submissionId}?a=${la.assessmentId}`}>{p.title}</Link>
                      {p.commentCount > 0 && <span className="pp-note"> [{p.commentCount}]</span>}
                    </td>
                    <td className={p.mine ? "pp-mine" : undefined}>{p.author}</td>
                    <td className="pp-dis-hide-sm">{p.date}</td>
                    <td>{p.viewCount.toLocaleString("ko-KR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {type === "assignment" && (
        <div className="pp-box">
          <h3 className="pp-box-title">모사 답안 유의사항</h3>
          <ul className="pp-list">
            {MOSA_NOTICE.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {type === "assignment" ? (
        <div className="pp-box">
          <h3 className="pp-box-title">낸 과제</h3>
          {la.fileId && la.fileName ? (
            <p className="pp-text">
              <a href={`/popup/assessments/files/mine/${la.fileId}`} className="ds-text-brand" download>
                {la.fileName}
              </a>
              {la.fileSize != null && <span className="pp-note"> ({fileSizeText(la.fileSize)})</span>}
              {!la.fileTextRead && <span className="pp-note"> · 파일 안의 글을 읽지 못해 모사 검사에서 빠질 수 있어요</span>}
            </p>
          ) : la.content ? (
            // 파일 제출 전(글로 내던 때)에 낸 과제
            <p className="pp-post-body">{la.content}</p>
          ) : (
            <p className="pp-note">아직 낸 파일이 없어요.</p>
          )}
          <div className="ds-mt-16">
            {canWrite ? (
              <AssignmentFileForm classId={la.classId} assessmentId={la.assessmentId} resubmit={!!la.submissionStatus} />
            ) : (
              <p className="pp-text">{blocked ?? "채점이 끝나 바꿀 수 없어요."}</p>
            )}
          </div>
        </div>
      ) : type === "discussion" ? (
        <div className="pp-box">
          {canWrite ? (
            <DiscussionWriteForm
              classId={la.classId}
              assessmentId={la.assessmentId}
              initialTitle={la.postTitle ?? undefined}
              initialBody={la.content ?? undefined}
            />
          ) : (
            <>
              <p className="pp-text">{blocked ?? "채점이 끝나 고칠 수 없어요."}</p>
              {la.content && (
                <>
                  {la.postTitle && <p className="pp-box-title ds-mt-12">{la.postTitle}</p>}
                  <p className="pp-post-body ds-mt-8">{la.content}</p>
                </>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="pp-box">
          {canWrite ? (
            <WriteForm
              submitLabel={`${label} 제출`}
              placeholder={`${label} 내용을 적어 주세요.`}
              db={{
                classId: la.classId,
                assessmentId: la.assessmentId,
                initial: la.content ?? undefined,
                // 학습심화활동은 제목 + 내용 (옛 schDisRsIn.asp user_tit — DB 049 submissions.title)
                withTitle: la.kind === "학습심화활동",
                initialTitle: la.postTitle ?? undefined,
              }}
            />
          ) : (
            <>
              <p className="pp-text">{blocked ?? "채점이 끝나 고칠 수 없어요."}</p>
              {la.postTitle && <p className="pp-box-title ds-mt-12">{la.postTitle}</p>}
              {la.content && <p className="pp-post-body ds-mt-12">{la.content}</p>}
            </>
          )}
        </div>
      )}
    </PopupShell>
  );
}

/** 파일 크기 — 1,234KB / 2.3MB */
function fileSizeText(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("ko-KR")}KB`;
}
