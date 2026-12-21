"use client";

import { useState } from "react";
import type { PayMethod } from "../course-registration/extra/extraData";
import ScreenDialog, { ChoiceGrid } from "./ScreenDialog";

const CARDS = ["신한카드", "KB국민카드", "삼성카드", "현대카드", "롯데카드", "하나카드", "우리카드", "비씨카드", "NH농협카드", "전북카드", "광주카드", "기타 카드"] as const;
const BANKS = ["KB국민은행", "신한은행", "우리은행", "하나은행", "NH농협은행", "IBK기업은행", "카카오뱅크", "케이뱅크", "토스뱅크", "우체국", "새마을금고", "기타 은행"] as const;
const RECEIPTS = ["소득공제용", "지출증빙용", "신청 안 함"] as const;
const INSTALLMENTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** 할부는 5만원부터 (카드사 공통) */
const INSTALLMENT_MIN = 50_000;

const TITLES: Record<PayMethod, string> = {
  card: "신용카드 결제",
  transfer: "실시간 계좌이체",
  bank: "무통장입금",
  vbank: "가상계좌 발급",
  voucher: "평생교육바우처 결제",
};

const TERMS = ["전자금융거래 기본 약관", "개인정보 수집 · 이용 동의", "개인정보 제3자 제공 동의"];

/**
 * 결제창 모양 — 결제하기 화면에서 「결제하기」를 누르면 뜬다. 결제 대행사와 연결하면 이 자리에 대행사 결제창이 뜬다.
 * 카드 번호 · 계좌 번호 · 비밀번호는 대행사 창에서만 받으므로 이 화면에는 그 칸을 두지 않는다.
 */
export default function PaymentWindow({
  method,
  amount,
  amountText,
  title,
  isPaying,
  error,
  note,
  onPay,
  onClose,
}: {
  method: PayMethod;
  amount: number;
  amountText: string;
  /** 주문 이름 — 「과목 외 2과목」 */
  title: string;
  isPaying: boolean;
  error: string | null;
  /** 마지막 버튼을 누르면 무슨 일이 일어나는지 */
  note: string;
  onPay: () => void;
  onClose: () => void;
}) {
  const [pick, setPick] = useState("");
  const [months, setMonths] = useState("0");
  const [receipt, setReceipt] = useState<string>(RECEIPTS[0]);
  const [agreed, setAgreed] = useState(false);

  const needPick = method !== "voucher" && method !== "bank";
  const ready = agreed && (!needPick || pick !== "");

  return (
    <ScreenDialog
      title={TITLES[method]}
      locked={isPaying}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" disabled={isPaying} onClick={onClose}>
            취소
          </button>
          <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" disabled={!ready || isPaying} onClick={onPay}>
            {isPaying ? "처리하는 중…" : method === "vbank" ? "계좌 발급받기" : `${amountText}원 결제하기`}
          </button>
        </>
      }
    >
      <dl className="cs-order">
        <div>
          <dt>주문 과목</dt>
          <dd>{title}</dd>
        </div>
        <div>
          <dt>결제 금액</dt>
          <dd className="cs-amount">{amountText}원</dd>
        </div>
      </dl>

      {method === "card" && (
        <>
          <ChoiceGrid label="카드사" items={CARDS} value={pick} onSelect={setPick} />
          <div className="pp-field">
            <label className="ds-label" htmlFor="csMonths">
              할부 개월
            </label>
            <select id="csMonths" className="ds-select" value={months} onChange={(e) => setMonths(e.target.value)} disabled={amount < INSTALLMENT_MIN}>
              <option value="0">일시불</option>
              {INSTALLMENTS.map((m) => (
                <option key={m} value={m}>
                  {m}개월
                </option>
              ))}
            </select>
            <p className="pp-note ds-mt-8">할부는 5만원부터 돼요. 무이자 할부 기간은 카드사마다 달라서 결제창에서 확인해 주세요.</p>
          </div>
        </>
      )}

      {(method === "transfer" || method === "vbank") && (
        <>
          <ChoiceGrid label={method === "transfer" ? "이체할 은행" : "입금할 은행"} items={BANKS} value={pick} onSelect={setPick} />
          <ChoiceGrid label="현금영수증" items={RECEIPTS} value={receipt} onSelect={setReceipt} />
          {method === "vbank" && <p className="pp-note">계좌가 발급되면 입금 기한 안에 같은 금액을 입금해 주세요. 입금이 확인되면 수강신청이 끝나요.</p>}
        </>
      )}

      {method === "bank" && (
        <>
          <ChoiceGrid label="현금영수증" items={RECEIPTS} value={receipt} onSelect={setReceipt} />
          <p className="pp-note">신청하면 입금할 계좌를 알려 드려요. 교육원에서 입금을 확인하면 수강신청이 끝나요.</p>
        </>
      )}

      {method === "voucher" && (
        <p className="pp-note">평생교육이용권(바우처) 카드로 결제해요. 카드 확인은 결제 대행사 창에서 하고, 잔액이 모자라면 나머지는 다른 수단으로 결제할 수 있어요.</p>
      )}

      <div className="cs-terms">
        <label className="ds-check">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          결제 대행 서비스 약관에 모두 동의합니다.
        </label>
        <ul>
          {TERMS.map((t) => (
            <li key={t}>(필수) {t}</li>
          ))}
        </ul>
      </div>
      <p className="cs-note">{note}</p>
      {error && (
        <p className="ex-pay-error" role="alert">
          {error}
        </p>
      )}
    </ScreenDialog>
  );
}
