/**
 * 수강 후기 쓰기 — 화면과 서버가 같이 쓰는 규칙 (src/lib/db/reviews.ts).
 * board_posts 에 별점 칸이 없어서 별점은 본문 첫 줄에 「별점 ★★★★☆ (4점)」으로 넣는다 — 목록 · 관리자 화면에서 글로 보인다.
 */
export const REVIEW_TITLE_MAX = 50;
export const REVIEW_BODY_MIN = 20;
export const REVIEW_BODY_MAX = 2000;

export const starLine = (stars: number) => `별점 ${"★".repeat(stars)}${"☆".repeat(5 - stars)} (${stars}점)`;
