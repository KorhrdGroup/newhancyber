"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { registerThisPc, removePc, type PcActionResult } from "@/app/my-page/pc/actions";

export interface PcItem {
  /** DB 번호 — 샘플이면 0 (지우기 · 등록 버튼이 없다) */
  pcId: number;
  name: string;
  registeredAt: string;
  lastUsedAt: string;
  /** 지금 이 브라우저 */
  current: boolean;
}

/**
 * U33 등록한 기기 목록 + 지금 쓰는 기기 등록하기. 안내는 화면 안에(alert · confirm 쓰지 않음) — 삭제는 한 번 더 눌러 확인.
 * readOnly = DB 가 없는 샘플 화면(버튼을 누르지 못한다).
 */
export default function PcList({ pcs, max, readOnly = false }: { pcs: PcItem[]; max: number; readOnly?: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  // 개인정보 수집 · 이용 동의 (옛 user/stdMng/pcList.asp — 동의해야 「나의 학습 PC 등록하기」)
  const [agreed, setAgreed] = useState(false);
  const [pending, startTransition] = useTransition();
  /** 처리 결과 문구 — 삭제 · 등록 뒤 초점을 여기로 (누른 버튼이 사라지거나 바뀌어서) */
  const messageRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (message) messageRef.current?.focus();
  }, [message]);
  const full = pcs.length >= max;
  const currentRegistered = pcs.some((p) => p.current);

  /** 취소하면 초점을 원래 「삭제」 버튼으로 돌려준다 */
  const cancel = (pcId: number) => {
    setConfirming(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-pc-delete="${pcId}"]`)?.focus());
  };

  const run = (task: () => Promise<PcActionResult>) => {
    if (pending || readOnly) return;
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await task();
        if (result.needLogin) {
          router.push(`/member/login?next=${encodeURIComponent("/my-page/pc")}`);
          return;
        }
        setMessage({ ok: result.ok, text: result.message });
        setConfirming(null);
        router.refresh();
      } catch {
        setMessage({
          ok: false,
          text: "지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요.",
        });
      }
    });
  };

  return (
    <section className="cr-section">
      <h3 className="cr-section-title">
        등록한 기기
        <small>
          {pcs.length} / {max}대
        </small>
      </h3>
      {pcs.length === 0 ? (
        <p className="cr-empty">등록한 기기가 없습니다. 지금 쓰는 기기를 등록해 주세요.</p>
      ) : (
        <table className="ds-table ds-table--stack">
          <thead>
            <tr>
              <th className="is-left">기기</th>
              <th>등록일</th>
              <th>최근 사용일</th>
              <th>삭제</th>
            </tr>
          </thead>
          <tbody>
            {pcs.map((pc) => (
              <tr key={pc.pcId || pc.name}>
                <td className="ds-table-stack-head is-left">
                  <span className="pp-row">
                    {pc.name}
                    {pc.current && <span className="ds-badge ds-badge--brand">지금 쓰는 기기</span>}
                  </span>
                </td>
                <td data-label="등록일">{pc.registeredAt}</td>
                <td data-label="최근 사용일">{pc.lastUsedAt}</td>
                <td data-label="삭제">
                  {confirming === pc.pcId ? (
                    <span className="pp-row">
                      <button
                        type="button"
                        className="ds-btn ds-btn--danger ds-btn--sm"
                        // 「삭제」 버튼이 이 버튼으로 바뀌므로 초점을 여기로 옮긴다
                        autoFocus
                        aria-label={`${pc.name} 정말 삭제`}
                        disabled={pending}
                        onClick={() => run(() => removePc(pc.pcId))}
                      >
                        {pending ? "삭제 중…" : "정말 삭제"}
                      </button>
                      <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" disabled={pending} onClick={() => cancel(pc.pcId)}>
                        취소
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-pc-delete={pc.pcId}
                      className="ds-btn ds-btn--danger ds-btn--sm"
                      disabled={readOnly || pending}
                      aria-label={`${pc.name} 삭제`}
                      onClick={() => {
                        setMessage(null);
                        setConfirming(pc.pcId);
                      }}
                    >
                      삭제
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {confirming !== null && (
        <p className="pp-note ds-mt-8" role="status">
          삭제하면 그 기기에서는 수강할 수 없어요. 그 기기로 다시 로그인하면 자리가 있을 때 새로 등록됩니다.
        </p>
      )}
      {message && (
        <p ref={messageRef} tabIndex={-1} className={`ds-mt-8 ${message.ok ? "pp-note" : "ds-text-danger"}`} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      {!currentRegistered && (
        <>
          {full && <p className="pp-note ds-mt-8">기기는 {max}대까지 등록할 수 있어요. 지금 쓰는 기기를 등록하려면 쓰지 않는 기기를 먼저 삭제해 주세요.</p>}
          <div className="pp-box ds-mt-16">
            <h3 className="pp-box-title">개인정보 수집·이용 동의서</h3>
            <table className="ds-table ds-table--info">
              <tbody>
                <tr>
                  <th scope="row">수집하는 개인정보 항목</th>
                  <td>아이디, 접속 주소, IP 주소</td>
                </tr>
                <tr>
                  <th scope="row">개인정보의 수집, 이용 목적</th>
                  <td>학습자 PC 등록</td>
                </tr>
                <tr>
                  <th scope="row">개인정보의 보유 및 이용 기간</th>
                  <td>5년(수집 근거 : 학점인정 등에 관한 법률 시행령)</td>
                </tr>
              </tbody>
            </table>
            <p className="pp-note ds-mt-8">
              ※ 위의 개인정보 수집·이용에 대한 동의를 거부할 권리가 있습니다. 그러나 동의를 거부할 시 PC 등록 및 수강을 할 수 없습니다.
            </p>
            <label className="ds-check ds-mt-8">
              <input type="checkbox" checked={agreed} disabled={readOnly} onChange={(e) => setAgreed(e.target.checked)} />
              <span>위 사항을 모두 숙지하였으며, 유의 사항에 동의합니다.</span>
            </label>
          </div>
          <div className="pp-actions">
            <button
              type="button"
              className="ds-btn ds-btn--primary ds-btn--lg"
              onClick={() => {
                if (!agreed) {
                  setMessage({ ok: false, text: "유의 사항에 동의해 주세요." });
                  return;
                }
                run(() => registerThisPc(true));
              }}
              disabled={readOnly || pending || full}
            >
              {pending ? "처리 중…" : "지금 쓰는 기기 등록하기"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
