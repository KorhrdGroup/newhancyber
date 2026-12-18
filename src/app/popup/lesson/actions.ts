"use server";

import { headers } from "next/headers";
import { isDbConfigured } from "@/lib/db/client";
import { trustedIp } from "@/lib/ip";
import { recordLessonProgress } from "@/lib/db/lessons";
import { getCurrentMember } from "@/lib/memberAuth";
import { checkPcGate, PC_GATE_MESSAGE } from "@/lib/pcGate";
import { roomBlockedFor } from "@/lib/roomGate";

/**
 * 학습창이 15초마다 · 멈출 때 보내는 학습 기록 (src/lib/db/lessons.ts recordLessonProgress).
 * deltaSeconds 는 화면이 「실제로 재생된」 시간 — 서버가 한 번에 90초까지만 받고, 재생 시간을 넘기지 않는다.
 * 회원 번호는 로그인 쿠키에서만. 그 회원의 수강 중 차수 · 그 과목 콘텐츠의 열린 차시 쪽인지는 SQL 이 잠근 뒤 본다.
 */
export interface ProgressResult {
  ok: boolean;
  watchedSeconds?: number;
  completed?: boolean;
  progress?: number;
  /** PC 확인에 막혔을 때 보여 줄 안내 — 있으면 화면이 다시 보내기를 멈춘다 */
  gate?: string;
  /** 출석 인정 기간이 끝나(또는 강의 평가가 남아 · 로그인이 풀려 · 수강 상태가 바뀌어) 더 기록하지 않음 — 보여 줄 안내. 화면은 보내기를 멈추고 영상은 그대로 볼 수 있다 */
  stop?: string;
}

/** DB 번호 칸(INT)의 가장 큰 값 */
const INT_MAX = 2_147_483_647;

const STOP_MESSAGE = {
  ended: "출석 기간이 끝나 지금부터는 학습 시간이 남지 않아요. 영상은 이어서 볼 수 있어요.",
  survey: "14주차는 강의 평가를 먼저 마쳐야 학습 시간이 남아요. 이 창을 닫고 강의실에서 강의 평가를 해 주세요.",
  notAllowed: "지금은 이 차시의 학습 시간을 저장할 수 없어요. 이 창을 닫고 강의실에서 다시 열어 주세요.",
  signedOut: "로그인이 풀려 학습 시간이 저장되지 않아요. 다시 로그인한 뒤 열어 주세요.",
} as const;

export async function recordProgressAction(classId: number, pageId: number, deltaSeconds: number, position: number): Promise<ProgressResult> {
  if (!isDbConfigured()) return { ok: false };
  const c = Number(classId);
  const p = Number(pageId);
  if (![c, p].every((n) => Number.isInteger(n) && n > 0 && n <= INT_MAX)) return { ok: false };
  const delta = Number(deltaSeconds);
  const pos = Number(position);
  if (!Number.isFinite(delta) || !Number.isFinite(pos)) return { ok: false };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, stop: STOP_MESSAGE.signedOut };
    if (member.viewer) return { ok: false, stop: STOP_MESSAGE.notAllowed }; // 관리자가 보는 중 (proxy.ts 가 먼저 막는다)
    const gate = await checkPcGate(member.memberId);
    if (gate !== "ok") return { ok: false, gate: PC_GATE_MESSAGE[gate] };
    // 강의실 들어가기와 같은 확인 (반 배정 · 실습 사전 서류 · 수강 대기 · 수강 기간 — src/lib/roomGate.ts). 막히면 기록만 멈춘다
    const roomBlocked = await roomBlockedFor(member.memberId, c, "study");
    if (roomBlocked) return { ok: false, stop: roomBlocked };
    const h = await headers();
    // 접속 IP · 기기 (DB 050 — 옛 PAGE_PROG.ip · s_agent): 같은 IP 막기(pcGate)와 같은 trustedIp
    const client = { ip: trustedIp(h), userAgent: h.get("user-agent") ?? "" };
    const r = await recordLessonProgress(member.memberId, c, p, delta, pos, client);
    if (r.ok) return { ok: true, watchedSeconds: r.watchedSeconds, completed: r.completed, progress: r.progress };
    return { ok: false, stop: STOP_MESSAGE[r.reason] };
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("학습 기록 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return { ok: false };
  }
}
