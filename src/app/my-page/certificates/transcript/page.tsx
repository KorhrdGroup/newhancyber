import type { Metadata } from "next";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import PopupButton from "@/components/my-classroom/PopupButton";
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
  "과목별로 한 장씩 받거나, 전체 성적을 한 장에 모아 받을 수 있어요.",
  "수강 중인 과목은 성적이 확정된 뒤에 발급할 수 있어요.",
];
const EMPTY = "성적이 확정된 과목이 없어요.";
const FAILED = "지금은 목록을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.";
const allButton = <PopupButton href="/popup/print/transcript/all">전체 성적 증명서 발급받기</PopupButton>;

async function Rows() {
  if (!isDbConfigured()) return <CertificateList guide={GUIDE} rows={getTranscriptRows()} emptyText={EMPTY} actions={allButton} />;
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
  // 「전체」는 확정된 과목이 하나라도 있을 때만
  const anyGraded = rows.some((r) => r.printHref);
  return <CertificateList guide={GUIDE} rows={rows} emptyText={failed ? FAILED : EMPTY} actions={anyGraded ? allButton : undefined} />;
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
