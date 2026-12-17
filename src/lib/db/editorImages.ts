import "server-only";
import { getPool, sql } from "./client";

/** 편집기 그림 (DB 062 editor_images) — 올리기는 관리자 사이트만. 추측 못 하는 열쇠(GUID)로 찾는다. 강의계획서에 나오는 그림이라 로그인 없이 */
export async function readEditorImage(key: string): Promise<{ type: string; data: Buffer } | null> {
  const pool = await getPool();
  const r = await pool.request().input("key", sql.UniqueIdentifier, key).query<{ type: string; data: Buffer }>(
    `SELECT content_type AS type, data FROM dbo.editor_images WHERE image_key = @key`);
  return r.recordset[0] ?? null;
}
