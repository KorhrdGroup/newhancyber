import "server-only";
import { getPool, sql } from "./client";

/**
 * 실습기관 안내(사회복지현장실습 선정기관) · 실습 서류 서식 — DB 066. 로그인 없이 보는 공개 자료만.
 * 관리자 「홈페이지 관리 › 실습기관 · 서식 관리」에서 바꾼다. 옛 사이트: stdSup/practiceOrgList · practiceOrgView
 */

export const ORG_PAGE_SIZE = 20;

export interface OrgListRow {
  no: string;
  area: string;
  city: string;
  name: string;
  kind: string;
  selectedOn: string | null;
}

export interface OrgDetail extends OrgListRow {
  orgType: string | null;
  address: string | null;
  supervisors: string | null;
  validFrom: string | null;
  validTo: string | null;
  baseDate: string;
}

/** 선정 유효기간이 끝난 기관은 목록 · 상세 · 연락처에서 뺀다 (옛 practiceOrg_inc.asp po_IsActive — 한국 날짜) */
const ACTIVE = (o: string) => `(${o}.valid_to IS NULL OR ${o}.valid_to >= CAST(DATEADD(HOUR, 9, SYSUTCDATETIME()) AS DATE))`;

const DAY = (c: string) => `CONVERT(CHAR(10), ${c}, 23)`;

/** LIKE 특수 글자를 글자 그대로 */
const like = (q: string) => `%${q.replace(/[[\]%_\\]/g, (c) => `\\${c}`)}%`;

/** 목록 — 지역 · 검색어(기관명 또는 주소 · 시군구) · 쪽. 전체 수와 기준일도 */
export async function listOrgs(f: { area: string | null; q: string; scope: "name" | "address"; page: number }): Promise<{
  rows: OrgListRow[];
  total: number;
  all: number;
  baseDate: string | null;
}> {
  const pool = await getPool();
  const where = `${ACTIVE("o")} AND (@area IS NULL OR o.area = @area) AND (@q = N'' OR ${
    f.scope === "name" ? `o.name LIKE @like ESCAPE N'\\'` : `(o.address LIKE @like ESCAPE N'\\' OR o.city LIKE @like ESCAPE N'\\')`
  })`;
  const r = await pool
    .request()
    .input("area", sql.NVarChar(10), f.area)
    .input("q", sql.NVarChar(100), f.q)
    .input("like", sql.NVarChar(210), like(f.q))
    .input("skip", sql.Int, (f.page - 1) * ORG_PAGE_SIZE)
    .input("take", sql.Int, ORG_PAGE_SIZE).query(`
      SELECT COUNT(*) AS total FROM dbo.practice_orgs o WHERE ${where};
      SELECT COUNT(*) AS allCount, ${DAY("MAX(base_date)")} AS baseDate FROM dbo.practice_orgs a WHERE ${ACTIVE("a")};
      SELECT o.org_no AS no, o.area, o.city, o.name, o.kind, ${DAY("o.selected_on")} AS selectedOn
      FROM dbo.practice_orgs o WHERE ${where}
      ORDER BY o.sort_no DESC, o.org_no OFFSET @skip ROWS FETCH NEXT @take ROWS ONLY OPTION (RECOMPILE);`);
  const sets = r.recordsets as unknown as [{ total: number }[], { allCount: number; baseDate: string | null }[], OrgListRow[]];
  return { total: sets[0][0].total, all: sets[1][0].allCount, baseDate: sets[1][0].baseDate, rows: sets[2] };
}

/** 기관 하나 + 같은 시·군의 다른 기관 (옛 화면과 같이 8곳까지). 연락처 · 실습비는 getOrgContact 로만 준다 */
export async function getOrg(no: string): Promise<{ org: OrgDetail; near: { no: string; name: string }[] } | null> {
  const pool = await getPool();
  const r = await pool.request().input("no", sql.NVarChar(30), no).query(`
    SELECT org_no AS no, area, city, name, kind, ${DAY("selected_on")} AS selectedOn, org_type AS orgType, address, supervisors,
           ${DAY("valid_from")} AS validFrom, ${DAY("valid_to")} AS validTo, ${DAY("base_date")} AS baseDate
    FROM dbo.practice_orgs o WHERE org_no = @no AND ${ACTIVE("o")};
    SELECT TOP (8) n.org_no AS no, n.name FROM dbo.practice_orgs n
    JOIN dbo.practice_orgs o ON o.org_no = @no AND o.city = n.city AND o.org_no <> n.org_no AND ${ACTIVE("n")}
    ORDER BY n.sort_no DESC;`);
  const sets = r.recordsets as unknown as [OrgDetail[], { no: string; name: string }[]];
  return sets[0][0] ? { org: sets[0][0], near: sets[1] } : null;
}

/** 연락처 · 실습비 — 「실습 신청」 창에서 다른 교육원 수강생이라고 답한 사람에게만 (옛 practiceOrgContact.asp) */
export async function getOrgContact(no: string): Promise<{ phone: string | null; fee: string | null } | null> {
  const pool = await getPool();
  const r = await pool.request().input("no", sql.NVarChar(30), no).query<{ phone: string | null; fee: string | null }>(`
    SELECT o.phone, o.fee FROM dbo.practice_orgs o WHERE o.org_no = @no AND ${ACTIVE("o")}`);
  return r.recordset[0] ?? null;
}

export interface PracticeForm {
  formId: number;
  docType: string;
  kind: "양식" | "샘플";
  fileName: string;
}

/** 지금 쓰는 서식 파일들 — 서류마다 양식 · 샘플 */
export async function listPracticeForms(): Promise<PracticeForm[]> {
  const pool = await getPool();
  const r = await pool.request().query<PracticeForm>(`
    SELECT form_id AS formId, doc_type AS docType, kind, file_name AS fileName
    FROM dbo.practicum_forms WHERE replaced_at IS NULL ORDER BY doc_type, CASE kind WHEN N'양식' THEN 0 ELSE 1 END`);
  return r.recordset;
}

export async function readPracticeForm(formId: number): Promise<{ fileName: string; data: Buffer } | null> {
  const pool = await getPool();
  const r = await pool.request().input("id", sql.Int, formId).query<{ fileName: string; data: Buffer }>(`
    SELECT file_name AS fileName, data FROM dbo.practicum_forms WHERE form_id = @id AND replaced_at IS NULL`);
  return r.recordset[0] ?? null;
}
