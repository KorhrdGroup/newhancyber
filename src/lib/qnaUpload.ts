import "server-only";
import { QNA_FILE_EXTS, QNA_FILE_MAX } from "@/lib/qnaRules";
import { checkUpload, type CheckedFile } from "@/lib/uploadFile";

/**
 * 1:1 문의 · 학습 Q&A 질문 첨부 — 한 개, 4MB (Vercel 서버 액션 한도 안), 관리자 게시판 첨부와 같은 형식(파워포인트 빼고).
 * 옛 usr_board_in.asp · ajaxQnaIn.asp 에 파일 칸이 있었다 (DB 052).
 */

/** 폼의 「file」 칸 — 없으면 null, 문제가 있으면 { message } */
export async function readQnaUpload(formData: FormData): Promise<CheckedFile | null | { message: string }> {
  // 빈 파일 칸은 Next 가 File { name: "undefined", size: 0 } 로 넘긴다 — 이름이 있는 0바이트 파일만 「빈 파일」로 알린다
  const all = formData.getAll("file").filter((f): f is File => f instanceof File);
  if (all.some((f) => f.size === 0 && f.name !== "" && f.name !== "undefined")) return { message: "빈 파일은 올릴 수 없어요." };
  const files = all.filter((f) => f.size > 0);
  if (files.length === 0) return null;
  if (files.length > 1) return { message: "첨부는 한 개만 올릴 수 있어요." };
  const r = await checkUpload(files[0], { allowed: QNA_FILE_EXTS, max: QNA_FILE_MAX, fallbackName: "첨부파일" });
  return r.ok ? r.file : { message: r.message };
}
