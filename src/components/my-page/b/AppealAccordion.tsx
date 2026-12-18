"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteAppeal, updateEtcAppeal } from "@/app/my-page/appeals/actions";
import ConfirmButton from "@/components/my-page/a/ConfirmButton";
import { APPEAL_CONTENT_MAX } from "@/lib/appealRules";
import { AppealBadge, AppealBody, AppealResult, type AppealView } from "./AppealDetail";

/** 기타 이의신청 내용 고치기 (옛 bbsAppealEdit) — 그 자리에서 글 칸을 열어 고친다 */
function AppealEdit({ item, onDone }: { item: AppealView; onDone: () => void }) {
  const router = useRouter();
  const [content, setContent] = useState(item.body);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const save = () => {
    if (!content.trim()) return setMessage("내용을 적어 주세요.");
    const fd = new FormData();
    fd.set("appealId", item.id);
    fd.set("content", content);
    startTransition(async () => {
      try {
        const r = await updateEtcAppeal(fd);
        if (r.needLogin) return router.push(`/member/login?next=${encodeURIComponent(location.pathname)}`);
        if (!r.ok) return setMessage(r.message);
        onDone();
        router.refresh();
      } catch {
        setMessage("지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요.");
      }
    });
  };
  return (
    <div className="ds-mt-8">
      <textarea
        className="ds-textarea"
        aria-label="이의신청 내용"
        maxLength={APPEAL_CONTENT_MAX}
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
      {message && (
        <p className="ds-text-danger" role="alert">
          {message}
        </p>
      )}
      <p className="lx-actions">
        <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={onDone} disabled={pending}>
          취소
        </button>{" "}
        <button type="button" className="ds-btn ds-btn--primary ds-btn--sm" onClick={save} disabled={pending}>
          {pending ? "저장하는 중…" : "저장"}
        </button>
      </p>
    </div>
  );
}

/** 이의신청 목록 — 1:1 문의 목록과 같은 펼침 목록. 줄을 누르면 그 자리에서 사유와 처리 결과가 펼쳐진다. */
export default function AppealAccordion({ items }: { items: AppealView[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);

  return (
    <div className="ds-accordion lx-inquiry-list">
      {items.length === 0 && <p className="ds-accordion-empty">신청한 이의신청이 없습니다.</p>}
      {items.map((item) => {
        const isOpen = openId === item.id;
        const panelId = `appeal-${item.id}`;
        return (
          <div key={item.id} className={`ds-accordion-item${isOpen ? " is-open" : ""}`}>
            <button
              type="button"
              className="ds-accordion-q lx-inquiry-q"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenId(isOpen ? null : item.id)}
            >
              <span className="lx-inquiry-status">
                <AppealBadge appeal={item} />
              </span>
              <span className="ds-accordion-text">
                <span className="lx-inquiry-cat">{item.category}</span>
                {item.heading}
              </span>
              <span className="lx-inquiry-date">{item.appliedAt}</span>
              <img src="/resources/images/ds/select-chevron.svg" alt="" className="ds-accordion-chevron" />
            </button>
            <div id={panelId} className="ds-accordion-panel" inert={!isOpen}>
              <div className="ds-accordion-panel-inner">
                <div className="lx-inquiry-detail">
                  {editId === item.id ? <AppealEdit item={item} onDone={() => setEditId(null)} /> : <AppealBody appeal={item} />}
                  <AppealResult appeal={item} />
                  {(item.deletable || item.editable) && editId !== item.id && (
                    <p className="lx-actions">
                      {item.editable && (
                        <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setEditId(item.id)}>
                          수정
                        </button>
                      )}{" "}
                      {item.deletable && <ConfirmButton label="삭제" question="이 이의신청을 지울까요?" action={deleteAppeal} id={Number(item.id)} />}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
