import "server-only";
import { APPLY_IP_MAX, APPLY_WINDOW_MINUTES, applyResultOf, guardedInsertSql, type ApplyResult } from "./applyGuard";
import { getPool, sql } from "./client";

/**
 * 무료 학습설계 신청 — dbo.study_plans (DB 002 · 007). 관리자 「학습설계 관리」가 보고 처리한다.
 * 비회원도 신청하므로 member_id 는 로그인했을 때만 넣는다. 상태는 DB 기본값 「접수완료」로 시작한다.
 */
export interface NewStudyPlan {
  name: string;
  /** 010-1234-5678 모양 */
  phone: string;
  memberId: number | null;
  /** 상담 유형 · 희망 시간 · 문의 내용을 줄로 묶은 글 */
  content: string;
  /** 신청한 접속 IP — normalizeIp 모양(src/lib/ip.ts), 없으면 null */
  requestIp: string | null;
}

/** 신청을 넣는다 — 같은 번호 · 같은 IP 한도에 걸리면 넣지 않고 그 까닭을 돌려준다 (src/lib/db/applyGuard.ts) */
export async function createStudyPlan(p: NewStudyPlan): Promise<ApplyResult> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("name", sql.NVarChar(50), p.name)
    .input("phone", sql.NVarChar(20), p.phone)
    .input("memberId", sql.Int, p.memberId)
    .input("content", sql.NVarChar(2000), p.content)
    .input("ip", sql.NVarChar(45), p.requestIp)
    .input("window", sql.Int, APPLY_WINDOW_MINUTES)
    .input("ipMax", sql.Int, APPLY_IP_MAX)
    .query<{ phoneHit: number; ipHit: number }>(
      guardedInsertSql(
        "study_plans",
        `INSERT INTO dbo.study_plans (name, phone, member_id, content, request_ip)
         VALUES (@name, @phone, @memberId, @content, @ip);`,
      ),
    );
  return applyResultOf(r, APPLY_IP_MAX);
}

// ── 신청 결과 확인 (이름 + 휴대폰 번호) ─────────────────────

export type StudyPlanStatus = "접수완료" | "완료" | "접수취소";

export interface StudyPlanResultRow {
  /** 신청일 YYYY.MM.DD (한국 날짜) */
  appliedAt: string;
  status: StudyPlanStatus;
  /** 처리일 YYYY.MM.DD (처리 전이면 null) */
  processedAt: string | null;
  /** 관리자가 적은 희망 전공 (없으면 null) */
  major: string | null;
  /** 신청할 때 고른 상담 유형 · 적은 희망 시간 — 문의 내용(자유 글)은 돌려주지 않는다 (사용자 결정 12/4) */
  consultType: string | null;
  wishTime: string | null;
}

/** 신청 결과 조회에 보일 최근 신청 수 — 「1년 보유」 안의 것만 */
export const STUDY_PLAN_LOOKUP_MAX = 5;

/**
 * 신청 내용(content) 맨 앞 줄들에서 「상담 유형: …」 · 「희망 시간: …」만 꺼낸다 (actions.ts 가 만든 모양).
 * 두 칸이 아닌 줄(「문의 내용:」 등)을 만나면 멈춘다 — 자유 글 속에 같은 머리말을 적어도 보이지 않게.
 */
function pickChoices(content: string | null): { consultType: string | null; wishTime: string | null } {
  let consultType: string | null = null;
  let wishTime: string | null = null;
  for (const line of (content ?? "").split("\n")) {
    if (consultType === null && line.startsWith("상담 유형: ")) consultType = line.slice(7).trim() || null;
    else if (wishTime === null && line.startsWith("희망 시간: ")) wishTime = line.slice(7).trim() || null;
    else break;
  }
  return { consultType, wishTime };
}

/**
 * 이름 · 번호가 꼭 같은 신청 (최근 1년, 최근 것부터). 관리자 「상담 메모」는 돌려주지 않는다 (사용자 결정 12/4 — 내부 메모일 수 있음).
 * phone 은 formatMobile 모양(010-1234-5678) — 신청 저장과 같은 모양이라 그대로 견준다.
 * 이름은 글자 그대로 견준다(BIN2) — DB 기본 정렬은 대소문자 · 전각/반각을 같게 봐서 「꼭 같을 때만」보다 넓다 (Opus QA 12/4).
 * STUDY_PLAN_LOOKUP_MAX 보다 한 건 더 가져온다 — 더 있는지 알려 주려고(보여 주는 건 MAX 건까지).
 */
export async function findStudyPlans(name: string, phone: string): Promise<StudyPlanResultRow[]> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("name", sql.NVarChar(50), name)
    .input("phone", sql.NVarChar(20), phone)
    .input("max", sql.Int, STUDY_PLAN_LOOKUP_MAX + 1).query<Omit<StudyPlanResultRow, "consultType" | "wishTime"> & { content: string | null }>(`
      SELECT TOP (@max)
        REPLACE(CONVERT(CHAR(10), DATEADD(HOUR, 9, created_at), 23), '-', '.') AS appliedAt, status,
        REPLACE(CONVERT(CHAR(10), DATEADD(HOUR, 9, processed_at), 23), '-', '.') AS processedAt,
        NULLIF(LTRIM(RTRIM(major)), N'') AS major, content
      FROM dbo.study_plans
      WHERE phone = @phone AND name COLLATE Korean_Wansung_BIN2 = @name COLLATE Korean_Wansung_BIN2 AND created_at >= DATEADD(YEAR, -1, SYSDATETIME())
      ORDER BY created_at DESC, study_plan_id DESC`);
  return r.recordset.map(({ content, ...row }) => ({ ...row, ...pickChoices(content) }));
}
