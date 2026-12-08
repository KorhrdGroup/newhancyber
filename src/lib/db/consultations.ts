import "server-only";
import { APPLY_IP_MAX, APPLY_WINDOW_MINUTES, applyResultOf, guardedInsertSql, type ApplyResult } from "./applyGuard";
import { getPool, sql } from "./client";

/**
 * 간편 상담 신청 — dbo.consultations (DB 002). 관리자 「상담 관리 › 간편 상담 관리」(/coun/coun_mng)가 본다.
 * 안내판 9장 11/19 요청: source 는 학습상담 · 간편 무료 학습상담 · 랜딩상담 · 불편사항(DB 030) 중 하나, status 는 넣지 않으면 「상담 대기」.
 */
export interface NewConsultation {
  /** 불편사항 = 푸터 불편사항 접수 (DB 030 — 그 전에는 CHECK 에 걸려 저장 실패) */
  source: "학습상담" | "간편 무료 학습상담" | "랜딩상담" | "불편사항";
  category: string | null;
  courseInterest: string | null;
  name: string;
  /** 010-1234-5678 모양 */
  phone: string;
  memberId: number | null;
  /** 첫 메모 — 상담 희망 시간처럼 칸이 없는 신청 내용 (관리자 상담 메모 칸) */
  memo: string | null;
  /** 신청한 접속 IP — normalizeIp 모양(src/lib/ip.ts), 없으면 null */
  requestIp: string | null;
}

/** 넣는다 — 같은 번호 · 같은 IP 한도에 걸리면 넣지 않고 그 까닭을 돌려준다 (src/lib/db/applyGuard.ts) */
export async function createConsultation(c: NewConsultation): Promise<ApplyResult> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("source", sql.NVarChar(20), c.source)
    .input("category", sql.NVarChar(20), c.category)
    .input("interest", sql.NVarChar(50), c.courseInterest)
    .input("name", sql.NVarChar(50), c.name)
    .input("phone", sql.NVarChar(20), c.phone)
    .input("memberId", sql.Int, c.memberId)
    .input("memo", sql.NVarChar(sql.MAX), c.memo)
    .input("ip", sql.NVarChar(45), c.requestIp)
    .input("window", sql.Int, APPLY_WINDOW_MINUTES)
    .input("ipMax", sql.Int, APPLY_IP_MAX)
    .query<{ phoneHit: number; ipHit: number }>(
      guardedInsertSql(
        "consultations",
        `INSERT INTO dbo.consultations (source, category, course_interest, name, phone, member_id, memo, request_ip)
         VALUES (@source, @category, @interest, @name, @phone, @memberId, @memo, @ip);`,
      ),
    );
  return applyResultOf(r, APPLY_IP_MAX);
}
