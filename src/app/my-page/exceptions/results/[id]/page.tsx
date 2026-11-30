import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import { ExceptionLoginNeeded, ExceptionUnavailable } from "@/components/my-page/a/ExceptionPageBody";
import StatusBadge from "@/components/my-page/a/StatusBadge";
import { getMyException, type ExceptionDetail } from "@/lib/db/exceptions";
import { KIND_LABELS } from "@/lib/exceptionOptions";
import { myPageExceptionTabs } from "@/lib/navigation";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";
import "@/styles/learning-extra.css";

export const metadata: Metadata = { title: "신청 상세 - 각종 예외 신청 - 마이페이지" };

/** 신청 내용 글(「사유: …」 줄들)을 표 줄로 — 「라벨: 값」 모양이 아닌 줄은 앞 줄에 이어 붙인다 */
function toRows(content: string): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  for (const line of content.split("\n")) {
    const m = /^([^:\n]{1,20}):\s?(.*)$/.exec(line);
    if (m) rows.push({ label: m[1], value: m[2] });
    else if (rows.length) rows[rows.length - 1].value += `\n${line}`;
    else rows.push({ label: "내용", value: line });
  }
  return rows;
}

/** U31 각종 예외 신청 — 신청 상세 (원본 /stdMng/excView.asp). 로그인 회원 자기 신청만, 처리 메모는 학습자에게 보인다(사용자 결정 11/16) */
export default async function ExceptionResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const member = await loadCurrentMember();
  let r: ExceptionDetail | null | "failed" = "failed";
  if (member && member !== "failed") {
    try {
      r = await getMyException(member.memberId, Number(id));
    } catch (err) {
      console.error("예외 신청 상세 읽기 실패", errorSummary(err));
    }
  }
  if (member && member !== "failed" && r === null) notFound();
  const shell = (body: React.ReactNode) => (
    <MyPageShell title="각종 예외 신청" desc="학습 규칙을 지키기 어려운 사정이 있을 때 신청합니다. 담당자가 확인한 뒤 결과를 알려 드립니다.">
      <PageTabs items={myPageExceptionTabs} />
      {body}
    </MyPageShell>
  );
  if (member === null) return shell(<ExceptionLoginNeeded />);
  if (!r || r === "failed") return shell(<ExceptionUnavailable />);
  const done = r.status !== "신청";

  return shell(
    <>
      <article className="lx-panel lx-post">
        <div className="lx-post-head">
          <StatusBadge>{r.status}</StatusBadge>
          <h2 className="lx-post-title">{KIND_LABELS[r.kind] ?? r.kind} 신청</h2>
          <p className="lx-post-meta">신청일 {r.createdAt}</p>
        </div>
        <div className="lx-post-body">
          <table className="ds-table ds-table--info mp-info">
            <tbody>
              <tr>
                <th>신청 기간</th>
                <td>{r.startDate && r.endDate ? `${r.startDate} ~ ${r.endDate}` : "-"}</td>
              </tr>
              {toRows(r.content).map((d, i) => (
                <tr key={`${i}-${d.label}`}>
                  <th>{d.label}</th>
                  <td style={{ whiteSpace: "pre-wrap" }}>{d.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {r.files.map((file) => (
          <a
            key={file.fileId}
            href={`/my-page/exceptions/files/${file.fileId}`}
            className="lx-file-chip"
            aria-label={`증빙 서류 ${file.fileName} 내려받기`}
            download
          >
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {file.fileName}
          </a>
        ))}
      </article>

      {done ? (
        <section className="lx-answer">
          <div className="lx-answer-head">
            <strong>처리 결과</strong>
            {r.processedAt && <span className="lx-post-meta">처리일 {r.processedAt}</span>}
          </div>
          <div className="lx-post-body">
            {r.status === "미승인" && <p className="lx-answer-result lx-answer-result--danger">미승인 사유</p>}
            <p style={{ whiteSpace: "pre-wrap" }}>
              {r.adminMemo?.trim() || (r.status === "승인" ? "승인되었습니다." : "승인되지 않았습니다. 자세한 내용은 상담실로 문의해 주세요.")}
            </p>
          </div>
        </section>
      ) : (
        <section className="lx-answer lx-answer--waiting">
          <p>접수되었습니다.</p>
          <p>담당자가 신청 내용을 확인한 뒤 결과를 알려 드립니다.</p>
        </section>
      )}

      <div className="lx-actions">
        <Link href="/my-page/exceptions/results" className="ds-btn ds-btn--secondary ds-btn--lg">
          목록
        </Link>
      </div>
    </>,
  );
}
