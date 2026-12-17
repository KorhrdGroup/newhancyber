import "server-only";

/**
 * 업체 계약 전 화면(결제창 · 본인 인증 · 간편 로그인 · 시험 보안 프로그램)을 보일지.
 * 실제 사이트(VERCEL_ENV=production)에서는 보이지 않는다 — 학습자가 가짜 인증 화면에 이름 · 번호를 넣지 않게.
 * 내 컴퓨터와 미리보기 배포에서만 보인다. 업체와 연결하면 그 화면만 이 검사를 떼고 실제 모듈로 바꾼다.
 */
export function previewScreens(): boolean {
  return process.env.VERCEL_ENV !== "production" && (process.env.NODE_ENV !== "production" || process.env.VERCEL_ENV === "preview");
}
