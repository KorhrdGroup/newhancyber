import Link from "next/link";
import { PC_GATE_MESSAGE, type PcGate } from "@/lib/pcGate";

/**
 * 같은 IP 막기 · 등록 기기 확인에 걸렸을 때 강의실 · 학습창 · 시험 자리에 보이는 안내 (src/lib/pcGate.ts).
 * 팝업 창에서도 열리므로 링크는 새 창(target=_blank)이 아니라 그 자리에서 연다.
 */
export default function PcGateNotice({ gate }: { gate: Exclude<PcGate, "ok"> }) {
  return (
    <div className="pp-box" role="alert">
      <p className="pp-box-title">{gate === "same-ip" ? "같은 IP 에서 학습할 수 없어요" : "등록된 학습 기기가 아니에요"}</p>
      <p className="pp-text">{PC_GATE_MESSAGE[gate]}</p>
      <div className="ds-mt-16" style={{ display: "flex", gap: "var(--space-8)", flexWrap: "wrap" }}>
        {gate === "same-ip" ? (
          <>
            <Link href="/my-page/exceptions/duplicate-pc" className="ds-btn ds-btn--primary">
              중복 PC 등록 신청
            </Link>
            <Link href="/my-page/exceptions/results" className="ds-btn ds-btn--secondary">
              신청 결과 보기
            </Link>
          </>
        ) : (
          <Link href="/my-page/pc" className="ds-btn ds-btn--primary">
            학습자 PC 등록
          </Link>
        )}
      </div>
    </div>
  );
}
