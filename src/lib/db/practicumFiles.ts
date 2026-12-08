import "server-only";
import { PRACTICE_DOCS, type PracticeDocDbName, type PreStatus } from "@/lib/practiceDocs";
import { getPool, sql } from "./client";

/**
 * 실습 사전 서류 — dbo.practicum_files (DB 031) + dbo.practicum_records (DB 011).
 * 규칙은 031 파일 맨 위 주석: 서류마다 쓰는 파일 하나(replaced_at IS NULL), 올리면 doc_* = 1 · 묶음 상태 미제출 → 진행 중,
 * 묶음이 「완료」이거나 성적이 확정된 수강은 올리지 못함. 잠금 순서 enrollments → practicum_records → practicum_files.
 */

export interface PracticeFileRow {
  fileId: number;
  docType: PracticeDocDbName;
  fileName: string;
  fileSize: number;
  /** 한국 시각 YYYY.MM.DD */
  uploadedAt: string;
}

export interface PracticeEnrollment {
  enrollmentId: number;
  classId: number;
  courseName: string;
  semester: string;
  classNo: number;
  status: string;
  pre1: PreStatus;
  pre2: PreStatus;
  /** doc_* — 키는 practiceDocs 의 column */
  checked: Record<(typeof PRACTICE_DOCS)[number]["column"], boolean>;
  gradeConfirmed: boolean;
  files: PracticeFileRow[];
}

type BaseRow = Omit<PracticeEnrollment, "checked" | "files"> & {
  docTranscript: boolean;
  docPrivacy: boolean;
  docProfile: boolean;
  docSchedule: boolean;
  docAgency: boolean;
};

const KST_DOT = (col: string) => `REPLACE(CONVERT(CHAR(10), DATEADD(HOUR, 9, ${col}), 23), '-', '.')`;

/** 그 회원의 실습 과목 수강 (수강 취소 뺌, classId 를 주면 그 차수 하나) — 최근 학기부터 */
export async function listMyPracticeEnrollments(memberId: number, classId: number | null = null): Promise<PracticeEnrollment[]> {
  const pool = await getPool();
  const base = await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).query<BaseRow>(`
    SELECT e.enrollment_id AS enrollmentId, cl.class_id AS classId, co.name AS courseName, s.name AS semester,
      CAST(cl.class_no AS INT) AS classNo, e.status,
      ISNULL(p.pre1_status, N'미제출') AS pre1, ISNULL(p.pre2_status, N'미제출') AS pre2,
      CAST(ISNULL(p.doc_transcript, 0) AS BIT) AS docTranscript, CAST(ISNULL(p.doc_privacy, 0) AS BIT) AS docPrivacy,
      CAST(ISNULL(p.doc_profile, 0) AS BIT) AS docProfile, CAST(ISNULL(p.doc_schedule, 0) AS BIT) AS docSchedule,
      CAST(ISNULL(p.doc_agency, 0) AS BIT) AS docAgency,
      CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.conf_grades cg WHERE cg.enrollment_id = e.enrollment_id AND cg.confirmed_at IS NOT NULL)
                THEN 1 ELSE 0 END AS BIT) AS gradeConfirmed
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.semesters s ON s.semester_id = cl.semester_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    LEFT JOIN dbo.practicum_records p ON p.enrollment_id = e.enrollment_id
    WHERE e.member_id = @m AND co.is_practice = 1 AND e.status <> N'수강 취소'
      AND (@c IS NULL OR cl.class_id = @c)
    ORDER BY s.study_start DESC, e.enrollment_id DESC`);
  if (base.recordset.length === 0) return [];

  const req = pool.request();
  const ids = base.recordset.map((r, i) => {
    req.input(`e${i}`, sql.Int, r.enrollmentId);
    return `@e${i}`;
  });
  const files = await req.query<PracticeFileRow & { enrollmentId: number }>(`
    SELECT f.enrollment_id AS enrollmentId, f.file_id AS fileId, f.doc_type AS docType, f.file_name AS fileName,
      f.file_size AS fileSize, ${KST_DOT("f.created_at")} AS uploadedAt
    FROM dbo.practicum_files f
    WHERE f.enrollment_id IN (${ids.join(", ")}) AND f.replaced_at IS NULL`);

  return base.recordset.map((r) => ({
    enrollmentId: r.enrollmentId,
    classId: r.classId,
    courseName: r.courseName,
    semester: r.semester,
    classNo: r.classNo,
    status: r.status,
    pre1: r.pre1,
    pre2: r.pre2,
    gradeConfirmed: r.gradeConfirmed,
    checked: {
      doc_transcript: r.docTranscript,
      doc_privacy: r.docPrivacy,
      doc_profile: r.docProfile,
      doc_schedule: r.docSchedule,
      doc_agency: r.docAgency,
    },
    files: files.recordset
      .filter((f) => f.enrollmentId === r.enrollmentId)
      .map(({ fileId, docType, fileName, fileSize, uploadedAt }) => ({ fileId, docType, fileName, fileSize, uploadedAt })),
  }));
}

export type UploadOutcome = "ok" | "not-found" | "closed" | "confirmed" | "done";

/**
 * 서류 파일 올리기 — 한 트랜잭션.
 * not-found: 그 회원의 실습 수강이 아님 / closed: 수강 대기 · 수강 중이 아님 / confirmed: 성적 확정 / done: 그 묶음을 교강사가 완료로
 */
export async function uploadPracticeFile(
  memberId: number,
  classId: number,
  docType: PracticeDocDbName,
  file: { fileName: string; contentType: string; data: Buffer },
): Promise<UploadOutcome> {
  const doc = PRACTICE_DOCS.find((d) => d.dbName === docType);
  if (!doc) return "not-found";
  const preCol = doc.group === 1 ? "pre1_status" : "pre2_status";

  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    // 1) 수강 줄 잠금 — 그 회원 · 그 차수 · 실습 과목
    const e = await new sql.Request(tx).input("m", sql.Int, memberId).input("c", sql.Int, classId).query<{ enrollmentId: number; status: string; confirmed: boolean }>(`
      SELECT e.enrollment_id AS enrollmentId, e.status,
        CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.conf_grades cg WHERE cg.enrollment_id = e.enrollment_id AND cg.confirmed_at IS NOT NULL)
                  THEN 1 ELSE 0 END AS BIT) AS confirmed
      FROM dbo.enrollments e WITH (UPDLOCK, HOLDLOCK)
      JOIN dbo.classes cl ON cl.class_id = e.class_id
      JOIN dbo.courses co ON co.course_id = cl.course_id
      WHERE e.member_id = @m AND e.class_id = @c AND co.is_practice = 1 AND e.status <> N'수강 취소'`);
    const en = e.recordset[0];
    if (!en) return await rollback(tx, "not-found");
    if (en.confirmed) return await rollback(tx, "confirmed");
    if (en.status !== "수강 대기" && en.status !== "수강 중") return await rollback(tx, "closed");

    // 2) 실습 기록 줄 — 없으면 만든다(기본값), 있으면 잠근다
    const p = await new sql.Request(tx).input("e", sql.Int, en.enrollmentId).query<{ pre: string }>(`
      IF NOT EXISTS (SELECT 1 FROM dbo.practicum_records WITH (UPDLOCK, HOLDLOCK) WHERE enrollment_id = @e)
        INSERT INTO dbo.practicum_records (enrollment_id) VALUES (@e);
      SELECT ${preCol} AS pre FROM dbo.practicum_records WITH (UPDLOCK, HOLDLOCK) WHERE enrollment_id = @e;`);
    if (p.recordset[0]?.pre === "완료") return await rollback(tx, "done");

    // 3) 앞 파일은 바뀜 표시, 새 파일 넣기, 제출 표시 · 묶음 상태
    await new sql.Request(tx)
      .input("e", sql.Int, en.enrollmentId)
      .input("t", sql.NVarChar(20), docType)
      .input("name", sql.NVarChar(200), file.fileName)
      .input("ct", sql.NVarChar(100), file.contentType)
      .input("size", sql.Int, file.data.length)
      .input("data", sql.VarBinary(sql.MAX), file.data)
      .input("m", sql.Int, memberId).query(`
      UPDATE dbo.practicum_files SET replaced_at = SYSDATETIME()
        WHERE enrollment_id = @e AND doc_type = @t AND replaced_at IS NULL;
      INSERT INTO dbo.practicum_files (enrollment_id, doc_type, file_name, content_type, file_size, data, uploaded_by_member_id)
        VALUES (@e, @t, @name, @ct, @size, @data, @m);
      UPDATE dbo.practicum_records
        SET ${doc.column} = 1,
            ${preCol} = CASE WHEN ${preCol} = N'미제출' THEN N'진행 중' ELSE ${preCol} END
        WHERE enrollment_id = @e;`);
    await tx.commit();
    return "ok";
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  }
}

async function rollback(tx: InstanceType<typeof sql.Transaction>, outcome: UploadOutcome): Promise<UploadOutcome> {
  await tx.rollback();
  return outcome;
}

/** 내 서류 파일 받기 — 그 회원의 수강 파일만 (바뀐 옛 파일도 자기 것이면 받을 수 있다) */
export async function readMyPracticeFile(memberId: number, fileId: number): Promise<{ fileName: string; data: Buffer } | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("f", sql.Int, fileId).query<{ fileName: string; data: Buffer }>(`
    SELECT f.file_name AS fileName, f.data
    FROM dbo.practicum_files f
    JOIN dbo.enrollments e ON e.enrollment_id = f.enrollment_id
    WHERE f.file_id = @f AND e.member_id = @m`);
  return r.recordset[0] ?? null;
}
