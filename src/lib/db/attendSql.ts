/**
 * 출석 · 결석 차시 — 옛 솔비스 사이트 출석 관리(mng/study/attendList.asp)와 같은 계산 (12/9 — 예전엔 enrollments.absent_count 를
 * 보여 줬는데 아무 곳도 그 칸을 채우지 않아 결석이 늘 0 이었다). 교강사 · 관리자 · 홈페이지가 바이트까지 같은 파일(고치면 세 곳 다).
 *
 *   한 주 분량 = 콘텐츠 차시 수 ÷ 차시가 있는 주차 수 (나머지 버림)
 *   차시(전체) = 콘텐츠 차시 수 + (그 반의 중간 · 기말 수 × 한 주 분량)
 *   출석 차시   = 다 본 차시(쪽을 모두 마침) + 낸 시험 수 × 한 주 분량
 *   결석 차시   = 주차 학습 기간이 끝났는데 다 안 본 차시 + 마감이 지났는데 안 낸 시험 수 × 한 주 분량
 *   주차 학습 기간 = 옛 주차표(CalculateWeeks) — 1~7주차 · 9~14주차는 열린 날부터 14일, 8 · 15주차(시험 주)는 그 주 끝날 18:00 까지
 *                   (홈페이지 src/lib/db/lessons.ts WEEK_START · WEEK_END, 관리자 courseAdmin.ts weekRanges 와 같은 공식)
 *   쪽이 없는 차시는 세지 않는다(학습할 것이 없음).
 *
 * 쓰는 법: FROM 절에 ATTEND_APPLY 를 붙이면(e = enrollments, co = courses, s = semesters 별칭이 있어야 함)
 * ATTEND_TOTAL · ATTEND_DONE · ATTEND_ABSENT 식을 SELECT · WHERE 에 쓸 수 있다.
 */

/** 한국 시각 지금 (주차 기간은 한국 날짜로 정해진다) */
export const KST_NOW = "DATEADD(HOUR, 9, SYSUTCDATETIME())";

/** 그 주차가 열리는 날 (s.study_start 기준, 15주) */
export const WEEK_START = (week: string, start: string) =>
  `DATEADD(DAY, CASE WHEN ${week} < 8 THEN 7 * (${week} - 1) WHEN ${week} = 8 OR ${week} >= 15 THEN 7 * ${week} - 6 ELSE 7 * ${week} - 9 END, CAST(${start} AS DATE))`;

/** 그 주차 학습 기간이 끝나는 때 (한국 시각, 이 시각 전까지) */
export const WEEK_END = (week: string, start: string) =>
  `CASE WHEN ${week} = 8 OR ${week} >= 15 THEN DATEADD(HOUR, 18, CAST(DATEADD(DAY, 7 * ${week} - 3, CAST(${start} AS DATE)) AS DATETIME2(0)))
        ELSE CAST(DATEADD(DAY, 14, ${WEEK_START(week, start)}) AS DATETIME2(0)) END`;

export const ATTEND_APPLY = `
    OUTER APPLY (
      SELECT ISNULL(SUM(CASE WHEN lx.pages > 0 THEN 1 ELSE 0 END), 0) AS lessons,
             COUNT(DISTINCT CASE WHEN lx.pages > 0 THEN lx.week_no END) AS weeks,
             ISNULL(SUM(CASE WHEN lx.pages > 0 AND lx.done = lx.pages THEN 1 ELSE 0 END), 0) AS done,
             ISNULL(SUM(CASE WHEN lx.pages > 0 AND lx.done < lx.pages AND lx.ended = 1 THEN 1 ELSE 0 END), 0) AS missed
      FROM (
        SELECT l.lesson_id, l.week_no, COUNT(pg.page_id) AS pages,
               SUM(CASE WHEN lp.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS done,
               -- 주차 학습 기간이 끝났는지 (바깥 집계에 바깥 칸을 섞지 않게 여기서 셈)
               CASE WHEN ${WEEK_END("l.week_no", "s.study_start")} <= ${KST_NOW} THEN 1 ELSE 0 END AS ended
        FROM dbo.content_lessons l
        LEFT JOIN dbo.content_pages pg ON pg.lesson_id = l.lesson_id
        LEFT JOIN dbo.lesson_progress lp ON lp.page_id = pg.page_id AND lp.enrollment_id = e.enrollment_id
        WHERE l.content_id = co.content_id
        GROUP BY l.lesson_id, l.week_no
      ) lx
    ) att
    OUTER APPLY (
      SELECT COUNT(*) AS exams,
             ISNULL(SUM(z.taken), 0) AS taken,
             ISNULL(SUM(CASE WHEN z.taken = 0 AND z.closed = 1 THEN 1 ELSE 0 END), 0) AS missed
      FROM (
        SELECT a.kind,
               MAX(CASE WHEN sb.status IN (N'제출 완료', N'채점 완료') THEN 1 ELSE 0 END) AS taken,
               MAX(CASE WHEN COALESCE(rg.close_at, a.close_at) < SYSUTCDATETIME() THEN 1 ELSE 0 END) AS closed
        FROM dbo.assessments a
        -- 추가 시험이 부여됐으면 마감은 부여 기간 끝 (DB 042 — 부여 기간 중에는 결석으로 세지 않음)
        LEFT JOIN dbo.retest_grants rg ON rg.assessment_id = a.assessment_id AND rg.enrollment_id = e.enrollment_id
        LEFT JOIN dbo.submissions sb ON sb.assessment_id = a.assessment_id AND sb.enrollment_id = e.enrollment_id
        WHERE a.class_id = e.class_id AND a.kind IN (N'중간고사', N'기말고사')
        GROUP BY a.kind
      ) z
    ) attx`;

/** 한 주 분량 (차시 수 ÷ 주차 수) */
const PER_WEEK = "(CASE WHEN att.weeks > 0 THEN att.lessons / att.weeks ELSE 0 END)";

export const ATTEND_TOTAL = `(att.lessons + attx.exams * ${PER_WEEK})`;
export const ATTEND_DONE = `(att.done + attx.taken * ${PER_WEEK})`;
export const ATTEND_ABSENT = `(att.missed + attx.missed * ${PER_WEEK})`;
