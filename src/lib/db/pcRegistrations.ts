import "server-only";
import { MAX_MEMBER_PCS } from "@/lib/pcRules";
import { getPool, sql } from "./client";

/**
 * PC 등록 — dbo.pc_registrations (DB 007 · 009 · 032). 관리자 「PC등록 관리」도 같은 표를 보고 지운다.
 * 지우기는 숨김 삭제(DB 032 — deleted_at 을 채우고 줄은 남긴다): 같은 IP 판정이 지운 기기의 기록도 보기 때문.
 * 쓰는 기기 = deleted_at IS NULL. 같은 회원 · 같은 기기는 쓰는 것 중 한 번만 (필터 UNIQUE member_id + access_url).
 * reg_order 는 그 회원의 몇 번째 기기인지 — 지운 줄까지 포함해 가장 큰 번호 + 1 (지운 번호는 다시 쓰지 않는다).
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
      SELECT @count = SUM(CASE WHEN p.deleted_at IS NULL THEN 1 ELSE 0 END),
             @mine = SUM(CASE WHEN p.deleted_at IS NULL AND p.access_url = @accessUrl THEN 1 ELSE 0 END),
             @next = ISNULL(MAX(p.reg_order), 0) + 1
      FROM dbo.pc_registrations p WITH (UPDLOCK, HOLDLOCK)
      WHERE p.member_id = @memberId;
      IF ISNULL(@mine, 0) > 0
      BEGIN
        UPDATE dbo.pc_registrations SET last_ip = ISNULL(@ip, last_ip), last_seen_at = SYSDATETIME()
        WHERE member_id = @memberId AND access_url = @accessUrl AND deleted_at IS NULL;
        SET @result = N'seen';
      END
      ELSE IF ISNULL(@count, 0) >= @max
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
    FROM dbo.pc_registrations WHERE member_id = @m AND deleted_at IS NULL
    ORDER BY reg_order, pc_registration_id`);
  return r.recordset;
}

/** 자기 기기 하나 지우기(숨김 삭제) — 남의 번호거나 이미 지워졌으면 false */
export async function deleteMemberPc(memberId: number, pcId: number): Promise<boolean> {
  const pool = await getPool();
  const r = await pool.request().input("m", sql.Int, memberId).input("id", sql.Int, pcId).query(`
    UPDATE dbo.pc_registrations SET deleted_at = SYSDATETIME(), deleted_by_type = N'member'
    WHERE member_id = @m AND pc_registration_id = @id AND deleted_at IS NULL`);
  return r.rowsAffected[0] > 0;
}

/**
 * 강의실 · 학습창 · 시험에 들어갈 때 확인 (DB 009 규칙 1 · 2 · 3, 032 「먼저 온 사람」).
 * mine   — 지금 기기(hc_device)가 내가 쓰는 등록 기기인지 (아니면 3대가 다 찼거나 등록 전 — 막고 「PC 등록」 안내)
 * sameIp — 지금 IP 로 최근 90일 안에 들어온 다른 회원 기기가 있고, 그 회원이 나보다 먼저 등록했고(회원별 첫 등록,
 *          지운 줄 포함 — 지웠다 다시 등록해 순서를 뒤집지 못하게), 관리자 허용(ip_allowances)이 없으면 true.
 *          허용에 인원(allowed_count, DB 036)이 있으면 이 IP 를 「쓸 수 있는」 회원(나 포함)이 그 인원 이하일 때만 통과,
 *          인원이 비었으면(예전 승인) 예전처럼 통과. 쓸 수 있는 회원 = 최근 90일 안에 이 IP 로 들어온 회원 가운데
 *          나보다 먼저 온 사람(막히지 않는 쪽) 또는 이 IP 허용을 받은 사람 — 나중에 와서 스스로 막힌 사람 · 허용 없는 휴대폰은
 *          세지 않는다(Opus 리뷰 — 세 번째 사람이 한 번 들어왔다고 승인받은 사람까지 막히지 않게).
 *          ip 가 없거나 checkIp=false(휴대폰)면 보지 않는다.
 */
export async function readPcGate(memberId: number, deviceId: string | null, ip: string | null, checkIp: boolean): Promise<{ mine: boolean; sameIp: boolean }> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("m", sql.Int, memberId)
    .input("d", sql.NVarChar(100), deviceId ? deviceId.slice(0, 100) : null)
    .input("ip", sql.NVarChar(45), ip && checkIp ? ip.slice(0, 45) : null).query<{ mine: boolean; sameIp: boolean }>(`
      DECLARE @myFirst DATETIME2(0) = (SELECT MIN(created_at) FROM dbo.pc_registrations WHERE member_id = @m);
      DECLARE @today DATE = CAST(SWITCHOFFSET(SYSDATETIMEOFFSET(), '+09:00') AS DATE);
      -- 이 IP 를 쓸 수 있는 회원 수(나 포함) — 허용 인원(DB 036)과 견준다. 먼저 온 사람을 찾는 조건과 같은 90일 기준
      DECLARE @ipUsers INT = 1 + (
        SELECT COUNT(DISTINCT o.member_id)
        FROM dbo.pc_registrations o
        CROSS APPLY (SELECT MIN(x.created_at) AS firstAt FROM dbo.pc_registrations x WHERE x.member_id = o.member_id) f
        WHERE @ip IS NOT NULL AND o.last_ip = @ip AND o.member_id <> @m AND o.last_seen_at >= DATEADD(DAY, -90, SYSDATETIME())
          AND (f.firstAt < @myFirst OR (f.firstAt = @myFirst AND o.member_id < @m)
            OR EXISTS (
              SELECT 1 FROM dbo.ip_allowances oa
              WHERE oa.member_id = o.member_id AND oa.ip = @ip AND oa.revoked_at IS NULL
                AND (oa.start_date IS NULL OR oa.start_date <= @today)
                AND (oa.end_date IS NULL OR oa.end_date >= @today))));
      SELECT
        CAST(CASE WHEN @d IS NOT NULL AND EXISTS (
          SELECT 1 FROM dbo.pc_registrations WHERE member_id = @m AND access_url = @d AND deleted_at IS NULL)
          THEN 1 ELSE 0 END AS BIT) AS mine,
        CAST(CASE WHEN @ip IS NOT NULL AND @myFirst IS NOT NULL
          AND EXISTS (
            SELECT 1
            FROM dbo.pc_registrations o
            CROSS APPLY (SELECT MIN(x.created_at) AS firstAt FROM dbo.pc_registrations x WHERE x.member_id = o.member_id) f
            WHERE o.last_ip = @ip AND o.member_id <> @m
              AND o.last_seen_at >= DATEADD(DAY, -90, SYSDATETIME())
              AND (f.firstAt < @myFirst OR (f.firstAt = @myFirst AND o.member_id < @m)))
          AND NOT EXISTS (
            SELECT 1 FROM dbo.ip_allowances a
            WHERE a.member_id = @m AND a.ip = @ip AND a.revoked_at IS NULL
              AND (a.start_date IS NULL OR a.start_date <= @today)
              AND (a.end_date IS NULL OR a.end_date >= @today)
              AND (a.allowed_count IS NULL OR @ipUsers <= a.allowed_count))
          THEN 1 ELSE 0 END AS BIT) AS sameIp`);
  return r.recordset[0];
}
