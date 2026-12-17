import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/my-classroom/ClassroomUI";
import PopupShell from "@/components/my-classroom/PopupShell";
import { PracticeDocComments, PracticeDocUpload } from "@/components/my-classroom/popups/PracticeDocDetail";
import { isDbConfigured } from "@/lib/db/client";
import { listMyDocComments, listMyPracticeEnrollments, listMyPracticeSubjects, type PracticeDocComment, type PracticeEnrollment } from "@/lib/db/practicumFiles";
import { isPracticeJournal, practiceDocById, practiceFileNoteFor, practiceSlotsFor, PRACTICE_ALL_DOCS } from "@/lib/practiceDocs";
import { LAW_NOTICE, type PracticumSubject } from "@/lib/practicumDocs";
import { loadPracticeForms, practiceFormHref } from "@/lib/practiceForms";
import { loadCurrentMember } from "@/lib/publicBoards";
import { practiceClosedReason, practiceDocRows } from "@/lib/practiceDocView";

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  return { title: `실습 서류 · ${practiceDocById(doc)?.label ?? "보기"}` };
}

/**
 * 실습 서류 한 개 — 상태 · 내가 적은 내용 · 낸 파일 · 올리기 · 댓글 (옛 사이트 서류 창, DB 044).
 * 주소: /popup/practice-documents/<차수>/<서류>. 로그인한 회원 자기 실습 수강만(다른 번호면 404).
 */
export default async function PracticeDocPopup({ params }: { params: Promise<{ courseId: string; doc: string }> }) {
  const { courseId, doc: docId } = await params;
  if (!isDbConfigured()) notFound();
  const classId = Number(courseId);
  const doc = practiceDocById(docId);
  if (!Number.isSafeInteger(classId) || classId <= 0 || !doc) notFound();
  const member = await loadCurrentMember();
  if (member === null) redirect(`/member/login?next=${encodeURIComponent(`/popup/practice-documents/${classId}/${doc.id}`)}`);

  let enrollment: PracticeEnrollment | undefined;
  let comments: PracticeDocComment[] = [];
  let subjects: PracticumSubject[] | null = null;
  let failed = member === "failed";
  if (member !== "failed") {
    try {
      enrollment = (await listMyPracticeEnrollments(member.memberId, classId))[0];
      if (enrollment) {
        comments = await listMyDocComments(member.memberId, enrollment.enrollmentId, doc.dbName);
        if (doc.id === "transcript") subjects = await listMyPracticeSubjects(member.memberId, enrollment.enrollmentId);
      }
    } catch (err) {
      const e = err as { name?: string; number?: number };
      console.error("실습 서류 한 개 읽기 실패", [e?.name, e?.number].filter(Boolean).join(" "));
      failed = true;
    }
  }
  if (failed) {
    return (
      <PopupShell title="실습 서류 보기">
        <div className="pp-box">
          <p role="alert">지금은 실습 서류를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>
        </div>
      </PopupShell>
    );
  }
  if (!enrollment) notFound();

  const row = practiceDocRows(enrollment, PRACTICE_ALL_DOCS).find((r) => r.id === doc.id)!;
  const rec = enrollment.docs[doc.dbName];
  const note = rec?.note ?? "";
  const forms = (await loadPracticeForms()).filter((f) => f.docType === doc.dbName);
  // 파일 칸 — 실습기관현황서는 셋 (현황서 · 선정 확인서 · 지도자 자격증 사본)
  const files = enrollment.files;
  const slots = practiceSlotsFor(doc).map((s) => ({ ...s, file: files.find((f) => f.docType === s.docType) ?? null }));
  const social = enrollment.practiceType === "사회복지";
  const closed = row.state === "확인 완료" ? "확인이 끝난 서류라 더 올릴 수 없어요. 바꿀 것이 있으면 댓글로 남겨 주세요." : practiceClosedReason(enrollment);

  return (
    <PopupShell title={`실습 서류 · ${doc.label}`} sub={`${enrollment.courseName} · ${enrollment.semester} ${enrollment.classNo}반`}>
      <div className="pp-box">
        <dl className="pd-info">
          <div>
            <dt>상태</dt>
            <dd>
              <Badge>{row.state}</Badge>
            </dd>
          </div>
          <div>
            <dt>설명</dt>
            <dd>{doc.description}</dd>
          </div>
          {forms.length > 0 && (
            <div>
              <dt>서식</dt>
              <dd className="pd-forms">
                {forms.map((f) => (
                  <a key={f.formId} href={practiceFormHref(f.formId)} className="ds-text-brand" download>
                    {f.kind} 받기
                  </a>
                ))}
              </dd>
            </div>
          )}
          {slots.map((s) => (
            <div key={s.key}>
              <dt>{slots.length > 1 ? s.label : "낸 파일"}</dt>
              <dd>
                {s.file ? (
                  <>
                    <a href={`/practice-support/documents/files/${s.file.fileId}`} className="ds-text-brand" download>
                      {s.file.fileName}
                    </a>
                    <span className="pp-note"> · {s.file.uploadedAt}</span>
                  </>
                ) : (
                  "-"
                )}
              </dd>
            </div>
          ))}
          {doc.id === "transcript" && (
            <div>
              <dt>이수 과목</dt>
              <dd>{subjects?.filter((s) => s.checked).map((s) => s.name).join(", ") || "-"}</dd>
            </div>
          )}
          {doc.id === "transcript" && social && (
            <div>
              <dt>구분</dt>
              <dd>{enrollment.lawType ?? "-"}</dd>
            </div>
          )}
          <div>
            <dt>내가 적은 내용</dt>
            <dd className="pd-multiline">{note || "-"}</dd>
          </div>
          {/* 실습일지 — 확인이 끝나면 점수 · 피드백 (옛 popPraReport 와 같음, 그 전에는 서버가 주지 않음) */}
          {isPracticeJournal(doc) && rec?.score !== null && rec?.score !== undefined && (
            <>
              <div>
                <dt>점수</dt>
                <dd>{rec.score}점</dd>
              </div>
              <div>
                <dt>피드백</dt>
                <dd className="pd-multiline">{rec.feedback ?? "-"}</dd>
              </div>
            </>
          )}
        </dl>
        {row.state === "수정 요청" && <p className="pp-note ds-text-danger ds-mt-8">고쳐 내도록 요청받았어요. 아래 댓글을 확인하고 다시 올려 주세요.</p>}
      </div>

      <div className="pp-box">
        <h2 className="pp-box-title">{!row.canUpload ? "올리기" : row.file ? "다시 올리기" : "올리기"}</h2>
        {row.canUpload ? (
          <>
            {doc.id === "transcript" && social && (
              <div className="pd-law">
                <strong>구법대상자 기준</strong>
                {LAW_NOTICE.map((x) => (
                  <p key={x}>{x}</p>
                ))}
              </div>
            )}
            {doc.id === "agency" && (
              <ul className="pp-list">
                <li>추가 제출 서류 2종: 사회복지현장실습기관 선정확인서 1부, 실습지도자 자격증 사본(주민등록 뒷번호 마스킹 처리)</li>
                <li>제출 전 기재 항목을 다시 확인해 주세요. 오기재로 인한 책임은 학습자 본인에게 있습니다.</li>
              </ul>
            )}
            <p className="pp-note ds-mt-8">{practiceFileNoteFor(doc)}</p>
            <div className="ds-mt-12">
              <PracticeDocUpload
                classId={classId}
                docId={doc.id}
                note={note}
                slots={slots.map((s) => ({ key: s.key, label: s.label, fileId: s.file?.fileId ?? null }))}
                subjects={subjects}
                law={doc.id === "transcript" && social ? (enrollment.lawType ?? "") : null}
              />
            </div>
          </>
        ) : (
          <p className="pp-note">{closed ?? "지금은 올릴 수 없어요."}</p>
        )}
      </div>

      <div className="pp-box">
        <h2 className="pp-box-title">댓글 {comments.length > 0 ? comments.length : ""}</h2>
        <PracticeDocComments classId={classId} docId={doc.id} canWrite={row.hasRecord} comments={comments} />
      </div>

      <p className="ds-mt-16">
        <Link href={`/popup/practice-documents/${classId}`} className="ds-btn ds-btn--secondary">
          서류 목록으로
        </Link>
      </p>
    </PopupShell>
  );
}
