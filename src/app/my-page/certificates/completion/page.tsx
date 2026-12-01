import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import MyPageShell from "@/components/my-page/MyPageShell";
import CertificateList from "@/components/my-page/b/CertificateList";
import { getCompletionRows, type CertificateRow } from "@/components/my-page/myPageDataB";
import { isDbConfigured } from "@/lib/db/client";
import { listMyCompletions, type CompletionRow } from "@/lib/db/certificates";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "수료증 - 증명서 발급 - 마이페이지" };

const GUIDE = [
  "수료가 확정된 과목은 수료증을 발급받을 수 있어요. 처음 발급할 때 증서번호가 정해지고, 다시 출력해도 같은 번호예요.",
  "수강 중인 과목은 수강 기간이 끝나고 수료가 확정된 뒤에 발급할 수 있어요.",
];

const TONE: Record<string, CertificateRow["tone"]> = { 수료: "success", 미수료: "danger", "수강 중": "brand" };

/** DB 줄 → 목록 한 줄. 수료했어도 과목에 수료증 양식이 없으면 발급 불가(「양식 준비 중」) */
const toRow = (r: CompletionRow): CertificateRow => ({
  id: String(r.classId),
  term: r.semester,
  title: `${r.courseName} ${r.classNo}반`,
  period: r.studyStart && r.studyEnd ? `${r.studyStart} ~ ${r.studyEnd}` : "-",
  status: r.status === "수료" && !r.hasTemplate && !r.issueNo ? "수료 (양식 준비 중)" : r.status,
  tone: TONE[r.status] ?? "neutral",
  printHref: r.status === "수료" && (r.hasTemplate || r.issueNo) ? `/popup/print/certificate/${r.classId}` : undefined,
});

async function Rows() {
  if (!isDbConfigured()) return <CertificateList guide={GUIDE} rows={getCompletionRows()} emptyText="수료한 과목이 없어요." />;
  const member = await loadCurrentMember();
  if (member === null) {
    return (
      <CertificateList
        guide={GUIDE}
        rows={[]}
        emptyText="수료증은 로그인한 뒤 발급받을 수 있어요."
        actions={
          <Link href={`/member/login?next=${encodeURIComponent("/my-page/certificates/completion")}`} className="ds-btn ds-btn--primary">
            로그인
          </Link>
        }
      />
    );
  }
  if (member === "failed") return <CertificateList guide={GUIDE} rows={[]} emptyText="지금은 목록을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요." />;
  let rows: CompletionRow[];
  try {
    rows = await listMyCompletions(member.memberId);
  } catch (err) {
    console.error("수료증 목록 읽기 실패", errorSummary(err));
    return <CertificateList guide={GUIDE} rows={[]} emptyText="지금은 목록을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요." />;
  }
  return <CertificateList guide={GUIDE} rows={rows.map(toRow)} emptyText="수강한 과목이 없어요." />;
}

/** U32 증명서 발급 — 수료증. DB: 내 수강 · 수료 여부 · 과목의 수료증 양식 (DB 016), DB 설정이 없으면 샘플 */
export default async function CompletionCertificatePage() {
  // 회원마다 다른 화면 — 요청마다 그린다
  await connection();
  return (
    <MyPageShell title="증명서 발급" desc="필요한 증명서를 골라 바로 출력할 수 있어요.">
      <Rows />
    </MyPageShell>
  );
}
