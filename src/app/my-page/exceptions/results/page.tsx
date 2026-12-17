import type { Metadata } from "next";
import { ExceptionResultsScreen } from "@/components/my-page/a/ExceptionResultPages";

export const metadata: Metadata = { title: "신청 결과 - 각종 예외 신청 - 마이페이지" };

/** U31 각종 예외 신청 — 신청 결과 목록 (공인인증서 예외 · 중복 PC 등록. 공결은 「공결 신청 › 신청 결과」) */
export default async function ExceptionResultsPage() {
  return <ExceptionResultsScreen menu="exceptions" />;
}
