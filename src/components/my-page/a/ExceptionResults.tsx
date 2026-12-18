import Link from "next/link";
import { deleteException, deleteExceptionFile } from "@/app/my-page/exceptions/actions";
import ConfirmButton from "@/components/my-page/a/ConfirmButton";
import StatusBadge from "@/components/my-page/a/StatusBadge";
import type { ExceptionDetail, ExceptionListRow } from "@/lib/db/exceptions";
import { KIND_LABELS } from "@/lib/exceptionOptions";

/**
 * 신청 결과 목록 · 상세 — 「각종 예외 신청」과 「공결 신청」(12/9 회의로 메뉴를 나눔)이 같이 쓴다.
 * 표는 같은 member_exceptions 이고, 메뉴마다 자기 구분만 보인다(exceptionOptions.ts MENU_KINDS).
 */

/** 신청 결과 목록 (원본 칸: 구분 · 신청 기간 · 신청일 · 상태 · 상세 보기) */
export function ExceptionResultList({ requests, resultsPath, supportPhone }: { requests: ExceptionListRow[]; resultsPath: string; supportPhone: string }) {
  return (
    <>
      {requests.length === 0 ? (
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
                    <Link href={`${resultsPath}/${r.exceptionId}`} className="mp-title-link">
                      {KIND_LABELS[r.kind] ?? r.kind} 신청
                    </Link>
                  </td>
                  <td data-label="신청 기간">{r.startDate && r.endDate ? `${r.startDate} ~ ${r.endDate}` : "-"}</td>
                  <td data-label="신청일">{r.createdAt}</td>
                  <td data-label="상태">
                    <StatusBadge>{r.status}</StatusBadge>
                  </td>
                  <td data-label="상세 보기">
                    <Link href={`${resultsPath}/${r.exceptionId}`} className="ds-btn ds-btn--secondary ds-btn--sm">
                      상세 보기
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="pp-note ds-mt-12">* 신청 결과에 대한 자세한 문의 사항은 상담실({supportPhone})로 연락해 주시기 바랍니다.</p>
    </>
  );
}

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

/** 신청 상세 (원본 /stdMng/excView.asp). 처리 메모는 학습자에게 보인다(사용자 결정 11/16) */
export function ExceptionResultDetail({ r, listHref }: { r: ExceptionDetail; listHref: string }) {
  // 「신청」이어도 관리자 처리 기록이 걸려 있으면 지우기 버튼을 보이지 않음(서버도 거절)
  const done = r.status !== "신청" || r.hasRecords;
  return (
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
        {/* 옛 excView.asp — 「신청」 상태일 때만 첨부 지우기 · 신청 지우기 */}
        {!done &&
          r.files.map((file) => (
            <p key={`del-${file.fileId}`} className="ds-mt-8">
              <ConfirmButton
                label={`「${file.fileName}」 삭제`}
                question="이 증빙 서류를 지울까요?"
                action={deleteExceptionFile}
                id={file.fileId}
                className="ds-btn ds-btn--ghost ds-btn--sm"
              />
            </p>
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
        <Link href={listHref} className="ds-btn ds-btn--secondary ds-btn--lg">
          목록
        </Link>
        {!done && (
          <ConfirmButton
            label="삭제"
            question="이 신청을 지울까요?"
            action={deleteException}
            id={r.exceptionId}
            doneHref={listHref}
            className="ds-btn ds-btn--secondary ds-btn--lg"
          />
        )}
      </div>
    </>
  );
}
