import "server-only";
import type { CheckedFile } from "@/lib/uploadFile";
import { getPool, sql } from "./client";
import { insertQuestionFile } from "./qnaFiles";

/**
 * 내 1:1 문의(qna) · 학습 Q&A(study_qna) — 고치기 · 지우기 · 이어진 답변 (DB 064).
 * 옛 user/board/usr_board_edit_run.asp · usr_board_del_run.asp · stdMng/ajaxQnaEdit.asp · ajaxQnaDel.asp 처럼 답변 전 자기 글만.
 * 이어진 답변(board_replies)은 관리자 · 교강사가 첫 답변 뒤에 더 단 글 — reply_id 순으로 보인다.
 */

export type MyQuestionBoard = "qna" | "study_qna";

export interface MyQuestion {
  postId: number;
  title: string;
  content: string;
  fileId: number | null;
  fileName: string | null;
}

const MINE = `p.post_id = @id AND p.board_code = @code AND p.is_deleted = 0 AND p.author_type = N'member' AND p.author_id = @m`;

/** 고치기 화면에 채울 내 질문 — 답변이 달렸거나 내 글이 아니면 null */
export async function readMyQuestion(memberId: number, board: MyQuestionBoard, postId: number): Promise<MyQuestion | null> {
  const pool = await getPool();
  const r = await pool.request().input("id", sql.Int, postId).input("code", sql.NVarChar(20), board).input("m", sql.Int, memberId).query<MyQuestion>(`
    SELECT p.post_id AS postId, p.title, ISNULL(p.content, N'') AS content, f.file_id AS fileId, f.file_name AS fileName
    FROM dbo.board_posts p
    OUTER APPLY (SELECT TOP 1 x.file_id, x.file_name FROM dbo.board_post_files x
                 WHERE x.post_id = p.post_id AND x.is_deleted = 0 AND x.kind = N'첨부' ORDER BY x.file_id DESC) f
    WHERE ${MINE} AND p.answer_content IS NULL`);
  return r.recordset[0] ?? null;
}

export type MyQuestionResult = "ok" | "answered" | "notFound";

type Tx = InstanceType<typeof sql.Transaction>;

/** 글 줄을 잠그고 내 글 · 답변 전인지 — 관리자 · 교강사의 답변 저장도 같은 줄을 잠근다 */
async function lockMine(tx: Tx, memberId: number, board: MyQuestionBoard, postId: number): Promise<MyQuestionResult> {
  const r = await new sql.Request(tx).input("id", sql.Int, postId).input("code", sql.NVarChar(20), board).input("m", sql.Int, memberId).query<{ answered: boolean }>(`
    SELECT CAST(CASE WHEN p.answer_content IS NULL THEN 0 ELSE 1 END AS BIT) AS answered FROM dbo.board_posts p WITH (UPDLOCK, HOLDLOCK) WHERE ${MINE}`);
  if (!r.recordset[0]) return "notFound";
  return r.recordset[0].answered ? "answered" : "ok";
}

async function run(work: (tx: Tx) => Promise<MyQuestionResult>): Promise<MyQuestionResult> {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const r = await work(tx);
    await tx.commit();
    return r;
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  }
}

/** 고치기 — 새 파일을 고르면 앞 파일을 바꾸고, removeFile 이면 뺀다. 학습 Q&A 의 과목은 바꾸지 않는다 */
export async function updateMyQuestion(
  memberId: number,
  board: MyQuestionBoard,
  postId: number,
  v: { title: string; content: string; file: CheckedFile | null; removeFile: boolean },
): Promise<MyQuestionResult> {
  return run(async (tx) => {
    const ok = await lockMine(tx, memberId, board, postId);
    if (ok !== "ok") return ok;
    await new sql.Request(tx).input("id", sql.Int, postId).input("m", sql.Int, memberId).input("title", sql.NVarChar(200), v.title).input("content", sql.NVarChar(sql.MAX), v.content).query(`
      UPDATE dbo.board_posts SET title = @title, content = @content, updated_at = SYSUTCDATETIME(), updated_by_type = N'member', updated_by_id = @m WHERE post_id = @id`);
    if (v.file || v.removeFile)
      await new sql.Request(tx).input("id", sql.Int, postId).query(`UPDATE dbo.board_post_files SET is_deleted = 1 WHERE post_id = @id AND kind = N'첨부' AND is_deleted = 0`);
    if (v.file) await insertQuestionFile(new sql.Request(tx), postId, v.file);
    return "ok";
  });
}

/** 지우기 — 숨긴다 */
export async function deleteMyQuestion(memberId: number, board: MyQuestionBoard, postId: number): Promise<MyQuestionResult> {
  return run(async (tx) => {
    const ok = await lockMine(tx, memberId, board, postId);
    if (ok !== "ok") return ok;
    await new sql.Request(tx).input("id", sql.Int, postId).input("m", sql.Int, memberId).query(`
      UPDATE dbo.board_posts SET is_deleted = 1, updated_at = SYSUTCDATETIME(), updated_by_type = N'member', updated_by_id = @m WHERE post_id = @id`);
    return "ok";
  });
}

export interface MyReply {
  postId: number;
  replyId: number;
  title: string;
  content: string;
  createdAt: Date;
  /** 「OOO 교강사」 · 「운영팀」 */
  by: string;
  fileId: number | null;
  fileName: string | null;
}

/** 내 질문들에 이어진 답변 — 글 번호로 묶어서 */
export async function listMyReplies(memberId: number, board: MyQuestionBoard): Promise<Map<number, MyReply[]>> {
  const pool = await getPool();
  const r = await pool.request().input("code", sql.NVarChar(20), board).input("m", sql.Int, memberId).query<MyReply>(`
    SELECT r.post_id AS postId, r.reply_id AS replyId, r.title, r.content, r.created_at AS createdAt,
      CASE WHEN r.author_type = N'teacher' THEN ISNULL((SELECT t.name + N' 교강사' FROM dbo.teachers t WHERE t.teacher_id = r.author_id), N'교강사') ELSE N'운영팀' END AS [by],
      f.file_id AS fileId, f.file_name AS fileName
    FROM dbo.board_replies r
    JOIN dbo.board_posts p ON p.post_id = r.post_id
    OUTER APPLY (SELECT TOP 1 x.file_id, x.file_name FROM dbo.board_post_files x WHERE x.reply_id = r.reply_id AND x.is_deleted = 0 ORDER BY x.file_id DESC) f
    WHERE p.board_code = @code AND p.is_deleted = 0 AND p.author_type = N'member' AND p.author_id = @m AND r.is_deleted = 0
    ORDER BY r.reply_id`);
  const map = new Map<number, MyReply[]>();
  for (const x of r.recordset) map.set(x.postId, [...(map.get(x.postId) ?? []), x]);
  return map;
}
