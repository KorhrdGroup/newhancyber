"use server";

import { APPEAL_CONTENT_MAX, APPEAL_TITLE_MAX, ETC_APPEAL_KINDS, examAppealContent, type EtcAppealKind } from "@/lib/appealRules";
import { isDbConfigured } from "@/lib/db/client";
import { createEtcAppeal, createExamAppeal, deleteMyAppeal, updateMyEtcAppeal } from "@/lib/db/appeals";
import { getCurrentMember } from "@/lib/memberAuth";

export interface AppealActionResult {
  ok: boolean;
  message: string;
  needLogin?: boolean;
  /** 고쳐야 할 칸 이름 */
  field?: "exam" | "question" | "course" | "kind" | "title" | "content";
}

/** 글자 칸 — 앞뒤 공백을 빼고, 줄바꿈 · 탭 말고 보이지 않는 제어 문자는 뺀다 */
const clean = (v: FormDataEntryValue | null) =>
  (typeof v === "string" ? v : "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
const positiveInt = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

const FAILED = "지금은 신청할 수 없어요. 잠시 뒤 다시 시도해 주세요.";

/** 이의신청 넣기 — group exam(시험 문항) · etc(기타). 내 수강인지 · 그 시험의 문항인지는 DB 쪽이 다시 확인한다 */
export async function applyAppeal(formData: FormData): Promise<AppealActionResult> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 신청할 수 없어요." };
  const member = await getCurrentMember();
  if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };

  const group = formData.get("group");
  const content = clean(formData.get("content"));
  if (!content) return { ok: false, field: "content", message: "내용을 적어 주세요." };
  if (content.length > APPEAL_CONTENT_MAX) return { ok: false, field: "content", message: `내용은 ${APPEAL_CONTENT_MAX}자까지 적을 수 있어요.` };

  try {
    if (group === "exam") {
      const submissionId = positiveInt(formData.get("exam"));
      if (!submissionId) return { ok: false, field: "exam", message: "시험을 골라 주세요." };
      const questionId = positiveInt(formData.get("question"));
      if (!questionId) return { ok: false, field: "question", message: "이의가 있는 문항을 골라 주세요." };
      const title = clean(formData.get("title")).replace(/\s+/g, " ");
      if (!title) return { ok: false, field: "title", message: "제목을 적어 주세요." };
      if (title.length > APPEAL_TITLE_MAX) return { ok: false, field: "title", message: `제목은 ${APPEAL_TITLE_MAX}자까지 적을 수 있어요.` };
      const r = await createExamAppeal(member.memberId, submissionId, questionId, examAppealContent(title, content));
      if (r === "notMine") return { ok: false, field: "exam", message: "이의신청할 수 있는 시험 문항이 아니에요. 화면을 새로 고쳐 주세요." };
      if (r === "duplicate") return { ok: false, field: "question", message: "이 문항은 이미 이의신청했어요." };
      return { ok: true, message: "이의신청을 접수했어요." };
    }
    if (group === "etc") {
      const classId = positiveInt(formData.get("course"));
      if (!classId) return { ok: false, field: "course", message: "과목을 골라 주세요." };
      const kind = formData.get("kind");
      if (typeof kind !== "string" || !(ETC_APPEAL_KINDS as readonly string[]).includes(kind)) {
        return { ok: false, field: "kind", message: "구분을 골라 주세요." };
      }
      const r = await createEtcAppeal(member.memberId, classId, kind as EtcAppealKind, content);
      if (r === "notMine") return { ok: false, field: "course", message: "이의신청할 수 있는 과목이 아니에요. 화면을 새로 고쳐 주세요." };
      return { ok: true, message: "이의신청을 접수했어요." };
    }
    return { ok: false, message: FAILED };
  } catch (err) {
    const e = err as { name?: string; code?: string; number?: number };
    console.error("[appeal] apply failed", [e?.name, e?.code, e?.number].filter(Boolean).join(" "));
    return { ok: false, message: FAILED };
  }
}

const CHANGE_TEXT = {
  notFound: "이의신청을 찾을 수 없어요.",
  locked: "담당자가 이미 처리한 신청이라 고치거나 지울 수 없어요. 화면을 새로 고쳐 확인해 주세요.",
} as const;

/** 이의신청 지우기 (옛 appealDel · bbsAppealDel) — 자기 신청 · 「신청」 상태만, 숨김 삭제 */
export async function deleteAppeal(appealId: number): Promise<AppealActionResult> {
  if (!isDbConfigured() || !Number.isSafeInteger(appealId) || appealId <= 0 || appealId > 2147483647) return { ok: false, message: CHANGE_TEXT.notFound };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await deleteMyAppeal(member.memberId, appealId);
    return r === "ok" ? { ok: true, message: "이의신청을 지웠어요." } : { ok: false, message: CHANGE_TEXT[r] };
  } catch (err) {
    const e = err as { name?: string; code?: string; number?: number };
    console.error("[appeal] delete failed", [e?.name, e?.code, e?.number].filter(Boolean).join(" "));
    return { ok: false, message: FAILED };
  }
}

/** 기타 이의신청 내용 고치기 (옛 bbsAppealEditRun) — FormData: appealId, content */
export async function updateEtcAppeal(formData: FormData): Promise<AppealActionResult> {
  const appealId = positiveInt(formData.get("appealId"));
  if (!isDbConfigured() || !appealId || appealId > 2147483647) return { ok: false, message: CHANGE_TEXT.notFound };
  const content = clean(formData.get("content"));
  if (!content) return { ok: false, field: "content", message: "내용을 적어 주세요." };
  if (content.length > APPEAL_CONTENT_MAX) return { ok: false, field: "content", message: `내용은 ${APPEAL_CONTENT_MAX}자까지 적을 수 있어요.` };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await updateMyEtcAppeal(member.memberId, appealId, content);
    return r === "ok" ? { ok: true, message: "이의신청을 고쳤어요." } : { ok: false, message: CHANGE_TEXT[r] };
  } catch (err) {
    const e = err as { name?: string; code?: string; number?: number };
    console.error("[appeal] update failed", [e?.name, e?.code, e?.number].filter(Boolean).join(" "));
    return { ok: false, message: FAILED };
  }
}
