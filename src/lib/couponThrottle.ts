import "server-only";
import { createHash } from "node:crypto";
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

/**
 * 잠금 시간(분) — 공용 loginThrottle 의 LOCK_SECONDS 와 같다. locked_until 이 초 단위로 반올림돼 남은 시간이 601초가 되면
 * 올림해서 「11분 뒤」로 보이므로 안내는 이 값을 넘지 않게 한다 (Opus QA 12/4)
 */
const LOCK_MINUTES = 10;

/** 지금 잠겨 있으면 남은 분, 아니면 0 */
export async function couponLockedMinutes(rawIp: string, memberId?: number): Promise<number> {
  let max = 0;
  for (const k of keys(rawIp, memberId)) max = Math.max(max, await lockedMinutes(k.ip, k.id));
  return Math.min(max, LOCK_MINUTES);
}

/** 틀린 번호 한 번 */
export async function noteCouponFailure(rawIp: string, memberId?: number): Promise<void> {
  for (const k of keys(rawIp, memberId)) await recordFailure(k.ip, k.id);
}

/**
 * 이름 · 번호로 찾는 공개 조회(학습설계 신청 결과 등) — 찾았든 못 찾았든 조회마다 접속 주소별로 세어 10분 안 5번째에 10분 잠근다.
 * 조회 전에 먼저 센다: 확인 → 조회 → 실패 기록 순서면 한꺼번에 보낸 요청이 모두 잠금 전에 통과한다 (Opus 리뷰 12/4).
 * 칸 이름은 「~coupon-lookup-<종류>|주소」 — 로그인이 「~coupon」 아이디를 기록 없이 돌려보내므로 남이 로그인 실패로 채울 수 없다.
 * target(찾는 값 — 이메일 등)을 주면 「같은 값 5번 + 주소 전체 20번」으로 센다. 통신사 · 회사처럼 여러 사람이 한 주소를 쓸 때
 * 앞사람들 때문에 처음 온 사람이 막히지 않게. 값은 그대로 남기지 않고 해시 앞부분만 쓴다.
 */
const lookupKey = (kind: string, rawIp: string, target?: string) => {
  const ip = couponThrottleIp(rawIp);
  const first = target === undefined ? ip : createHash("sha256").update(target.toLowerCase()).digest("hex").slice(0, 24);
  return { ip: first, id: `~coupon-lookup-${kind}|${ip}` };
};

export async function lookupLockedMinutes(kind: string, rawIp: string, target?: string): Promise<number> {
  const k = lookupKey(kind, rawIp, target);
  return Math.min(await lockedMinutes(k.ip, k.id), LOCK_MINUTES);
}

/** 조회 한 번을 센다 (기록은 한 줄씩 차례로 — HOLDLOCK MERGE) */
export async function noteLookup(kind: string, rawIp: string, target?: string): Promise<void> {
  const k = lookupKey(kind, rawIp, target);
  await recordFailure(k.ip, k.id);
}
