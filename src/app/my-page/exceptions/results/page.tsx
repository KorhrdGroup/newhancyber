import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import { ExceptionLoginNeeded, ExceptionUnavailable } from "@/components/my-page/a/ExceptionPageBody";
import StatusBadge from "@/components/my-page/a/StatusBadge";
import { SUPPORT_PHONE } from "@/lib/contact";
import { listMyExceptions, type ExceptionListRow } from "@/lib/db/exceptions";
import { KIND_LABELS } from "@/lib/exceptionOptions";
import { myPageExceptionTabs } from "@/lib/navigation";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "신청 결과 - 각종 예외 신청 - 마이페이지" };

/** U31 각종 예외 신청 — 신청 결과 목록 (원본 칸: 구분 · 신청 기간 · 신청일 · 상태 · 상세 보기). 로그인 회원 자기 신청만 */
export default async function ExceptionResultsPage() {
  await connection(); // 회원마다 다른 화면 — 요청마다 그린다
  const member = await loadCurrentMember();
  let requests: ExceptionListRow[] | null = null;
  if (member && member !== "failed") {
    try {
      requests = await listMyExceptions(member.memberId);
    } catch (err) {
      console.error("예외 신청 결과 읽기 실패", errorSummary(err));
    }
  }

  return (
    <MyPageShell title="각종 예외 신청" desc="학습 규칙을 지키기 어려운 사정이 있을 때 신청합니다. 담당자가 확인한 뒤 결과를 알려 드립니다.">
      <PageTabs items={myPageExceptionTabs} />
      {member === null ? (
        <ExceptionLoginNeeded />
      ) : !requests ? (
        <ExceptionUnavailable />
      ) : requests.length === 0 ? (
        <p className="cr-empty">신청 결과가 없습니다.</p>
      ) : (
        <div className="cr-table-wrap">
          <table className="ds-table ds-table--stack">
            <thead>
              <tr>
                <th>구분</th>
                <th>신청 기간</th>
                <th>신청일</th>
                <th>상태</th>
                <th>상세 보기</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.exceptionId}>
                  <td className="is-left ds-table-stack-head">
                    <Link href={`/my-page/exceptions/results/${r.exceptionId}`} className="mp-title-link">
                      {KIND_LABELS[r.kind] ?? r.kind} 신청
                    </Link>
                  </td>
                  <td data-label="신청 기간">{r.startDate && r.endDate ? `${r.startDate} ~ ${r.endDate}` : "-"}</td>
                  <td data-label="신청일">{r.createdAt}</td>
                  <td data-label="상태">
                    <StatusBadge>{r.status}</StatusBadge>
                  </td>
                  <td data-label="상세 보기">
                    <Link href={`/my-page/exceptions/results/${r.exceptionId}`} className="ds-btn ds-btn--secondary ds-btn--sm">
                      상세 보기
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="pp-note ds-mt-12">* 신청 결과에 대한 자세한 문의 사항은 상담실({SUPPORT_PHONE})로 연락해 주시기 바랍니다.</p>
    </MyPageShell>
  );
}
