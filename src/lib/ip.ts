/**
 * 접속 IP — 관리자 사이트 newhancyber-lms/src/lib/ip.ts 를 그대로 옮긴 것(11/30). 고치면 두 곳 다 고친다.
 * 홈페이지는 간편 상담 · 학습설계 신청의 request_ip(DB 029)에 쓴다 — 관리자가 같은 모양으로 견주므로 모양을 바꾸지 말 것.
 */

/**
 * IP 모양 맞추기 — 세 사이트가 같은 규칙(DB 009 주석): 첫 값 → 앞뒤 공백 제거 → 소문자 → ::ffff: 앞머리 제거 → 뒤에 붙은 포트 제거.
 * 모양이 다르면 등록한 IP 와 견줄 때 어긋나 막히므로, 저장 · 비교 모두 이 함수를 거친다.
 */
export function normalizeIp(raw: string | null | undefined): string {
  let v = (raw ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (v.startsWith("[")) {
    // [::1]:3000 → ::1
    const end = v.indexOf("]");
    v = end > 0 ? v.slice(1, end) : v;
  }
  if (v.startsWith("::ffff:")) v = v.slice(7);
  // IPv4 뒤의 포트(1.2.3.4:5678)만 뗀다 — IPv6 는 콜론이 여럿이라 건드리지 않는다
  const m = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(v);
  if (m) v = m[1];
  // IPv6 는 짧은 표준 모양(소문자 · 0 줄임)으로 — 2001:0db8:0:0:0:0:0:1 과 2001:db8::1 이 같은 값이 되게
  if (v.includes(":") && isIpv6Shape(v)) {
    try {
      const host = new URL(`http://[${v}]/`).hostname;
      v = host.slice(1, -1);
    } catch {
      // 모양이 틀린 IPv6 는 그대로 (isValidIp 가 거절)
    }
  }
  return v;
}

/** IPv6 모양 — 16진수 1~4자리 칸 8개, 또는 「::」로 줄인 모양(칸 7개 이하). 끝에 IPv4 가 붙은 모양도 받는다 */
function isIpv6Shape(ip: string): boolean {
  if (!/^[0-9a-f:.]+$/.test(ip) || ip.length > 45) return false;
  let head = ip;
  let extra = 0;
  const v4 = /:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(ip);
  if (v4) {
    if (!v4[1].split(".").every((p) => Number(p) <= 255 && String(Number(p)) === p)) return false;
    head = ip.slice(0, -v4[1].length) + "0"; // IPv4 자리를 칸 2개로 세려고 임시로 하나 두고 아래에서 하나 더
    extra = 1;
  }
  const parts = head.split("::");
  if (parts.length > 2) return false;
  const groups = (x: string) => (x === "" ? [] : x.split(":"));
  const all = parts.flatMap(groups);
  if (!all.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return false;
  const count = all.length + extra;
  return parts.length === 2 ? count <= 7 : count === 8;
}

/** 관리자가 적은 IP 가 맞는 모양인지 — IPv4(0~255 네 칸) 또는 IPv6(16진수 · 콜론). 범위(/24 등)는 받지 않는다 */
export function isValidIp(ip: string): boolean {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (v4) return v4.slice(1).every((p) => Number(p) <= 255 && String(Number(p)) === p);
  return ip !== "::" && ip.includes(":") && isIpv6Shape(ip);
}

/**
 * 허용 IP 를 견줄 접속 IP — Vercel 이 덮어써 주는 x-forwarded-for 첫 값만 믿는다.
 * (cf-connecting-ip 같은 다른 헤더는 접속자가 꾸며 보낼 수 있어 허용 목록에는 쓰지 않는다.)
 * 내 맥에서 띄운 개발 서버는 x-forwarded-for 가 없을 수 있어 그때는 빈 글자 — 허용 목록이 있으면 막힌다.
 */
export function trustedIp(h: Headers): string {
  return normalizeIp(h.get("x-forwarded-for"));
}
