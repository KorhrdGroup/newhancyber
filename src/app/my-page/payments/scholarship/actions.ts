"use server";

import type { ConfirmResult } from "@/components/my-page/a/ConfirmButton";
import { isDbConfigured } from "@/lib/db/client";
import { deleteMyScholarship, deleteMyScholarshipFile, updateMyScholarship, type MyScholarshipChange } from "@/lib/db/scholarships";
import { getCurrentMember } from "@/lib/memberAuth";
import { SCHOLARSHIP_FILE_EXTENSIONS, SCHOLARSHIP_FILES_MAX, SCHOLARSHIP_FILES_TOTAL, SCHOLARSHIP_REASON_MAX, SCHOLARSHIP_TYPES } from "@/lib/scholarshipOptions";
import { checkUpload, type CheckedFile } from "@/lib/uploadFile";

/**
 * 장학 신청 고치기 · 지우기 (옛 user/stdMng/scholarshipEdit · scholarshipDel · scholarshipFileDel).
 * 로그인 회원 자기 신청 · 「신청 중 · 확인 중」일 때만 — DB 쪽이 잠가서 다시 본다.
 */
const NOT_NOW = "지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요.";
const TEXT: Record<Exclude<MyScholarshipChange, "ok">, string> = {
  notFound: "장학 신청을 찾을 수 없어요.",
  locked: "담당자가 이미 처리해 고치거나 지울 수 없어요. 화면을 새로 고쳐 확인해 주세요.",
  tooMany: `증빙 서류는 모두 ${SCHOLARSHIP_FILES_MAX}개까지 둘 수 있어요. 필요 없는 파일을 먼저 지워 주세요.`,
  lastFile: "증빙 서류는 하나는 있어야 해요. 새 파일을 먼저 올린 뒤 지워 주세요.",
};

function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

const validId = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647;

export async function deleteScholarship(scholarshipId: number): Promise<ConfirmResult> {
  if (!isDbConfigured() || !validId(scholarshipId)) return { ok: false, message: TEXT.notFound };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await deleteMyScholarship(member.memberId, scholarshipId);
    return r === "ok" ? { ok: true, message: "장학 신청을 지웠어요." } : { ok: false, message: TEXT[r] };
  } catch (err) {
    console.error("장학 신청 삭제 실패", errorSummary(err));
    return { ok: false, message: NOT_NOW };
  }
}

export async function deleteScholarshipFile(fileId: number): Promise<ConfirmResult> {
  if (!isDbConfigured() || !validId(fileId)) return { ok: false, message: "파일을 찾을 수 없어요." };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await deleteMyScholarshipFile(member.memberId, fileId);
    return r === "ok" ? { ok: true, message: "증빙 서류를 지웠어요." } : { ok: false, message: r === "notFound" ? "파일을 찾을 수 없어요." : TEXT[r] };
  } catch (err) {
    console.error("장학 증빙 삭제 실패", errorSummary(err));
    return { ok: false, message: NOT_NOW };
  }
}

/** 고치기 — FormData: scholarshipId, type, etcReason, files(더할 파일, 여러 개) */
export async function updateScholarship(formData: FormData): Promise<ConfirmResult> {
  const scholarshipId = Number(formData.get("scholarshipId"));
  if (!isDbConfigured() || !validId(scholarshipId)) return { ok: false, message: TEXT.notFound };
  const type = String(formData.get("type") ?? "");
  if (!(SCHOLARSHIP_TYPES as readonly string[]).includes(type)) return { ok: false, message: "장학 종류를 골라 주세요." };
  const etcReason = String(formData.get("etcReason") ?? "").replace(/\r\n?/g, "\n").trim().slice(0, SCHOLARSHIP_REASON_MAX);
  if (type === "기타" && !etcReason) return { ok: false, message: "기타 장학의 내용을 적어 주세요." };

  const raw = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (raw.length > SCHOLARSHIP_FILES_MAX) return { ok: false, message: TEXT.tooMany };
  if (raw.reduce((s, f) => s + f.size, 0) > SCHOLARSHIP_FILES_TOTAL) return { ok: false, message: "새로 올리는 증빙 서류는 모두 합쳐 4MB 까지예요." };
  const files: CheckedFile[] = [];
  for (const f of raw) {
    const c = await checkUpload(f, { allowed: SCHOLARSHIP_FILE_EXTENSIONS, max: SCHOLARSHIP_FILES_TOTAL, fallbackName: "증빙서류" });
    if (!c.ok) return { ok: false, message: c.message };
    files.push(c.file);
  }
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await updateMyScholarship({
      memberId: member.memberId,
      scholarshipId,
      type,
      etcReason: type === "기타" ? etcReason : null,
      files,
      maxFiles: SCHOLARSHIP_FILES_MAX,
    });
    return r === "ok" ? { ok: true, message: "장학 신청을 고쳤어요." } : { ok: false, message: TEXT[r] };
  } catch (err) {
    console.error("장학 신청 수정 실패", errorSummary(err));
    return { ok: false, message: NOT_NOW };
  }
}
