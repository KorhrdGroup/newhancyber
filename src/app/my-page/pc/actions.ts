"use server";

import { headers } from "next/headers";
import { deleteMemberPc, touchMemberPc } from "@/lib/db/pcRegistrations";
import { trustedIp } from "@/lib/ip";
import { getCurrentMember } from "@/lib/memberAuth";
import { ensureDeviceId } from "@/lib/memberDevice";
import { MAX_MEMBER_PCS } from "@/lib/pcRules";

/**
 * 마이페이지 「학습자 PC 등록」 — 지금 쓰는 기기 등록 · 내 기기 지우기. 로그인할 때도 자동으로 등록되지만(src/app/member/actions.ts),
 * 쓰지 않는 기기를 지운 뒤 다른 기기를 바로 등록할 때 쓴다. 남의 기기는 지우지 못한다(member_id 로 함께 거른다).
 */
export interface PcActionResult {
  ok: boolean;
  message: string;
  needLogin?: boolean;
}

const FAILED = "지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요.";

/** agreed — 개인정보 수집 · 이용 동의 (옛 user/stdMng/pcList.asp 「유의사항에 동의해 주세요.」 — 서버도 다시 본다) */
export async function registerThisPc(agreed: boolean): Promise<PcActionResult> {
  const member = await getCurrentMember();
  if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
  if (agreed !== true) return { ok: false, message: "유의 사항에 동의해 주세요." };
  try {
    const h = await headers();
    const result = await touchMemberPc(member.memberId, await ensureDeviceId(), trustedIp(h) || null, h.get("user-agent") ?? "");
    if (result === "added") return { ok: true, message: "지금 쓰는 기기를 등록했어요." };
    if (result === "seen") return { ok: true, message: "지금 쓰는 기기는 이미 등록되어 있어요." };
    return { ok: false, message: `기기는 ${MAX_MEMBER_PCS}대까지 등록할 수 있어요. 쓰지 않는 기기를 먼저 삭제해 주세요.` };
  } catch (err) {
    console.error("PC 등록 실패", (err as { code?: string })?.code ?? "");
    return { ok: false, message: FAILED };
  }
}

export async function removePc(pcId: number): Promise<PcActionResult> {
  const member = await getCurrentMember();
  if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
  if (!Number.isInteger(pcId) || pcId <= 0) return { ok: false, message: "삭제할 기기를 찾지 못했어요." };
  try {
    const done = await deleteMemberPc(member.memberId, pcId);
    return done ? { ok: true, message: "기기를 삭제했어요." } : { ok: false, message: "이미 삭제된 기기예요. 목록을 새로 불러왔어요." };
  } catch (err) {
    console.error("PC 삭제 실패", (err as { code?: string })?.code ?? "");
    return { ok: false, message: FAILED };
  }
}
