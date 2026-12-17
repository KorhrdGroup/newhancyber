/**
 * 반 배정 · 분반 (DB 046 — 옛 CLS_DIV · STD_MAS.cls_div_idx). 세 사이트(홈페이지 · 관리자 · 교강사) 같은 파일 — 고치면 세 곳 다.
 *
 * 차수(classes) 안에 반(class_divisions) 1반 · 2반 …, 수강(enrollments.division_id) = 배정된 반(NULL = 미배정).
 * 반 정원 = classes.div_capacity (NULL = 제한 없음 — 옛 자료만). 반 수강생은 수강 취소를 뺀 수.
 */

/** 반에 든 학습자 수 (수강 취소 뺌) — d 는 dbo.class_divisions */
export const DIVISION_COUNT_SQL = (d = "d") =>
  `(SELECT COUNT(*) FROM dbo.enrollments dx WHERE dx.division_id = ${d}.division_id AND dx.status <> N'수강 취소')`;

/**
 * 결제 · 입금 확인 · 과목 변경 뒤, 반이 없는 수강을 반에 저절로 넣는다 (옛 pay_run · dePayClsChgRun).
 * 1반부터 차례로 「반 수강생 + 1 ≤ 반 정원」인 첫 반. 반이 하나도 없으면 @divFail = 'noDiv', 자리가 없으면 'divFull'
 * (그 차수는 @divFailClass). 실패하면 부르는 쪽이 ROLLBACK 한다. 트랜잭션 안에서만 부른다.
 *
 * where — 배정할 수강을 고르는 조건(별칭 e). 수강 취소 · 이미 반이 있는 수강, **한 번이라도 배정된 적 있는 수강**
 * (division_assigned_at 있음 — 관리자가 반 배정 창에서 일부러 빼 둔 학습자)은 알아서 뺀다. 새로 만든 수강은 비어 있고,
 * 수강 취소에서 되살리거나 과목 변경으로 옮긴 수강은 부르는 쪽이 division_id · division_assigned_at 을 함께 비운다.
 * 한 배치에 한 번만 (변수 이름이 겹친다).
 * 잠금: 부르는 네 곳(홈페이지 결제 · 관리자 입금 확인 · 과목 변경 · 반 배정 창)이 모두 먼저 classes 줄을 UPDLOCK 하므로
 * 같은 차수의 마지막 자리는 차수 잠금이 지킨다 — 여기서는 반 · 수강 줄에 범위 잠금을 걸지 않는다(옆 차수까지 잠그지 않게).
 */
export const ASSIGN_DIVISIONS_SQL = (where: string) => `
  DECLARE @divFail NVARCHAR(10) = NULL, @divFailClass INT = NULL, @dvE INT, @dvC INT, @dvD INT;
  WHILE @divFail IS NULL
  BEGIN
    SET @dvE = NULL;
    SELECT TOP (1) @dvE = e.enrollment_id, @dvC = e.class_id
      FROM dbo.enrollments e
      WHERE e.status <> N'수강 취소' AND e.division_id IS NULL AND e.division_assigned_at IS NULL AND (${where})
      ORDER BY e.enrollment_id;
    IF @dvE IS NULL BREAK;
    IF NOT EXISTS (SELECT 1 FROM dbo.class_divisions WHERE class_id = @dvC AND is_deleted = 0)
    BEGIN
      SET @divFail = N'noDiv'; SET @divFailClass = @dvC; BREAK;
    END
    SET @dvD = (SELECT TOP (1) d.division_id
                FROM dbo.class_divisions d
                JOIN dbo.classes k ON k.class_id = d.class_id
                WHERE d.class_id = @dvC AND d.is_deleted = 0
                  AND (k.div_capacity IS NULL
                       OR (SELECT COUNT(*) FROM dbo.enrollments x
                           WHERE x.division_id = d.division_id AND x.status <> N'수강 취소') < k.div_capacity)
                ORDER BY d.div_no);
    IF @dvD IS NULL
    BEGIN
      SET @divFail = N'divFull'; SET @divFailClass = @dvC; BREAK;
    END
    UPDATE dbo.enrollments SET division_id = @dvD, division_assigned_at = SYSDATETIME()
      WHERE enrollment_id = @dvE;
  END`;

/** 대표 교강사(classes.teacher_id) = 가장 앞 살아 있는 반의 교강사 — 반 교강사 · 반을 바꾼 뒤 같은 트랜잭션에서. @c = 차수 */
export const SYNC_LEAD_TEACHER_SQL = `
  UPDATE cl SET teacher_id = ld.teacher_id, updated_at = SYSDATETIME()
    FROM dbo.classes cl
    OUTER APPLY (SELECT TOP (1) d.teacher_id FROM dbo.class_divisions d
                 WHERE d.class_id = cl.class_id AND d.is_deleted = 0 ORDER BY d.div_no) ld
    WHERE cl.class_id = @c AND EXISTS (SELECT cl.teacher_id EXCEPT SELECT ld.teacher_id);`;

/** 반 표시 — 「2반」, 미배정이면 「미배정」 */
export const divisionLabel = (divNo: number | null | undefined): string => (divNo ? `${divNo}반` : "미배정");
