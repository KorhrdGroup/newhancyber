import type { Metadata } from "next";
import { ExceptionResultScreen } from "@/components/my-page/a/ExceptionResultPages";
import "@/styles/learning-extra.css";

export const metadata: Metadata = { title: "신청 상세 - 각종 예외 신청 - 마이페이지" };

/** U31 각종 예외 신청 — 신청 상세 (원본 /stdMng/excView.asp). 공결 · 추가시험 신청이면 「공결 신청」 상세로 보낸다 */
export default async function ExceptionResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExceptionResultScreen menu="exceptions" id={id} />;
}
