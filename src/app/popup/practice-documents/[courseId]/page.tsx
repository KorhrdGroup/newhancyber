import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/my-classroom/ClassroomUI";
import PopupShell from "@/components/my-classroom/PopupShell";
import { PracticeRegionForm } from "@/components/my-classroom/popups/PracticeDocDetail";
import PracticeDocsTable from "@/components/my-classroom/popups/PracticeDocsTable";
import { isDbConfigured } from "@/lib/db/client";
import { listMyPracticeEnrollments, type PracticeEnrollment } from "@/lib/db/practicumFiles";
import { PRACTICE_DOCS, PRACTICE_FILE_NOTE, PRACTICE_JOURNAL, PRACTICE_OPEN_STATUSES } from "@/lib/practiceDocs";
import { loadCurrentMember } from "@/lib/publicBoards";
import { practiceClosedReason, practiceDocRows, practiceDoneCount } from "@/lib/practiceDocView";

export const metadata: Metadata = { title: "실습 서류 제출" };

/**
 * 실습 서류 제출 팝업 (나의 강의실 실습 과목 · 실습지원 서류제출) — 주소의 번호는 차수(class_id).
 * 로그인한 회원 자기 실습 수강만(다른 번호면 404). 서류마다 파일 하나, DB 031 practicum_files.
 */
export default async function PracticeDocumentsPopup({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  if (!isDbConfigured()) notFound();
  const classId = Number(courseId);
  if (!Number.isSafeInteger(classId) || classId <= 0) notFound();
  const member = await loadCurrentMember(); // 로그인 상태를 읽다 DB 오류가 나도 안내 상자로
  if (member === null) redirect(`/member/login?next=${encodeURIComponent(`/popup/practice-documents/${classId}`)}`);

  let enrollment: PracticeEnrollment | undefined;
  let failed = member === "failed";
  if (member !== "failed") {
    try {
      enrollment = (await listMyPracticeEnrollments(member.memberId, classId))[0];
    } catch (err) {
      const e = err as { name?: string; number?: number };
      console.error("실습 서류 읽기 실패", [e?.name, e?.number].filter(Boolean).join(" "));
      failed = true;
    }
  }
  if (failed) {
    return (
      <PopupShell title="실습 서류 제출">
        <div className="pp-box">
          <p role="alert">지금은 실습 서류를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>
        </div>
      </PopupShell>
    );
  }
  if (!enrollment) notFound();

  const rows = practiceDocRows(enrollment);
  const done = practiceDoneCount(rows);
  const closed = practiceClosedReason(enrollment);
  // 실습일지 (DB 045) — 사전 서류 묶음 밖, 서류 창에서 내고 확인이 끝나면 점수 · 피드백
  const journal = practiceDocRows(enrollment, [PRACTICE_JOURNAL])[0];
  const journalScore = enrollment.docs[PRACTICE_JOURNAL.dbName]?.score ?? null;

  const canRegion = !enrollment.gradeConfirmed && (PRACTICE_OPEN_STATUSES as readonly string[]).includes(enrollment.status);

  return (
    <PopupShell title="실습 서류 제출" sub={`${enrollment.courseName} · ${enrollment.semester} ${enrollment.classNo}반`}>
      <div className="pp-box">
        <p className="pp-text">
          실습기관 배정 전에 아래 서류 {PRACTICE_DOCS.length}가지를 모두 내야 합니다. 지금 <strong>{done}/{rows.length}</strong>개를 냈습니다.
          서식은 <a href="/practice-support/documents" target="_blank" className="ds-text-brand">실습지원 &gt; 서류제출</a>에서 받을 수 있습니다.
        </p>
        <ul className="pp-list ds-mt-8">
          <li>1차 사전 서류: 성적증명서 · 개인정보활용동의서 · 실습생 프로파일 ({enrollment.pre1 === "완료" ? "확인 완료" : enrollment.pre1})</li>
          <li>2차 사전 서류: 실습일정표 · 실습기관현황서 ({enrollment.pre2 === "완료" ? "확인 완료" : enrollment.pre2})</li>
          <li>{PRACTICE_FILE_NOTE} 같은 서류를 다시 올리면 새 파일로 바뀌어요.</li>
        </ul>
        {closed && <p className="pp-note ds-mt-8">{closed}</p>}
      </div>
      <div className="pp-box">
        <h2 className="pp-box-title">실습 예정 지역</h2>
        {canRegion ? (
          <>
            <p className="pp-note">실습 사전 서류를 쓰기 전에 실습 예정 지역을 등록해 주세요.</p>
            <div className="ds-mt-12">
              <PracticeRegionForm classId={enrollment.classId} sido={enrollment.sido ?? ""} gugun={enrollment.gugun ?? ""} />
            </div>
          </>
        ) : (
          <p className="pp-text">{[enrollment.sido, enrollment.gugun].filter(Boolean).join(" ") || "-"}</p>
        )}
      </div>
      <div className="pp-box">
        <PracticeDocsTable classId={enrollment.classId} rows={rows} />
      </div>
      <div className="pp-box">
        <h2 className="pp-box-title">실습일지</h2>
        <p className="pp-text">
          실습을 마치면 실습일지를 내 주세요(pdf · 한글 · 워드 · 엑셀 · 그림, 여러 파일이면 zip 으로 묶어서). 확인이 끝나면 점수와 피드백을 볼 수 있어요.
        </p>
        <p className="pp-text ds-mt-8">
          <Badge>{journal.state}</Badge>
          {journalScore !== null && <strong> {journalScore}점</strong>}
          {journal.file && <span className="pp-note"> · {journal.file.fileName} ({journal.file.uploadedAt})</span>}
          {journal.commentCount > 0 && <span className="pp-note"> · 댓글 {journal.commentCount}</span>}
        </p>
        <p className="ds-mt-12">
          <Link href={`/popup/practice-documents/${enrollment.classId}/${PRACTICE_JOURNAL.id}`} className="ds-btn ds-btn--secondary">
            {journal.canUpload ? (journal.file ? "실습일지 보기 · 다시 내기" : "실습일지 내기") : "실습일지 보기"}
          </Link>
        </p>
      </div>
    </PopupShell>
  );
}
