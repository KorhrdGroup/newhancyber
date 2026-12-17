/**
 * 수강 후기 쓰기 — 화면과 서버가 같이 쓰는 규칙 (src/lib/db/reviews.ts).
 * 별점은 board_posts.rating(1~5, DB 036)에 넣는다. 036 전에 쓴 후기는 칸이 비고 본문 첫 줄에 「별점 ★★★★☆ (4점)」이 있다(그대로 둠).
 */
export const REVIEW_TITLE_MAX = 50;
export const REVIEW_BODY_MIN = 20;
export const REVIEW_BODY_MAX = 2000;

/** 화면에 보일 별 「★★★★☆」 */
export const starText = (stars: number) => `${"★".repeat(stars)}${"☆".repeat(5 - stars)}`;
