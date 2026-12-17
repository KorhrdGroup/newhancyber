import "server-only";
import { PRACTICE_ALL_DOCS, practiceSlotsFor, type PracticeDocDbName, type PreStatus } from "@/lib/practiceDocs";
import { EVAL_LIST, LIST_SUBJECTS_SQL, RECOUNT_ATTEND_SQL, RECOUNT_DOCS_SQL, SAVE_SUBJECTS_SQL, type PracticumSubject } from "@/lib/practicumDocs";
import { getPool, sql } from "./client";

/**
 * 실습 사전 서류 — dbo.practicum_files (DB 031) + dbo.practicum_docs · practicum_doc_comments (DB 044) + dbo.practicum_records (DB 011).
 * 규칙은 044 파일 맨 위 주석(옛 PRA_CONT · PRA_COMM): 서류마다 상태 하나 · 쓰는 파일 하나(replaced_at IS NULL).
 * 학습자가 올리면 미제출 · 제출 → 제출, 수정요청 · 재제출 → 재제출. 「완료」 서류 · 성적 확정 수강은 올리지 못함.
 * doc_* · pre1/pre2_status 는 서류 상태에서 다시 센다(RECOUNT_DOCS_SQL — 관리자 · 교강사와 같은 SQL).
 * DB 056: 성적증명서는 이수 과목 체크 · 구분(신법/구법)도 함께, 실습기관현황서는 세 파일이 모두 있어야 제출로 바뀐다.
 *   평가표(현장방문평가 · 실습평가, EVAL_LIST)는 학습자에게 보이지 않는다 — 목록 · 내려받기에서 늘 뺀다.
 * 잠금 순서 enrollments → practicum_records → practicum_docs → practicum_files → 댓글.
 */

export interface PracticeFileRow {
  fileId: number;
  /** 서류 이름 — 실습기관현황서에 딸린 두 파일 종류도 온다(practiceSlotsFor) */
  docType: string;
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
  /** 사회복지 · 평생교육 (과목에서) */
  practiceType: string | null;
  /** 실습 예정 지역 */
  sido: string | null;
  gugun: string | null;
  /** 구분 신법 · 구법 (사회복지만, 아직이면 null) */
  lawType: string | null;
  /** 서류마다 DB 상태(044 — 줄이 없으면 빠짐) · 학습자 내용 · 댓글 수 */
  docs: Partial<Record<PracticeDocDbName, PracticeDocRecord>>;
  gradeConfirmed: boolean;
  files: PracticeFileRow[];
}

export interface PracticeDocRecord {
  /** 미제출 · 제출 · 수정요청 · 완료 · 재제출 */
  status: string;
  note: string | null;
  commentCount: number;
  /** 실습일지 점수 · 피드백 — 「완료」일 때만 (그 전에는 null, 교강사가 적어 둔 값이 미리 보이지 않게) */
  score: number | null;
  feedback: string | null;
}

type BaseRow = Omit<PracticeEnrollment, "docs" | "files">;

const KST_DOT = (col: string) => `REPLACE(CONVERT(CHAR(10), DATEADD(HOUR, 9, ${col}), 23), '-', '.')`;

/** 학습자에게 보이지 않는 파일 종류 (평가표) */
const HIDDEN_FILES = EVAL_LIST.map((x) => `N'${x.docType}'`).join(", ");

/** 그 회원의 실습 과목 수강 (수강 취소 뺌, classId 를 주면 그 차수 하나) — 최근 학기부터 */
export async function listMyPracticeEnrollments(memberId: number, classId: number | null = null): Promise<PracticeEnrollment[]> {
  const pool = await getPool();
  const base = await pool.request().input("m", sql.Int, memberId).input("c", sql.Int, classId).query<BaseRow>(`
    SELECT e.enrollment_id AS enrollmentId, cl.class_id AS classId, co.name AS courseName, s.name AS semester,
      CAST(cl.class_no AS INT) AS classNo, e.status,
      ISNULL(p.pre1_status, N'미제출') AS pre1, ISNULL(p.pre2_status, N'미제출') AS pre2,
      co.practice_type AS practiceType, p.sido, p.gugun, p.law_type AS lawType,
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
    WHERE f.enrollment_id IN (${ids.join(", ")}) AND f.replaced_at IS NULL AND f.doc_type NOT IN (${HIDDEN_FILES});
    SELECT d.enrollment_id AS enrollmentId, d.doc_type AS docType, d.status, d.note,
      CASE WHEN d.status = N'완료' THEN CAST(d.score AS FLOAT) END AS score,
      CASE WHEN d.status = N'완료' THEN d.feedback END AS feedback,
      (SELECT COUNT(*) FROM dbo.practicum_doc_comments c
        WHERE c.enrollment_id = d.enrollment_id AND c.doc_type = d.doc_type AND c.deleted_at IS NULL) AS commentCount
    FROM dbo.practicum_docs d
    WHERE d.enrollment_id IN (${ids.join(", ")});`);
  const [fileRows, docRows] = files.recordsets as unknown as [
    (PracticeFileRow & { enrollmentId: number })[],
    (PracticeDocRecord & { enrollmentId: number; docType: PracticeDocDbName })[],
  ];

  return base.recordset.map((r) => ({
    enrollmentId: r.enrollmentId,
    classId: r.classId,
    courseName: r.courseName,
    semester: r.semester,
    classNo: r.classNo,
    status: r.status,
    pre1: r.pre1,
    pre2: r.pre2,
    practiceType: r.practiceType,
    sido: r.sido,
    gugun: r.gugun,
    lawType: r.lawType,
    gradeConfirmed: r.gradeConfirmed,
    docs: Object.fromEntries(
      docRows.filter((d) => d.enrollmentId === r.enrollmentId).map((d) => [d.docType, { status: d.status, note: d.note, commentCount: d.commentCount, score: d.score, feedback: d.feedback }]),
    ),
    files: fileRows
      .filter((f) => f.enrollmentId === r.enrollmentId)
      .map(({ fileId, docType, fileName, fileSize, uploadedAt }) => ({ fileId, docType, fileName, fileSize, uploadedAt })),
  }));
}

/** law-changed: 창을 연 뒤 관리자 · 교강사가 구분을 바꿈 / partial: 파일은 들어갔지만 실습기관현황서의 다른 파일이 아직 없어 제출로 바뀌지 않음 */
export type UploadOutcome = "ok" | "partial" | "not-found" | "closed" | "confirmed" | "done" | "law-changed";

/** 서류마다 함께 저장하는 것 (DB 056) */
export interface UploadExtra {
  /** 실습기관현황서의 파일 칸 종류 — 없으면 서류 파일 */
  slotType?: string;
  /** 성적증명서 — 이수한 과목 번호 전부(다시 넣음) */
  subjects?: number[];
  /** 성적증명서(사회복지 과목만) — 구분. was 는 창을 열 때의 값(없으면 빈 글) */
  law?: { value: "신법" | "구법"; was: string };
}

/**
 * 서류 파일 올리기 — 한 트랜잭션.
 * note: 학습자 내용(옛 contents). undefined 면 앞에 적은 내용을 그대로 둔다(표에서 바로 올릴 때), null 이면 비운다.
 * not-found: 그 회원의 실습 수강이 아님 / closed: 수강 대기 · 수강 중이 아님 / confirmed: 성적 확정 / done: 그 서류가 「완료」
 */
export async function uploadPracticeFile(
  memberId: number,
  classId: number,
  docType: PracticeDocDbName,
  file: { fileName: string; contentType: string; data: Buffer },
  note?: string | null,
  extra: UploadExtra = {},
): Promise<UploadOutcome> {
  const doc = PRACTICE_ALL_DOCS.find((d) => d.dbName === docType);
  if (!doc) return "not-found";
  const slots = practiceSlotsFor(doc).map((x) => x.docType);
  const slotType = extra.slotType ?? docType;
  if (!slots.includes(slotType)) return "not-found";

  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    // 1) 수강 줄 잠금 — 그 회원 · 그 차수 · 실습 과목
    const en = await lockMyEnrollment(tx, memberId, classId);
    if (!en) return await rollback(tx, "not-found");
    if (en.confirmed) return await rollback(tx, "confirmed");
    if (en.status !== "수강 대기" && en.status !== "수강 중") return await rollback(tx, "closed");

    // 2) 실습 기록 줄 — 없으면 만든다(기본값), 있으면 잠근다. 3) 서류 줄 상태를 잠가 읽는다
    const d = await new sql.Request(tx).input("e", sql.Int, en.enrollmentId).input("t", sql.NVarChar(20), docType).query<{ status: string }>(`
      IF NOT EXISTS (SELECT 1 FROM dbo.practicum_records WITH (UPDLOCK, HOLDLOCK) WHERE enrollment_id = @e)
        INSERT INTO dbo.practicum_records (enrollment_id) VALUES (@e);
      SELECT law_type AS law FROM dbo.practicum_records WITH (UPDLOCK, HOLDLOCK) WHERE enrollment_id = @e;
      SELECT status FROM dbo.practicum_docs WITH (UPDLOCK, HOLDLOCK) WHERE enrollment_id = @e AND doc_type = @t;`);
    const docSet = d.recordsets as unknown as [{ law: string | null }[], { status: string }[]];
    const cur = docSet[1]?.[0]?.status ?? null;
    if (cur === "완료") return await rollback(tx, "done");
    const law = doc.id === "transcript" && en.practiceType === "사회복지" ? extra.law : undefined;
    if (law && (docSet[0]?.[0]?.law ?? "") !== law.was) return await rollback(tx, "law-changed");
    // 파일이 여러 개인 서류(실습기관현황서)는 이 파일까지 넣어 모두 있을 때만 제출로 — 아직이면 상태 그대로
    const req = new sql.Request(tx).input("e", sql.Int, en.enrollmentId);
    const others = slots.filter((x) => x !== slotType);
    const list = others.map((x, i) => {
      req.input(`t${i}`, sql.NVarChar(20), x);
      return `@t${i}`;
    });
    const have = others.length === 0 ? 0 : (await req.query<{ n: number }>(`
      SELECT COUNT(DISTINCT doc_type) AS n FROM dbo.practicum_files WITH (UPDLOCK, HOLDLOCK)
      WHERE enrollment_id = @e AND replaced_at IS NULL AND doc_type IN (${list.join(", ")})`)).recordset[0].n;
    const complete = have === others.length;
    // 옛 사이트와 같게 — 고쳐 내라고 한 서류(수정요청)나 이미 다시 낸 서류는 재제출, 그 밖은 제출
    const next = !complete ? (cur ?? "미제출") : cur === "수정요청" || cur === "재제출" ? "재제출" : "제출";

    // 4) 서류 상태, 앞 파일은 바뀜 표시, 새 파일 넣기, 5) doc_* · 묶음 상태 다시 세기
    await new sql.Request(tx)
      .input("e", sql.Int, en.enrollmentId)
      .input("t", sql.NVarChar(20), docType)
      .input("slot", sql.NVarChar(20), slotType)
      .input("st", sql.NVarChar(5), next)
      .input("setNote", sql.Bit, note !== undefined)
      .input("note", sql.NVarChar(1000), note ?? null)
      .input("name", sql.NVarChar(200), file.fileName)
      .input("ct", sql.NVarChar(100), file.contentType)
      .input("size", sql.Int, file.data.length)
      .input("data", sql.VarBinary(sql.MAX), file.data)
      .input("m", sql.Int, memberId).query(`
      IF EXISTS (SELECT 1 FROM dbo.practicum_docs WHERE enrollment_id = @e AND doc_type = @t)
        UPDATE dbo.practicum_docs SET status = @st, note = CASE WHEN @setNote = 1 THEN @note ELSE note END, updated_at = SYSDATETIME()
          WHERE enrollment_id = @e AND doc_type = @t;
      ELSE
        INSERT INTO dbo.practicum_docs (enrollment_id, doc_type, status, note) VALUES (@e, @t, @st, @note);
      UPDATE dbo.practicum_files SET replaced_at = SYSDATETIME()
        WHERE enrollment_id = @e AND doc_type = @slot AND replaced_at IS NULL;
      INSERT INTO dbo.practicum_files (enrollment_id, doc_type, file_name, content_type, file_size, data, uploaded_by_member_id)
        VALUES (@e, @slot, @name, @ct, @size, @data, @m);
      ${RECOUNT_DOCS_SQL("@e")}`);

    // 성적증명서 — 이수 과목 · 구분 (옛 praCompRun)
    if (doc.id === "transcript" && extra.subjects) {
      await new sql.Request(tx).input("e", sql.Int, en.enrollmentId).input("subjects", sql.NVarChar(sql.MAX), JSON.stringify(extra.subjects)).query(SAVE_SUBJECTS_SQL("@e", "@subjects"));
    }
    if (law) {
      // 구분이 바뀌면 오프라인 출석 점수(구법 80점)도 다시 센다. updated_at 은 관리자 성적 확정의 「가채점 뒤 바뀜」 검사가 본다
      await new sql.Request(tx).input("e", sql.Int, en.enrollmentId).input("law", sql.NVarChar(5), law.value).query(`
        UPDATE dbo.practicum_records SET law_type = @law, updated_at = SYSUTCDATETIME(), updated_by_teacher_id = NULL, updated_by_admin_id = NULL WHERE enrollment_id = @e AND ISNULL(law_type, N'') <> @law;
        ${RECOUNT_ATTEND_SQL("@e")}`);
    }
    await tx.commit();
    return complete ? "ok" : "partial";
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  }
}

/** 그 회원 · 그 차수의 실습 수강 줄을 잠가 읽는다 (수강 취소 뺌) */
async function lockMyEnrollment(tx: InstanceType<typeof sql.Transaction>, memberId: number, classId: number) {
  const e = await new sql.Request(tx).input("m", sql.Int, memberId).input("c", sql.Int, classId).query<{ enrollmentId: number; status: string; practiceType: string | null; confirmed: boolean }>(`
    SELECT e.enrollment_id AS enrollmentId, e.status, co.practice_type AS practiceType,
      CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.conf_grades cg WHERE cg.enrollment_id = e.enrollment_id AND cg.confirmed_at IS NOT NULL)
                THEN 1 ELSE 0 END AS BIT) AS confirmed
    FROM dbo.enrollments e WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    WHERE e.member_id = @m AND e.class_id = @c AND co.is_practice = 1 AND e.status <> N'수강 취소'`);
  return e.recordset[0] ?? null;
}

async function rollback(tx: InstanceType<typeof sql.Transaction>, outcome: UploadOutcome): Promise<UploadOutcome> {
  await tx.rollback();
  return outcome;
}

/** 내 서류 파일 받기 — 그 회원의 수강 파일만, 평가표(교강사 · 관리자가 올림)는 빼고 */
export async function readMyPracticeFile(memberId: number, fileId: number): Promise<{ fileName: string; data: Buffer } | null> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("f", sql.Int, fileId).query<{ fileName: string; data: Buffer }>(`
    SELECT f.file_name AS fileName, f.data
    FROM dbo.practicum_files f
    JOIN dbo.enrollments e ON e.enrollment_id = f.enrollment_id
    WHERE f.file_id = @f AND e.member_id = @m AND f.doc_type NOT IN (${HIDDEN_FILES})
      AND (f.replaced_at IS NULL OR f.uploaded_by_member_id = @m)`);
  return r.recordset[0] ?? null;
}

/** 성적증명서 창의 선이수 과목 + 내 이수 체크 (DB 056) — 그 회원의 수강이 아니면 빈 목록 */
export async function listMyPracticeSubjects(memberId: number, enrollmentId: number): Promise<PracticumSubject[]> {
  const pool = await getPool();
  const mine = await pool.request().input("m", sql.Int, memberId).input("e", sql.Int, enrollmentId)
    .query("SELECT 1 AS ok FROM dbo.enrollments WHERE enrollment_id = @e AND member_id = @m");
  if (mine.recordset.length === 0) return [];
  return (await pool.request().input("e", sql.Int, enrollmentId).query<PracticumSubject>(LIST_SUBJECTS_SQL("@e"))).recordset;
}

/** 실습 예정 지역 저장 (옛 praCityIn) — 시·도 · 군·구. 성적 확정 · 끝난 수강이면 막는다 */
export async function saveMyPracticeRegion(memberId: number, classId: number, sido: string, gugun: string | null): Promise<"ok" | "not-found" | "closed" | "confirmed"> {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const en = await lockMyEnrollment(tx, memberId, classId);
    if (!en) return await rollbackAs(tx, "not-found");
    if (en.confirmed) return await rollbackAs(tx, "confirmed");
    if (en.status !== "수강 대기" && en.status !== "수강 중") return await rollbackAs(tx, "closed");
    await new sql.Request(tx).input("e", sql.Int, en.enrollmentId).input("s", sql.NVarChar(20), sido).input("g", sql.NVarChar(30), gugun).query(`
      IF NOT EXISTS (SELECT 1 FROM dbo.practicum_records WITH (UPDLOCK, HOLDLOCK) WHERE enrollment_id = @e)
        INSERT INTO dbo.practicum_records (enrollment_id) VALUES (@e);
      UPDATE dbo.practicum_records SET sido = @s, gugun = @g WHERE enrollment_id = @e;`);
    await tx.commit();
    return "ok";
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  }
}

// ── 서류 댓글 (DB 044 practicum_doc_comments — 옛 PRA_COMM) ─────────

export interface PracticeDocComment {
  commentId: number;
  /** 「홍길동」 · 「OOO 교강사」 · 「운영팀」 */
  author: string;
  authorType: "member" | "teacher" | "admin";
  content: string;
  /** 한국 시각 YYYY.MM.DD HH:mm */
  createdAt: string;
  edited: boolean;
  mine: boolean;
}

/**
 * 그 서류의 댓글 — 최근 것부터(옛 화면과 같음), 지운 댓글 뺌. 그 회원의 수강이 아니면 빈 목록.
 * 교강사 · 관리자 이름은 「OOO 교강사」 · 「운영팀」으로 (관리자 개인 이름은 학습자에게 보이지 않음).
 */
export async function listMyDocComments(memberId: number, enrollmentId: number, docType: PracticeDocDbName): Promise<PracticeDocComment[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("e", sql.Int, enrollmentId).input("t", sql.NVarChar(20), docType)
    .query<Omit<PracticeDocComment, "mine" | "edited"> & { authorMemberId: number | null; edited: boolean }>(`
    SELECT c.comment_id AS commentId, c.author_type AS authorType, c.author_member_id AS authorMemberId, c.content,
      CASE c.author_type WHEN N'member' THEN ISNULL(m.name, N'학습자')
                         WHEN N'teacher' THEN ISNULL(t.name + N' 교강사', N'교강사')
                         ELSE N'운영팀' END AS author,
      REPLACE(CONVERT(CHAR(16), DATEADD(HOUR, 9, c.created_at), 120), '-', '.') AS createdAt,
      CAST(CASE WHEN c.updated_at IS NOT NULL THEN 1 ELSE 0 END AS BIT) AS edited
    FROM dbo.practicum_doc_comments c
    JOIN dbo.enrollments e ON e.enrollment_id = c.enrollment_id AND e.member_id = @m
    LEFT JOIN dbo.members m  ON m.member_id = c.author_member_id
    LEFT JOIN dbo.teachers t ON t.teacher_id = c.author_teacher_id
    WHERE c.enrollment_id = @e AND c.doc_type = @t AND c.deleted_at IS NULL
    ORDER BY c.created_at DESC, c.comment_id DESC`);
  return r.recordset.map(({ authorMemberId, ...c }) => ({ ...c, mine: c.authorType === "member" && authorMemberId === memberId }));
}

export type CommentOutcome = "ok" | "not-found" | "no-doc";

/** 댓글 쓰기 — 그 회원의 실습 수강(수강 취소 뺌)이고 서류 줄이 있을 때만(옛 「첨부 파일 제출 후 댓글을 등록해 주세요」) */
export async function addMyDocComment(memberId: number, classId: number, docType: PracticeDocDbName, content: string): Promise<CommentOutcome> {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const en = await lockMyEnrollment(tx, memberId, classId);
    if (!en) return await rollbackAs(tx, "not-found");
    const r = await new sql.Request(tx)
      .input("e", sql.Int, en.enrollmentId)
      .input("t", sql.NVarChar(20), docType)
      .input("m", sql.Int, memberId)
      .input("c", sql.NVarChar(2000), content).query<{ ok: number }>(`
      IF EXISTS (SELECT 1 FROM dbo.practicum_docs WITH (UPDLOCK, HOLDLOCK) WHERE enrollment_id = @e AND doc_type = @t)
      BEGIN
        INSERT INTO dbo.practicum_doc_comments (enrollment_id, doc_type, author_type, author_member_id, content)
          VALUES (@e, @t, N'member', @m, @c);
        SELECT 1 AS ok;
      END
      ELSE SELECT 0 AS ok;`);
    if (!r.recordset[0]?.ok) return await rollbackAs(tx, "no-doc");
    await tx.commit();
    return "ok";
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  }
}

/** 내 댓글 고치기(content) · 지우기(null — 숨김 삭제). 내 댓글 · 내 수강이 아니면 not-found */
export async function changeMyDocComment(memberId: number, commentId: number, content: string | null): Promise<"ok" | "not-found"> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("id", sql.Int, commentId).input("c", sql.NVarChar(2000), content).query(`
    UPDATE c SET
      content = ISNULL(@c, c.content),
      updated_at = CASE WHEN @c IS NULL THEN c.updated_at ELSE SYSDATETIME() END,
      deleted_at = CASE WHEN @c IS NULL THEN SYSDATETIME() ELSE NULL END
    FROM dbo.practicum_doc_comments c
    JOIN dbo.enrollments e ON e.enrollment_id = c.enrollment_id AND e.member_id = @m
    WHERE c.comment_id = @id AND c.author_type = N'member' AND c.author_member_id = @m AND c.deleted_at IS NULL`);
  return r.rowsAffected[0] > 0 ? "ok" : "not-found";
}

async function rollbackAs<T>(tx: InstanceType<typeof sql.Transaction>, outcome: T): Promise<T> {
  await tx.rollback();
  return outcome;
}
