import type { Metadata } from "next";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import CertificateList from "@/components/my-page/b/CertificateList";
import CertificateLoginNeeded from "@/components/my-page/b/CertificateLoginNeeded";
import { certificateTabs, getTranscriptRows, type CertificateRow } from "@/components/my-page/myPageDataB";
import { transcriptRows } from "@/lib/certificateLists";
import { isDbConfigured } from "@/lib/db/client";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "성적 증명서 - 증명서 발급 - 마이페이지" };

const GUIDE = [
  "성적이 확정된 과목만 성적 증명서를 발급받을 수 있어요.",
  "필요한 과목을 고르고 「발급받기」를 누르면 고른 과목이 한 장에 나와요. 수강 중인 과목은 성적이 확정된 뒤에 고를 수 있어요.",
  "출력 창을 열 때마다 새 발급번호가 찍혀요.",
];
const EMPTY = "성적이 확정된 과목이 없어요.";
const FAILED = "지금은 목록을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.";
const BASE = "/popup/print/transcript";

async function Rows() {
  if (!isDbConfigured()) return <CertificateList guide={GUIDE} rows={getTranscriptRows()} emptyText={EMPTY} printBase={BASE} />;
  const member = await loadCurrentMember();
  if (member === null) {
    return (
      <>
        <PageTabs items={certificateTabs} />
        <CertificateLoginNeeded next="/my-page/certificates/transcript" />
      </>
    );
  }
  let rows: CertificateRow[] = [];
  let failed = member === "failed";
  if (member !== "failed") {
    try {
      rows = await transcriptRows(member.memberId);
    } catch (err) {
      console.error("성적 증명서 목록 읽기 실패", errorSummary(err));
      failed = true;
    }
  }
  return <CertificateList guide={GUIDE} rows={rows} emptyText={failed ? FAILED : EMPTY} printBase={BASE} />;
}

/** U32 증명서 발급 — 성적 증명서 (DB: 수료 · 미수료로 확정되고 총점 · 등급이 있는 과목) */
export default async function TranscriptCertificatePage() {
  await connection();
  return (
    <MyPageShell title="증명서 발급" desc="필요한 증명서를 골라 바로 출력할 수 있어요.">
      <Rows />
    </MyPageShell>
  );
}
