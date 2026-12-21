import "server-only";
import type { PracticeDocRowView } from "@/components/my-classroom/popups/PracticeDocsTable";
import type { PracticeEnrollment } from "@/lib/db/practicumFiles";
import { PRACTICE_DOCS, PRACTICE_OPEN_STATUSES, practiceDocState, practiceSlotsFor, uploadsInWindow, type PRACTICE_ALL_DOCS } from "@/lib/practiceDocs";

/** 실습 수강 하나 → 서류 표 줄 (팝업 · 실습지원 서류제출이 같이 쓴다). docs 에 PRACTICE_ALL_DOCS 를 주면 실습일지 줄도 */
export function practiceDocRows(e: PracticeEnrollment, docs: readonly (typeof PRACTICE_ALL_DOCS)[number][] = PRACTICE_DOCS): PracticeDocRowView[] {
  const open = !e.gradeConfirmed && (PRACTICE_OPEN_STATUSES as readonly string[]).includes(e.status);
  return docs.map((d) => {
    const rec = e.docs[d.dbName];
    const state = practiceDocState(rec?.status);
    const slots = practiceSlotsFor(d);
    // 파일은 파일 종류 이름으로 찾는다 — 선정확인서는 서류 줄 이름(dbName)과 다르다
    const f = e.files.find((x) => x.docType === slots[0].docType) ?? null;
    const have = slots.filter((s) => e.files.some((x) => x.docType === s.docType)).length;
    return {
      id: d.id,
      label: d.label,
      description: d.description,
      state,
      file: f && { fileId: f.fileId, fileName: f.fileName, uploadedAt: f.uploadedAt },
      files: slots.length > 1 ? { have, need: slots.length, short: have < slots.length && (state === "미제출" || state === "수정 요청") } : null,
      inWindow: uploadsInWindow(d),
      // 「완료」 서류는 더 올리지 못한다 (옛 사이트와 같음 — 서류마다)
      canUpload: open && state !== "확인 완료",
      hasRecord: Boolean(rec),
      commentCount: rec?.commentCount ?? 0,
    };
  });
}

/** 낸 서류 수 (제출 · 재제출 · 확인 완료) */
export const practiceDoneCount = (rows: PracticeDocRowView[]) =>
  rows.filter((r) => r.state === "제출" || r.state === "재제출" || r.state === "확인 완료").length;

/** 올리지 못하는 까닭 — 다 열려 있으면 null */
export function practiceClosedReason(e: PracticeEnrollment): string | null {
  if (e.gradeConfirmed) return "성적이 확정된 과목이라 서류를 올릴 수 없어요.";
  if (!(PRACTICE_OPEN_STATUSES as readonly string[]).includes(e.status)) return `수강 상태가 「${e.status}」라 서류를 올릴 수 없어요.`;
  if (e.pre1 === "완료" && e.pre2 === "완료") return "사전 서류 확인이 모두 끝났어요.";
  return null;
}
