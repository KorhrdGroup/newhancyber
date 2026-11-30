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
