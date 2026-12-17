"use server";

import { isDbConfigured } from "@/lib/db/client";
import { createMyQna } from "@/lib/db/studyQna";
import { updateMyQuestion } from "@/lib/db/myQuestions";
import { getCurrentMember } from "@/lib/memberAuth";
import { errorSummary } from "@/lib/publicBoards";
import { QNA_CONTENT_MAX, QNA_TITLE_MAX } from "@/lib/qnaRules";
import { readQnaUpload } from "@/lib/qnaUpload";

export interface QnaActionResult {
  ok: boolean;
  message: string;
  needLogin?: boolean;
  /** 고쳐야 할 칸 이름 */
  field?: "course" | "title" | "content" | "file";
}

/** 글자 칸 — 앞뒤 공백을 빼고, 줄바꿈 · 탭 말고 보이지 않는 제어 문자는 뺀다 (브라우저의 \r\n 은 \n 으로 — maxLength 와 같은 길이) */
const clean = (v: FormDataEntryValue | null) =>
  (typeof v === "string" ? v : "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();

const FAILED = "지금은 질문을 등록할 수 없어요. 잠시 뒤 다시 시도해 주세요.";

/** 고치기면 글 번호 (DB 064 — 답변 전 내 글만, 과목은 그대로) */
const editIdOf = (formData: FormData): number | null | "bad" => {
  const raw = formData.get("postId");
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 && n <= 2147483647 ? n : "bad";
};

/** 학습 Q&A 질문 넣기(postId 가 있으면 고치기) — 로그인한 회원 · 내 「수강 중」 차수만 (DB 쪽이 한 번 더 확인한다) */
export async function askQna(formData: FormData): Promise<QnaActionResult> {
  const editId = editIdOf(formData);
  if (editId === "bad") return { ok: false, message: "잘못된 요청이에요. 목록에서 다시 골라 주세요." };
  const classId = Number(formData.get("course"));
  if (editId === null && (!Number.isSafeInteger(classId) || classId <= 0 || classId > 2147483647)) return { ok: false, field: "course", message: "과목을 골라 주세요." };
  const title = clean(formData.get("title")).replace(/\s+/g, " ");
  if (!title) return { ok: false, field: "title", message: "제목을 적어 주세요." };
  if (title.length > QNA_TITLE_MAX) return { ok: false, field: "title", message: `제목은 ${QNA_TITLE_MAX}자까지 적을 수 있어요.` };
  const content = clean(formData.get("content"));
  if (!content) return { ok: false, field: "content", message: "내용을 적어 주세요." };
  if (content.length > QNA_CONTENT_MAX) return { ok: false, field: "content", message: `내용은 ${QNA_CONTENT_MAX}자까지 적을 수 있어요.` };
  // 첨부 한 개 (옛 ajaxQnaIn.asp, DB 052)
  const file = await readQnaUpload(formData);
  if (file && "message" in file) return { ok: false, field: "file", message: file.message };
  if (!isDbConfigured()) return { ok: false, message: FAILED };

  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 풀렸어요. 다시 로그인해 주세요." };
    if (editId !== null) {
      const r = await updateMyQuestion(member.memberId, "study_qna", editId, { title, content, file, removeFile: formData.get("removeFile") === "1" });
      if (r === "answered") return { ok: false, message: "그사이 답변이 달려 고칠 수 없어요. 새 글로 남겨 주세요." };
      if (r === "notFound") return { ok: false, message: "고칠 글을 찾지 못했어요. 목록에서 다시 골라 주세요." };
      return { ok: true, message: "고쳤어요." };
    }
    const r = await createMyQna(member.memberId, classId, title, content, file);
    if (r === "notMine") return { ok: false, field: "course", message: "질문할 수 있는 과목이 아니에요. 수강 중인 과목만 고를 수 있어요." };
    return { ok: true, message: "질문을 등록했어요." };
  } catch (err) {
    console.error("학습 Q&A 저장 실패", errorSummary(err));
    return { ok: false, message: FAILED };
  }
}
