"use server";

import { revalidatePath } from "next/cache";
import { isDbConfigured } from "@/lib/db/client";
import { addMyDocComment, changeMyDocComment, saveMyPracticeRegion, uploadPracticeFile, type UploadExtra } from "@/lib/db/practicumFiles";
import { getCurrentMember } from "@/lib/memberAuth";
import {
  practiceDocById,
  practiceExtensionsFor,
  practiceSlotsFor,
  PRACTICE_COMMENT_MAX,
  PRACTICE_FILE_MAX,
  PRACTICE_GUGUN_MAX,
  PRACTICE_NOTE_MAX,
  PRACTICE_SIDO_MAX,
} from "@/lib/practiceDocs";
import { parseSubjectIds } from "@/lib/practicumDocs";
import { checkUpload, type FileExt } from "@/lib/uploadFile";

/**
 * 실습 사전 서류 · 실습일지 올리기 — 나의 강의실 「실습 서류 제출」 팝업 (DB 031 · 044 · 045, 실습일지는 zip 도).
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

  // 내용(옛 contents) — 서류 창에서 올릴 때만 온다. 칸이 없으면(표에서 바로 올림) 앞 내용을 그대로 둔다
  let note: string | null | undefined;
  if (formData.has("note")) {
    const n = cleanText(formData.get("note"));
    if (n.length > PRACTICE_NOTE_MAX) return fail(`내용은 ${PRACTICE_NOTE_MAX.toLocaleString()}자 이내로 써 주세요.`);
    note = n || null;
  }

  // 파일 칸 — 칸이 여럿인 서류면 slot 으로 고른다 (지금은 서류마다 하나)
  const slots = practiceSlotsFor(doc);
  const slot = formData.has("slot") ? slots.find((x) => x.key === formData.get("slot")) : slots[0];
  if (!slot) return fail("파일 종류를 찾을 수 없어요. 창을 닫고 다시 열어 주세요.");
  const extra: UploadExtra = { slotType: slot.docType };

  // 성적증명서 — 이수 과목 체크 · 구분. 서류 창에서 낼 때만 온다(사회복지가 아니면 구분 칸이 없다)
  if (doc.id === "transcript" && formData.has("subjects")) {
    extra.subjects = parseSubjectIds(formData.getAll("subject"));
    const law = formData.get("law");
    if (law !== null) {
      if (law !== "신법" && law !== "구법") return fail("구분(신법 · 구법)을 골라 주세요.");
      if (law === "구법" && formData.get("lawOk") !== "1") return fail("구법 대상자 기준을 확인하고 체크해 주세요.");
      extra.law = { value: law, was: String(formData.get("lawWas") ?? "") };
    }
  }

  const raw = formData.get("file");
  if (!(raw instanceof File) || raw.size === 0) return fail("올릴 파일을 골라 주세요.");
  const checked = await checkUpload(raw, { allowed: practiceExtensionsFor(doc) as readonly FileExt[], max: PRACTICE_FILE_MAX, fallbackName: slot.label });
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

  let partial = false;
  try {
    const outcome = await uploadPracticeFile(memberId, classId, doc.dbName, checked.file, note, extra);
    partial = outcome === "partial";
    if (outcome === "law-changed") return fail("이 창을 연 뒤에 구분(신법 · 구법)이 바뀌었어요. 창을 새로 고쳐 바뀐 구분을 확인하고 다시 내 주세요.");
    if (outcome === "not-found") return fail("이 과목의 실습 수강 기록을 찾을 수 없어요.");
    if (outcome === "closed") return fail("수강 중인 실습 과목만 서류를 올릴 수 있어요.");
    if (outcome === "confirmed") return fail("성적이 확정된 과목이라 서류를 올릴 수 없어요.");
    if (outcome === "done") return fail(`${doc.label}는 확인이 끝나 더 올릴 수 없어요. 바꿀 것이 있으면 댓글로 남기거나 학습지원센터로 문의해 주세요.`);
  } catch (err) {
    console.error("실습 서류 저장 실패", errorSummary(err));
    return fail(NOT_NOW);
  }

  revalidatePath(`/popup/practice-documents/${classId}`, "layout");
  revalidatePath("/practice-support/documents");
  if (partial) return { ok: true, message: `올렸어요: ${slot.label}. 나머지 파일까지 모두 올려야 제출돼요.` };
  return { ok: true, message: doc.id === "transcript" || doc.id === "agency" ? `${doc.label}를 냈어요. 담당자가 확인한 뒤 알려 드려요.` : `올렸어요: ${doc.label}` };
}

/** 실습 예정 지역 저장 (옛 praCityIn) — 시·도 필수, 군·구 선택 */
export async function savePracticeRegion(formData: FormData): Promise<PracticeUploadResult> {
  if (!isDbConfigured()) return fail(NOT_NOW);
  const classId = Number(formData.get("classId"));
  if (!Number.isSafeInteger(classId) || classId <= 0) return fail("과목을 찾을 수 없어요. 창을 닫고 다시 열어 주세요.");
  const one = (name: string) => String(formData.get(name) ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  const sido = one("sido");
  const gugun = one("gugun");
  if (!sido) return fail("시·도를 적어 주세요.");
  if (sido.length > PRACTICE_SIDO_MAX || gugun.length > PRACTICE_GUGUN_MAX) return fail(`시·도는 ${PRACTICE_SIDO_MAX}자, 군·구는 ${PRACTICE_GUGUN_MAX}자 이내로 적어 주세요.`);

  let memberId: number;
  try {
    const member = await getCurrentMember();
    if (!member) return fail("로그인이 끝났어요. 다시 로그인한 뒤 저장해 주세요.", true);
    memberId = member.memberId;
  } catch (err) {
    console.error("실습 예정 지역 — 로그인 상태 확인 실패", errorSummary(err));
    return fail(NOT_NOW);
  }
  try {
    const r = await saveMyPracticeRegion(memberId, classId, sido, gugun || null);
    if (r === "not-found") return fail("이 과목의 실습 수강 기록을 찾을 수 없어요.");
    if (r === "closed") return fail("수강 중인 실습 과목만 바꿀 수 있어요.");
    if (r === "confirmed") return fail("성적이 확정된 과목이라 바꿀 수 없어요.");
  } catch (err) {
    console.error("실습 예정 지역 저장 실패", errorSummary(err));
    return fail("지금은 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요.");
  }
  revalidatePath(`/popup/practice-documents/${classId}`, "layout");
  return { ok: true, message: "실습 예정 지역을 저장했어요." };
}

/** 줄바꿈을 \n 하나로, 앞뒤 공백 뺌 */
function cleanText(v: FormDataEntryValue | null): string {
  return String(v ?? "").replace(/\r\n?/g, "\n").trim();
}

/**
 * 실습 서류 댓글 — 쓰기(intent add) · 내 댓글 고치기(edit) · 지우기(delete). DB 044 practicum_doc_comments.
 * 그 회원의 실습 수강인지 · 서류 줄이 있는지 · 내 댓글인지는 DB 함수가 SQL 안에서 다시 본다.
 */
export async function practiceDocComment(formData: FormData): Promise<PracticeUploadResult> {
  if (!isDbConfigured()) return fail(NOT_NOW);
  const intent = String(formData.get("intent") ?? "");
  const classId = Number(formData.get("classId"));
  if (!Number.isSafeInteger(classId) || classId <= 0) return fail("과목을 찾을 수 없어요. 창을 닫고 다시 열어 주세요.");
  const doc = practiceDocById(String(formData.get("doc") ?? ""));
  if (!doc) return fail("서류 종류를 찾을 수 없어요. 창을 닫고 다시 열어 주세요.");
  const content = cleanText(formData.get("content"));
  if (intent !== "delete") {
    if (!content) return fail("댓글을 써 주세요.");
    if (content.length > PRACTICE_COMMENT_MAX) return fail(`댓글은 ${PRACTICE_COMMENT_MAX.toLocaleString()}자 이내로 써 주세요.`);
  }
  const commentId = Number(formData.get("commentId"));
  if (intent !== "add" && ((intent !== "edit" && intent !== "delete") || !Number.isSafeInteger(commentId) || commentId <= 0)) {
    return fail("잘못된 요청이에요. 창을 새로 고쳐 주세요.");
  }

  let memberId: number;
  try {
    const member = await getCurrentMember();
    if (!member) return fail("로그인이 끝났어요. 다시 로그인한 뒤 써 주세요.", true);
    memberId = member.memberId;
  } catch (err) {
    console.error("실습 서류 댓글 — 로그인 상태 확인 실패", errorSummary(err));
    return fail(NOT_NOW);
  }

  try {
    if (intent === "add") {
      const r = await addMyDocComment(memberId, classId, doc.dbName, content);
      if (r === "not-found") return fail("이 과목의 실습 수강 기록을 찾을 수 없어요.");
      if (r === "no-doc") return fail("서류 파일을 낸 뒤에 댓글을 남길 수 있어요.");
    } else {
      const r = await changeMyDocComment(memberId, commentId, intent === "delete" ? null : content);
      if (r === "not-found") return fail("내가 쓴 댓글만 고치거나 지울 수 있어요. 창을 새로 고쳐 주세요.");
    }
  } catch (err) {
    console.error("실습 서류 댓글 저장 실패", errorSummary(err));
    return fail(NOT_NOW);
  }
  revalidatePath(`/popup/practice-documents/${classId}`, "layout");
  revalidatePath("/practice-support/documents");
  return { ok: true, message: intent === "add" ? "댓글을 남겼어요." : intent === "edit" ? "댓글을 고쳤어요." : "댓글을 지웠어요." };
}
