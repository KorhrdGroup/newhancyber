import "server-only";
import { getPool, sql } from "./client";

/**
 * 증명서 발급 기록 — DB 061 (dbo.document_issues, 옛 STD_DOC_LOGS).
 * 수강 확인서 · 성적 증명서를 출력 창에 띄울 때마다 한 줄을 남기고 그 번호를 찍는다(옛 inc/provDoc/popStdProv.asp · popStdScProv.asp).
 * 번호(doc_no)는 종류 · 해와 상관없이 전체에서 하나로 이어진다.
 */
export type IssuedDocType = "수강 확인서" | "성적 증명서";

/** 발급 기록을 남기고 「제 2026-12호」를 돌려준다. 수강이 그 회원 것인지는 부르는 쪽이 확인한다 */
export async function issueDocument(memberId: number, docType: IssuedDocType, enrollmentIds: number[]): Promise<string> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("t", sql.NVarChar(20), docType)
    .input("ids", sql.NVarChar(2000), enrollmentIds.join(","))
    .query<{ year: number; no: number }>(`
      INSERT INTO dbo.document_issues (doc_no, member_id, doc_type, enrollment_ids)
      OUTPUT YEAR(DATEADD(HOUR, 9, inserted.issued_at)) AS [year], inserted.doc_no AS [no]
      SELECT ISNULL(MAX(doc_no), 0) + 1, @m, @t, @ids FROM dbo.document_issues WITH (UPDLOCK, HOLDLOCK)`);
  const { year, no } = r.recordset[0];
  return `제 ${year}-${no}호`;
}
