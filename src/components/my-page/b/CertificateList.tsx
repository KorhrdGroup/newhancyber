import PageTabs from "@/components/common/PageTabs";
import { Badge } from "@/components/my-classroom/ClassroomUI";
import PopupButton from "@/components/my-classroom/PopupButton";
import { certificateTabs, type CertificateRow } from "../myPageDataB";
import CertificatePicker from "./CertificatePicker";
import Guide from "./Guide";

/** U32 증명서 발급 — 과목별 목록 (수강 확인서·성적 증명서·수료증) */
export default function CertificateList({
  guide,
  rows,
  emptyText,
  actions,
  printBase,
}: {
  guide: React.ReactNode[];
  rows: CertificateRow[];
  emptyText: string;
  actions?: React.ReactNode;
  /** 있으면 과목을 골라 한 장으로 발급받는 목록 (수강 확인서 · 성적 증명서) — 출력 창 주소 앞부분 */
  printBase?: string;
}) {
  return (
    <>
      <PageTabs items={certificateTabs} />
      <Guide items={guide} />
      {actions && <div className="mq-toolbar">{actions}</div>}
      {rows.length === 0 ? (
        <p className="cr-empty">{emptyText}</p>
      ) : printBase ? (
        <CertificatePicker rows={rows} printBase={printBase} />
      ) : (
        <table className="ds-table ds-table--stack">
          <thead>
            <tr>
              <th className="is-left">과목명</th>
              <th>차수</th>
              <th>수강 기간</th>
              <th>상태</th>
              <th>발급</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="ds-table-stack-head is-left">{row.title}</td>
                <td data-label="차수">{row.term}</td>
                <td data-label="수강 기간">{row.period}</td>
                <td data-label="상태">
                  <Badge tone={row.tone}>{row.status}</Badge>
                </td>
                <td data-label="발급">
                  {row.printHref ? (
                    <PopupButton href={row.printHref}>발급받기</PopupButton>
                  ) : (
                    <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" disabled>
                      발급 불가
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
