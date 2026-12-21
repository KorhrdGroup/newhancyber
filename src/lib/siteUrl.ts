/**
 * 검색 엔진에 알리는 홈페이지 주소 — robots.txt · sitemap.xml 이 쓴다.
 * 실제 도메인을 연결하면 홈페이지 Vercel 환경 변수 SITE_URL(예: https://www.hancyber.co.kr)을 넣는다. 없으면 지금 운영 주소이고,
 * 그동안은 robots.txt 에 사이트맵을 알리지 않는다(임시 주소가 옛 사이트와 겹쳐 검색되지 않게).
 */
export const HAS_SITE_URL = Boolean(process.env.SITE_URL);
export const SITE_URL = (process.env.SITE_URL || "https://newhancyber.vercel.app").replace(/\/+$/, "");
