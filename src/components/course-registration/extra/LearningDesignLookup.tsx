"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { lookupStudyPlans } from "@/app/course-registration/learning-design/result/actions";
import type { StudyPlanResultRow } from "@/lib/db/studyPlans";

/** 진행 단계 — DB 상태 접수완료 → 완료 (접수취소는 단계 대신 안내) */
const steps = ["접수", "상담 완료"] as const;

/**
 * 무료 학습설계 신청 결과 확인: 이름 · 휴대폰 번호로 조회 → 결과 카드 (서버 액션 lookupStudyPlans, DB study_plans).
 * 보이는 것: 신청일 · 진행 상태 · 처리일 · 상담 유형 · 희망 시간 · 희망 전공 — 문의 내용 · 관리자 상담 메모는 보이지 않는다(사용자 결정 12/4).
 * 안내는 화면 안에(alert 쓰지 않음).
 */
export default function LearningDesignLookup() {
  const [rows, setRows] = useState<StudyPlanResultRow[] | null>(null);
  const [more, setMore] = useState(false);
  // n: 조회할 때마다 늘려 안내 줄을 새로 그린다 — 같은 문구가 또 나와도 화면 읽기 프로그램이 다시 읽게
  const [message, setMessage] = useState<{ text: string; field?: string; n: number } | null>(null);
  const tries = useRef(0);
  const [pending, start] = useTransition();
  const sending = useRef(false);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending || sending.current) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const focus = (field?: string) => field && requestAnimationFrame(() => form.querySelector<HTMLElement>(`[name="${field}"]`)?.focus());
    sending.current = true;
    const n = ++tries.current;
    start(async () => {
      try {
        const r = await lookupStudyPlans(data);
        if (r.ok && r.rows) {
          setRows(r.rows);
          setMore(Boolean(r.more));
          setMessage(null);
        } else {
          setRows(null);
          setMessage({ text: r.message ?? "조회하지 못했어요.", field: r.field, n });
          focus(r.field);
        }
      } catch {
        setRows(null);
        setMessage({ text: "지금은 조회할 수 없어요. 잠시 뒤 다시 시도해 주세요.", n });
      } finally {
        sending.current = false;
      }
    });
  };

  const bad = (field: string) => (message?.field === field ? { "aria-invalid": true, "aria-describedby": "lookup-msg" } : {});

  return (
    <>
      <section className="ex-box">
        <h2 className="ex-section-title">신청 내역 조회</h2>
        <form method="post"
          className="ex-lookup"
          onSubmit={handleSubmit}
          onChange={(e) => message?.field && (e.target as HTMLElement).getAttribute("name") === message.field && setMessage({ ...message, field: undefined })}
          noValidate
        >
          <div>
            <label className="ds-label" htmlFor="lookupName">
              이름
            </label>
            <input id="lookupName" name="lookupName" className="ds-input" placeholder="신청할 때 쓴 이름" maxLength={50} autoComplete="name" {...bad("lookupName")} />
          </div>
          <div>
            <label className="ds-label" htmlFor="lookupPhone">
              휴대폰 번호
            </label>
            <input
              id="lookupPhone"
              name="lookupPhone"
              type="tel"
              className="ds-input"
              placeholder="010-1234-5678"
              maxLength={13}
              autoComplete="tel"
              {...bad("lookupPhone")}
            />
          </div>
          <button type="submit" className="ds-btn ds-btn--primary" disabled={pending}>
            {pending ? "조회 중…" : "조회하기"}
          </button>
        </form>
        {message && (
          <p key={message.n} id="lookup-msg" className="ds-text-danger ds-mt-8" role="alert">
            {message.text}
          </p>
        )}
      </section>

      <section className="ex-section" aria-live="polite">
        {rows ? (
          <div className="ex-result-list">
            {more ? (
              <p className="pp-note">최근 1년 신청이 많아 최근 {rows.length}건만 보여 드려요.</p>
            ) : (
              rows.length > 1 && <p className="pp-note">최근 1년 신청 {rows.length}건이에요. 최근 신청부터 보여 드려요.</p>
            )}
            {rows.map((row, i) => (
              <ResultCard key={`${row.appliedAt}-${i}`} row={row} />
            ))}
          </div>
        ) : (
          <div className="ex-lookup-empty">
            <p>
              이름과 휴대폰 번호를 넣고 조회하면 신청 결과를 볼 수 있어요.
              <br />
              아직 신청 전이라면 무료 학습설계 신청부터 해 주세요.
            </p>
            <Link href="/course-registration/learning-design" className="ds-btn ds-btn--secondary">
              무료 학습설계 신청
            </Link>
          </div>
        )}
      </section>
    </>
  );
}

function ResultCard({ row }: { row: StudyPlanResultRow }) {
  const cancelled = row.status === "접수취소";
  const current = row.status === "완료" ? 1 : 0;
  const info: [string, string][] = [["신청일", row.appliedAt]];
  if (row.consultType) info.push(["상담 방법", row.consultType]);
  if (row.wishTime) info.push(["희망 시간", row.wishTime]);
  if (row.major) info.push(["희망 전공", row.major]);
  if (row.processedAt) info.push([cancelled ? "취소일" : "상담 완료일", row.processedAt]);
  return (
    <div className="ex-box">
      <h3 className="ex-section-title">학습설계 신청 결과</h3>
      {cancelled ? (
        <p className="ex-memo">
          <strong>신청 취소</strong>이 신청은 취소되었어요. 다시 상담을 원하시면 무료 학습설계를 새로 신청해 주세요.
        </p>
      ) : (
        <ol className="ex-result-steps" aria-label="상담 진행 단계">
          {steps.map((step, i) => (
            <li key={step} className={i < current ? "is-done" : i === current ? "is-current" : undefined} aria-current={i === current ? "step" : undefined}>
              <span className="ex-result-step-num">{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      )}
      <dl className="ex-result-info">
        {info.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {!cancelled && row.status === "접수완료" && <p className="pp-note ds-mt-8">담당자가 확인한 뒤 연락드릴게요. 상담이 끝나면 「상담 완료」로 바뀌어요.</p>}
    </div>
  );
}
