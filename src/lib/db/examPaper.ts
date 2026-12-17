/**
 * 학습자마다 무작위 출제 (DB 041 — 옛 midParser · finalParser · quizParser 의 MID_RS_DE). 규칙은 newhancyber-db/sql/schema/041 맨 위 주석.
 *
 * 무작위 출제 평가(assessment_draw_rules 가 있음)는 응시를 시작할 때 출제 후보에서 뽑은 문항을 submission_questions 에 남긴다.
 * 시험지 · 답 저장 · 채점 · 답안 보기 · 이의신청은 그 응시의 문항만 쓴다. 줄이 없는 응시(고정 문항 평가)는 평가의 모든 문항.
 */

/** 그 응시(sid — 응시 번호 식)의 시험지에 있는 문항인가 — q 는 assessment_questions 별칭 */
export const ON_PAPER = (sid: string, q = "q") => `(EXISTS (SELECT 1 FROM dbo.submission_questions sqp WHERE sqp.submission_id = ${sid} AND sqp.question_id = ${q}.question_id)
  OR (NOT EXISTS (SELECT 1 FROM dbo.submission_questions sqn WHERE sqn.submission_id = ${sid})
      AND NOT EXISTS (SELECT 1 FROM dbo.assessment_draw_rules drn WHERE drn.assessment_id = ${q}.assessment_id)))`;

/** 학습자가 본 문항 번호 — 무작위 시험지면 시험지 순서, 아니면 평가 문항 번호 */
export const PAPER_NO = (sid: string, q = "q") =>
  `ISNULL((SELECT sqo.sort_no FROM dbo.submission_questions sqo WHERE sqo.submission_id = ${sid} AND sqo.question_id = ${q}.question_id), ${q}.question_no)`;

/** 시험지 한 장의 문항 수 · 배점 합 — 무작위면 출제 기준 합, 아니면 평가 문항 (a = assessments 별칭) */
export const PAPER_COUNT = (a = "a") => `CASE WHEN EXISTS (SELECT 1 FROM dbo.assessment_draw_rules dr WHERE dr.assessment_id = ${a}.assessment_id)
  THEN (SELECT ISNULL(SUM(CAST(dr.pick_count AS INT)), 0) FROM dbo.assessment_draw_rules dr WHERE dr.assessment_id = ${a}.assessment_id)
  ELSE (SELECT COUNT(*) FROM dbo.assessment_questions q WHERE q.assessment_id = ${a}.assessment_id) END`;
export const PAPER_SUM = (a = "a") => `CASE WHEN EXISTS (SELECT 1 FROM dbo.assessment_draw_rules dr WHERE dr.assessment_id = ${a}.assessment_id)
  THEN (SELECT CAST(ISNULL(SUM(dr.pick_count * dr.score_each), 0) AS FLOAT) FROM dbo.assessment_draw_rules dr WHERE dr.assessment_id = ${a}.assessment_id)
  ELSE (SELECT CAST(ISNULL(SUM(q.score), 0) AS FLOAT) FROM dbo.assessment_questions q WHERE q.assessment_id = ${a}.assessment_id) END`;

/**
 * 응시를 새로 시작할 때 (@a 평가, @sid 응시) — 무작위 출제 평가면 칸마다 출제 후보에서 pick_count 개를 NEWID 로 뽑아 시험지를 만든다.
 * 객관식 → 단답형 → 서술형 차례, 같은 유형 안은 무작위(옛 midParser 는 전체를 NEWID 로 섞었다 — 유형별로 모아 풀기 쉽게).
 * 후보가 모자라면 @drawShort = 1 (부르는 쪽이 되돌린다). 고정 문항 평가면 아무것도 하지 않는다.
 */
export const DRAW_PAPER_SQL = `
  DECLARE @drawShort BIT = 0;
  IF EXISTS (SELECT 1 FROM dbo.assessment_draw_rules WHERE assessment_id = @a)
  BEGIN
    IF EXISTS (SELECT 1 FROM dbo.assessment_draw_rules r
               WHERE r.assessment_id = @a
                 AND r.pick_count > (SELECT COUNT(*) FROM dbo.assessment_questions q
                                     WHERE q.assessment_id = @a AND q.bank_level = r.level AND q.question_type = r.question_type))
      SET @drawShort = 1;
    ELSE
    BEGIN
      DELETE FROM dbo.submission_questions WHERE submission_id = @sid;
      DECLARE @pick TABLE (question_id INT NOT NULL PRIMARY KEY, qtype NVARCHAR(5) NOT NULL, rnd UNIQUEIDENTIFIER NOT NULL);
      INSERT INTO @pick (question_id, qtype, rnd)
        SELECT x.question_id, x.question_type, NEWID()
        FROM (
          SELECT q.question_id, q.question_type, r.pick_count,
                 ROW_NUMBER() OVER (PARTITION BY q.bank_level, q.question_type ORDER BY NEWID()) AS rn
          FROM dbo.assessment_questions q
          JOIN dbo.assessment_draw_rules r ON r.assessment_id = q.assessment_id AND r.level = q.bank_level AND r.question_type = q.question_type
          WHERE q.assessment_id = @a
        ) x
        WHERE x.rn <= x.pick_count;
      INSERT INTO dbo.submission_questions (submission_id, question_id, sort_no)
        SELECT @sid, question_id, ROW_NUMBER() OVER (ORDER BY CASE qtype WHEN N'객관식' THEN 1 WHEN N'단답형' THEN 2 ELSE 3 END, rnd)
        FROM @pick;
    END
  END`;
