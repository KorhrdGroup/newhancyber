"use client";

import { useState } from "react";
import { CloseButton } from "./PopupActions";

/** 납부 연월 한 줄 — 그 달에 실제로 낸 금액(결제 − 환불) */
export interface TuitionLine {
  /** 「2026.11」 */
  month: string;
  amount: number;
}

interface Applicant {
  name: string;
  relation: string;
  front: string;
  back: string;
  address: string;
}

const EMPTY: Applicant = { name: "", relation: "", front: "", back: "", address: "" };
/** 주민번호 칸 — 맞춤법 검사 · 비밀번호 관리 프로그램이 값을 가져가지 않게 (ResidentNoInput.tsx 와 같게) */
const SECRET = { inputMode: "numeric", autoComplete: "off", spellCheck: false, "data-1p-ignore": true, "data-lpignore": "true" } as const;
const won = (n: number) => n.toLocaleString("ko-KR");

/**
 * 교육비 납입 증명서 — 소득세법 시행규칙 별지 제44호서식 (옛 stdPayProv.asp 입력 + inc/provDoc/popStdPayProv.asp 출력).
 * 신청인(소득자)은 학습자가 아닐 수 있어(부모 · 배우자) 출력할 때 직접 적는다. 적은 값은 이 창 안에만 있고 서버로 보내거나 저장하지 않는다.
 */
export default function TuitionDoc({
  org,
  learner,
  lines,
  issuedOn,
}: {
  org: { name: string; businessNo: string; representative: string; phone: string; address: string };
  /** 대상자(학습자) — address 는 「학습자 본인이 신청」에 쓴다 */
  learner: { name: string; address: string };
  lines: TuitionLine[];
  issuedOn: string;
}) {
  const [a, setA] = useState<Applicant>(EMPTY);
  const [problem, setProblem] = useState<{ field: string; text: string } | null>(null);
  const total = lines.reduce((s, l) => s + l.amount, 0);

  const set = (key: keyof Applicant, value: string) => {
    setA((prev) => ({ ...prev, [key]: value }));
    setProblem(null);
  };
  const invalid = (field: string) => (problem?.field === field ? { "aria-invalid": true, "aria-describedby": "tuition-problem" } : {});
  const digits = (value: string, max: number) => value.normalize("NFKC").replace(/\D/g, "").slice(0, max);

  // 13자리를 한 번에 붙여 넣으면(어느 칸이든) 앞 · 뒤 칸에 나눠 넣는다
  const setRrn = (key: "front" | "back", value: string) => {
    const all = digits(value, 14);
    setA((prev) => ({ ...prev, ...(all.length === 13 ? { front: all.slice(0, 6), back: all.slice(6) } : { [key]: all.slice(0, key === "front" ? 6 : 7) }) }));
    setProblem(null);
  };

  const print = () => {
    const missing: [boolean, string, string][] = [
      [!a.name.trim(), "신청인 성명을 적어 주세요.", "tuition-name"],
      [!a.relation.trim(), "학습자와의 관계를 적어 주세요.", "tuition-relation"],
      [a.front.length !== 6, "주민등록번호 앞 6자리를 적어 주세요.", "tuition-front"],
      [a.back.length !== 7, "주민등록번호 뒤 7자리를 적어 주세요.", "tuition-back"],
      [!a.address.trim(), "신청인 주소를 적어 주세요.", "tuition-address"],
    ];
    const first = missing.find(([bad]) => bad);
    if (first) {
      setProblem({ field: first[2], text: first[1] });
      document.getElementById(first[2])?.focus();
      return;
    }
    window.print();
  };

  return (
    <>
      <section className="doc-fill pp-box no-print" aria-labelledby="tuition-fill-title">
        <div className="doc-fill-head">
          <h1 id="tuition-fill-title" className="pp-box-title pp-box-title--flush">
            신청인(소득자) 정보
          </h1>
          <button
            type="button"
            className="ds-btn ds-btn--secondary ds-btn--sm"
            onClick={() => {
              setA((prev) => ({ ...prev, name: learner.name, relation: "본인", front: "", back: "", address: learner.address }));
              setProblem(null);
            }}
          >
            학습자 본인이 신청
          </button>
        </div>
        <p className="pp-note">교육비를 낸 소득자의 정보를 적으면 아래 증명서에 바로 들어가요. 적은 내용은 출력에만 쓰고 저장하지 않아요.</p>
        <div className="doc-fill-grid">
          <label>
            성명
            <input id="tuition-name" className="ds-input" {...invalid("tuition-name")} value={a.name} maxLength={50} autoComplete="off" onChange={(e) => set("name", e.target.value)} />
          </label>
          <label>
            학습자와의 관계
            <input id="tuition-relation" className="ds-input" {...invalid("tuition-relation")} value={a.relation} maxLength={20} autoComplete="off" placeholder="예: 본인, 부, 모, 배우자" onChange={(e) => set("relation", e.target.value)} />
          </label>
          <div role="group" aria-labelledby="tuition-rrn-label">
            <span id="tuition-rrn-label">주민등록번호</span>
            <span className="doc-fill-rrn">
              <input id="tuition-front" className="ds-input" aria-label="주민등록번호 앞 6자리" value={a.front} {...SECRET} {...invalid("tuition-front")} onChange={(e) => setRrn("front", e.target.value)} />
              -
              <input id="tuition-back" className="ds-input" aria-label="주민등록번호 뒤 7자리" value={a.back} {...SECRET} {...invalid("tuition-back")} onChange={(e) => setRrn("back", e.target.value)} />
            </span>
          </div>
          <label className="is-wide">
            주소
            <input id="tuition-address" className="ds-input" {...invalid("tuition-address")} value={a.address} maxLength={200} autoComplete="off" onChange={(e) => set("address", e.target.value)} />
          </label>
        </div>
        {problem && (
          <p id="tuition-problem" className="doc-fill-msg" role="alert">
            {problem.text}
          </p>
        )}
        <div className="doc-toolbar">
          <CloseButton variant="button" />
          <button type="button" className="ds-btn ds-btn--primary" onClick={print}>
            인쇄하기
          </button>
        </div>
      </section>

      <article className="doc-page doc-page--form" translate="no">
        <p className="doc-no">■ 소득세법 시행규칙 [별지 제44호서식]</p>
        <h2 className="doc-title">교육비 납입 증명서</h2>
        <table className="doc-table">
          <tbody>
            <tr>
              <th>① 상호</th>
              <td>{org.name}</td>
              <th>② 사업자등록번호</th>
              <td>{org.businessNo}</td>
            </tr>
            <tr>
              <th>③ 대표자</th>
              <td>{org.representative}</td>
              <th>④ 전화번호</th>
              <td>{org.phone}</td>
            </tr>
            <tr>
              <th>⑤ 주소</th>
              <td colSpan={3}>{org.address}</td>
            </tr>
            <tr>
              <th>⑥ 신청인 성명</th>
              <td>{a.name}</td>
              <th>⑦ 신청인 주민등록번호</th>
              <td>{(a.front || a.back) && `${a.front}-${a.back}`}</td>
            </tr>
            <tr>
              <th>⑧ 신청인 주소</th>
              <td colSpan={3}>{a.address}</td>
            </tr>
            <tr>
              <th>⑨ 대상자 성명</th>
              <td>{learner.name}</td>
              <th>⑩ 신청인과의 관계</th>
              <td>{a.relation}</td>
            </tr>
          </tbody>
        </table>

        <table className="doc-table doc-table--list ds-mt-16">
          <thead>
            <tr>
              <th colSpan={7}>교육비 부담 명세</th>
            </tr>
            <tr>
              <th scope="col" rowSpan={2}>⑪ 납부 연월</th>
              <th scope="col" rowSpan={2}>⑫ 종류</th>
              <th scope="col" rowSpan={2}>⑬ 구분</th>
              <th scope="col" rowSpan={2}>⑭ 총 교육비(A)</th>
              <th scope="colgroup" colSpan={2}>장학금 등 수혜액(B)</th>
              <th scope="col" rowSpan={2}>공제대상 교육비 부담액(C=A-B)</th>
            </tr>
            <tr>
              <th scope="col">학비 감면</th>
              <th scope="col">직접 지급</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.month}>
                <td>{l.month}</td>
                <td>학위 취득 과정</td>
                <td>수업료</td>
                <td>{won(l.amount)}</td>
                <td>0</td>
                <td>0</td>
                <td>{won(l.amount)}</td>
              </tr>
            ))}
            <tr>
              <th colSpan={3}>계</th>
              <td>{won(total)}</td>
              <td>0</td>
              <td>0</td>
              <td>
                <strong>{won(total)}</strong>
              </td>
            </tr>
            <tr>
              <th colSpan={2}>사용 목적</th>
              <td colSpan={5}>교육비 공제 신청용</td>
            </tr>
          </tbody>
        </table>

        <p className="doc-text">「소득세법 시행령」 제113조 제1항에 따라 위와 같이 교육비를 지출하였음을 증명해 주시기 바랍니다.</p>
        <p className="doc-date">{issuedOn}</p>
        <p className="doc-sign">{org.name}</p>
      </article>
    </>
  );
}
