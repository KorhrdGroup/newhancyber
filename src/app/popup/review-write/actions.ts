"use server";

import { createCourseReview } from "@/lib/db/reviews";
import { getCurrentMember } from "@/lib/memberAuth";
import { REVIEW_BODY_MAX, REVIEW_BODY_MIN, REVIEW_TITLE_MAX, starLine } from "@/lib/reviewRules";

export interface ReviewActionResult {
  ok: boolean;
  message: string;
  needLogin?: boolean;
  /** 고쳐야 할 칸 */
  field?: "stars" | "title" | "body";
  /** 올린(또는 이미 쓴) 후기 번호 */
  postId?: number;
}

/** 글자 칸 — 앞뒤 공백을 빼고, 줄바꿈 · 탭 말고 보이지 않는 제어 문자는 뺀다 */
const clean = (v: FormDataEntryValue | null) =>
  (typeof v === "string" ? v : "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();

/** 나의 강의실 「종료된 과목」에서 쓰는 수강 후기 — 그 회원의 종료된 수강인지는 DB 쪽에서 다시 확인한다 */
export async function writeReview(formData: FormData): Promise<ReviewActionResult> {
  const member = await getCurrentMember();
  if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };

  const classId = Number(formData.get("classId"));
  const stars = Number(formData.get("stars"));
  const title = clean(formData.get("title")).replace(/\s+/g, " ");
  const body = clean(formData.get("body"));
  if (!Number.isInteger(classId) || classId <= 0) return { ok: false, message: "후기를 쓸 과목을 찾지 못했어요." };
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { ok: false, field: "stars", message: "별점을 골라 주세요." };
  if (!title) return { ok: false, field: "title", message: "제목을 적어 주세요." };
  if (title.length > REVIEW_TITLE_MAX) return { ok: false, field: "title", message: `제목은 ${REVIEW_TITLE_MAX}자까지 적을 수 있어요.` };
  if (body.length < REVIEW_BODY_MIN) return { ok: false, field: "body", message: `후기는 ${REVIEW_BODY_MIN}자 이상 적어 주세요.` };
  if (body.length > REVIEW_BODY_MAX) return { ok: false, field: "body", message: `후기는 ${REVIEW_BODY_MAX}자까지 적을 수 있어요.` };

  try {
    const r = await createCourseReview(member.memberId, classId, title, `${starLine(stars)}\n\n${body}`);
    if (r.result === "notMine") return { ok: false, message: "수강을 마친 과목에만 후기를 쓸 수 있어요." };
    if (r.result === "already") return { ok: false, postId: r.postId, message: "이 과목에는 이미 후기를 썼어요." };
    return { ok: true, postId: r.postId, message: "후기를 올렸어요. 수강신청 › 수강후기에서 볼 수 있어요." };
  } catch (err) {
    console.error("수강 후기 쓰기 실패", (err as { code?: string; number?: number })?.number ?? "");
    return { ok: false, message: "지금은 후기를 올릴 수 없어요. 잠시 뒤 다시 시도해 주세요." };
  }
}
