import "server-only";
import type { CheckedFile } from "@/lib/uploadFile";
import { getPool, sql } from "./client";

type Tx = InstanceType<typeof sql.Transaction>;

/**
 * 1:1 문의(qna) · 학습 Q&A(study_qna) 의 파일 (DB 052 — 옛 usr_board_in.asp · ajaxQnaIn.asp 질문 첨부, 답글 첨부).
 * - 질문 첨부: kind 「첨부」 1개 (학습자가 쓸 때 올림)
 * - 답변 첨부: kind 「답변」 1개 (관리자 · 교강사가 답할 때 올림) · 이어진 답변(DB 064)마다 kind 「답글」 1개
 * 받기는 그 글을 쓴 회원만 — 다른 회원 글의 파일 번호를 넣어도 받지 못한다.
 */

/** 목록 쿼리에 붙이는 OUTER APPLY — p = board_posts. 질문 첨부 qf · 답변 첨부 af (각각 가장 최근 하나) */
export const QNA_FILE_APPLY = `
  OUTER APPLY (SELECT TOP 1 f.file_id, f.file_name FROM dbo.board_post_files f
               WHERE f.post_id = p.post_id AND f.is_deleted = 0 AND f.kind = N'첨부' ORDER BY f.file_id DESC) qf
  OUTER APPLY (SELECT TOP 1 f.file_id, f.file_name FROM dbo.board_post_files f
               WHERE f.post_id = p.post_id AND f.is_deleted = 0 AND f.kind = N'답변' ORDER BY f.file_id DESC) af`;
/** 위 APPLY 의 칸 — 답변 첨부는 답변이 있을 때만 */
export const QNA_FILE_COLUMNS = `qf.file_id AS fileId, qf.file_name AS fileName,
  CASE WHEN NULLIF(LTRIM(RTRIM(p.answer_content)), N'') IS NULL THEN NULL ELSE af.file_id END AS answerFileId,
  CASE WHEN NULLIF(LTRIM(RTRIM(p.answer_content)), N'') IS NULL THEN NULL ELSE af.file_name END AS answerFileName`;

/**
 * 같은 회원의 질문 넣기를 한 줄로 세운다 (두 번 누름 · 새로 고침). 표 범위를 잠그지 않고 회원 단위 잠금만 —
 * 4MB 파일을 보내는 동안 다른 회원의 질문 · 관리자 답변 저장이 기다리지 않게. 트랜잭션이 끝나면 풀린다.
 */
export async function lockMemberQuestion(tx: Tx, memberId: number): Promise<void> {
  await new sql.Request(tx).input("lockRes", sql.NVarChar(64), `qna-question-${memberId}`).query(`
    DECLARE @rc INT;
    EXEC @rc = sp_getapplock @Resource = @lockRes, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 15000;
    IF @rc < 0 THROW 50001, N'question lock timeout', 1;`);
}

/**
 * 방금(같은 내용으로) 넣은 글에 첨부만 붙여야 하는지 — 처음엔 파일 없이 보내고 곧바로 파일을 붙여 다시 보낸 경우.
 * 그 글에 질문 첨부가 없으면 이번 파일을 붙이고, 이미 있으면(두 번 누름) 그대로 둔다.
 */
export async function attachIfMissing(tx: Tx, postId: number, file: CheckedFile | null): Promise<void> {
  if (!file) return;
  const has = await new sql.Request(tx).input("chkPost", sql.Int, postId).query(`
    SELECT 1 AS ok FROM dbo.board_post_files WHERE post_id = @chkPost AND kind = N'첨부' AND is_deleted = 0`);
  if (has.recordset.length === 0) await insertQuestionFile(new sql.Request(tx), postId, file);
}

/** 질문 첨부 넣기 — 질문을 넣은 같은 트랜잭션 안에서 (tx 의 Request 를 넘긴다) */
export async function insertQuestionFile(req: InstanceType<typeof sql.Request>, postId: number, file: CheckedFile): Promise<void> {
  await req
    .input("fpost", sql.Int, postId)
    .input("fname", sql.NVarChar(200), file.fileName)
    .input("ftype", sql.NVarChar(100), file.contentType)
    .input("fsize", sql.Int, file.data.length)
    .input("fdata", sql.VarBinary(sql.MAX), file.data).query(`
      INSERT INTO dbo.board_post_files (post_id, file_name, content_type, file_size, data, kind)
      VALUES (@fpost, @fname, @ftype, @fsize, @fdata, N'첨부')`);
}

/** 받기 — 이 회원이 쓴 1:1 문의 · 학습 Q&A 의 질문 첨부 · 답변 첨부(답변이 있을 때)만 */
export async function readMyQnaFile(memberId: number, fileId: number): Promise<{ fileName: string; data: Buffer } | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("fid", sql.Int, fileId).query<{ fileName: string; data: Buffer }>(`
    SELECT f.file_name AS fileName, f.data
    FROM dbo.board_post_files f JOIN dbo.board_posts p ON p.post_id = f.post_id
    WHERE f.file_id = @fid AND f.is_deleted = 0
      AND p.board_code IN (N'qna', N'study_qna') AND p.is_deleted = 0 AND p.author_type = N'member' AND p.author_id = @m
      AND (f.kind = N'첨부' OR (f.kind IN (N'답변', N'답글') AND NULLIF(LTRIM(RTRIM(p.answer_content)), N'') IS NOT NULL))`);
  return r.recordset[0] ?? null;
}
