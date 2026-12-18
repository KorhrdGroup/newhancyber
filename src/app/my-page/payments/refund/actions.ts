"use server";

import type { ConfirmResult } from "@/components/my-page/a/ConfirmButton";
import { isDbConfigured } from "@/lib/db/client";
import { cancelMyRefund } from "@/lib/db/refunds";
import { getCurrentMember } from "@/lib/memberAuth";

/** 환불 취소 (옛 refundDel.asp) — 로그인 회원 자기 결제의, 학습자가 낸 「환불 접수」 신청만 */
export async function cancelRefund(refundId: number): Promise<ConfirmResult> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 처리할 수 없어요." };
  if (!Number.isSafeInteger(refundId) || refundId <= 0) return { ok: false, message: "환불 신청을 찾을 수 없어요." };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await cancelMyRefund(member.memberId, refundId);
    if (r === "notFound") return { ok: false, message: "환불 신청을 찾을 수 없어요." };
    if (r === "notCancelable") return { ok: false, message: "담당자가 이미 처리를 시작해 취소할 수 없어요. 화면을 새로 고쳐 확인해 주세요." };
    return { ok: true, message: "환불 신청을 취소했어요." };
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("환불 취소 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return { ok: false, message: "지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요." };
  }
}
