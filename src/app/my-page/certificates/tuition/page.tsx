import type { Metadata } from "next";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import { Badge } from "@/components/my-classroom/ClassroomUI";
import PopupButton from "@/components/my-classroom/PopupButton";
import { formatWon } from "@/components/my-classroom/classroomData";
import MyPageShell from "@/components/my-page/MyPageShell";
import Guide from "@/components/my-page/b/Guide";
import CertificateLoginNeeded from "@/components/my-page/b/CertificateLoginNeeded";
import { certificateTabs, getTuitionPaymentList, tuitionYears } from "@/components/my-page/myPageDataB";
import { tuitionPayments, tuitionYearId, type TuitionPaymentRow } from "@/lib/certificateLists";
import { isDbConfigured } from "@/lib/db/client";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";

export const metadata: Metadata = { title: "교육비 납입 증명서 - 증명서 발급 - 마이페이지" };

/** 결제 건 · 뗄 수 있는 해 — DB 면 로그인한 회원 자신의 결제, 아니면 샘플. 로그인 안 함이면 null */
async function loadTuition(): Promise<{ payments: TuitionPaymentRow[]; years: string[]; failed: boolean } | null> {
  if (!isDbConfigured()) {
    const payments = getTuitionPaymentList().map((p) => ({ id: p.id, title: p.title, paidAt: p.paidAt ?? "-", method: p.method, amount: p.paid, status: p.status }));
    return { payments, years: tuitionYears, failed: false };
  }
  const member = await loadCurrentMember();
  if (member === null) return null;
  if (member === "failed") return { payments: [], years: [], failed: true };
  try {
    return { ...(await tuitionPayments(member.memberId)), failed: false };
  } catch (err) {
    console.error("교육비 납입 목록 읽기 실패", errorSummary(err));
    return { payments: [], years: [], failed: true };
  }
}

/** U32 증명서 발급 — 교육비 납입 증명서 (연말정산 교육비 공제용) */
export default async function TuitionCertificatePage() {
  // 회원마다 다른 화면 — 요청마다 그린다
  await connection();
  const data = await loadTuition();
  if (!data) {
    return (
      <MyPageShell title="증명서 발급" desc="필요한 증명서를 골라 바로 출력할 수 있어요.">
        <PageTabs items={certificateTabs} />
        <CertificateLoginNeeded next="/my-page/certificates/tuition" />
      </MyPageShell>
    );
  }
  const { payments, years, failed } = data;

  return (
    <MyPageShell title="증명서 발급" desc="필요한 증명서를 골라 바로 출력할 수 있어요.">
      <PageTabs items={certificateTabs} />
      <Guide
        items={[
          "연말정산 교육비 공제를 신청할 때 쓰는 증명서예요. 출력 창에서 교육비를 낸 소득자(신청인)의 정보를 적고 인쇄하세요.",
          "돈을 낸 결제(환불이 없거나 끝난 것)만 들어가요. 한 해 결제(결제일 기준)를 한 장에 모아 받거나, 결제 건별로 받을 수 있어요.",
          "환불된 금액은 빠지고, 쿠폰 할인 뒤 실제로 낸 금액으로 표시돼요. 환불 처리 중인 결제는 환불이 끝난 뒤에 발급할 수 있어요.",
          "평생교육바우처로 낸 금액은 본인이 낸 교육비가 아니라 들어가지 않아요.",
        ]}
      />
      {years.length > 0 && (
        <div className="mq-toolbar">
          {years.map((year) => (
            <PopupButton key={year} href={`/popup/print/tuition/${tuitionYearId(year)}`}>
              {year}년 전체 발급받기
            </PopupButton>
          ))}
        </div>
      )}
      {payments.length === 0 ? (
        <p className="cr-empty">{failed ? "지금은 목록을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요." : "교육비를 낸 결제가 없어요."}</p>
      ) : (
        <table className="ds-table ds-table--stack">
          <thead>
            <tr>
              <th className="is-left">결제명</th>
              <th>결제일</th>
              <th>결제 수단</th>
              <th>납입 금액</th>
              <th>상태</th>
              <th>발급</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="ds-table-stack-head is-left">{p.title}</td>
                <td data-label="결제일">{p.paidAt}</td>
                <td data-label="결제 수단">{p.method}</td>
                <td data-label="납입 금액">{formatWon(p.amount)}</td>
                <td data-label="상태">
                  {/* 낸 과목만 담긴 줄이라 「입금 대기」로 보이면 안 낸 돈으로 읽힌다 */}
                  <Badge>{p.status === "입금 대기" ? "일부 입금" : p.status}</Badge>
                </td>
                <td data-label="발급">
                  <PopupButton href={`/popup/print/tuition/${p.id}`}>발급받기</PopupButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </MyPageShell>
  );
}
