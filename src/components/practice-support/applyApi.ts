/**
 * 실습기관 안내 「실습 신청」 접수 (옛 js/practice_apply.js). 이 사이트에는 저장하지 않고 오피스 「교육 지원 › 실습 신청」으로 바로 보낸다.
 * 오피스는 정해 둔 홈페이지 주소(지금은 https://www.hancyber.co.kr)에서 온 것만 받는다 — 다른 운영 주소로 열면 거절된다.
 * localhost 에서 온 것은 받아서 실제 접수 목록에 남기므로, 개발 서버는 주소를 따로 정해 주지 않으면 보내지 않는다.
 */
const APPLY_URL =
  process.env.NEXT_PUBLIC_PRACTICE_APPLY_URL ||
  (process.env.NODE_ENV === "production" ? "https://korhrd-group-db.vercel.app/api/public/practice-apply" : "");

export type ApplyKind = "student" | "other" | "none";

export interface ApplyInput {
  kind: ApplyKind;
  org_no: string;
  org_name: string;
  org_area: string;
  name: string;
  phone: string;
  agreed: true;
  edu_center?: string;
  residence?: string;
  hope_year?: string;
  hope_month?: string;
  available_now?: boolean;
}

export const RESIDENCES = ["서울·경기", "인천", "부산·울산", "강원", "충청", "세종·대전", "광주", "경상도", "전라도", "제주도"] as const;

/** 「한평생」이 든 교육원 이름은 우리 재학생으로 본다 */
export const isOurCenter = (name: string) => name.replace(/\s/g, "").includes("한평생");

// ── 광고 링크의 매체 값 — 처음 들어왔을 때 7일 기억해 두고 접수할 때 같이 보낸다 (이름은 오피스가 정함)
const SRC_KEY = "po_apply_src";
const SRC_MS = 7 * 86_400_000;
const SRC_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "material_id", "blog_id", "n_campaign_type", "n_media", "n_ad", "gclid"];
type Source = Record<string, string>;
let memorySource: Source | null = null;

export function rememberAdSource(search: string) {
  const params = new URLSearchParams(search);
  const src: Source = {};
  for (const key of SRC_PARAMS) {
    const v = params.get(key);
    if (v) src[key] = v.slice(0, 100);
  }
  // 소재 값만 있고 어느 매체인지 없으면 광고로 보지 않는다
  if (!(src.utm_source || src.n_campaign_type || src.n_media || src.n_ad || src.gclid)) return;
  memorySource = src;
  const text = JSON.stringify({ at: Date.now(), src });
  for (const kind of ["localStorage", "sessionStorage"] as const) {
    try {
      window[kind].setItem(SRC_KEY, text);
      return;
    } catch {
      // 저장소를 막아 둔 브라우저 — 다음 저장소, 둘 다 안 되면 이 화면에서만 기억
    }
  }
}

function currentSource(): Source {
  if (memorySource) return memorySource;
  for (const kind of ["localStorage", "sessionStorage"] as const) {
    try {
      const saved = JSON.parse(window[kind].getItem(SRC_KEY) ?? "null") as { at?: number; src?: Source } | null;
      if (saved?.src && Date.now() - (saved.at ?? 0) < SRC_MS) return saved.src;
    } catch {
      // 못 읽으면 광고 표시 없음으로
    }
  }
  return {};
}

function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// 내용이 그대로면 다시 눌러도 같은 접수 번호(오피스가 한 줄만 저장), 고쳤으면 새 번호
let last = { body: "", id: "" };

/** 저장됐다는 답을 받아야 null(접수 완료). 아니면 보여 줄 까닭 — 서버가 알려 준 까닭이 없으면 "" */
export async function sendApply(input: ApplyInput): Promise<string | null> {
  if (!APPLY_URL) return "개발 서버에서는 접수를 보내지 않아요. (NEXT_PUBLIC_PRACTICE_APPLY_URL 을 넣으면 보냅니다)";
  const data = { ...input, source: currentSource() };
  const body = JSON.stringify(data);
  if (body !== last.body) last = { body, id: newId() };
  const payload = JSON.stringify({ ...data, submission_id: last.id });
  // 통신이 끊기거나 서버가 잠깐 실패하면 같은 접수 번호로 한 번 더
  for (let tries = 0; tries < 2; tries++) {
    if (tries > 0) await new Promise((ok) => setTimeout(ok, 1500));
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15_000);
    try {
      const r = await fetch(APPLY_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, signal: ctl.signal });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (r.ok && j.ok === true) {
        last = { body: "", id: "" };
        return null;
      }
      if (r.status < 500) return j.error ?? "";
    } catch {
      // 통신 오류 — 다시 한 번
    } finally {
      clearTimeout(timer);
    }
  }
  return "";
}
