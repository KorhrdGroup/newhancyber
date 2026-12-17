import { recordProgressAction } from "../actions";

/**
 * 학습창이 닫히거나 가려질 때 마지막으로 들은 시간을 받는 주소 (navigator.sendBeacon).
 * 서버 액션 요청은 창이 닫히면 브라우저가 취소해서 마지막 몇 초가 사라졌다 — 출석 인정 기간 때문에 나중에 채울 수도 없다.
 * 확인 · 저장은 서버 액션과 같은 함수가 한다. 다른 사이트가 몰래 부르지 못하게 같은 사이트에서 온 요청만 받는다 (member/logout 과 같음).
 */
export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  const same = site ? site === "same-origin" : origin !== null && origin === new URL(req.url).origin;
  if (!same) return new Response(null, { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > 500) return new Response(null, { status: 413 });
  let body: { classId?: unknown; pageId?: unknown; delta?: unknown; position?: unknown } | null;
  try {
    body = await req.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const { classId, pageId, delta, position } = body ?? {};
  if (typeof classId !== "number" || typeof pageId !== "number" || typeof delta !== "number" || typeof position !== "number") {
    return new Response(null, { status: 400 });
  }
  const r = await recordProgressAction(classId, pageId, delta, position);
  return new Response(null, { status: r.ok ? 204 : 409, headers: { "Cache-Control": "no-store" } });
}
