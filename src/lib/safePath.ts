/**
 * 돌아갈 주소 검사 — 이 사이트 안의 「/」 주소만 받는다. 아니면 "/".
 * 로그인 뒤 돌아가기(src/app/member/actions.ts)와 「학습자 PC 등록」의 「가려던 화면으로 가기」가 같이 쓴다.
 *  - 「//evil.com」 · 「/\evil」 · 공백 · 탭은 처음부터 거절
 *  - URL 로 한 번 풀어(「..」 · 「.」 정리) 다시 본다 — 「/..//evil.com」 은 풀면 「//evil.com」 이 되어
 *    브라우저가 다른 사이트 주소로 읽는다(Opus 리뷰 11/30). 풀린 결과가 「//」 · 「/\」 로 시작해도 거절.
 */
export function safeSamePath(value: unknown): string {
  const v = typeof value === "string" ? value : "";
  if (!v.startsWith("/") || /[\s\\]/.test(v)) return "/";
  try {
    const url = new URL(v, "http://same.invalid");
    if (url.origin !== "http://same.invalid") return "/";
    const path = url.pathname + url.search;
    return /^\/[/\\]/.test(path) ? "/" : path;
  } catch {
    return "/";
  }
}
