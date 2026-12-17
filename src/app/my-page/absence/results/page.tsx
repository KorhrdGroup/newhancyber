import type { Metadata } from "next";
import { ExceptionResultsScreen } from "@/components/my-page/a/ExceptionResultPages";

export const metadata: Metadata = { title: "신청 결과 - 공결 신청 - 마이페이지" };

/** 공결 신청 — 신청 결과 목록 (공결 · 추가시험) */
export default async function AbsenceResultsPage() {
  return <ExceptionResultsScreen menu="absence" />;
}
