import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteUrl";

/** 로그인 없이 보는 화면 (옛 user/sitemap.xml 2026-12-07 의 새 주소 + 새 사이트에 있는 안내 화면) */
const PATHS = [
  "/",
  "/course-registration/register",
  "/course-registration/process",
  "/course-registration/learning-design",
  "/course-registration/refund",
  "/course-registration/regulations",
  "/course-registration/reviews",
  "/course-registration/voucher",
  "/credit-bank/info",
  "/credit-bank/guide",
  "/credit-bank/precautions",
  "/credit-bank/faq",
  "/social-worker/info",
  "/social-worker/requirements",
  "/social-worker/certificate",
  "/social-worker/learning-design",
  "/practice-support/organizations",
  "/practice-support/social-worker-practice",
  "/practice-support/lifelong-educator-practice",
  "/practice-support/childcare-teacher-practice",
  "/practice-support/korean-teacher-practice",
  "/practice-support/faq",
  "/practice-support/notice",
  "/learning-support/notice",
  "/learning-support/faq",
  "/learning-support/schedule",
  "/learning-support/schedule/annual",
  "/learning-support/forms-data-room",
  "/learning-support/program",
  "/learning-support/remote-support",
  "/learning-support/mobile-guide",
  "/event",
  "/footer/about",
  "/footer/contact",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({ url: `${SITE_URL}${path}` }));
}
