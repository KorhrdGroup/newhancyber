import "server-only";

/**
 * 비회원 신청 남용 막기 (DB 029, 사용자 결정 11/30) — 넣기 전에 같은 표에서
 *  · 같은 번호로 10분 안에 낸 신청이 있으면 「phone」 (두 번 누름 · 반복 등록)
 *  · 같은 접속 IP 로 10분 안에 3건 이상이면 「ip」 (번호를 바꿔 가며 넣는 봇)
 * 을 돌려주고 넣지 않는다. 찾기와 넣기는 한 트랜잭션 · 같은 순서(번호 → IP)의 범위 잠금이라, 동시에 들어와도 한도를 넘지 않는다.
 * IP 가 비면(내 맥 개발 서버 등 x-forwarded-for 없음) NULL 로 넣고 IP 한도는 보지 않는다.
 */
export type ApplyResult = "ok" | "phone" | "ip";
export const APPLY_WINDOW_MINUTES = 10;
export const APPLY_IP_MAX = 3;

/**
 * 두 표 공통 SQL — table 은 아래 두 값만(사용자 입력이 아니다). insertSql 은 그 표의 INSERT 한 문장.
 * 결과 첫 줄 phoneHit · ipHit 으로 왜 거절했는지 안다.
 */
export function guardedInsertSql(table: "consultations" | "study_plans", insertSql: string): string {
  return `
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    DECLARE @since DATETIME2(0) = DATEADD(MINUTE, -@window, SYSDATETIME());
    DECLARE @phoneHit INT = (SELECT COUNT(*) FROM dbo.${table} WITH (UPDLOCK, HOLDLOCK) WHERE phone = @phone AND created_at > @since);
    DECLARE @ipHit INT = CASE WHEN @ip IS NULL THEN 0
      ELSE (SELECT COUNT(*) FROM dbo.${table} WITH (UPDLOCK, HOLDLOCK) WHERE request_ip = @ip AND created_at > @since) END;
    IF @phoneHit = 0 AND @ipHit < @ipMax
    BEGIN
      ${insertSql}
    END
    COMMIT;
    SELECT @phoneHit AS phoneHit, @ipHit AS ipHit;`;
}

export function applyResultOf(r: { recordset?: { phoneHit: number; ipHit: number }[] }, ipMax: number): ApplyResult {
  const row = r.recordset?.[0];
  // 결과 줄이 없으면 넣었는지 알 수 없다 — 성공으로 답하지 않고 오류로(부르는 쪽이 「지금은 받을 수 없어요」)
  if (!row) throw new Error("신청 저장 결과를 읽지 못함");
  if (row.phoneHit > 0) return "phone";
  if (row.ipHit >= ipMax) return "ip";
  return "ok";
}
