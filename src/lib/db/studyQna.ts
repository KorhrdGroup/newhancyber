import "server-only";
import type { CheckedFile } from "@/lib/uploadFile";
import { getPool, sql } from "./client";
import { attachIfMissing, insertQuestionFile, lockMemberQuestion, QNA_FILE_APPLY, QNA_FILE_COLUMNS } from "./qnaFiles";

/**
 * 학습 Q&A — dbo.board_posts board_code study_qna. 학습자가 수강 중인 차수(class_id)로 묻고,
 * 교강사 사이트 「학습 Q&A」(그 반 교강사) · 관리자 「학습 게시판 관리 › 학습 Q&A」가 답한다(answer_content · answered_by_* · answered_at).
 * 옛 사이트 /stdMng/stdQuestionList 처럼 학습자는 자기 질문만 본다. 질문 첨부 · 답변 제목 · 답변 첨부는 DB 052(src/lib/db/qnaFiles.ts).
 * 안내판 9장 11/16 ⑤ — class_id 필수 · author_type member, 내용은 글자(text) 그대로. 11/23 ③ — 답변자 teacher = 교강사, admin = 운영팀.
 */

/** 한 회원의 질문을 한 번에 이만큼까지 (최근 글부터) */
export const QNA_LIST_MAX = 100;
/** 같은 회원이 같은 차수 · 제목 · 내용을 이 시간(초) 안에 또 보내면 한 번만 넣는다 (두 번 누름 · 새로 고침) */
const QNA_REPEAT_SECONDS = 60;

const CLASS_LABEL = `co.name + N' ' + CAST(cl.class_no AS NVARCHAR(5)) + N'반'`;

export interface QnaClassOption {
  classId: number;
  label: string;
}

/** 질문할 수 있는 차수 — 지금 「수강 중」인 내 수강 (최근 학기부터) */
export async function listMyQnaClasses(memberId: number): Promise<QnaClassOption[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<QnaClassOption>(`
    SELECT cl.class_id AS classId, se.name + N' · ' + ${CLASS_LABEL} AS label
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters se ON se.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    WHERE e.member_id = @m AND e.status = N'수강 중'
    ORDER BY se.study_start DESC, co.name, cl.class_no`);
  return r.recordset;
}

export interface QnaRow {
  postId: number;
  /** 과목 · 반 이름 (차수가 지워졌으면 null) */
  course: string | null;
  title: string;
  content: string | null;
  createdAt: Date;
  answerContent: string | null;
  answeredAt: Date | null;
  /** 답한 사람 — 「OOO 교강사」 · 「운영팀」 (답이 없거나 답한 사람 칸이 비면 null) */
  answeredBy: string | null;
  /** 답변 제목 (DB 052 — 그 전 답변은 null) */
  answerTitle: string | null;
  /** 내 질문 첨부 · 답변 첨부 (DB 052, 각각 하나) */
  fileId: number | null;
  fileName: string | null;
  answerFileId: number | null;
  answerFileName: string | null;
}

/** 내가 남긴 학습 Q&A — 지우지 않은 것만, 최근 글부터 */
/** search — 옛 stdQuestionList.asp 「제목 · 내용」 검색 (둘 다 주면 둘 다 맞는 글) */
export async function listMyQna(memberId: number, search: { title?: string; content?: string } = {}): Promise<QnaRow[]> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("max", sql.Int, QNA_LIST_MAX)
    .input("qt", sql.NVarChar(100), search.title || null)
    .input("qc", sql.NVarChar(100), search.content || null)
    .query<QnaRow>(`
    SELECT TOP (@max) p.post_id AS postId,
      CASE WHEN cl.class_id IS NULL THEN NULL ELSE ${CLASS_LABEL} END AS course,
      p.title, p.content, p.created_at AS createdAt,
      NULLIF(LTRIM(RTRIM(p.answer_content)), N'') AS answerContent, p.answered_at AS answeredAt,
      CASE WHEN NULLIF(LTRIM(RTRIM(p.answer_content)), N'') IS NULL THEN NULL
           WHEN p.answered_by_type = N'teacher' THEN ISNULL(t.name + N' 교강사', N'교강사')
           WHEN p.answered_by_type = N'admin' THEN N'운영팀' END AS answeredBy,
      p.answer_title AS answerTitle, ${QNA_FILE_COLUMNS}
    FROM dbo.board_posts p ${QNA_FILE_APPLY}
    LEFT JOIN dbo.classes cl ON cl.class_id = p.class_id
    LEFT JOIN dbo.courses co ON co.course_id = cl.course_id
    LEFT JOIN dbo.teachers t ON p.answered_by_type = N'teacher' AND t.teacher_id = p.answered_by_id
    WHERE p.board_code = N'study_qna' AND p.author_type = N'member' AND p.author_id = @m AND p.is_deleted = 0
      AND (@qt IS NULL OR CHARINDEX(@qt, p.title) > 0)
      AND (@qc IS NULL OR CHARINDEX(@qc, p.content) > 0)
    ORDER BY p.is_pinned DESC, p.post_id DESC`);
  return r.recordset;
}

export type QnaCreateResult = "ok" | "notMine";

/**
 * 질문 넣기 — 그 차수가 내 「수강 중」 수강이 아니면 notMine. 방금(60초 안) 같은 글을 넣었으면 다시 넣지 않고 ok.
 * target 은 비워 둔다(학습자 글 — 교강사 사이트 · 관리자 화면 모두 보인다).
 */
export async function createMyQna(memberId: number, classId: number, title: string, content: string, file: CheckedFile | null = null): Promise<QnaCreateResult> {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await lockMemberQuestion(tx, memberId);
    const mine = await new sql.Request(tx).input("m", sql.Int, memberId).input("c", sql.Int, classId).query(`
      SELECT 1 AS ok FROM dbo.enrollments WITH (UPDLOCK) WHERE member_id = @m AND class_id = @c AND status = N'수강 중'`);
    if (mine.recordset.length === 0) {
      await tx.commit();
      return "notMine";
    }
    const dup = await new sql.Request(tx)
      .input("m", sql.Int, memberId)
      .input("c", sql.Int, classId)
      .input("title", sql.NVarChar(200), title)
      .input("content", sql.NVarChar(sql.MAX), content)
      .input("repeat", sql.Int, QNA_REPEAT_SECONDS).query<{ id: number }>(`
        SELECT TOP 1 post_id AS id FROM dbo.board_posts
        WHERE board_code = N'study_qna' AND author_type = N'member' AND author_id = @m AND class_id = @c AND is_deleted = 0
          AND title = @title AND content = @content AND created_at >= DATEADD(SECOND, -@repeat, SYSDATETIME())
        ORDER BY post_id DESC`);
    if (dup.recordset[0]) await attachIfMissing(tx, dup.recordset[0].id, file);
    else {
      // 학기는 차수의 학기 (DB 051)
      const r = await new sql.Request(tx)
        .input("m", sql.Int, memberId)
        .input("c", sql.Int, classId)
        .input("title", sql.NVarChar(200), title)
        .input("content", sql.NVarChar(sql.MAX), content).query<{ id: number }>(`
          INSERT INTO dbo.board_posts (board_code, class_id, semester_id, author_type, author_id, title, content)
          OUTPUT INSERTED.post_id AS id
          VALUES (N'study_qna', @c, (SELECT semester_id FROM dbo.classes WHERE class_id = @c), N'member', @m, @title, @content)`);
      if (file) await insertQuestionFile(new sql.Request(tx), r.recordset[0].id, file);
    }
    await tx.commit();
    return "ok";
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  }
}
