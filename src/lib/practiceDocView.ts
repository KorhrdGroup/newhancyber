import "server-only";
import type { PracticeDocRowView } from "@/components/my-classroom/popups/PracticeDocsTable";
import type { PracticeEnrollment } from "@/lib/db/practicumFiles";
import { PRACTICE_DOCS, PRACTICE_OPEN_STATUSES, practiceDocState } from "@/lib/practiceDocs";

/** 실습 수강 하나 → 서류 표 줄 (팝업 · 실습지원 서류제출이 같이 쓴다) */
export function practiceDocRows(e: PracticeEnrollment): PracticeDocRowView[] {
  const open = !e.gradeConfirmed && (PRACTICE_OPEN_STATUSES as readonly string[]).includes(e.status);
  return PRACTICE_DOCS.map((d) => {
    const groupStatus = d.group === 1 ? e.pre1 : e.pre2;
    const f = e.files.find((x) => x.docType === d.dbName) ?? null;
    return {
      id: d.id,
      label: d.label,
      description: d.description,
      state: practiceDocState(groupStatus, e.checked[d.column], Boolean(f)),
      file: f && { fileId: f.fileId, fileName: f.fileName, uploadedAt: f.uploadedAt },
      canUpload: open && groupStatus !== "완료",
    };
  });
}

/** 낸 서류 수 (제출 완료 · 확인 완료) */
export const practiceDoneCount = (rows: PracticeDocRowView[]) => rows.filter((r) => r.state === "제출 완료" || r.state === "확인 완료").length;

/** 올리지 못하는 까닭 — 다 열려 있으면 null */
export function practiceClosedReason(e: PracticeEnrollment): string | null {
  if (e.gradeConfirmed) return "성적이 확정된 과목이라 서류를 올릴 수 없어요.";
  if (!(PRACTICE_OPEN_STATUSES as readonly string[]).includes(e.status)) return `수강 상태가 「${e.status}」라 서류를 올릴 수 없어요.`;
  if (e.pre1 === "완료" && e.pre2 === "완료") return "사전 서류 확인이 모두 끝났어요.";
  return null;
}
