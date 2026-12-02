import "server-only";
import { lockedMinutes, recordFailure } from "./loginThrottle";

/**
 * 쿠폰번호 맞혀 보기 막기 — 회원가입 「쿠폰 확인」 · 가입 · 마이페이지 「쿠폰 등록」이 같이 쓴다.
 * 틀린 번호(없음 · 기간 아님 · 이미 받음)를 세어 10분에 5번이면 10분 잠근다.
 * 로그인 잠금 표(login_failures, 공용 loginThrottle.ts — 세 사이트가 같은 내용이라 고치지 않는다)를
 * 아이디 자리에 「~coupon|…」를 넣어 쓴다. 회원 아이디는 「~」로 시작할 수 없고, 로그인은 「~coupon」 아이디를 기록 없이 돌려보낸다.
 */

/** IPv6 는 한 사람이 앞 64비트 안에서 주소를 쉽게 바꿀 수 있어 그 범위를 한 주소로 센다 (IPv4 는 그대로) */
export function couponThrottleIp(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return `${groups.slice(0, 4).join(":")}::/64`;
}

/** 셀 칸들 — 접속 주소마다 하나, 로그인한 회원이면 회원마다 하나 더 (주소를 바꿔 가며 넣는 것까지 막는다) */
function keys(rawIp: string, memberId?: number): { ip: string; id: string }[] {
  const ip = couponThrottleIp(rawIp);
  const list = [{ ip, id: `~coupon|${ip}` }];
  if (memberId) list.push({ ip: "member", id: `~coupon-m|${memberId}` });
  return list;
}

/** 지금 잠겨 있으면 남은 분, 아니면 0 */
export async function couponLockedMinutes(rawIp: string, memberId?: number): Promise<number> {
  let max = 0;
  for (const k of keys(rawIp, memberId)) max = Math.max(max, await lockedMinutes(k.ip, k.id));
  return max;
}

/** 틀린 번호 한 번 */
export async function noteCouponFailure(rawIp: string, memberId?: number): Promise<void> {
  for (const k of keys(rawIp, memberId)) await recordFailure(k.ip, k.id);
}
