import "server-only";
import { MAX_MEMBER_PCS } from "@/lib/pcRules";
import { getPool, sql } from "./client";

/**
 * PC 등록 — dbo.pc_registrations (DB 007 · 009). 관리자 「PC등록 관리」도 같은 표를 보고 지운다.
 * 같은 회원 · 같은 기기는 한 번만 (UNIQUE member_id + access_url). reg_order 는 그 회원의 몇 번째 기기인지 — 지금까지 가장 큰 번호 + 1.
 * 지운 번호는 다시 쓰지 않는다(새 기기는 늘 맨 뒤 번호).
 * 규칙(DB 009 맨 위 주석): 회원당 MAX_MEMBER_PCS 대까지, 이미 등록한 기기면 들어올 때마다 last_ip · last_seen_at 을 새로 적는다.
 */

/** seen = 이미 등록한 기기(마지막 접속을 새로 적음) · added = 새로 등록 · full = 이미 다 차서 등록하지 않음 */
export type PcTouchResult = "seen" | "added" | "full";

/**
 * 이 기기로 들어왔다 — 등록한 기기면 마지막 접속을 새로 적고, 처음 보는 기기면 자리가 있을 때만 등록한다.
 * ip 는 normalizeIp 모양(src/lib/ip.ts) — 같은 IP 판정 · 관리자 허용 목록과 같은 모양이어야 한다. 모르면 null.
 */
export async function touchMemberPc(memberId: number, deviceId: string, ip: string | null, userAgent: string): Promise<PcTouchResult> {
  const pool = await getPool();
  // HOLDLOCK 으로 그 회원의 줄 범위를 잡아서, 같은 회원이 두 기기에서 동시에 들어와도 번호가 겹치거나 한도를 넘지 않게 한다.
  const r = await pool
    .request()
    .input("memberId", sql.Int, memberId)
    .input("accessUrl", sql.NVarChar(100), deviceId.slice(0, 100))
    .input("ip", sql.NVarChar(45), ip ? ip.slice(0, 45) : null)
    .input("ua", sql.NVarChar(300), userAgent.slice(0, 300))
    .input("max", sql.Int, MAX_MEMBER_PCS).query<{ result: PcTouchResult }>(`
      SET XACT_ABORT ON;
      BEGIN TRAN;
      DECLARE @result NVARCHAR(10);
      DECLARE @count INT, @mine INT, @next INT;
      SELECT @count = COUNT(*),
             @mine = SUM(CASE WHEN p.access_url = @accessUrl THEN 1 ELSE 0 END),
             @next = ISNULL(MAX(p.reg_order), 0) + 1
      FROM dbo.pc_registrations p WITH (UPDLOCK, HOLDLOCK)
      WHERE p.member_id = @memberId;
      IF ISNULL(@mine, 0) > 0
      BEGIN
        UPDATE dbo.pc_registrations SET last_ip = ISNULL(@ip, last_ip), last_seen_at = SYSDATETIME()
        WHERE member_id = @memberId AND access_url = @accessUrl;
        SET @result = N'seen';
      END
      ELSE IF @count >= @max
        SET @result = N'full';
      ELSE
      BEGIN
        INSERT INTO dbo.pc_registrations (member_id, access_url, ip, reg_order, user_agent, last_ip, last_seen_at)
        VALUES (@memberId, @accessUrl, @ip, @next, @ua, @ip, SYSDATETIME());
        SET @result = N'added';
      END
      COMMIT;
      SELECT @result AS result;`);
  return r.recordset[0].result;
}

export interface MemberPcRow {
  pcId: number;
  regOrder: number;
  /** 이 기기의 hc_device 값 — 화면에는 보이지 않고 「지금 쓰는 기기」 표시에만 쓴다 */
  accessUrl: string;
  userAgent: string | null;
  /** 한국 날짜 YYYY.MM.DD */
  createdAt: string;
  lastSeenAt: string | null;
}

/** 이 회원이 등록한 기기 (먼저 등록한 것부터) */
export async function listMemberPcs(memberId: number): Promise<MemberPcRow[]> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).query<MemberPcRow>(`
    SELECT pc_registration_id AS pcId, reg_order AS regOrder, access_url AS accessUrl, user_agent AS userAgent,
      CONVERT(CHAR(10), DATEADD(HOUR, 9, created_at), 102) AS createdAt,
      CONVERT(CHAR(10), DATEADD(HOUR, 9, last_seen_at), 102) AS lastSeenAt
    FROM dbo.pc_registrations WHERE member_id = @m
    ORDER BY reg_order, pc_registration_id`);
  return r.recordset;
}

/** 자기 기기 하나 지우기 — 남의 번호거나 이미 지워졌으면 false */
export async function deleteMemberPc(memberId: number, pcId: number): Promise<boolean> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("id", sql.Int, pcId).query(`
    DELETE FROM dbo.pc_registrations WHERE member_id = @m AND pc_registration_id = @id`);
  return r.rowsAffected[0] > 0;
}
