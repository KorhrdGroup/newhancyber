import "server-only";
import { getPool, sql } from "./client";

/**
 * 수강 후기 쓰기 — dbo.board_posts (board_code review, DB 025). 목록은 수강신청 › 수강후기, 관리자 「게시판 관리 › 수강 후기」.
 * 나의 강의실 「종료된 과목」 · 수강후기 목록 「후기 작성」에서 차수(class_id)로 들어온다: 그 회원의 수강인지 서버에서 확인하고, course_id 는 그 차수의 과목.
 * 쓸 수 있는 수강은 옛 user/bbs/bbsIn.asp 처럼 「수강 취소」가 아닌 모든 수강(수강 대기 · 수강 중 포함 — std_stat <> 004005).
 * 한 과목에 한 사람이 한 편만(지운 글은 빼고) — 옛것에는 없던 막기지만 두고 있다(두 번 누름도 같은 검사로 막는다).
 */

/** 후기를 쓸 수 있는 수강 — 회원 · 차수가 맞고 수강 취소가 아닌 것 */
const FINISHED_ENROLLMENT = `
  FROM dbo.enrollments e
  JOIN dbo.classes cl ON cl.class_id = e.class_id
  JOIN dbo.courses co ON co.course_id = cl.course_id
  WHERE e.member_id = @m AND e.class_id = @class AND e.status <> N'수강 취소'`;

export interface ReviewTarget {
  courseId: number;
  courseName: string;
  /** 이미 쓴 후기 번호 (없으면 null) */
  postId: number | null;
}

/** 후기를 쓸 과목 — 그 회원의 수강(수강 취소 빼고)이 아니면 null */
export async function getReviewTarget(memberId: number, classId: number): Promise<ReviewTarget | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("class", sql.Int, classId).query<ReviewTarget>(`
    SELECT TOP 1 co.course_id AS courseId, co.name AS courseName,
      (SELECT TOP 1 p.post_id FROM dbo.board_posts p
       WHERE p.board_code = N'review' AND p.author_type = N'member' AND p.author_id = @m AND p.course_id = co.course_id AND p.is_deleted = 0
       ORDER BY p.post_id DESC) AS postId
    ${FINISHED_ENROLLMENT}`);
  return r.recordset[0] ?? null;
}

export type ReviewWriteResult = { result: "ok" | "already"; postId: number } | { result: "notMine" };

/** 후기 넣기 — 수강 확인 · 한 편 검사 · 넣기를 한 트랜잭션으로 */
export async function createCourseReview(
  memberId: number,
  classId: number,
  title: string,
  content: string,
  rating: number,
  file: { fileName: string; contentType: string; data: Buffer } | null = null,
): Promise<ReviewWriteResult> {
  const pool = await getPool();
  const req = pool.request();
  if (file) {
    req
      .input("fn", sql.NVarChar(200), file.fileName)
      .input("ft", sql.NVarChar(100), file.contentType)
      .input("fs", sql.Int, file.data.length)
      .input("fd", sql.VarBinary(sql.MAX), file.data);
  }
  const r = await req
    .input("m", sql.Int, memberId)
    .input("class", sql.Int, classId)
    .input("title", sql.NVarChar(200), title)
    .input("content", sql.NVarChar(sql.MAX), content)
    .input("rating", sql.TinyInt, rating).query<{ result: "ok" | "already" | "notMine"; postId: number | null }>(`
      SET XACT_ABORT ON;
      BEGIN TRAN;
      DECLARE @course INT = (SELECT TOP 1 co.course_id ${FINISHED_ENROLLMENT});
      DECLARE @id INT = NULL, @result NVARCHAR(10);
      IF @course IS NULL
        SET @result = N'notMine';
      ELSE
      BEGIN
        -- 같은 회원 · 같은 과목 범위를 잡아 두 번 누름이 둘 다 넣지 못하게
        SET @id = (SELECT TOP 1 post_id FROM dbo.board_posts WITH (UPDLOCK, HOLDLOCK)
                   WHERE board_code = N'review' AND author_type = N'member' AND author_id = @m AND course_id = @course AND is_deleted = 0
                   ORDER BY post_id DESC);
        IF @id IS NOT NULL
          SET @result = N'already';
        ELSE
        BEGIN
          INSERT INTO dbo.board_posts (board_code, author_type, author_id, course_id, title, content, rating)
          VALUES (N'review', N'member', @m, @course, @title, @content, @rating);
          SET @id = SCOPE_IDENTITY();
          ${file ? `INSERT INTO dbo.board_post_files (post_id, file_name, content_type, file_size, data, kind) VALUES (@id, @fn, @ft, @fs, @fd, N'첨부');` : ""}
          SET @result = N'ok';
        END
      END
      COMMIT;
      SELECT @result AS result, @id AS postId;`);
  const row = r.recordset[0];
  if (row.result === "notMine" || row.postId === null) return { result: "notMine" };
  return { result: row.result, postId: row.postId };
}

// ── 수강후기 목록 「후기 작성」 · 내 후기 고치기 · 지우기 (옛 user/bbs/bbsIn · bbsEdit · bbsDel · bbsFileDel) ──

export interface ReviewCourseOption {
  classId: number;
  courseName: string;
  semester: string;
  /** 그 과목에 이미 쓴 후기 (없으면 null) */
  postId: number | null;
}

/** 후기를 쓸 수 있는 내 과목 — 수강 취소가 아닌 수강, 같은 과목은 마지막 차수 하나 (옛 bbsIn.asp 과목 고르기) */
export async function listReviewCourses(memberId: number): Promise<ReviewCourseOption[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<ReviewCourseOption>(`
    SELECT x.classId, x.courseName, x.semester,
      (SELECT TOP 1 p.post_id FROM dbo.board_posts p
       WHERE p.board_code = N'review' AND p.author_type = N'member' AND p.author_id = @m AND p.course_id = x.courseId AND p.is_deleted = 0
       ORDER BY p.post_id DESC) AS postId
    FROM (
      SELECT cl.class_id AS classId, co.course_id AS courseId, co.name AS courseName, s.name AS semester,
        ROW_NUMBER() OVER (PARTITION BY co.course_id ORDER BY e.enrollment_id DESC) AS rn
      FROM dbo.enrollments e
      JOIN dbo.classes cl ON cl.class_id = e.class_id
      JOIN dbo.courses co ON co.course_id = cl.course_id
      JOIN dbo.semesters s ON s.semester_id = cl.semester_id
      WHERE e.member_id = @m AND e.status <> N'수강 취소'
    ) x
    WHERE x.rn = 1
    ORDER BY x.classId DESC`);
  return r.recordset;
}

export interface MyReview {
  postId: number;
  title: string;
  content: string;
  rating: number | null;
  courseName: string | null;
  file: { fileId: number; fileName: string; fileSize: number } | null;
}

/** 내 후기 하나 (고치기 화면) — 남의 글 · 지운 글이면 null */
export async function readMyReview(memberId: number, postId: number): Promise<MyReview | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("id", sql.Int, postId).query(`
    SELECT p.post_id AS postId, p.title, ISNULL(p.content, N'') AS content, CAST(p.rating AS INT) AS rating, co.name AS courseName
    FROM dbo.board_posts p LEFT JOIN dbo.courses co ON co.course_id = p.course_id
    WHERE p.post_id = @id AND p.board_code = N'review' AND p.author_type = N'member' AND p.author_id = @m AND p.is_deleted = 0;

    SELECT TOP 1 f.file_id AS fileId, f.file_name AS fileName, f.file_size AS fileSize
    FROM dbo.board_post_files f JOIN dbo.board_posts p ON p.post_id = f.post_id
    WHERE f.post_id = @id AND p.author_type = N'member' AND p.author_id = @m AND f.is_deleted = 0 AND f.kind = N'첨부'
    ORDER BY f.file_id DESC;`);
  const sets = r.recordsets as unknown as Record<string, unknown>[][];
  const row = sets[0][0] as Omit<MyReview, "file"> | undefined;
  if (!row) return null;
  return { ...row, file: (sets[1][0] as MyReview["file"]) ?? null };
}

export type MyReviewChange = "ok" | "notFound";

/** 내 후기 잠그기 — 그 회원 · 수강 후기 · 지우지 않은 글 */
const LOCK_MY_REVIEW = `
    SET XACT_ABORT ON;
    BEGIN TRAN;
    IF NOT EXISTS (SELECT 1 FROM dbo.board_posts WITH (UPDLOCK, HOLDLOCK)
                   WHERE post_id = @id AND board_code = N'review' AND author_type = N'member' AND author_id = @m AND is_deleted = 0)
    BEGIN ROLLBACK; SELECT N'notFound' AS result; RETURN; END`;

/**
 * 내 후기 고치기 (옛 bbsEditRun.asp — 제목 · 내용 · 별점 · 첨부). 과목은 바꾸지 않는다(한 과목 한 편).
 * file 이 있으면 앞 첨부를 숨기고 새로 넣는다, removeFile 이면 첨부를 숨긴다(옛 bbsFileDel — is_del).
 */
export async function updateMyReview(input: {
  memberId: number;
  postId: number;
  title: string;
  content: string;
  rating: number;
  file: { fileName: string; contentType: string; data: Buffer } | null;
  removeFile: boolean;
}): Promise<MyReviewChange> {
  const pool = await getPool();
  const req = pool
    .request()
    .input("m", sql.Int, input.memberId)
    .input("id", sql.Int, input.postId)
    .input("title", sql.NVarChar(200), input.title)
    .input("content", sql.NVarChar(sql.MAX), input.content)
    .input("rating", sql.TinyInt, input.rating);
  if (input.file) {
    req
      .input("fn", sql.NVarChar(200), input.file.fileName)
      .input("ft", sql.NVarChar(100), input.file.contentType)
      .input("fs", sql.Int, input.file.data.length)
      .input("fd", sql.VarBinary(sql.MAX), input.file.data);
  }
  const r = await req.query<{ result: MyReviewChange }>(`
    ${LOCK_MY_REVIEW}
    UPDATE dbo.board_posts SET title = @title, content = @content, rating = @rating,
      updated_at = SYSDATETIME(), updated_by_type = N'member', updated_by_id = @m
    WHERE post_id = @id;
    ${input.file || input.removeFile ? `UPDATE dbo.board_post_files SET is_deleted = 1 WHERE post_id = @id AND kind = N'첨부' AND is_deleted = 0;` : ""}
    ${input.file ? `INSERT INTO dbo.board_post_files (post_id, file_name, content_type, file_size, data, kind) VALUES (@id, @fn, @ft, @fs, @fd, N'첨부');` : ""}
    COMMIT;
    SELECT N'ok' AS result;`);
  return r.recordset[0]?.result ?? "notFound";
}

/** 내 후기 지우기 (옛 bbsDel.asp — BBS · BBS_ATTC is_del) — 숨김 삭제, 첨부도 숨긴다 */
export async function deleteMyReview(memberId: number, postId: number): Promise<MyReviewChange> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("id", sql.Int, postId).query<{ result: MyReviewChange }>(`
    ${LOCK_MY_REVIEW}
    UPDATE dbo.board_posts SET is_deleted = 1, updated_at = SYSDATETIME(), updated_by_type = N'member', updated_by_id = @m WHERE post_id = @id;
    UPDATE dbo.board_post_files SET is_deleted = 1 WHERE post_id = @id AND is_deleted = 0;
    COMMIT;
    SELECT N'ok' AS result;`);
  return r.recordset[0]?.result ?? "notFound";
}

/** 지금 로그인한 회원이 이 후기를 쓴 사람인가 (상세 화면 「수정 · 삭제」 버튼) */
export async function isMyReview(memberId: number, postId: number): Promise<boolean> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("id", sql.Int, postId).query(`
    SELECT 1 AS yes FROM dbo.board_posts
    WHERE post_id = @id AND board_code = N'review' AND author_type = N'member' AND author_id = @m AND is_deleted = 0`);
  return r.recordset.length > 0;
}
