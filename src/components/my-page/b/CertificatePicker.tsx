"use client";

import { useState } from "react";
import { Badge } from "@/components/my-classroom/ClassroomUI";
import { openPopup } from "@/components/my-classroom/PopupButton";
import type { CertificateRow } from "../myPageDataB";

/** 한 번에 발급할 수 있는 과목 수 — src/lib/certificateLists.ts 의 DOC_MAX 와 같게 */
const MAX = 100;

/**
 * 과목을 골라 한 장으로 발급받는 목록 — 수강 확인서 · 성적 증명서 (옛 stdConfirmList.asp · stdScProvList.asp 의 체크박스 + 「발급받기」).
 * 고른 차수 번호를 「-」로 이어 출력 창 주소에 넣는다 (예: /popup/print/enrollment/62-75). printHref 가 없는 줄은 고를 수 없다.
 */
export default function CertificatePicker({ rows, printBase }: { rows: CertificateRow[]; printBase: string }) {
  const ready = rows.filter((r) => r.printHref);
  const [picked, setPicked] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const all = ready.length > 0 && picked.length === ready.length;

  const change = (next: string[]) => {
    setPicked(next);
    setMessage("");
  };
  const toggleAll = () => change(all ? [] : ready.map((r) => r.id));
  const issue = () => {
    if (picked.length === 0) return setMessage("발급받을 과목을 골라 주세요.");
    if (picked.length > MAX) return setMessage(`한 번에 ${MAX}과목까지 발급받을 수 있어요. 나눠서 발급받아 주세요.`);
    // 목록에 보이는 차례대로
    openPopup(`${printBase}/${ready.filter((r) => picked.includes(r.id)).map((r) => r.id).join("-")}`);
  };

  return (
    <>
      {/* 좁은 화면에서는 표 머리가 숨어 여기서 모두 고른다 */}
      <label className="mq-pick-all">
        <input type="checkbox" className="mq-pick" checked={all} disabled={ready.length === 0} onChange={toggleAll} />
        모든 과목 고르기
      </label>
      <table className="ds-table ds-table--stack">
        <thead>
          <tr>
            <th className="mq-pick-col">
              <input type="checkbox" className="mq-pick" aria-label="모든 과목 고르기" checked={all} disabled={ready.length === 0} onChange={toggleAll} />
            </th>
            <th className="is-left">과목명</th>
            <th>차수</th>
            <th>수강 기간</th>
            <th>학점</th>
            <th>상태</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td data-label="고르기">
                <input
                  id={`pick-${row.id}`}
                  type="checkbox"
                  className="mq-pick"
                  aria-label={`${row.title} 고르기`}
                  checked={picked.includes(row.id)}
                  disabled={!row.printHref}
                  onChange={(e) => change(e.target.checked ? [...picked, row.id] : picked.filter((id) => id !== row.id))}
                />
              </td>
              <td className="ds-table-stack-head is-left">{row.printHref ? <label htmlFor={`pick-${row.id}`}>{row.title}</label> : row.title}</td>
              <td data-label="차수">{row.term}</td>
              <td data-label="수강 기간">{row.period}</td>
              <td data-label="학점">{row.credit !== undefined ? `${row.credit}학점` : "-"}</td>
              <td data-label="상태">
                <Badge tone={row.tone}>{row.status}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mq-issue">
        {message && (
          <p className="mq-issue-msg" role="alert">
            {message}
          </p>
        )}
        <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" onClick={issue} disabled={ready.length === 0}>
          {picked.length > 0 ? `${picked.length}과목 발급받기` : "발급받기"}
        </button>
      </div>
    </>
  );
}
