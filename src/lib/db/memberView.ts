import "server-only";
import { createHash } from "node:crypto";
import { getPool, sql } from "./client";

export interface ViewTicket {
  memberId: number;
  loginId: string;
  name: string;
  passwordHash: string | null;
  adminName: string;
}

/** 관리자 「회원 화면 보기」 입장권을 쓴다 (DB 067) — 60초 안에 한 번만. 사용 중인 관리자 · 사용 중인 회원만, 아니면 null */
export async function redeemViewTicket(token: string): Promise<ViewTicket | null> {
  const pool = await getPool();
  const r = await pool.request().input("h", sql.Char(64), createHash("sha256").update(token).digest("hex")).query<ViewTicket>(`
    DECLARE @t TABLE (member_id INT, admin_id INT);
    UPDATE dbo.member_view_tickets SET used_at = SYSDATETIME()
    OUTPUT inserted.member_id, inserted.admin_id INTO @t
    WHERE ticket_hash = @h AND used_at IS NULL AND expires_at >= SYSDATETIME();
    SELECT m.member_id AS memberId, m.login_id AS loginId, m.name, m.password_hash AS passwordHash, a.name AS adminName
    FROM @t t JOIN dbo.members m ON m.member_id = t.member_id AND m.is_active = 1 AND m.withdrawn_at IS NULL
    JOIN dbo.admins a ON a.admin_id = t.admin_id AND a.is_active = 1;`);
  return (r.recordset as ViewTicket[])[0] ?? null;
}
