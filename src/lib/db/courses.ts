import "server-only";
import { getPool, sql } from "./client";

/**
 * 수강신청 화면이 읽는 학기 · 차수 · 과목 — dbo.semesters · classes · courses · course_categories (DB 002 · 005 · 012).
 * 관리자(LMS 「학사일정 관리 · 차수 관리 · 과목 관리」)가 만들고, 홈페이지는 읽기만 한다.
 * 칸 이름과 뜻은 newhancyber-lms src/lib/db/semesters.ts · classes.ts · courses.ts 와 같다.
 * 이 파일은 DB 그대로 읽기만 하고, 화면 모양 · 캐시 · DB 가 없을 때 샘플 쓰기는 src/lib/courses.ts 가 한다.
 *
 * 「한국 오늘」은 DB 시각(UTC) + 9시간 — 한국은 서머타임이 없다.
 */

const KST_TODAY = "CAST(DATEADD(HOUR, 9, SYSUTCDATETIME()) AS DATE)";

export interface OpenSemesterRow {
  semesterId: number;
  name: string;
  /** YYYY-MM-DD (한국 날짜) */
  applyStart: string;
  applyEnd: string;
  studyStart: string;
  studyEnd: string;
  creditApplyDate: string | null;
  degreeApplyDate: string | null;
}

/**
 * 수강신청을 받을 학기 — 사용 중이고, 수강신청 마감일이 오늘(한국)이나 그 뒤이며, 사용 중인 차수가 하나라도 있는 학기.
 * 수강신청 시작이 빠른 순(지금 받는 학기 → 다음 학기).
 */
export async function readOpenSemesters(): Promise<OpenSemesterRow[]> {
  const pool = await getPool();
  const r = await pool.request().query<OpenSemesterRow>(`
    SELECT s.semester_id AS semesterId, s.name,
      CONVERT(CHAR(10), s.apply_start, 23) AS applyStart, CONVERT(CHAR(10), s.apply_end, 23) AS applyEnd,
      CONVERT(CHAR(10), s.study_start, 23) AS studyStart, CONVERT(CHAR(10), s.study_end, 23) AS studyEnd,
      CONVERT(CHAR(10), s.credit_apply_date, 23) AS creditApplyDate, CONVERT(CHAR(10), s.degree_apply_date, 23) AS degreeApplyDate
    FROM dbo.semesters s
    WHERE s.is_active = 1
      AND CAST(s.apply_end AS DATE) >= ${KST_TODAY}
      AND EXISTS (
        SELECT 1 FROM dbo.classes cl JOIN dbo.courses co ON co.course_id = cl.course_id
        WHERE cl.semester_id = s.semester_id AND cl.is_active = 1 AND co.is_active = 1)
    ORDER BY s.apply_start, s.study_start, s.semester_id`);
  return r.recordset;
}

/** 과목이 든 카테고리 한 줄 (course_category_map, DB 057) — 1차 › 2차 › 3차 */
export interface CourseCategoryPath {
  topId: number;
  top: string;
  topSort: number;
  /** 2차 — 1차에 바로 넣은 줄이거나 2차가 미사용이면 null */
  subId: number | null;
  sub: string | null;
  subSort: number | null;
  /** 3차 이름(전필 · 전선 · 교양) — 없거나 미사용이면 null */
  leaf: string | null;
}

export interface OpenClassRow {
  classId: number;
  semesterId: number;
  courseId: number;
  courseNo: string;
  name: string;
  classNo: number;
  credit: number;
  isPractice: boolean;
  /** 과목이 고른 카테고리 이름 (대표 카테고리의 끝 단계 — 3차까지 있으면 「전필」 같은 3차 이름) — 카테고리가 없으면 null */
  category: string | null;
  bachelorMajors: string | null;
  associateMajors: string | null;
  price: number;
  salePrice: number | null;
  capacity: number | null;
  /** 수강 취소를 뺀 수강 인원 (LMS 차수 관리와 같은 계산) */
  students: number;
  /** 「수강신청」 · 「마감임박」 · 「마감」 (LMS courseAdmin.ts CLASS_STATUSES) */
  status: string;
}

export interface OpenClassListRow extends OpenClassRow {
  /** 과목이 든 카테고리 모두 — 1차가 미사용이면 그 줄은 뺀다 */
  categories: CourseCategoryPath[];
}

/** 과목 co 의 카테고리 묶음을 JSON 으로 — 고른 단계(c)에서 위로 올라가 1차(t) · 2차(s) · 3차(l) 자리를 찾는다 */
const CATEGORY_PATHS = `(
        SELECT t.category_id AS topId, t.name AS [top], t.sort_order AS topSort,
          CASE WHEN s.is_active = 1 THEN s.category_id END AS subId, CASE WHEN s.is_active = 1 THEN s.name END AS sub, CASE WHEN s.is_active = 1 THEN s.sort_order END AS subSort,
          CASE WHEN s.is_active = 1 AND l.is_active = 1 THEN l.name END AS leaf
        FROM dbo.course_category_map m
        JOIN dbo.course_categories c ON c.category_id = m.category_id
        LEFT JOIN dbo.course_categories p ON p.category_id = c.parent_id
        JOIN dbo.course_categories t ON t.category_id = COALESCE(p.parent_id, c.parent_id, c.category_id)
        LEFT JOIN dbo.course_categories s ON s.category_id = CASE WHEN c.parent_id IS NULL THEN NULL WHEN p.parent_id IS NULL THEN c.category_id ELSE p.category_id END
        LEFT JOIN dbo.course_categories l ON l.category_id = CASE WHEN p.parent_id IS NOT NULL THEN c.category_id END
        WHERE m.course_id = co.course_id AND t.is_active = 1
        ORDER BY m.sort_order
        FOR JSON PATH, INCLUDE_NULL_VALUES)`;

/** 고른 학기들의 사용 중인 차수 (과목도 사용 중인 것만) — 과목 이름, 반 순 */
export async function readOpenClasses(semesterIds: number[]): Promise<OpenClassListRow[]> {
  const ids = semesterIds.filter((id) => Number.isInteger(id) && id > 0);
  if (ids.length === 0) return [];
  const pool = await getPool();
  const r = await pool.request().input("ids", ids.join(",")).query<OpenClassRow & { categoryJson: string | null }>(`
    SELECT cl.class_id AS classId, cl.semester_id AS semesterId, co.course_id AS courseId, co.course_no AS courseNo, co.name,
      CAST(cl.class_no AS INT) AS classNo, CAST(co.credit AS INT) AS credit, co.is_practice AS isPractice,
      cc.name AS category,
      co.bachelor_majors AS bachelorMajors, co.associate_majors AS associateMajors,
      cl.price, cl.sale_price AS salePrice, cl.capacity,
      (SELECT COUNT(*) FROM dbo.enrollments e WHERE e.class_id = cl.class_id AND e.status <> N'수강 취소') AS students,
      cl.status,
      ${CATEGORY_PATHS} AS categoryJson
    FROM dbo.classes cl
    JOIN dbo.courses co ON co.course_id = cl.course_id
    LEFT JOIN dbo.course_categories cc ON cc.category_id = co.category_id
    WHERE cl.semester_id IN (SELECT TRY_CAST(value AS INT) FROM STRING_SPLIT(@ids, ','))
      AND cl.is_active = 1 AND co.is_active = 1
    ORDER BY co.name, cl.class_no, cl.class_id`);
  return r.recordset.map(({ categoryJson, ...c }) => ({ ...c, categories: categoryJson ? (JSON.parse(categoryJson) as CourseCategoryPath[]) : [] }));
}

export interface CartClassRow extends OpenClassRow {
  semesterName: string;
  /** 같은 학기 · 같은 과목의 사용 중인 반 수 — 2개 이상이면 화면에 「n반」을 붙인다 (수강신청 화면과 같은 규칙) */
  siblingCount: number;
  /** 오늘(한국)이 수강신청 기간 안이고 학기 · 차수 · 과목이 모두 사용 중 — 지금 담거나 결제할 수 있는 차수 */
  applyOpen: boolean;
}

/**
 * 장바구니에 담긴 차수 — 화면을 그릴 때마다 DB 에서 다시 읽어 가격 · 마감 · 신청 기간을 지금 값으로 본다
 * (장바구니 쿠키에는 차수 번호만 있다). 없어진 차수는 빠진다. 사용자마다 달라서 캐시하지 않는다.
 */
export async function readCartClasses(classIds: number[]): Promise<CartClassRow[]> {
  const ids = classIds.filter((id) => Number.isInteger(id) && id > 0);
  if (ids.length === 0) return [];
  const pool = await getPool();
  const r = await pool.request().input("ids", ids.join(",")).query<CartClassRow>(`
    SELECT cl.class_id AS classId, cl.semester_id AS semesterId, s.name AS semesterName,
      co.course_id AS courseId, co.course_no AS courseNo, co.name,
      CAST(cl.class_no AS INT) AS classNo, CAST(co.credit AS INT) AS credit, co.is_practice AS isPractice,
      cc.name AS category, co.bachelor_majors AS bachelorMajors, co.associate_majors AS associateMajors,
      cl.price, cl.sale_price AS salePrice, cl.capacity,
      (SELECT COUNT(*) FROM dbo.enrollments e WHERE e.class_id = cl.class_id AND e.status <> N'수강 취소') AS students,
      cl.status,
      (SELECT COUNT(*) FROM dbo.classes x WHERE x.semester_id = cl.semester_id AND x.course_id = cl.course_id AND x.is_active = 1) AS siblingCount,
      CAST(CASE WHEN s.is_active = 1 AND cl.is_active = 1 AND co.is_active = 1
                 AND ${KST_TODAY} BETWEEN CAST(s.apply_start AS DATE) AND CAST(s.apply_end AS DATE)
           THEN 1 ELSE 0 END AS BIT) AS applyOpen
    FROM dbo.classes cl
    JOIN dbo.semesters s ON s.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    LEFT JOIN dbo.course_categories cc ON cc.category_id = co.category_id
    WHERE cl.class_id IN (SELECT TRY_CAST(value AS INT) FROM STRING_SPLIT(@ids, ','))`);
  return r.recordset;
}

export interface SamplePreviewRow {
  courseName: string;
  category: string | null;
  credit: number | null;
  bachelorMajors: string | null;
  associateMajors: string | null;
  price: number;
  salePrice: number | null;
  /** 관리자 과목 관리 「맛보기 주소」 (https, 없으면 null) */
  previewUrl: string | null;
  /** 맛보기 주소가 없을 때 쓸 콘텐츠 1주차 1차시 첫 쪽 — 콘텐츠가 「사용」일 때만 (없으면 null) */
  firstTitle: string | null;
  firstUrl: string | null;
}

/**
 * 맛보기 강의 — 수강신청 · 장바구니의 차수 번호로 과목을 찾는다. 로그인 없이 보는 화면이라 사용 중인 학기 · 차수 · 과목만.
 * 영상: 과목의 preview_url, 없으면 연결된 콘텐츠(사용 중)의 1주차 가장 앞 차시 · 첫 쪽 (옛 사이트 /vod/과목/pc/1/1.html 과 같은 자리).
 */
export async function readSamplePreview(classId: number): Promise<SamplePreviewRow | null> {
  const pool = await getPool();
  const r = await pool.request().input("c", sql.Int, classId).query<SamplePreviewRow>(`
    SELECT co.name AS courseName, cc.name AS category, CAST(co.credit AS INT) AS credit,
      co.bachelor_majors AS bachelorMajors, co.associate_majors AS associateMajors,
      cl.price, cl.sale_price AS salePrice, NULLIF(LTRIM(RTRIM(co.preview_url)), N'') AS previewUrl,
      CASE WHEN fp.pc_url IS NULL THEN NULL ELSE fl.title END AS firstTitle, fp.pc_url AS firstUrl
    FROM dbo.classes cl
    JOIN dbo.semesters s ON s.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    LEFT JOIN dbo.course_categories cc ON cc.category_id = co.category_id
    -- 1주차 가장 앞 차시 하나를 먼저 고르고, 그 차시 안에서만 첫 쪽 (차시에 쪽이 없으면 맛보기 없음 — 뒤 차시가 새지 않게)
    OUTER APPLY (
      SELECT TOP 1 l.lesson_id, CONCAT(l.week_no, N'주차 ', l.lesson_no, N'차시 · ', l.title) AS title
      FROM dbo.contents ct
      JOIN dbo.content_lessons l ON l.content_id = ct.content_id
      WHERE ct.content_id = co.content_id AND ct.is_active = 1 AND l.week_no = 1
      ORDER BY l.week_no, l.sort_order, l.lesson_no, l.lesson_id
    ) fl
    OUTER APPLY (
      SELECT TOP 1 p.pc_url FROM dbo.content_pages p WHERE p.lesson_id = fl.lesson_id ORDER BY p.page_no, p.page_id
    ) fp
    WHERE cl.class_id = @c AND s.is_active = 1 AND cl.is_active = 1 AND co.is_active = 1`);
  return r.recordset[0] ?? null;
}

export interface AnnualSemesterRow {
  semesterId: number;
  name: string;
  year: number | null;
  term: number | null;
  /** YYYY-MM-DD (한국 날짜) */
  applyStart: string;
  applyEnd: string;
  studyStart: string;
  studyEnd: string;
  creditApplyDate: string | null;
  degreeApplyDate: string | null;
  /** 학기 세부 일정 (DB 036, 관리자 학사일정 관리에서 넣음) — 비면 null */
  midExamStart: string | null;
  midExamEnd: string | null;
  finalExamStart: string | null;
  finalExamEnd: string | null;
  appealStart: string | null;
  appealEnd: string | null;
  gradeConfirmDate: string | null;
  /** 오늘(한국)이 수강신청 기간 안이고 사용 중인 차수(과목도 사용 중)가 있으면 1 — 수강신청 화면에서 받는 학기 */
  isOpen: boolean;
  /** 오늘(한국)이 수강신청 시작 전이면 1 */
  isUpcoming: boolean;
}

export interface AnnualExamRow {
  semesterId: number;
  kind: "중간고사" | "기말고사";
  /** 그 학기 차수들의 시험 시작 · 마감 가운데 가장 이른 · 늦은 날 (한국 날짜 YYYY-MM-DD) */
  firstDay: string | null;
  lastDay: string | null;
}

/**
 * 연간 학사일정 — 사용 중인 학기 가운데 학습이 올해(한국) 1월 1일 이후에 끝나는 학기, 학습 시작 순(최대 40개).
 * 시험 기간은 학기 칸에 없어서 그 학기 사용 중 차수의 중간 · 기말고사 기간(assessments, UTC)을 한국 날짜로 모은다.
 */
export async function readAnnualSchedule(): Promise<{ semesters: AnnualSemesterRow[]; exams: AnnualExamRow[] }> {
  const pool = await getPool();
  const r = await pool.request().query<AnnualSemesterRow>(`
    SELECT TOP 40 s.semester_id AS semesterId, s.name, CAST(s.year AS INT) AS year, CAST(s.term AS INT) AS term,
      CONVERT(CHAR(10), s.apply_start, 23) AS applyStart, CONVERT(CHAR(10), s.apply_end, 23) AS applyEnd,
      CONVERT(CHAR(10), s.study_start, 23) AS studyStart, CONVERT(CHAR(10), s.study_end, 23) AS studyEnd,
      CONVERT(CHAR(10), s.credit_apply_date, 23) AS creditApplyDate, CONVERT(CHAR(10), s.degree_apply_date, 23) AS degreeApplyDate,
      CONVERT(CHAR(10), s.mid_exam_start, 23) AS midExamStart, CONVERT(CHAR(10), s.mid_exam_end, 23) AS midExamEnd,
      CONVERT(CHAR(10), s.final_exam_start, 23) AS finalExamStart, CONVERT(CHAR(10), s.final_exam_end, 23) AS finalExamEnd,
      CONVERT(CHAR(10), s.appeal_start, 23) AS appealStart, CONVERT(CHAR(10), s.appeal_end, 23) AS appealEnd,
      CONVERT(CHAR(10), s.grade_confirm_date, 23) AS gradeConfirmDate,
      CAST(CASE WHEN ${KST_TODAY} BETWEEN CAST(s.apply_start AS DATE) AND CAST(s.apply_end AS DATE)
        AND EXISTS (SELECT 1 FROM dbo.classes cl JOIN dbo.courses co ON co.course_id = cl.course_id
                    WHERE cl.semester_id = s.semester_id AND cl.is_active = 1 AND co.is_active = 1)
        THEN 1 ELSE 0 END AS BIT) AS isOpen,
      CAST(CASE WHEN ${KST_TODAY} < CAST(s.apply_start AS DATE) THEN 1 ELSE 0 END AS BIT) AS isUpcoming
    FROM dbo.semesters s
    WHERE s.is_active = 1
      AND CAST(s.study_end AS DATE) >= DATEFROMPARTS(YEAR(${KST_TODAY}), 1, 1)
    ORDER BY s.study_start, s.apply_start, s.semester_id`);
  const semesters = r.recordset;
  if (semesters.length === 0) return { semesters, exams: [] };
  const req = pool.request();
  const ids = semesters.map((s, i) => {
    req.input(`s${i}`, sql.Int, s.semesterId);
    return `@s${i}`;
  });
  const e = await req.query<AnnualExamRow>(`
    SELECT cl.semester_id AS semesterId, a.kind,
      CONVERT(CHAR(10), MIN(DATEADD(HOUR, 9, COALESCE(a.open_at, a.close_at))), 23) AS firstDay,
      CONVERT(CHAR(10), MAX(DATEADD(HOUR, 9, COALESCE(a.close_at, a.open_at))), 23) AS lastDay
    FROM dbo.assessments a
    JOIN dbo.classes cl ON cl.class_id = a.class_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    WHERE a.kind IN (N'중간고사', N'기말고사') AND cl.is_active = 1 AND co.is_active = 1
      AND (a.open_at IS NOT NULL OR a.close_at IS NOT NULL)
      AND cl.semester_id IN (${ids.join(", ")})
    GROUP BY cl.semester_id, a.kind`);
  return { semesters, exams: e.recordset };
}
