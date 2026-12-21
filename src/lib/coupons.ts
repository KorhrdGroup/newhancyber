/**
 * 쿠폰 — 화면(결제하기 미리 보기 · 마이페이지)과 서버가 같이 쓰는 규칙. DB 는 coupon_masters · coupons (LMS 「쿠폰 관리」 DB 018).
 * LMS 규칙 (newhancyber-lms src/lib/couponMessages.ts · payments.ts):
 *   - scope 「주문」: 결제 한 건 전체 할인. 할인 방식 율(%) · 총액(원) · 과목당(원 × 과목 수). 쿠폰 번호가 있으면 홈페이지에서 번호로 받는다.
 *   - scope 「과목」: 특정 차수(class_id)에 붙은 쿠폰 — 그 과목 결제 줄에서만 깎인다. 할인 방식 율 · 총액.
 * 결제 줄마다 깎는 금액은 아래 couponLineDiscounts 가 정한다 — 서버(src/lib/db/payments.ts)도 같은 식을 SQL 로 쓴다.
 *   율    : 줄마다 ⌊금액 × 율 / 100⌋
 *   과목당 : 줄마다 min(값, 금액)
 *   총액   : 줄 순서대로 남은 할인액을 채운다 (min(남은 값, 금액))
 *   과목 쿠폰은 그 차수 줄 하나에만 위 식(율 · 총액)을 쓴다.
 * 과목(장바구니) 쿠폰은 고르지 않아도 과목마다 한 장씩 저절로 적용되고, 하나라도 적용되면 주문 쿠폰은 쓰지 않는다
 * (옛 user/lect/cart.asp · pay.asp — CART_CPN 이 붙은 줄은 늘 할인가로 세고 「보유한 쿠폰」 칸을 숨겼다).
 */

/** 쿠폰 번호 모양 — LMS 「쿠폰 관리」와 같이 영문 대문자 · 숫자 · 하이픈 30자까지 */
export const COUPON_CODE_PATTERN = /^[A-Z0-9-]{1,30}$/;

/** 입력한 쿠폰 번호를 저장 · 비교하는 모양으로 — 앞뒤 공백 빼고 대문자 (안내판 9장 11/18 「회원가입 쿠폰번호」 ①) */
export const normalizeCouponCode = (raw: unknown): string => (typeof raw === "string" ? raw.trim().toUpperCase() : "");

export type CouponScope = "주문" | "과목";
export type CouponDiscountType = "율" | "총액" | "과목당";

/** 결제하기에서 고를 수 있는 쿠폰 */
export interface UsableCoupon {
  couponId: number;
  name: string;
  scope: CouponScope;
  discountType: CouponDiscountType;
  discountValue: number;
  /** 과목 쿠폰이 붙은 차수 (주문 쿠폰은 null) */
  classId: number | null;
  /** 「2026.12.31까지」 */
  expiresOn: string;
}

/** 「10% 할인」 · 「50,000원 할인」 · 「과목당 30,000원 할인」 */
export function couponDiscountLabel(type: CouponDiscountType, value: number): string {
  const won = `${value.toLocaleString("ko-KR")}원`;
  if (type === "율") return `${value}% 할인`;
  if (type === "과목당") return `과목당 ${won} 할인`;
  return `${won} 할인`;
}

/** 과목 쿠폰이 저절로 붙은 줄 */
export interface AppliedCourseCoupon {
  classId: number;
  couponId: number;
  name: string;
  discount: number;
}

/**
 * 저절로 적용할 과목 쿠폰 — 차수마다 가장 많이 깎이는 한 장 (같으면 먼저 받은 것). 서버(src/lib/db/payments.ts 1-2)가 같은 규칙을 SQL 로 쓴다.
 */
export function pickCourseCoupons(coupons: UsableCoupon[], lines: { classId: number | null; fee: number }[]): AppliedCourseCoupon[] {
  return lines.flatMap((line) => {
    if (line.classId === null) return [];
    let best: AppliedCourseCoupon | null = null;
    for (const c of coupons) {
      if (c.scope !== "과목" || c.classId !== line.classId) continue;
      const discount = couponLineDiscounts(c, [line])[0];
      if (discount > 0 && (!best || discount > best.discount || (discount === best.discount && c.couponId < best.couponId))) {
        best = { classId: line.classId, couponId: c.couponId, name: c.name, discount };
      }
    }
    return best ? [best] : [];
  });
}

/**
 * 결제 줄마다 깎는 금액 (lines 와 같은 순서). 쿠폰이 이 결제에 맞지 않으면(과목 쿠폰인데 그 차수가 없음) 모두 0.
 * lines.fee 는 할인가를 반영한 줄 금액(쿠폰 전).
 */
export function couponLineDiscounts(
  coupon: Pick<UsableCoupon, "scope" | "discountType" | "discountValue" | "classId">,
  lines: { classId: number | null; fee: number }[],
): number[] {
  const value = Math.max(0, Math.floor(coupon.discountValue));
  const byType = (fee: number) => (coupon.discountType === "율" ? Math.floor((fee * Math.min(value, 100)) / 100) : Math.min(value, fee));
  if (coupon.scope === "과목") {
    return lines.map((l) => (l.classId !== null && l.classId === coupon.classId ? byType(l.fee) : 0));
  }
  if (coupon.discountType === "총액") {
    let left = value;
    return lines.map((l) => {
      const d = Math.min(left, l.fee);
      left -= d;
      return d;
    });
  }
  return lines.map((l) => byType(l.fee));
}
