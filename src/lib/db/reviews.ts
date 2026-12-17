import "server-only";
import { getPool, sql } from "./client";

/**
 * 수강 후기 쓰기 — dbo.board_posts (board_code review, DB 025). 목록은 수강신청 › 수강후기, 관리자 「게시판 관리 › 수강 후기」.
 * 나의 강의실 「종료된 과목」의 차수(class_id)로 들어온다: 그 회원의 수강(수료 · 미수료)인지 서버에서 확인하고, course_id 는 그 차수의 과목.
 * 한 과목에 한 사람이 한 편만(지운 글은 빼고) — 두 번 누름도 같은 검사로 막는다.
 */

/** 후기를 쓸 수 있는 수강 — 회원 · 차수가 맞고 종료(수료 · 미수료)된 것만 */
const FINISHED_ENROLLMENT = `
  FROM dbo.enrollments e
  JOIN dbo.classes cl ON cl.class_id = e.class_id
  JOIN dbo.courses co ON co.course_id = cl.course_id
  WHERE e.member_id = @m AND e.class_id = @class AND e.status IN (N'수료', N'미수료')`;

export interface ReviewTarget {
  courseId: number;
  courseName: string;
  /** 이미 쓴 후기 번호 (없으면 null) */
  postId: number | null;
}

/** 후기를 쓸 과목 — 그 회원의 종료된 수강이 아니면 null */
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
export async function createCourseReview(memberId: number, classId: number, title: string, content: string, rating: number): Promise<ReviewWriteResult> {
  const pool = await getPool();
  const r = await pool
    .request()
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
          SET @result = N'ok';
        END
      END
      COMMIT;
      SELECT @result AS result, @id AS postId;`);
  const row = r.recordset[0];
  if (row.result === "notMine" || row.postId === null) return { result: "notMine" };
  return { result: row.result, postId: row.postId };
}
