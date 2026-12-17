import type { Metadata } from "next";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import CertificateList from "@/components/my-page/b/CertificateList";
import CertificateLoginNeeded from "@/components/my-page/b/CertificateLoginNeeded";
import { certificateTabs, getEnrollmentRows, type CertificateRow } from "@/components/my-page/myPageDataB";
import { enrollmentRows } from "@/lib/certificateLists";
import { isDbConfigured } from "@/lib/db/client";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "수강 확인서 - 증명서 발급 - 마이페이지" };

const GUIDE = [
  "수강 중이거나 수강을 마친 과목의 수강 확인서를 발급받을 수 있어요.",
  "필요한 과목을 고르고 「발급받기」를 누르면 고른 과목이 한 장에 나와요. 인쇄하거나 PDF로 저장해 쓰세요.",
  "출력 창을 열 때마다 새 발급번호가 찍혀요.",
];
const EMPTY = "수강 확인서를 발급받을 과목이 없어요.";
const BASE = "/popup/print/enrollment";
const FAILED = "지금은 목록을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.";

async function Rows() {
  if (!isDbConfigured()) return <CertificateList guide={GUIDE} rows={getEnrollmentRows()} emptyText={EMPTY} printBase={BASE} />;
  const member = await loadCurrentMember();
  if (member === null) {
    return (
      <>
        <PageTabs items={certificateTabs} />
        <CertificateLoginNeeded next="/my-page/certificates" />
      </>
    );
  }
  let rows: CertificateRow[] = [];
  let failed = member === "failed";
  if (member !== "failed") {
    try {
      rows = await enrollmentRows(member.memberId);
    } catch (err) {
      console.error("수강 확인서 목록 읽기 실패", errorSummary(err));
      failed = true;
    }
  }
  return <CertificateList guide={GUIDE} rows={rows} emptyText={failed ? FAILED : EMPTY} printBase={BASE} />;
}

/** U32 증명서 발급 — 수강 확인서 (DB: 내 수강 중 · 수료 · 미수료 과목) */
export default async function EnrollmentCertificatePage() {
  // 회원마다 다른 화면 — 요청마다 그린다
  await connection();
  return (
    <MyPageShell title="증명서 발급" desc="필요한 증명서를 골라 바로 출력할 수 있어요.">
      <Rows />
    </MyPageShell>
  );
}
