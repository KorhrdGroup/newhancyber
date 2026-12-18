"use server";

import { headers } from "next/headers";
import { deleteDiscussionPost, readLearnerAssessment, saveExamDraft, submitAssignmentFile, submitExam, startExam, submitWriting } from "@/lib/db/assessments";
import { addDiscussionComment, changeDiscussionComment, COMMENT_MAX } from "@/lib/db/discussions";
import { extractText } from "@/lib/docText";
import { trustedIp } from "@/lib/ip";
import { checkUpload } from "@/lib/uploadFile";
import { isDbConfigured } from "@/lib/db/client";
import { getCurrentMember } from "@/lib/memberAuth";
import { checkPcGate, PC_GATE_MESSAGE } from "@/lib/pcGate";
import { roomBlockedFor } from "@/lib/roomGate";

/**
 * 시험 · 과제 참여 서버 액션 (src/lib/db/assessments.ts). 회원 번호는 로그인 쿠키에서만,
 * 그 회원의 「수강 중」 수강 · 기간 안 · 그 차수의 평가인지는 SQL 이 잠근 뒤 다시 본다.
 */

export interface ParticipationResult {
  ok: boolean;
  message: string;
  needLogin?: boolean;
}

const WRITING_MAX = 20000;
/** 토론 글 제목 (DB 049 submissions.title NVARCHAR(200)) */
const TITLE_MAX = 200;

/** DB INT 끝 — 넘는 번호는 찾을 수 없음으로 (mssql 이 범위 밖 값을 오류로 던짐) */
const INT_MAX = 2147483647;
const ids = (classId: unknown, assessmentId: unknown) => {
  const c = Number(classId);
  const a = Number(assessmentId);
  return Number.isSafeInteger(c) && c > 0 && c <= INT_MAX && Number.isSafeInteger(a) && a > 0 && a <= INT_MAX ? { c, a } : null;
};

function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

const NOT_ALLOWED = "지금은 참여할 수 없어요. 수강 중인 과목인지, 참여 기간인지 확인해 주세요.";

/**
 * 강의실 들어가기와 같은 확인 (src/lib/roomGate.ts — 실습 사전 서류 · 반 배정 · 수강 대기 · 수강 기간). 막히면 옛 문구.
 * 추가 시험(DB 042)은 학기 수강 기간 대신 부여된 응시 기간을 쓴다 (그 기간은 SQL 이 본다). 답 저장 · 답안 제출은 막지 않는다(PC 확인과 같음).
 */
async function roomGate(memberId: number, classId: number, assessmentId: number): Promise<string | null> {
  const la = await readLearnerAssessment(memberId, classId, assessmentId);
  return roomBlockedFor(memberId, classId, "study", { skipPeriod: la?.isRetest ?? false });
}

/** 시험 시작 — 「응시 중」을 만든다. 시작하면 시험지 화면으로 넘어간다 */
export async function startExamAction(classId: number, assessmentId: number): Promise<ParticipationResult> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 시험을 볼 수 없어요." };
  const k = ids(classId, assessmentId);
  if (!k) return { ok: false, message: "시험을 찾을 수 없어요." };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인한 뒤 시험을 볼 수 있어요." };
    const gate = await checkPcGate(member.memberId);
    if (gate !== "ok") return { ok: false, message: PC_GATE_MESSAGE[gate] };
    const roomBlocked = await roomGate(member.memberId, k.c, k.a);
    if (roomBlocked) return { ok: false, message: roomBlocked };
    const r = await startExam(member.memberId, k.c, k.a, trustedIp(await headers()));
    if (r === "ok") return { ok: true, message: "" };
    if (r === "survey") return { ok: false, message: "기말고사는 강의 평가를 마친 뒤에 볼 수 있어요. 강의실의 「강의 평가」를 먼저 해 주세요." };
    return { ok: false, message: r === "done" ? "이미 답안을 제출한 시험이에요." : NOT_ALLOWED };
  } catch (err) {
    console.error("시험 시작 실패", errorSummary(err));
    return { ok: false, message: "시험을 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}

const cleanAnswers = (answers: unknown): Record<string, string> => {
  const clean: Record<string, string> = {};
  if (answers && typeof answers === "object") {
    for (const [q, v] of Object.entries(answers).slice(0, 500)) if (/^\d{1,9}$/.test(q) && typeof v === "string") clean[q] = v.slice(0, 4000);
  }
  return clean;
};

/**
 * 응시 중 답 저장 — 고를 때마다(조금 모아서) 부른다. 다시 들어오면 이 답으로 이어서 풀고, 시간이 지나면 이 답으로 채점된다.
 * 실패해도 시험은 계속 볼 수 있게 짧은 결과만 돌려준다.
 */
export async function saveExamDraftAction(
  classId: number,
  assessmentId: number,
  answers: Record<string, string>,
): Promise<{ ok: boolean; late?: boolean; closed?: boolean; submitted?: boolean; needLogin?: boolean }> {
  if (!isDbConfigured()) return { ok: false };
  const k = ids(classId, assessmentId);
  if (!k) return { ok: false };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true };
    const r = await saveExamDraft(member.memberId, k.c, k.a, cleanAnswers(answers));
    return { ok: r === "ok", late: r === "late", closed: r === "notAllowed", submitted: r === "notStarted" };
  } catch (err) {
    console.error("답 저장 실패", errorSummary(err));
    return { ok: false };
  }
}

/**
 * 답안 제출 — answers: { question_id: 답 } (객관식은 보기 번호 1부터).
 * PC 확인(checkPcGate)은 시작 · 시험지 화면에서만 — 응시 도중 같은 IP 판정이 바뀌어도 답안을 잃지 않게 제출은 막지 않는다.
 */
export async function submitExamAction(classId: number, assessmentId: number, answers: Record<string, string>): Promise<ParticipationResult> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 답안을 낼 수 없어요." };
  const k = ids(classId, assessmentId);
  if (!k) return { ok: false, message: "시험을 찾을 수 없어요." };
  const clean = cleanAnswers(answers);
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인한 뒤 답안을 낼 수 있어요." };
    const r = await submitExam(member.memberId, k.c, k.a, clean, false, trustedIp(await headers()));
    if (!r.ok) {
      return { ok: false, message: r.reason === "notStarted" ? "시험을 시작하지 않았거나 이미 제출했어요. 창을 닫고 다시 열어 주세요." : NOT_ALLOWED };
    }
    const late = r.late ? "시험 시간(또는 참여 기간)이 지나 그때까지 저장된 답으로 제출했어요. " : "";
    return {
      ok: true,
      message: r.graded
        ? `${late || "답안을 제출했어요. "}점수는 ${r.score ?? 0}점 / ${r.maxScore}점이에요.`
        : `${late || "답안을 제출했어요. "}교강사가 채점할 문항이 있어, 채점이 끝나면 점수가 나와요.`,
    };
  } catch (err) {
    console.error("답안 제출 실패", errorSummary(err));
    return { ok: false, message: "답안을 내지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}

/** 토론 · 학습심화활동 글 제출 (채점 전 · 기간 안이면 고쳐 낸다) — 과제는 파일로(submitAssignmentFileAction) */
export async function submitWritingAction(classId: number, assessmentId: number, content: string, title?: string): Promise<ParticipationResult> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 제출할 수 없어요." };
  const k = ids(classId, assessmentId);
  if (!k) return { ok: false, message: "과제를 찾을 수 없어요." };
  // 토론 · 학습심화활동 글은 제목 + 내용 (옛 disRsIn.asp · schDisRsIn.asp user_tit — DB 049). 과제는 제목 없음(undefined)
  const head = title === undefined ? null : typeof title === "string" ? title.replace(/\s+/g, " ").trim() : "";
  if (head !== null && !head) return { ok: false, message: "제목을 적어 주세요." };
  if (head !== null && head.length > TITLE_MAX) return { ok: false, message: `제목은 ${TITLE_MAX}자까지 적을 수 있어요.` };
  const body = typeof content === "string" ? content.replace(/\r\n?/g, "\n").trim() : "";
  if (!body) return { ok: false, message: "내용을 적어 주세요." };
  if (body.length > WRITING_MAX) return { ok: false, message: `내용은 ${WRITING_MAX.toLocaleString("ko-KR")}자까지 적을 수 있어요.` };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인한 뒤 제출할 수 있어요." };
    const gate = await checkPcGate(member.memberId);
    if (gate !== "ok") return { ok: false, message: PC_GATE_MESSAGE[gate] };
    const roomBlocked = await roomGate(member.memberId, k.c, k.a);
    if (roomBlocked) return { ok: false, message: roomBlocked };
    const r = await submitWriting(member.memberId, k.c, k.a, body, head, trustedIp(await headers()));
    if (r === "ok") return { ok: true, message: "제출했어요. 기간 안에는 고쳐서 다시 낼 수 있어요." };
    if (r === "noTitle") return { ok: false, message: "제목을 적어 주세요. (창을 새로 고친 뒤 다시 내 주세요)" };
    return { ok: false, message: r === "graded" ? "이미 채점이 끝나 고칠 수 없어요." : NOT_ALLOWED };
  } catch (err) {
    console.error("과제 제출 실패", errorSummary(err));
    return { ok: false, message: "제출하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}

/** 과제 파일 — 옛 사이트처럼 한글 · 워드 · 텍스트 파일 하나 (화면은 4MB — Vercel 서버 액션 한도, 옛 사이트 10MB) */
const ASSIGNMENT_FILE_EXTS = ["hwp", "doc", "docx", "txt"] as const;
const ASSIGNMENT_FILE_MAX = 4 * 1024 * 1024;

/** 과제 파일 제출 (채점 전 · 기간 안이면 다시 내서 바꿔 끼운다) — 파일 안 글을 읽어 모사 검사에 쓴다 */
export async function submitAssignmentFileAction(formData: FormData): Promise<ParticipationResult> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 제출할 수 없어요." };
  const k = ids(formData.get("classId"), formData.get("assessmentId"));
  if (!k) return { ok: false, message: "과제를 찾을 수 없어요." };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "제출할 파일을 골라 주세요." };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인한 뒤 제출할 수 있어요." };
    const gate = await checkPcGate(member.memberId);
    if (gate !== "ok") return { ok: false, message: PC_GATE_MESSAGE[gate] };
    const roomBlocked = await roomGate(member.memberId, k.c, k.a);
    if (roomBlocked) return { ok: false, message: roomBlocked };
    const checked = await checkUpload(file, { allowed: ASSIGNMENT_FILE_EXTS, max: ASSIGNMENT_FILE_MAX, fallbackName: "과제" });
    if (!checked.ok)
      return {
        ok: false,
        message: checked.message === "올릴 수 없는 파일 형식이에요." ? "과제는 한글(.hwp) · 워드(.doc, .docx) · 텍스트(.txt) 파일만 낼 수 있어요." : checked.message,
      };
    // 파일 안 글 읽기는 무거우니, 지금 낼 수 있는 과제인지 먼저 본다 (최종 확인은 저장 트랜잭션의 GUARD)
    const pre = await readLearnerAssessment(member.memberId, k.c, k.a);
    if (!pre || pre.kind !== "과제" || pre.phase !== "open" || pre.enrollmentStatus !== "수강 중") return { ok: false, message: NOT_ALLOWED };
    if (pre.submissionStatus === "채점 완료") return { ok: false, message: "이미 채점이 끝나 바꿀 수 없어요." };
    const ext = checked.file.fileName.split(".").pop()?.toLowerCase() ?? "";
    const text = extractText(ext, checked.file.data);
    const ip = trustedIp(await headers());
    const r = await submitAssignmentFile(member.memberId, k.c, k.a, checked.file, text, ip);
    if (r === "ok")
      return {
        ok: true,
        message: text
          ? "제출했어요. 기간 안에는 다시 내서 바꿀 수 있어요."
          : "제출했어요. 다만 파일 안의 글을 읽지 못해 모사 검사에서 빠질 수 있어요(한글 hwp · 워드 docx 권장). 기간 안에는 다시 낼 수 있어요.",
      };
    return { ok: false, message: r === "graded" ? "이미 채점이 끝나 바꿀 수 없어요." : NOT_ALLOWED };
  } catch (err) {
    console.error("과제 파일 제출 실패", errorSummary(err));
    return { ok: false, message: "제출하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}

// ── 토론 게시판 (옛 disRsDel · commIn · commEdit · commDel — DB 049) ──

/** 토론 — 내 글 지우기 (채점 전 · 기간 안, 댓글도 함께) */
export async function deleteDiscussionAction(classId: number, assessmentId: number): Promise<ParticipationResult> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 지울 수 없어요." };
  const k = ids(classId, assessmentId);
  if (!k) return { ok: false, message: "토론을 찾을 수 없어요." };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인한 뒤 지울 수 있어요." };
    const gate = await checkPcGate(member.memberId);
    if (gate !== "ok") return { ok: false, message: PC_GATE_MESSAGE[gate] };
    const roomBlocked = await roomGate(member.memberId, k.c, k.a);
    if (roomBlocked) return { ok: false, message: roomBlocked };
    const r = await deleteDiscussionPost(member.memberId, k.c, k.a);
    if (r === "ok") return { ok: true, message: "글을 지웠어요." };
    if (r === "graded") return { ok: false, message: "이미 채점이 끝나 지울 수 없어요." };
    if (r === "appealed") return { ok: false, message: "이의신청한 글이라 지울 수 없어요." };
    if (r === "commented") return { ok: false, message: "다른 학습자의 댓글이 달린 글은 지울 수 없어요. 내용을 고쳐서 다시 낼 수는 있어요." };
    if (r === "none") return { ok: false, message: "지울 글이 없어요." };
    return { ok: false, message: NOT_ALLOWED };
  } catch (err) {
    console.error("토론 글 삭제 실패", errorSummary(err));
    return { ok: false, message: "지우지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}

const commentText = (content: unknown) => (typeof content === "string" ? content.replace(/\r\n?/g, "\n").trim() : "");
const COMMENT_NOT_ALLOWED = "지금은 댓글을 쓸 수 없어요. 수강 중인 과목인지 확인해 주세요.";

/** 토론 댓글 — 달기(commentId 없음) · 고치기(content 있음) · 지우기(content null) */
export async function discussionCommentAction(
  classId: number,
  assessmentId: number,
  target: { submissionId: number } | { commentId: number },
  content: string | null,
): Promise<ParticipationResult> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 댓글을 쓸 수 없어요." };
  const k = ids(classId, assessmentId);
  // 화면을 거치지 않고 이상한 모양을 보내도 오류 화면 대신 안내로
  const t = typeof target === "object" && target !== null ? (target as Record<string, unknown>) : {};
  const isAdd = "submissionId" in t;
  const targetId = Number(isAdd ? t.submissionId : t.commentId);
  if (!k || !Number.isSafeInteger(targetId) || targetId <= 0 || targetId > INT_MAX) return { ok: false, message: "글을 찾을 수 없어요." };
  if (content !== null && typeof content !== "string") return { ok: false, message: "댓글을 적어 주세요." };
  const body = content === null ? null : commentText(content);
  if (body !== null && !body) return { ok: false, message: "댓글을 적어 주세요." };
  if (body !== null && body.length > COMMENT_MAX) return { ok: false, message: `댓글은 ${COMMENT_MAX.toLocaleString("ko-KR")}자까지 적을 수 있어요.` };
  if (isAdd && body === null) return { ok: false, message: "댓글을 적어 주세요." };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인한 뒤 댓글을 쓸 수 있어요." };
    const gate = await checkPcGate(member.memberId);
    if (gate !== "ok") return { ok: false, message: PC_GATE_MESSAGE[gate] };
    const roomBlocked = await roomGate(member.memberId, k.c, k.a);
    if (roomBlocked) return { ok: false, message: roomBlocked };
    const r = isAdd
        ? await addDiscussionComment(member.memberId, k.c, k.a, targetId, body as string)
        : await changeDiscussionComment(member.memberId, k.c, k.a, targetId, body);
    if (r === "ok") return { ok: true, message: isAdd ? "댓글을 달았어요." : body === null ? "댓글을 지웠어요." : "댓글을 고쳤어요." };
    if (r === "notFound") return { ok: false, message: isAdd ? "글이 지워졌어요. 목록을 다시 열어 주세요." : "댓글을 찾을 수 없어요." };
    return { ok: false, message: COMMENT_NOT_ALLOWED };
  } catch (err) {
    console.error("토론 댓글 실패", errorSummary(err));
    return { ok: false, message: "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}
