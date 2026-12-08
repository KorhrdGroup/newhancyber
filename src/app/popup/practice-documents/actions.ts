"use server";

import { revalidatePath } from "next/cache";
import { isDbConfigured } from "@/lib/db/client";
import { uploadPracticeFile } from "@/lib/db/practicumFiles";
import { getCurrentMember } from "@/lib/memberAuth";
import { practiceDocById, PRACTICE_FILE_EXTENSIONS, PRACTICE_FILE_MAX } from "@/lib/practiceDocs";
import { checkUpload } from "@/lib/uploadFile";

/**
 * 실습 사전 서류 올리기 — 나의 강의실 「실습 서류 제출」 팝업 (DB 031).
 * 화면이 보낸 값은 믿지 않는다: 로그인 회원 · 그 회원의 실습 수강인지 · 서류 종류 · 파일(확장자 + 앞머리 · 4MB)을 서버가 다시 본다.
 */
export interface PracticeUploadResult {
  ok: boolean;
  message: string;
  needLogin?: boolean;
}

const NOT_NOW = "지금은 서류를 올릴 수 없어요. 잠시 뒤 다시 시도해 주세요.";
const fail = (message: string, needLogin?: boolean): PracticeUploadResult => ({ ok: false, message, needLogin });

function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

export async function uploadPracticeDoc(formData: FormData): Promise<PracticeUploadResult> {
  if (!isDbConfigured()) return fail(NOT_NOW);

  const classId = Number(formData.get("classId"));
  if (!Number.isSafeInteger(classId) || classId <= 0) return fail("과목을 찾을 수 없어요. 창을 닫고 다시 열어 주세요.");
  const doc = practiceDocById(String(formData.get("doc") ?? ""));
  if (!doc) return fail("서류 종류를 찾을 수 없어요. 창을 닫고 다시 열어 주세요.");

  const raw = formData.get("file");
  if (!(raw instanceof File) || raw.size === 0) return fail("올릴 파일을 골라 주세요.");
  const checked = await checkUpload(raw, { allowed: PRACTICE_FILE_EXTENSIONS, max: PRACTICE_FILE_MAX, fallbackName: doc.label });
  if (!checked.ok) return fail(checked.message);

  let memberId: number;
  try {
    const member = await getCurrentMember();
    if (!member) return fail("로그인이 끝났어요. 다시 로그인한 뒤 올려 주세요.", true);
    memberId = member.memberId;
  } catch (err) {
    console.error("실습 서류 — 로그인 상태 확인 실패", errorSummary(err));
    return fail(NOT_NOW);
  }

  try {
    const outcome = await uploadPracticeFile(memberId, classId, doc.dbName, checked.file);
    if (outcome === "not-found") return fail("이 과목의 실습 수강 기록을 찾을 수 없어요.");
    if (outcome === "closed") return fail("수강 중인 실습 과목만 서류를 올릴 수 있어요.");
    if (outcome === "confirmed") return fail("성적이 확정된 과목이라 서류를 올릴 수 없어요.");
    if (outcome === "done") return fail(`${doc.group}차 사전 서류는 확인이 끝나 더 올릴 수 없어요. 바꿀 서류가 있으면 학습지원센터로 문의해 주세요.`);
  } catch (err) {
    console.error("실습 서류 저장 실패", errorSummary(err));
    return fail(NOT_NOW);
  }

  revalidatePath(`/popup/practice-documents/${classId}`);
  revalidatePath("/practice-support/documents");
  return { ok: true, message: `올렸어요: ${doc.label}` };
}
