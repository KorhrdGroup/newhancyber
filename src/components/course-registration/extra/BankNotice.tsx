"use client";

import { useEffect, useRef } from "react";
import ScreenDialog from "@/components/contract/ScreenDialog";

/**
 * 무통장입금 유의사항 — 결제 수단으로 무통장입금을 고르고 결제하기를 누르면 먼저 뜬다 (옛 inc/pay_bank_notice.asp, 2026-12-16).
 * 왼쪽 무통장입금은 그대로 진행, 오른쪽 가상계좌(처음 커서)는 결제 수단을 바꿔 진행, 닫기 · Esc 는 아무것도 하지 않는다. 0원 결제에는 뜨지 않는다.
 */
export default function BankNotice({ onChoose, onClose }: { onChoose: (method: "bank" | "vbank") => void; onClose: () => void }) {
  const vbank = useRef<HTMLButtonElement>(null);
  useEffect(() => vbank.current?.focus(), []);
  return (
    <ScreenDialog
      title="※ 무통장입금 진행 시 유의사항"
      preview={false}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={() => onChoose("bank")}>
            무통장입금
          </button>
          <button type="button" ref={vbank} className="ds-btn ds-btn--primary ds-btn--lg" onClick={() => onChoose("vbank")}>
            가상계좌
          </button>
        </>
      }
    >
      <div className="cs-notice">
        <p>무통장입금은 아래 대상자에 한하여 진행 가능합니다.</p>
        <ul>
          <li>보훈 대상 학습자</li>
          <li>리뉴얼 이전 한평생원격교육원 학습자</li>
        </ul>
        <p>위 대상자 외에는 무통장입금이 불가하오니, 확인 후 가상계좌로 이용해 주시기 바랍니다.</p>
      </div>
    </ScreenDialog>
  );
}
