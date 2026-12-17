import "server-only";
import { getPool, sql } from "./client";

/**
 * 회원 탈퇴 (DB 033 — newhancyber-db/sql/schema/033_member_withdrawal.sql 맨 위 주석).
 * 옛 사이트(resign.asp)처럼 줄은 지우지 않고 탈퇴 표시 + 개인정보를 비운다. 수강 · 결제 · 성적 기록은 그대로.
 * 옛 사이트와 다른 점: 수강 중 · 결제/환불 · 장학 처리 중이면 받지 않는다(그 기록을 처리하려면 연락처가 필요해서).
 * 가지고 있던 미사용 쿠폰은 관리자 「회수」와 같이 사용 취소로 바꾼다(쿠폰 집계에 남지 않게).
 */

/** 탈퇴 사유 — 옛 사이트 052 코드 보기(환불 사유 화면과 같은 글자) */
export const WITHDRAW_REASONS = ["단순 변심", "수강 취소", "개인 사유", "기타"] as const;
export type WithdrawReason = (typeof WITHDRAW_REASONS)[number];

export interface WithdrawState {
  /** DB 033 이 적용됐는지 (칸 · 표가 없으면 탈퇴를 받지 않는다) */
  ready: boolean;
  /** 탈퇴를 막는 까닭 (비었으면 탈퇴 가능) */
  blockers: string[];
}

const BLOCKERS_SQL = `
  SELECT
    (SELECT COUNT(*) FROM dbo.enrollments WHERE member_id = @id AND status IN (N'수강 대기', N'수강 중')) AS studying,
    (SELECT COUNT(*) FROM dbo.payments WHERE member_id = @id AND status IN (N'입금 대기', N'환불 접수', N'환불 진행 중'))
      + (SELECT COUNT(*) FROM dbo.scholarships WHERE member_id = @id AND status IN (N'신청 중', N'확인 중')) AS paying`;

function blockersOf(row: { studying: number; paying: number } | undefined): string[] {
  const out: string[] = [];
  if (row?.studying)
    out.push(
      `수강 중이거나 시작을 기다리는 과목이 ${row.studying}개 있어요. 학기가 끝나 성적이 확정된 뒤, 또는 수강 취소 · 환불을 마친 뒤 탈퇴할 수 있어요.`,
    );
  if (row?.paying) out.push(`입금을 기다리거나 환불 · 장학을 처리 중인 신청이 ${row.paying}건 있어요. 처리가 끝난 뒤 탈퇴할 수 있어요.`);
  return out;
}

export async function readWithdrawState(memberId: number): Promise<WithdrawState> {
  const pool = await getPool();
  const r = await pool.request().input("id", sql.Int, memberId).query<{ ready: number; studying: number; paying: number }>(`
    SELECT CASE WHEN COL_LENGTH(N'dbo.members', N'withdrawn_at') IS NOT NULL AND OBJECT_ID(N'dbo.member_withdrawals', N'U') IS NOT NULL
                THEN 1 ELSE 0 END AS ready,
           b.studying, b.paying
    FROM (${BLOCKERS_SQL}) AS b`);
  const row = r.recordset[0];
  return { ready: row?.ready === 1, blockers: blockersOf(row) };
}

/**
 * 탈퇴 — 한 트랜잭션: 회원 줄 잠금 → 막는 까닭 다시 확인 → 탈퇴 표시 · 개인정보 비움 → 사유 한 줄.
 * login_id 는 남긴다(UNIQUE — 같은 아이디로 다시 가입하지 못함). 비밀번호 해시도 지워 다시 로그인할 수 없다.
 * 동적 SQL(EXEC)로 감싸 033 이 없는 DB 에서도 이 파일이 컴파일 오류를 내지 않게 한다 — ready 확인은 호출하는 쪽.
 */
export async function withdrawMember(
  memberId: number,
  reason: WithdrawReason,
  reasonText: string | null,
): Promise<{ result: "ok" } | { result: "blocked"; blockers: string[] } | { result: "gone" }> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("id", sql.Int, memberId)
    .input("reason", sql.NVarChar(30), reason)
    .input("reasonText", sql.NVarChar(500), reasonText)
    .query<{ result: string; studying: number | null; paying: number | null }>(`
      SET XACT_ABORT ON;
      BEGIN TRAN;
      IF NOT EXISTS (SELECT 1 FROM dbo.members WITH (UPDLOCK, HOLDLOCK) WHERE member_id = @id AND is_active = 1)
      BEGIN
        ROLLBACK;
        SELECT N'gone' AS result, NULL AS studying, NULL AS paying;
        RETURN;
      END
      DECLARE @studying INT, @paying INT;
      SELECT @studying = b.studying, @paying = b.paying FROM (${BLOCKERS_SQL}) AS b;
      IF @studying > 0 OR @paying > 0
      BEGIN
        ROLLBACK;
        SELECT N'blocked' AS result, @studying AS studying, @paying AS paying;
        RETURN;
      END
      EXEC sp_executesql N'
        UPDATE dbo.members SET
          is_active = 0, withdrawn_at = SYSDATETIME(), updated_at = SYSDATETIME(),
          name = N''탈퇴회원'', password_hash = NULL, birth_date = NULL, phone = NULL, email = NULL,
          postal_code = NULL, address = NULL, address_detail = NULL, school_name = NULL, major = NULL,
          refund_bank = NULL, refund_account = NULL, resident_no_enc = NULL, resident_no_masked = NULL, resident_no_updated_at = NULL,
          education_level = NULL, interest_area = NULL, join_paths = NULL,
          sms_agree = 0, email_agree = 0, marketing_agree = 0
        WHERE member_id = @id;
        UPDATE dbo.coupons SET status = N''사용 취소'', cancelled_at = SYSDATETIME()
        WHERE member_id = @id AND status = N''미사용'';
        INSERT INTO dbo.member_withdrawals (member_id, reason, reason_text) VALUES (@id, @reason, @reasonText);',
        N'@id INT, @reason NVARCHAR(30), @reasonText NVARCHAR(500)', @id = @id, @reason = @reason, @reasonText = @reasonText;
      -- 장애인 여부(036, 민감정보)도 지운다 — 칸이 있는 DB 에서만
      IF COL_LENGTH(N'dbo.members', N'is_disabled') IS NOT NULL
        EXEC sp_executesql N'UPDATE dbo.members SET is_disabled = 0 WHERE member_id = @id', N'@id INT', @id = @id;
      -- 추가 정보 · 보훈대상 여부(058)도 같이
      IF COL_LENGTH(N'dbo.members', N'is_veteran') IS NOT NULL
        EXEC sp_executesql N'
          UPDATE dbo.members SET education_status = NULL, graduated_on = NULL, degree_purpose = NULL, degree_purpose_etc = NULL,
            hope_major = NULL, hope_major_etc = NULL, qualifications = NULL, is_veteran = 0
          WHERE member_id = @id', N'@id INT', @id = @id;
      COMMIT;
      SELECT N'ok' AS result, NULL AS studying, NULL AS paying;`);
  const row = r.recordset[0];
  if (row?.result === "ok") return { result: "ok" };
  if (row?.result === "blocked") return { result: "blocked", blockers: blockersOf({ studying: row.studying ?? 0, paying: row.paying ?? 0 }) };
  return { result: "gone" };
}
