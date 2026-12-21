/**
 * 반 배정 · 분반 (DB 046 — 옛 CLS_DIV · STD_MAS.cls_div_idx). 세 사이트(홈페이지 · 관리자 · 교강사) 같은 파일 — 고치면 세 곳 다.
 *
 * 차수(classes) 안에 반(class_divisions) 1반 · 2반 …, 수강(enrollments.division_id) = 배정된 반(NULL = 미배정).
 * 반 정원 = classes.div_capacity (NULL = 제한 없음 — 옛 자료만). 반 수강생은 수강 취소를 뺀 수.
 */

/** 반에 든 학습자 수 (수강 취소 뺌) — d 는 dbo.class_divisions */
export const DIVISION_COUNT_SQL = (d = "d") =>
  `(SELECT COUNT(*) FROM dbo.enrollments dx WHERE dx.division_id = ${d}.division_id AND dx.status <> N'수강 취소')`;

/** 저절로 만드는 반은 한 차수에 이만큼까지 (옛 inc/cls_div_auto.asp CLS_DIV_AUTO_MAX) */
export const DIVISION_AUTO_MAX = 4;

/** 새 반 하나 — 번호 = 살아 있는 반 가운데 가장 큰 번호 + 1, 교강사는 비움(관리자 「반 배정」 창에서 정함). 조교는 차수에 한 명이라 따로 넣지 않는다 */
const NEW_DIVISION_SQL = `
      INSERT INTO dbo.class_divisions (class_id, div_no)
        SELECT @dvC, ISNULL(MAX(div_no), 0) + 1 FROM dbo.class_divisions WHERE class_id = @dvC AND is_deleted = 0;`;

/**
 * 결제 · 입금 확인 · 과목 변경 뒤, 반이 없는 수강을 반에 저절로 넣는다 (옛 inc/cls_div_auto.asp — 12/4 반 자동 배정 · 12/7 미리 만들기).
 *   1. 1반부터 차례로 「반 수강생 + 1 ≤ 반 정원」인 첫 반
 *   2. 다 찼고 반이 DIVISION_AUTO_MAX 개보다 적으면 새 반을 만들어 넣는다
 *   3. 그래도 자리가 없으면 학습자가 가장 적은 반에 정원을 넘겨 넣는다 — 반 때문에 결제가 막히지 않는다
 *   4. 넣은 뒤 반이 모두 찼으면 다음 반을 미리 만든다(다음 학습자가 오기 전에 교강사를 정할 수 있게). 차수 정원이 찼거나 반 정원이 없으면 안 만든다
 *
 * where — 배정할 수강을 고르는 조건(별칭 e). 수강 취소 · 이미 반이 있는 수강, **한 번이라도 배정된 적 있는 수강**
 * (division_assigned_at 있음 — 관리자가 반 배정 창에서 일부러 빼 둔 학습자)은 알아서 뺀다. 새로 만든 수강은 비어 있고,
 * 수강 취소에서 되살리거나 과목 변경으로 옮긴 수강은 부르는 쪽이 division_id · division_assigned_at 을 함께 비운다.
 * 트랜잭션 안에서만, 한 배치에 한 번만 부른다 (변수 이름이 겹친다).
 * 잠금: 부르는 곳(홈페이지 결제 · 관리자 입금 확인 · 과목 변경)과 반 배정 창이 모두 먼저 classes 줄을 UPDLOCK 하므로
 * 같은 차수의 마지막 자리 · 새 반 번호는 차수 잠금이 지킨다 — 여기서는 반 · 수강 줄에 범위 잠금을 걸지 않는다(옆 차수까지 잠그지 않게).
 */
export const ASSIGN_DIVISIONS_SQL = (where: string) => `
  DECLARE @dvE INT, @dvC INT, @dvD INT;
  WHILE 1 = 1
  BEGIN
    SET @dvE = NULL;
    SELECT TOP (1) @dvE = e.enrollment_id, @dvC = e.class_id
      FROM dbo.enrollments e
      WHERE e.status <> N'수강 취소' AND e.division_id IS NULL AND e.division_assigned_at IS NULL AND (${where})
      ORDER BY e.enrollment_id;
    IF @dvE IS NULL BREAK;
    IF NOT EXISTS (SELECT 1 FROM dbo.class_divisions d JOIN dbo.classes k ON k.class_id = d.class_id
                   WHERE d.class_id = @dvC AND d.is_deleted = 0 AND (k.div_capacity IS NULL OR ${DIVISION_COUNT_SQL()} < k.div_capacity))
       AND (SELECT COUNT(*) FROM dbo.class_divisions WHERE class_id = @dvC AND is_deleted = 0) < ${DIVISION_AUTO_MAX}
    BEGIN${NEW_DIVISION_SQL}
    END
    -- 자리 있는 첫 반, 없으면 학습자가 가장 적은 반
    SET @dvD = (SELECT TOP (1) d.division_id
                FROM dbo.class_divisions d
                JOIN dbo.classes k ON k.class_id = d.class_id
                CROSS APPLY (SELECT ${DIVISION_COUNT_SQL()} AS n) c
                WHERE d.class_id = @dvC AND d.is_deleted = 0
                ORDER BY CASE WHEN k.div_capacity IS NULL OR c.n < k.div_capacity THEN 0 ELSE c.n + 1 END, d.div_no);
    UPDATE dbo.enrollments SET division_id = @dvD, division_assigned_at = SYSDATETIME()
      WHERE enrollment_id = @dvE;
    -- 이 학습자로 반이 모두 찼으면 다음 반을 미리
    IF EXISTS (SELECT 1 FROM dbo.classes k
               WHERE k.class_id = @dvC AND k.div_capacity IS NOT NULL
                 AND (k.capacity IS NULL OR (SELECT COUNT(*) FROM dbo.enrollments x WHERE x.class_id = k.class_id AND x.status <> N'수강 취소') < k.capacity)
                 AND (SELECT COUNT(*) FROM dbo.class_divisions n WHERE n.class_id = k.class_id AND n.is_deleted = 0) < ${DIVISION_AUTO_MAX}
                 AND NOT EXISTS (SELECT 1 FROM dbo.class_divisions d
                                 WHERE d.class_id = k.class_id AND d.is_deleted = 0 AND ${DIVISION_COUNT_SQL()} < k.div_capacity))
    BEGIN${NEW_DIVISION_SQL}
    END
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
