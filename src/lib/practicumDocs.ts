/**
 * 실습 사전 서류 상태 · 댓글 규칙 (DB 044 — 옛 PRA_CONT · PRA_COMM).
 * 관리자 · 교강사 사이트가 같은 파일을 쓴다(newhancyber-lms · newhancyber-tor src/lib/practicumDocs.ts — 고치면 두 곳 다).
 * 홈페이지(newhancyber src/lib/practiceDocs.ts)도 같은 다시 세기 SQL 을 쓴다.
 *
 *  상태: 미제출 · 제출 · 수정요청 · 완료 · 재제출 (줄이 없으면 미제출)
 *  학습자가 올리면 미제출 · 제출 → 제출, 수정요청 · 재제출 → 재제출. 완료면 못 올림.
 *  교강사 · 관리자는 상태를 골라 저장(파일을 대신 올리거나 바꿀 수도 있음) — 처리자 · 처리 시각이 남고, 완료면 완료 시각.
 *  practicum_records 의 doc_* · pre1/pre2_status 는 서류 상태에서 다시 센다(RECOUNT_DOCS_SQL).
 *
 *  실습일지(DB 045 — 옛 PRA_CONT 078008)도 같은 서류 줄 하나(doc_type 「실습일지」)로 다룬다. 사전 서류 묶음에는 들지 않고,
 *  「완료」로 저장할 때 점수(0~100) · 피드백을 꼭 넣는다. journal_status · journal_score 도 RECOUNT_DOCS_SQL 이 다시 센다.
 *  오프라인 출석 점수(offline_attend_score)는 평가회 출석에서 다시 센다(RECOUNT_ATTEND_SQL — 옛 praAttendRun).
 *
 *  DB 056: 성적증명서에는 이수 과목 체크 + 구분(신법/구법, 사회복지만), 실습기관현황서에는 파일 세 개(AGENCY_EXTRA_FILES),
 *  현장방문평가 · 실습평가(EVAL_LIST)는 교강사 · 관리자가 점수 + 평가표 파일로 저장한다(학습자에게 안 보임).
 */

export const PRACTICUM_DOC_LIST = [
  { key: "transcript", docType: "성적증명서", label: "성적증명서", group: 1, column: "doc_transcript" },
  { key: "privacy", docType: "개인정보동의서", label: "개인정보활용동의서", group: 1, column: "doc_privacy" },
  { key: "profile", docType: "실습생 프로파일", label: "실습생 프로파일", group: 1, column: "doc_profile" },
  { key: "schedule", docType: "실습 일정표", label: "실습일정표", group: 2, column: "doc_schedule" },
  { key: "agency", docType: "실습 기관 현황서", label: "실습기관현황서", group: 2, column: "doc_agency" },
] as const;

/** 실습일지 — 사전 서류 묶음 밖(group 0 · doc_* 칸 없음). 점수 · 피드백이 붙는다 */
export const JOURNAL_DOC = { key: "journal", docType: "실습일지", label: "실습일지", group: 0, column: null } as const;
/** 서류 창이 다루는 모든 서류 (사전 서류 5 + 실습일지) */
export const ALL_DOC_LIST = [...PRACTICUM_DOC_LIST, JOURNAL_DOC] as const;

export type PracticumDocKey = (typeof ALL_DOC_LIST)[number]["key"];
export type PracticumDocType = (typeof ALL_DOC_LIST)[number]["docType"];
export const docByKey = (key: string) => ALL_DOC_LIST.find((d) => d.key === key) ?? null;
export const docByType = (docType: string) => ALL_DOC_LIST.find((d) => d.docType === docType) ?? null;
export const isJournal = (d: { key: string } | null | undefined) => d?.key === JOURNAL_DOC.key;

/**
 * 실습기관현황서에 딸린 파일 (옛 078006 · 078007) — 서류 상태 줄은 「실습 기관 현황서」 하나.
 * 학습자는 세 파일이 모두 있어야 제출(재제출)로 바뀐다.
 */
export const AGENCY_EXTRA_FILES = [
  { key: "agencyConfirm", docType: "실습 기관 선정 확인서", label: "실습 기관 선정 확인서" },
  { key: "supervisorLicense", docType: "실습 지도자 자격증 사본", label: "실습 지도자 자격증 사본" },
] as const;
export const isAgency = (d: { key: string } | null | undefined) => d?.key === "agency";
export const isTranscript = (d: { key: string } | null | undefined) => d?.key === "transcript";
export interface FileSlot {
  key: string;
  docType: string;
  label: string;
}
/** 그 서류 창에서 다루는 파일 칸 — 실습기관현황서만 셋, 나머지는 하나 */
export const fileSlotsFor = (d: { key: string; docType: string; label: string }): FileSlot[] => [
  { key: d.key, docType: d.docType, label: d.label },
  ...(isAgency(d) ? AGENCY_EXTRA_FILES : []),
];

/** 평가표 (옛 popPraVt 078009 · popPraEv 078010) — 점수 칸은 practicum_records 의 <column>_score */
export const EVAL_LIST = [
  { key: "site", docType: "현장방문평가표", label: "현장방문평가", column: "site" },
  { key: "eval", docType: "실습평가표", label: "실습평가", column: "eval" },
] as const;
export type PracticumEvalKey = (typeof EVAL_LIST)[number]["key"];
export const evalByKey = (key: string) => EVAL_LIST.find((x) => x.key === key) ?? null;

/** 구법 대상자 기준 (옛 popPraComp 안내 글) */
export const LAW_NOTICE = [
  "가. 2019년 12월 31일 개강일 이전 수강한 과목 중 선 이수한 과목이 있는 경우",
  "나. 구법 대상자일 경우 2019년 12월 31일 이전에 수강과목 중 빨간색(「구법 제외」)인 과목은 선택과목에서 제외됩니다.",
] as const;

/** 선이수 과목 한 줄 (DB 056 practicum_subjects + 그 수강의 이수 체크) */
export interface PracticumSubject {
  subjectId: number;
  kind: "필수" | "선택";
  name: string;
  /** 구법 대상자의 선택과목에서 빠지는 과목 */
  oldLawExcluded: boolean;
  checked: boolean;
}

/** 그 수강의 선이수 과목 목록 + 이수 체크 — 실습 종류는 과목에서 읽는다. 필수 먼저, 이름순(옛 화면과 같음). e 는 수강 번호 파라미터 */
export const LIST_SUBJECTS_SQL = (e: string) => `
    SELECT s.subject_id AS subjectId, s.kind, s.name, s.old_law_excluded AS oldLawExcluded,
           CAST(CASE WHEN c.subject_id IS NULL THEN 0 ELSE 1 END AS BIT) AS checked
    FROM dbo.enrollments e
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    JOIN dbo.practicum_subjects s ON s.practice_type = co.practice_type AND s.is_active = 1
    LEFT JOIN dbo.practicum_subject_checks c ON c.enrollment_id = e.enrollment_id AND c.subject_id = s.subject_id
    WHERE e.enrollment_id = ${e}
    ORDER BY CASE s.kind WHEN N'필수' THEN 1 ELSE 2 END, s.name;`;

/**
 * 이수 과목 다시 넣기 — 그 수강의 체크를 지우고 다시 넣는다(옛 praCompRun). list 는 과목 번호 JSON 배열 파라미터(@subjects 등).
 * 그 실습 종류 · 쓰는 과목(is_active)만. 쓰지 않는 과목의 옛 체크는 그대로 둔다. 수강 · 서류 줄을 잠근 트랜잭션 안에서 부른다.
 */
export const SAVE_SUBJECTS_SQL = (e: string, list: string) => `
    DELETE c FROM dbo.practicum_subject_checks c
    JOIN dbo.practicum_subjects s ON s.subject_id = c.subject_id AND s.is_active = 1
    WHERE c.enrollment_id = ${e};
    INSERT INTO dbo.practicum_subject_checks (enrollment_id, subject_id)
    SELECT ${e}, s.subject_id
    FROM dbo.practicum_subjects s
    WHERE s.is_active = 1
      AND s.subject_id IN (SELECT TRY_CONVERT(INT, j.value) FROM OPENJSON(${list}) j)
      AND s.practice_type = (SELECT co.practice_type FROM dbo.enrollments e JOIN dbo.classes cl ON cl.class_id = e.class_id
                             JOIN dbo.courses co ON co.course_id = cl.course_id WHERE e.enrollment_id = ${e});`;

/** 폼의 이수 과목 체크(name="subject") → 과목 번호 (겹침 · 잘못된 값 뺌, 100개까지) */
export const parseSubjectIds = (values: readonly unknown[]): number[] =>
  [...new Set(values.map((v) => Number(v)).filter((n) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647))].slice(0, 100);

/** 실습일지 점수 · 피드백 길이 */
export const JOURNAL_FEEDBACK_MAX = 2000;
/** 실습일지 · 현장방문평가 · 실습평가 점수 — 0~100 정수 (옛 화면: 숫자 3자리 · 100 까지). 아니면 null */
export function parseJournalScore(v: string): number | null {
  const t = v.trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  const n = Number(t);
  return n <= 100 ? n : null;
}

export const DOC_STATUSES = ["미제출", "제출", "수정요청", "완료", "재제출"] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];
export const isDocStatus = (v: string): v is DocStatus => (DOC_STATUSES as readonly string[]).includes(v);

/** 배지 색 — 완료 초록 · 수정요청 빨강 · 제출 · 재제출 파랑(확인할 것) · 미제출 회색 */
export function docStatusTone(s: string): "neutral" | "brand" | "success" | "danger" {
  if (s === "완료") return "success";
  if (s === "수정요청") return "danger";
  if (s === "제출" || s === "재제출") return "brand";
  return "neutral";
}

/** 댓글 · 학습자 내용 길이 */
export const DOC_COMMENT_MAX = 2000;

/** 교강사 · 관리자가 대신 올리는 서류 파일 — 옛 관리자 화면과 같은 형식, 한 파일 4MB(서버 액션 한도) */
export const DOC_FILE_EXTENSIONS = ["pdf", "jpg", "jpeg", "png", "hwp", "hwpx", "doc", "docx", "xls", "xlsx"] as const;
/** 한 번에 보내는 파일 합계 — 서버 액션 한도(4.5MB) 안 */
export const DOC_FILE_TOTAL_MAX = 4 * 1024 * 1024;
/** zip 도 받는 서류 (옛 extChkWithZip — 성적증명서 · 실습생 프로파일 · 실습일정표 · 실습일지 · 평가표) */
export const ZIP_FILE_EXTENSIONS = [...DOC_FILE_EXTENSIONS, "zip"] as const;
const ZIP_KEYS: readonly string[] = ["transcript", "profile", "schedule", "journal", "site", "eval"];
export const acceptsZip = (d: { key: string } | null | undefined) => Boolean(d && ZIP_KEYS.includes(d.key));
/** 그 서류에서 받는 확장자 · 고르기 칸 accept · 안내 글 */
export const fileExtensionsFor = (d: { key: string } | null | undefined): readonly string[] =>
  acceptsZip(d) ? ZIP_FILE_EXTENSIONS : DOC_FILE_EXTENSIONS;
export const fileAcceptFor = (d: { key: string } | null | undefined) => fileExtensionsFor(d).map((e) => `.${e}`).join(",");
export const fileKindsText = (d: { key: string } | null | undefined) =>
  `pdf · 그림(jpg · png) · 한글 · 워드 · 엑셀${acceptsZip(d) ? " · zip" : ""}`;

/**
 * 그 수강의 practicum_records 서류 칸을 서류 상태에서 다시 센다 — 서류 상태를 바꾼 트랜잭션 안에서 부른다(줄이 있어야 함).
 *   doc_* = 제출 · 재제출 · 완료면 1
 *   pre1/pre2 = 묶음 서류가 모두 완료면 완료, 하나라도 미제출이 아니면 진행 중, 아니면 미제출
 *   journal_status = 실습일지 상태(재제출은 제출), journal_score = 실습일지가 완료일 때의 점수
 * e 는 수강 번호 파라미터(@e 등). 바뀐 값이 없으면 줄을 건드리지 않는다(row_version · 수정 시각 그대로).
 */
export const RECOUNT_DOCS_SQL = (e: string, setExtra = "") => {
  const has = (docType: string) =>
    `CASE WHEN EXISTS (SELECT 1 FROM dbo.practicum_docs d WHERE d.enrollment_id = ${e} AND d.doc_type = N'${docType}'
                       AND d.status IN (N'제출', N'재제출', N'완료')) THEN 1 ELSE 0 END`;
  const group = (g: 1 | 2) => {
    const types = PRACTICUM_DOC_LIST.filter((d) => d.group === g).map((d) => `N'${d.docType}'`);
    return `CASE WHEN (SELECT COUNT(*) FROM dbo.practicum_docs d WHERE d.enrollment_id = ${e}
                         AND d.doc_type IN (${types.join(", ")}) AND d.status = N'완료') = ${types.length} THEN N'완료'
                 WHEN EXISTS (SELECT 1 FROM dbo.practicum_docs d WHERE d.enrollment_id = ${e}
                         AND d.doc_type IN (${types.join(", ")}) AND d.status <> N'미제출') THEN N'진행 중'
                 ELSE N'미제출' END`;
  };
  // 실습일지 — 상태는 실습 기록 칸의 값으로(재제출은 「제출」 — 011 CHECK 안에서), 점수는 완료일 때만
  const journal = (what: "status" | "score") => {
    const j = `(SELECT d.status FROM dbo.practicum_docs d WHERE d.enrollment_id = ${e} AND d.doc_type = N'${JOURNAL_DOC.docType}')`;
    return what === "status"
      ? `CASE ${j} WHEN N'완료' THEN N'완료' WHEN N'수정요청' THEN N'수정요청' WHEN N'제출' THEN N'제출' WHEN N'재제출' THEN N'제출' ELSE N'미제출' END`
      : `(SELECT d.score FROM dbo.practicum_docs d WHERE d.enrollment_id = ${e} AND d.doc_type = N'${JOURNAL_DOC.docType}' AND d.status = N'완료')`;
  };
  return `
    ;WITH n AS (
      SELECT ${PRACTICUM_DOC_LIST.map((d) => `${has(d.docType)} AS ${d.column}`).join(",\n             ")},
             ${group(1)} AS pre1_status, ${group(2)} AS pre2_status,
             ${journal("status")} AS journal_status, ${journal("score")} AS journal_score)
    UPDATE p SET
      ${PRACTICUM_DOC_LIST.map((d) => `${d.column} = n.${d.column}`).join(", ")},
      pre1_status = n.pre1_status, pre2_status = n.pre2_status,
      journal_status = n.journal_status, journal_score = n.journal_score${setExtra}
    FROM dbo.practicum_records p CROSS JOIN n
    WHERE p.enrollment_id = ${e}
      AND EXISTS (SELECT p.doc_transcript, p.doc_privacy, p.doc_profile, p.doc_schedule, p.doc_agency, p.pre1_status, p.pre2_status,
                         p.journal_status, p.journal_score
                  EXCEPT SELECT n.doc_transcript, n.doc_privacy, n.doc_profile, n.doc_schedule, n.doc_agency, n.pre1_status, n.pre2_status,
                         n.journal_status, n.journal_score);`;
};

/**
 * 오프라인 출석 점수(offline_attend_score, 0~100)를 평가회 출석에서 다시 센다 — 옛 praAttendRun 과 같은 규칙.
 *   사회복지: OT · 중간평가회 · 최종평가회 모두 출석이면 100, 구법은 중간평가회만 빠지면 80, 그 밖 0
 *   평생교육: OT 출석이면 100, 아니면 0
 *   출석을 하나도 정하지 않았으면(모두 미정) 비운다.
 * 실습 종류는 수강 → 차수 → 과목에서 읽는다. e 는 수강 번호 파라미터. 출석 · 구분을 바꾼 트랜잭션 안에서 부른다.
 * 여러 수강이면 e 에 "p.enrollment_id" 대신 IN 조건을 쓰지 말고 RECOUNT_ATTEND_WHERE 를 쓴다.
 */
export const RECOUNT_ATTEND_SQL = (e: string) => RECOUNT_ATTEND_WHERE(`p.enrollment_id = ${e}`);

/** 오프라인 출석 점수 다시 세기 — where 는 practicum_records p 에 대한 조건(예: p.enrollment_id IN (@id0, @id1)) */
export const RECOUNT_ATTEND_WHERE = (where: string) => `
    UPDATE p SET offline_attend_score = n.score
    FROM dbo.practicum_records p
    JOIN dbo.enrollments e ON e.enrollment_id = p.enrollment_id
    JOIN dbo.classes cl ON cl.class_id = e.class_id
    JOIN dbo.courses co ON co.course_id = cl.course_id
    CROSS APPLY (SELECT CASE
        WHEN p.ot_attended IS NULL AND p.mid_meeting_attended IS NULL AND p.final_meeting_attended IS NULL THEN NULL
        WHEN co.practice_type = N'사회복지' THEN
          CASE WHEN p.ot_attended = 1 AND p.mid_meeting_attended = 1 AND p.final_meeting_attended = 1 THEN 100
               WHEN p.law_type = N'구법' AND p.ot_attended = 1 AND ISNULL(p.mid_meeting_attended, 0) = 0 AND p.final_meeting_attended = 1 THEN 80
               ELSE 0 END
        ELSE CASE WHEN p.ot_attended = 1 THEN 100 ELSE 0 END END AS score) n
    WHERE ${where}
      AND EXISTS (SELECT p.offline_attend_score EXCEPT SELECT n.score);`;
