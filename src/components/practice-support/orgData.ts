/** 실습기관 안내 — 지역 고르기 · 목록 주소 (목록은 DB 066 practice_orgs) */

/** 지역 고르기 — 원본 순서 그대로 */
export const ORG_AREAS = ["서울", "경기", "인천", "강원", "대전", "세종", "충남", "충북", "광주", "전남", "전북", "대구", "경북", "부산", "울산", "경남", "제주"] as const;
export const ORG_BASE = "/practice-support/organizations";

export interface OrgParams {
  area: string | null;
  q: string;
  scope: "name" | "address";
  page: number;
}

type SearchParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function readOrgParams(sp: SearchParams): OrgParams {
  const page = Number.parseInt(one(sp.page), 10);
  const area = one(sp.area);
  return {
    area: (ORG_AREAS as readonly string[]).includes(area) ? area : null,
    q: one(sp.q).trim().slice(0, 100),
    scope: one(sp.scope) === "address" ? "address" : "name",
    page: page >= 1 && page <= 10000 ? page : 1,
  };
}

export function orgListHref(p: OrgParams): string {
  const qs = new URLSearchParams();
  if (p.area) qs.set("area", p.area);
  if (p.q) {
    qs.set("q", p.q);
    if (p.scope !== "name") qs.set("scope", p.scope);
  }
  if (p.page > 1) qs.set("page", String(p.page));
  const s = qs.toString();
  return s ? `${ORG_BASE}?${s}` : ORG_BASE;
}
