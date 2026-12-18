"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isDbConfigured } from "@/lib/db/client";
import { createPaidPayment, PAYMENT_METHOD_NAMES, type PaymentBlockReason, type PaymentMethodKey } from "@/lib/db/payments";
import { readResidentState } from "@/lib/db/members";
import { getCurrentMember } from "@/lib/memberAuth";
import { residentMode } from "@/lib/residentNo";

/**
 * 결제하기 「결제하기」 — PG(나이스페이) 연결 전이라 누르면 바로 결제 완료로 남긴다 (src/lib/db/payments.ts).
 * 회원 번호는 로그인 쿠키에서만, 금액은 DB 의 차수 값으로만 정한다 (브라우저가 보낸 것은 차수 번호 · 결제 수단뿐).
 * 주민등록번호가 저장되지 않은 회원은 결제하지 않는다 (결제하기 위 입력 칸에서 먼저 저장 — 사용자 결정 12/4. 키 없는 개발 · 미리보기 서버는 건너뛰고, 운영에 키가 없으면 결제를 막는다).
 * 성공하면 결제 완료 화면으로 보낸다.
 */

export interface PaymentResult {
  ok: false;
  message: string;
  needLogin?: boolean;
}

const REASON_TEXT: Record<PaymentBlockReason, string> = {
  notFound: "없어진 과목",
  notOpen: "수강신청 기간이 아닌 과목",
  closed: "마감된 과목",
  applied: "이미 신청한 과목(같은 과목을 수강한 내역 포함)",
  // 반 배정 실패 (옛 pay_run 「정원이 초과되었습니다 · 분반이 불가능합니다 — 관리자에게 문의해 주세요」)
  divFull: "정원이 초과된 과목(관리자에게 문의해 주세요)",
  noDiv: "반 배정이 안 되는 과목(관리자에게 문의해 주세요)",
  // 옛 cart.asp goPay 「모든과목의 강의계획서를 확인해 주세요.」 (DB 071)
  syllabus: "강의계획서를 확인하지 않은 과목",
};

function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

/** couponId — 결제하기에서 고른 쿠폰 (없으면 null). 쓸 수 있는지 · 할인액은 결제 트랜잭션이 다시 본다 */
export async function submitPayment(classIds: number[], method: string, couponId: number | null = null): Promise<PaymentResult> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 결제할 수 없어요. 잠시 뒤 다시 시도해 주세요." };
  const ids = Array.isArray(classIds)
    ? [...new Set(classIds.filter((n): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0))].slice(0, 30)
    : [];
  if (ids.length === 0) return { ok: false, message: "결제할 과목이 없어요." };
  if (!(method in PAYMENT_METHOD_NAMES)) return { ok: false, message: "결제 수단을 골라 주세요." };

  let paymentId: number;
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인한 뒤 결제할 수 있어요." };
    const mode = residentMode();
    if (mode === "broken") {
      console.error("RESIDENT_NO_KEY 없음(운영) — 결제를 막음");
      return { ok: false, message: "지금은 결제할 수 없어요. 잠시 뒤 다시 시도하거나 학습지원센터로 문의해 주세요." };
    }
    if (mode === "on") {
      const resident = await readResidentState(member.memberId);
      if (!resident) return { ok: false, needLogin: true, message: "로그인한 뒤 결제할 수 있어요." };
      if (!resident.hasNo) return { ok: false, message: "결제하기 전에 위 칸에 주민등록번호를 입력해 저장해 주세요." };
    }
    const ua = (await headers()).get("user-agent") ?? "";
    const result = await createPaidPayment({
      memberId: member.memberId,
      classIds: ids,
      method: method as PaymentMethodKey,
      isMobile: /Mobi|Android|iPhone|iPad/i.test(ua),
      couponId: typeof couponId === "number" && Number.isSafeInteger(couponId) && couponId > 0 ? couponId : null,
    });
    if (!result.ok && "coupon" in result) {
      return { ok: false, message: "고른 쿠폰을 쓸 수 없어요 (이미 썼거나 기간이 지났어요). 쿠폰을 다시 골라 주세요." };
    }
    if (!result.ok) {
      const reasons = [...new Set(result.blocked.map((b) => REASON_TEXT[b.reason]))];
      return {
        ok: false,
        message: reasons.length
          ? `${reasons.join(" · ")}이 있어 결제하지 않았어요. 장바구니에서 확인해 주세요.`
          : "결제하지 못했어요. 장바구니에서 다시 시도해 주세요.",
      };
    }
    paymentId = result.paymentId;
  } catch (err) {
    console.error("결제 신청 실패", errorSummary(err));
    return { ok: false, message: "결제하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
  // redirect 는 try 밖에서 (Next 가 redirect 를 오류로 던져 처리한다)
  redirect(`/course-registration/payment/complete?p=${paymentId}`);
}
