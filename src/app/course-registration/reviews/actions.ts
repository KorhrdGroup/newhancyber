"use server";

import type { ConfirmResult } from "@/components/my-page/a/ConfirmButton";
import { isDbConfigured } from "@/lib/db/client";
import { createCourseReview, deleteMyReview, updateMyReview } from "@/lib/db/reviews";
import { getCurrentMember } from "@/lib/memberAuth";
import { readQnaUpload } from "@/lib/qnaUpload";
import { REVIEW_BODY_MAX, REVIEW_BODY_MIN, REVIEW_TITLE_MAX } from "@/lib/reviewRules";

/**
 * 수강후기 목록 「후기 작성」 · 내 후기 「수정 · 삭제」 (옛 user/bbs/bbsIn · bbsEdit · bbsDel · bbsFileDel).
 * 첨부는 한 개 · 4MB (1:1 문의 · 학습 Q&A 질문 첨부와 같은 검사 — src/lib/qnaUpload.ts).
 * 본인 · 수강(수강 취소 빼고)인지는 DB 쪽에서 다시 확인한다.
 */
export interface ReviewBoardResult {
  ok: boolean;
  message: string;
  needLogin?: boolean;
  field?: "classId" | "stars" | "title" | "body" | "file";
  postId?: number;
}

const NOT_NOW = "지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요.";

const clean = (v: FormDataEntryValue | null) =>
  (typeof v === "string" ? v : "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();

const errorSummary = (err: unknown) => {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
};

/** 별점 · 제목 · 내용 검사 — 통과하면 값, 아니면 결과 */
function readFields(formData: FormData): { stars: number; title: string; body: string } | ReviewBoardResult {
  const stars = Number(formData.get("stars"));
  const title = clean(formData.get("title")).replace(/\s+/g, " ");
  const body = clean(formData.get("body"));
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { ok: false, field: "stars", message: "별점을 골라 주세요." };
  if (!title) return { ok: false, field: "title", message: "제목을 적어 주세요." };
  if (title.length > REVIEW_TITLE_MAX) return { ok: false, field: "title", message: `제목은 ${REVIEW_TITLE_MAX}자까지 적을 수 있어요.` };
  if (body.length < REVIEW_BODY_MIN) return { ok: false, field: "body", message: `후기는 ${REVIEW_BODY_MIN}자 이상 적어 주세요.` };
  if (body.length > REVIEW_BODY_MAX) return { ok: false, field: "body", message: `후기는 ${REVIEW_BODY_MAX}자까지 적을 수 있어요.` };
  return { stars, title, body };
}

const validId = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647;

/** 후기 쓰기 — FormData: classId, stars, title, body, file(선택) */
export async function writeBoardReview(formData: FormData): Promise<ReviewBoardResult> {
  if (!isDbConfigured()) return { ok: false, message: NOT_NOW };
  const classId = Number(formData.get("classId"));
  if (!validId(classId)) return { ok: false, field: "classId", message: "후기를 쓸 과목을 골라 주세요." };
  const fields = readFields(formData);
  if ("ok" in fields) return fields;
  const file = await readQnaUpload(formData);
  if (file && "message" in file) return { ok: false, field: "file", message: file.message };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await createCourseReview(member.memberId, classId, fields.title, fields.body, fields.stars, file);
    if (r.result === "notMine") return { ok: false, field: "classId", message: "수강한 과목에만 후기를 쓸 수 있어요." };
    if (r.result === "already") return { ok: false, field: "classId", postId: r.postId, message: "이 과목에는 이미 후기를 썼어요." };
    return { ok: true, postId: r.postId, message: "등록이 완료 되었습니다." };
  } catch (err) {
    console.error("수강 후기 쓰기 실패", errorSummary(err));
    return { ok: false, message: NOT_NOW };
  }
}

/** 후기 고치기 — FormData: postId, stars, title, body, file(선택), removeFile("1") */
export async function editBoardReview(formData: FormData): Promise<ReviewBoardResult> {
  const postId = Number(formData.get("postId"));
  if (!isDbConfigured() || !validId(postId)) return { ok: false, message: "후기를 찾을 수 없어요." };
  const fields = readFields(formData);
  if ("ok" in fields) return fields;
  const file = await readQnaUpload(formData);
  if (file && "message" in file) return { ok: false, field: "file", message: file.message };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await updateMyReview({
      memberId: member.memberId,
      postId,
      title: fields.title,
      content: fields.body,
      rating: fields.stars,
      file,
      removeFile: formData.get("removeFile") === "1",
    });
    return r === "ok" ? { ok: true, postId, message: "수정이 완료 되었습니다." } : { ok: false, message: "후기를 찾을 수 없어요." };
  } catch (err) {
    console.error("수강 후기 수정 실패", errorSummary(err));
    return { ok: false, message: NOT_NOW };
  }
}

/** 후기 지우기 (옛 bbsDel.asp) — 숨김 삭제 */
export async function deleteBoardReview(postId: number): Promise<ConfirmResult> {
  if (!isDbConfigured() || !validId(postId)) return { ok: false, message: "후기를 찾을 수 없어요." };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await deleteMyReview(member.memberId, postId);
    return r === "ok" ? { ok: true, message: "후기를 지웠어요." } : { ok: false, message: "후기를 찾을 수 없어요." };
  } catch (err) {
    console.error("수강 후기 삭제 실패", errorSummary(err));
    return { ok: false, message: NOT_NOW };
  }
}
