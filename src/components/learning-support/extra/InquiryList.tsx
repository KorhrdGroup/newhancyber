"use client";

import { useState } from "react";
import MyQuestionActions from "./MyQuestionActions";
import "@/styles/learning-extra.css";

/** 1:1 문의 한 줄 — board_posts.qna (본문 · 답변은 글자 그대로, 줄바꿈만 살려 보인다) */
export interface Inquiry {
  id: string;
  /** 제목 앞 작은 글씨 (학습 Q&A 의 과목 · 반) — 1:1 문의는 없음 */
  tag?: string | null;
  title: string;
  /** 운영팀 공지 (1:1 문의 맨 위 고정 글) — 답변 대신 공지 배지, 답변 칸 없음 */
  notice?: boolean;
  /** 문의일 (YY.MM.DD) */
  date: string;
  body: string;
  /** 내 질문 첨부 (DB 052) — 받기 주소 /my-page/qna-files/{id} */
  file?: { id: number; name: string } | null;
  answer?: {
    date: string;
    body: string;
    /** 답변 제목 (DB 052 — 없으면 「RE: 질문 제목」) · 답변 첨부 */
    title?: string | null;
    file?: { id: number; name: string } | null;
    /** 답한 사람 (학습 Q&A 의 「OOO 교강사」 · 「운영팀」) — 1:1 문의는 없음 */
    by?: string | null;
  };
  /** 첫 답변 뒤에 더 단 답변 (DB 064) — 쓴 순서대로 */
  more?: { id: number; date: string; title: string; body: string; by: string; file: { id: number; name: string } | null }[];
}

/**
 * 1:1 문의 목록 — FAQ 와 같은 질문 접기(Accordion). 줄을 누르면 페이지 이동 없이 그 자리에서
 * 내 문의 글과 답변(또는 답변 대기 안내)이 부드럽게 펼쳐진다. 한 번에 하나만 열린다.
 * 질문 첨부 · 답변 첨부는 하나씩(DB 052), 내가 쓴 글의 것만 받을 수 있다(/my-page/qna-files).
 */
export default function InquiryList({
  items,
  emptyText = "남긴 문의가 없습니다.",
  waitingText = "담당자가 확인한 뒤 답변을 드립니다.",
  board,
  editBase,
}: {
  items: Inquiry[];
  /** 답변 전 내 글을 고치고 지울 게시판 · 고치기 화면 주소 (?edit=번호) */
  board: "qna" | "study_qna";
  editBase: string;
  emptyText?: string;
  waitingText?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="ds-accordion lx-inquiry-list">
      {items.length === 0 && <p className="ds-accordion-empty">{emptyText}</p>}
      {items.map((item) => {
        const isOpen = openId === item.id;
        const panelId = `inquiry-${item.id}`;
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
                {item.notice ? (
                  <span className="ds-badge ds-badge--brand">공지</span>
                ) : item.answer ? (
                  <span className="ds-badge ds-badge--success">답변 완료</span>
                ) : (
                  <span className="ds-badge ds-badge--neutral">답변 대기</span>
                )}
              </span>
              <span className="ds-accordion-text">
                {item.tag && <span className="lx-inquiry-tag">{item.tag}</span>}
                {item.title}
              </span>
              <span className="lx-inquiry-date">{item.date}</span>
              <img src="/resources/images/ds/select-chevron.svg" alt="" className="ds-accordion-chevron" />
            </button>
            {/* FAQ 와 같이 늘 그려 두고 높이만 0 ↔ 원래 높이로 펼친다. 닫혀 있을 땐 inert 로 읽기·포커스 제외 */}
            <div id={panelId} className="ds-accordion-panel" inert={!isOpen}>
              <div className="ds-accordion-panel-inner">
                <div className="lx-inquiry-detail">
                  <div className="lx-post-body">
                    <p className="lx-article-text">{item.body}</p>
                  </div>
                  {item.file && <QnaFileLink file={item.file} label="첨부" />}
                  {item.notice ? null : item.answer ? (
                    <section className="lx-answer">
                      <div className="lx-answer-head">
                        <strong>{item.answer.title ?? `RE: ${item.title}`}</strong>
                        <span className="lx-post-meta">
                          {item.answer.by ? `${item.answer.by} · ` : ""}답변일 {item.answer.date}
                        </span>
                      </div>
                      <div className="lx-post-body">
                        <p className="lx-article-text">{item.answer.body}</p>
                      </div>
                      {item.answer.file && <QnaFileLink file={item.answer.file} label="답변 첨부" />}
                    </section>
                  ) : (
                    <>
                      <section className="lx-answer lx-answer--waiting">
                        <p>답변 대기 중입니다.</p>
                        <p>{waitingText}</p>
                      </section>
                      <MyQuestionActions board={board} postId={item.id} editHref={`${editBase}?edit=${item.id}`} />
                    </>
                  )}
                  {item.answer &&
                    item.more?.map((m) => (
                      <section key={m.id} className="lx-answer">
                        <div className="lx-answer-head">
                          <strong>{m.title}</strong>
                          <span className="lx-post-meta">
                            {m.by} · 답변일 {m.date}
                          </span>
                        </div>
                        <div className="lx-post-body">
                          <p className="lx-article-text">{m.body}</p>
                        </div>
                        {m.file && <QnaFileLink file={m.file} label="답변 첨부" />}
                      </section>
                    ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** 첨부 받기 줄 — 늘 내려받는다(라우트가 attachment) */
function QnaFileLink({ file, label }: { file: { id: number; name: string }; label: string }) {
  return (
    <p className="lx-post-meta">
      {label}:{" "}
      <a href={`/my-page/qna-files/${file.id}`} className="lx-article-file" download>
        {file.name}
      </a>
    </p>
  );
}
