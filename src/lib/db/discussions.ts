import "server-only";
import { getPool, sql } from "./client";

/**
 * 토론 게시판 (학습자) — 옛 user/stdMng/disRsList.asp · disRsView.asp · commIn · commEdit · commDel (DB 049).
 * 글 = 토론 제출(submissions, is_retest 0 — 제목 title · 내용 content · 조회수 view_count), 댓글 = discussion_comments.
 * 같은 차수(평가 하나) 학습자 글을 게시판처럼 본다. 이름은 가운데를 가린다(김** — 옛 사이트는 전체 이름, 개인정보 보호로 가림).
 * 보기: 그 차수 수강생(수강 취소 빼고). 댓글 쓰기 · 고치기 · 지우기: 그 차수 「수강 중」 학습자 — 자기 댓글만 고치고 지운다.
 * 수강 취소한 학습자의 글은 목록 · 보기에서 뺀다. 등록일 = 처음 쓴 때(started_at — 옛 reg_date 처럼 고쳐도 그대로).
 * 잠금 순서: submissions → discussion_comments (글 지우기 deleteDiscussionPost 와 같게).
 */

const MASK = (name: string) => `${name.slice(0, 1)}${"*".repeat(Math.max(1, name.length - 1))}`;
const DOT_DATE = (col: string) => `REPLACE(CONVERT(CHAR(10), DATEADD(HOUR, 9, ${col}), 23), '-', '.')`;
const DOT_TIME = (col: string) => `REPLACE(CONVERT(VARCHAR(16), DATEADD(HOUR, 9, ${col}), 120), '-', '.')`;

/** 글 목록에 오르는 제출 — 낸 글(제출 완료 · 채점 완료)만, 글쓴이가 수강 취소면 뺌 */
const POSTED = `sb.is_retest = 0 AND sb.status IN (N'제출 완료', N'채점 완료') AND ISNULL(sb.content, N'') <> N''
  AND EXISTS (SELECT 1 FROM dbo.enrollments pe WHERE pe.enrollment_id = sb.enrollment_id AND pe.status <> N'수강 취소')`;
/** 제목 — 제목 없는 예전 글(049 전)은 내용 앞 40자 */
const TITLE = `COALESCE(NULLIF(LTRIM(RTRIM(sb.title)), N''), LEFT(REPLACE(REPLACE(sb.content, CHAR(13), N''), CHAR(10), N' '), 40))`;
const POST_DATE = DOT_DATE("COALESCE(sb.started_at, sb.submitted_at)");

/** 보는 사람 — 그 평가(토론)의 차수 수강생(수강 취소 빼고). active 면 「수강 중」만 */
const VIEWER_SQL = (active: boolean) => `
  SELECT TOP 1 e.enrollment_id FROM dbo.enrollments e
  JOIN dbo.assessments a ON a.class_id = e.class_id AND a.assessment_id = @a AND a.class_id = @c AND a.kind = N'토론'
  WHERE e.member_id = @m AND ${active ? "e.status = N'수강 중'" : "e.status <> N'수강 취소'"}`;

export interface DiscussionListItem {
  submissionId: number;
  title: string;
  author: string;
  date: string;
  viewCount: number;
  commentCount: number;
  mine: boolean;
}

/** 토론 글 목록 — 옛 disRsList 처럼 최근 글부터 (번호 · 제목 · 등록자 · 등록일 · 조회수) + 댓글 수 */
export async function readDiscussionList(assessmentId: number, myEnrollmentId: number): Promise<DiscussionListItem[]> {
  const pool = await getPool();
  const r = await pool.request().input("a", sql.Int, assessmentId).input("e", sql.Int, myEnrollmentId).query<
    Omit<DiscussionListItem, "author"> & { name: string }
  >(`
    SELECT sb.submission_id AS submissionId,
      ${TITLE} AS title,
      m.name, ${POST_DATE} AS date, sb.view_count AS viewCount,
      (SELECT COUNT(*) FROM dbo.discussion_comments dc WHERE dc.submission_id = sb.submission_id AND dc.deleted_at IS NULL) AS commentCount,
      CAST(CASE WHEN sb.enrollment_id = @e THEN 1 ELSE 0 END AS BIT) AS mine
    FROM dbo.submissions sb
    JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id
    JOIN dbo.members m ON m.member_id = e.member_id
    WHERE sb.assessment_id = @a AND ${POSTED}
    ORDER BY sb.submission_id DESC`);
  return r.recordset.map(({ name, ...p }) => ({ ...p, author: p.mine ? "나" : MASK(name) }));
}

export interface DiscussionComment {
  commentId: number;
  author: string;
  date: string;
  content: string;
  edited: boolean;
  mine: boolean;
}

export interface DiscussionPostView {
  submissionId: number;
  title: string;
  author: string;
  date: string;
  viewCount: number;
  body: string;
  mine: boolean;
  comments: DiscussionComment[];
  /** 댓글을 쓸 수 있나 (그 차수 「수강 중」) */
  canComment: boolean;
}

/**
 * 토론 글 하나 — 옛 disRsView 처럼 열 때마다 조회수 1 (본인 글도). 그 평가 · 그 차수의 낸 글만,
 * 보는 사람이 그 차수 수강생이 아니면 null.
 */
export async function readDiscussionPost(memberId: number, classId: number, assessmentId: number, submissionId: number, count = true): Promise<DiscussionPostView | null> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("a", sql.Int, assessmentId)
    .input("s", sql.Int, submissionId)
    .query(`
      SET XACT_ABORT ON;
      DECLARE @me INT = (${VIEWER_SQL(false)});
      DECLARE @active INT = (${VIEWER_SQL(true)});
      IF @me IS NULL RETURN;
      IF NOT EXISTS (SELECT 1 FROM dbo.submissions sb WHERE sb.submission_id = @s AND sb.assessment_id = @a AND ${POSTED}) RETURN;
      ${count ? "UPDATE dbo.submissions SET view_count = view_count + 1 WHERE submission_id = @s;" : ""}
      SELECT sb.submission_id AS submissionId, ${TITLE} AS title, m.name,
        ${POST_DATE} AS date, sb.view_count AS viewCount, sb.content AS body,
        CAST(CASE WHEN sb.enrollment_id = @me THEN 1 ELSE 0 END AS BIT) AS mine,
        CAST(CASE WHEN @active IS NULL THEN 0 ELSE 1 END AS BIT) AS canComment
      FROM dbo.submissions sb
      JOIN dbo.enrollments e ON e.enrollment_id = sb.enrollment_id
      JOIN dbo.members m ON m.member_id = e.member_id
      WHERE sb.submission_id = @s;
      SELECT dc.comment_id AS commentId, m.name, ${DOT_TIME("dc.created_at")} AS date, dc.content,
        CAST(CASE WHEN dc.updated_at IS NULL THEN 0 ELSE 1 END AS BIT) AS edited,
        CAST(CASE WHEN dc.member_id = @m THEN 1 ELSE 0 END AS BIT) AS mine
      FROM dbo.discussion_comments dc JOIN dbo.members m ON m.member_id = dc.member_id
      WHERE dc.submission_id = @s AND dc.deleted_at IS NULL
      ORDER BY dc.comment_id DESC;`);
  const sets = r.recordsets as unknown as Array<Array<Record<string, unknown>>>;
  const head = sets?.[0]?.[0] as
    | { submissionId: number; title: string; name: string; date: string; viewCount: number; body: string; mine: boolean; canComment: boolean }
    | undefined;
  if (!head) return null;
  const comments = (sets[1] ?? []) as Array<{ commentId: number; name: string; date: string; content: string; edited: boolean; mine: boolean }>;
  return {
    submissionId: head.submissionId,
    title: head.title,
    author: head.mine ? "나" : MASK(head.name),
    date: head.date,
    viewCount: head.viewCount,
    body: head.body,
    mine: head.mine,
    canComment: head.canComment,
    comments: comments.map(({ name, ...c }) => ({ ...c, author: c.mine ? "나" : MASK(name) })),
  };
}

export const COMMENT_MAX = 2000;
export type CommentResult = "ok" | "notAllowed" | "notFound";

/** 댓글 달기 — 옛 commIn: 그 차수 「수강 중」 학습자, 그 평가의 낸 글에만 */
export async function addDiscussionComment(memberId: number, classId: number, assessmentId: number, submissionId: number, content: string): Promise<CommentResult> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("a", sql.Int, assessmentId)
    .input("s", sql.Int, submissionId)
    .input("content", sql.NVarChar(COMMENT_MAX), content)
    .query<{ result: string }>(`
      SET XACT_ABORT ON;
      IF (${VIEWER_SQL(true)}) IS NULL BEGIN SELECT N'notAllowed' AS result; RETURN; END
      BEGIN TRANSACTION;
      -- 글 줄을 먼저 잡는다 — 글 지우기(submissions → 댓글)와 같은 순서라 엇갈려 막히지 않는다
      IF NOT EXISTS (SELECT 1 FROM dbo.submissions sb WITH (UPDLOCK, HOLDLOCK) WHERE sb.submission_id = @s AND sb.assessment_id = @a AND ${POSTED})
      BEGIN ROLLBACK TRANSACTION; SELECT N'notFound' AS result; RETURN; END
      INSERT INTO dbo.discussion_comments (submission_id, member_id, content) VALUES (@s, @m, @content);
      COMMIT TRANSACTION;
      SELECT N'ok' AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "notFound" ? res : "notAllowed";
}

/** 내 댓글 고치기 · 지우기(숨김) — 옛 commEdit · commDel: 자기 댓글만, 그 차수 「수강 중」일 때 */
export async function changeDiscussionComment(
  memberId: number,
  classId: number,
  assessmentId: number,
  commentId: number,
  content: string | null, // null 이면 지우기
): Promise<CommentResult> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("c", sql.Int, classId)
    .input("a", sql.Int, assessmentId)
    .input("id", sql.Int, commentId)
    .input("content", sql.NVarChar(COMMENT_MAX), content)
    .query<{ result: string }>(`
      IF (${VIEWER_SQL(true)}) IS NULL BEGIN SELECT N'notAllowed' AS result; RETURN; END
      UPDATE dc SET ${content === null ? "deleted_at = SYSDATETIME()" : "content = @content, updated_at = SYSDATETIME()"}
      FROM dbo.discussion_comments dc
      JOIN dbo.submissions sb ON sb.submission_id = dc.submission_id AND sb.assessment_id = @a
      WHERE dc.comment_id = @id AND dc.member_id = @m AND dc.deleted_at IS NULL;
      SELECT CASE WHEN @@ROWCOUNT = 0 THEN N'notFound' ELSE N'ok' END AS result;`);
  const res = r.recordset[0]?.result;
  return res === "ok" || res === "notFound" ? res : "notAllowed";
}
