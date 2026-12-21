import type { MetadataRoute } from "next";
import { HAS_SITE_URL, SITE_URL } from "@/lib/siteUrl";

/** 옛 user/robots.txt(2026-12-07)와 같은 범위 — 로그인 · 강의실 · 마이페이지 · 장바구니 · 결제 · 창 화면은 검색에서 뺀다 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: ["/member/", "/my-classroom", "/my-page", "/course-registration/cart", "/course-registration/payment", "/popup/"],
    },
    ...(HAS_SITE_URL && { sitemap: `${SITE_URL}/sitemap.xml` }),
  };
}
