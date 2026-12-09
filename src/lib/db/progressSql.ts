/**
 * 진도율 다시 세기 — 옛 사이트 attendUpdate(inc/function.asp) 방식 (사용자 결정 12/8 「성적 기준은 옛 사이트 그대로」).
 *   진도율 = (주차마다 다 본 차시 비율(%) 의 합 + 중간고사를 냈으면 100 + 기말고사를 냈으면 100) / (주차 수 + 시험 수), 소수 첫째 자리, 100 까지
 *   · 「다 본 차시」 = 영상 쪽을 모두 마친 차시 (예전과 같음), 주차 = content_lessons.week_no
 *   · 시험 수 = 그 반에 있는 중간고사 · 기말고사 종류 수 (옛 사이트는 늘 +2 — 시험이 없는 반은 진도가 80 을 못 넘어 모두 F 가 되므로 있는 것만 센다)
 *   · 「냈다」 = 그 시험의 제출이 제출 완료 · 채점 완료
 *   출석 횟수(attend_count) = 다 본 차시 수 (예전 그대로)
 * @eid(수강 번호)가 정해진 트랜잭션 안에 넣는다. 변수 이름은 pg_ 로 시작 — 부르는 SQL 과 겹치지 않게.
 */
export const RECALC_PROGRESS_SQL = `
      DECLARE @pg_weeks INT, @pg_week_sum DECIMAL(9,4), @pg_done INT, @pg_exams INT, @pg_taken INT;
      SELECT @pg_weeks = COUNT(*), @pg_week_sum = SUM(w.rate), @pg_done = SUM(w.done)
        FROM (
          SELECT x.week_no,
                 SUM(CASE WHEN x.pages = x.completedPages THEN 1 ELSE 0 END) * 100.0 / COUNT(*) AS rate,
                 SUM(CASE WHEN x.pages = x.completedPages THEN 1 ELSE 0 END) AS done
          FROM (
            SELECT l.lesson_id, l.week_no, COUNT(*) AS pages,
              SUM(CASE WHEN lp.completed_at IS NOT NULL THEN 1 ELSE 0 END) AS completedPages
            FROM dbo.enrollments e
            JOIN dbo.classes cl ON cl.class_id = e.class_id
            JOIN dbo.courses co ON co.course_id = cl.course_id
            JOIN dbo.content_lessons l ON l.content_id = co.content_id
            JOIN dbo.content_pages pg ON pg.lesson_id = l.lesson_id
            LEFT JOIN dbo.lesson_progress lp ON lp.page_id = pg.page_id AND lp.enrollment_id = e.enrollment_id
            WHERE e.enrollment_id = @eid
            GROUP BY l.lesson_id, l.week_no) x
          GROUP BY x.week_no) w;
      SELECT @pg_exams = COUNT(DISTINCT a.kind),
             @pg_taken = COUNT(DISTINCT CASE WHEN sb.submission_id IS NOT NULL THEN a.kind END)
        FROM dbo.enrollments e
        JOIN dbo.assessments a ON a.class_id = e.class_id AND a.kind IN (N'중간고사', N'기말고사')
        LEFT JOIN dbo.submissions sb ON sb.assessment_id = a.assessment_id AND sb.enrollment_id = e.enrollment_id
                                    AND sb.status IN (N'제출 완료', N'채점 완료')
        WHERE e.enrollment_id = @eid;
      UPDATE dbo.enrollments
        SET progress = CASE WHEN ISNULL(@pg_weeks, 0) + ISNULL(@pg_exams, 0) = 0 THEN 0
                            ELSE CAST(ROUND(CASE WHEN (ISNULL(@pg_week_sum, 0) + ISNULL(@pg_taken, 0) * 100.0) / (ISNULL(@pg_weeks, 0) + ISNULL(@pg_exams, 0)) > 100
                                                 THEN 100
                                                 ELSE (ISNULL(@pg_week_sum, 0) + ISNULL(@pg_taken, 0) * 100.0) / (ISNULL(@pg_weeks, 0) + ISNULL(@pg_exams, 0)) END, 1)
                                      AS DECIMAL(5,2)) END,
            attend_count = ISNULL(@pg_done, 0)
        WHERE enrollment_id = @eid;`;
