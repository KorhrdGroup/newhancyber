"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { submitDemandSurveyAction } from "@/app/my-page/surveys/demand/actions";
import type { SurveyFormQuestion } from "@/components/my-classroom/popups/CourseSurveyForm";

const TEXT_MAX = 2000;
const LIST_HREF = "/my-page/surveys/demand";

/**
 * U30 수요 조사 응답 — LMS 설문 관리의 문항 그대로: 하나 고르기 · 여러 개 고르기 · 글쓰기.
 * 보기 번호는 1부터 센다(LMS 결과가 choices_json 을 그렇게 읽는다). 안내는 화면 안에(alert 쓰지 않음).
 * surveyId 가 없으면 DB 설정이 없는 샘플 화면(제출 버튼을 누르지 못한다).
 */
export default function DemandSurveyForm({ surveyId, questions }: { surveyId?: number; questions: SurveyFormQuestion[] }) {
  const router = useRouter();
  const [choices, setChoices] = useState<Record<number, number[]>>({});
  const [texts, setTexts] = useState<Record<number, string>>({});
  const [error, setError] = useState<{ text: string; questionId?: number } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const sample = surveyId === undefined;
  /** 제출하면 폼이 사라지므로 초점을 감사 문구로 옮긴다 (화면 낭독기가 읽게) */
  const doneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  /** 답을 고르거나 쓰면 그 문항에 걸린 안내를 지운다 */
  const clearError = (questionId: number) => setError((e) => (e?.questionId === questionId ? null : e));

  const pick = (q: SurveyFormQuestion, n: number, on: boolean) => {
    clearError(q.questionId);
    setChoices((c) => {
      const cur = c[q.questionId] ?? [];
      const next = q.questionType === "하나" ? [n] : on ? [...new Set([...cur, n])] : cur.filter((x) => x !== n);
      return { ...c, [q.questionId]: next };
    });
  };

  const focusQuestion = (questionId: number) =>
    requestAnimationFrame(() => {
      const box = document.getElementById(`dq-${questionId}`);
      box?.scrollIntoView({ behavior: "smooth", block: "center" });
      box?.querySelector<HTMLElement>("input, textarea")?.focus({ preventScroll: true });
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending || sample) return;
    const missing = questions.findIndex((q) =>
      q.isRequired && (q.questionType === "글" ? !(texts[q.questionId] ?? "").trim() : (choices[q.questionId] ?? []).length === 0),
    );
    if (missing >= 0) {
      setError({ text: `${missing + 1}번 문항에 답해 주세요.`, questionId: questions[missing].questionId });
      focusQuestion(questions[missing].questionId);
      return;
    }
    const answers: Record<string, number[] | string> = {};
    for (const q of questions) answers[q.questionId] = q.questionType === "글" ? (texts[q.questionId] ?? "") : (choices[q.questionId] ?? []);
    setError(null);
    start(async () => {
      try {
        const r = await submitDemandSurveyAction(surveyId, answers);
        if (r.needLogin) {
          router.push(`/member/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        // 새로 그리면(router.refresh) 「이미 참여했어요」 상자로 바뀌어 감사 문구가 사라진다 — 목록으로 가면 새 상태가 보인다
        if (r.ok) setDone(r.message);
        else setError({ text: r.message });
      } catch {
        setError({ text: "설문을 저장하지 못했어요. 잠시 뒤 다시 해 주세요." });
      }
    });
  };

  if (done) {
    return (
      <div ref={doneRef} tabIndex={-1} className="pp-box ds-mt-16" role="status">
        <p className="pp-text">{done}</p>
        <div className="pp-actions">
          <Link href={LIST_HREF} className="ds-btn ds-btn--primary">
            수요 조사 목록
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="ds-mt-16" noValidate>
      {questions.map((q, i) => {
        // 오류 표시는 묶음(fieldset)이 아니라 입력 칸에 — 화면 낭독기가 fieldset 의 aria-invalid 는 읽지 않는다
        const invalid = error?.questionId === q.questionId;
        const bad = invalid ? { "aria-invalid": true, "aria-describedby": "dq-error" } : {};
        return (
          <fieldset key={q.questionId} id={`dq-${q.questionId}`} className="pp-question">
            <legend className="pp-question-text">
              {i + 1}. {q.title}
              {q.isRequired ? (
                <>
                  <span className="ds-text-danger" aria-hidden="true"> *</span>
                  <span className="mp-sr-only">(필수)</span>
                </>
              ) : (
                <span className="pp-note"> (선택)</span>
              )}
              {q.questionType === "여럿" && <span className="pp-note"> · 여러 개 고를 수 있어요</span>}
            </legend>
            {q.questionType === "글" ? (
              <>
                <textarea
                  className="ds-textarea ds-textarea--sm"
                  aria-label={`${i + 1}번 답`}
                  {...bad}
                  maxLength={TEXT_MAX}
                  value={texts[q.questionId] ?? ""}
                  onChange={(e) => {
                    clearError(q.questionId);
                    setTexts((t) => ({ ...t, [q.questionId]: e.target.value }));
                  }}
                />
                <p className="pp-note ds-mt-4">
                  {(texts[q.questionId] ?? "").length} / {TEXT_MAX}자
                </p>
              </>
            ) : (
              <div className="pp-options">
                {q.options.map((opt, oi) => {
                  const n = oi + 1;
                  return (
                    <label key={oi} className="ds-check">
                      <input
                        type={q.questionType === "하나" ? "radio" : "checkbox"}
                        name={`dq${q.questionId}`}
                        {...bad}
                        className={q.questionType === "하나" ? "ds-radio" : undefined}
                        checked={(choices[q.questionId] ?? []).includes(n)}
                        onChange={(e) => pick(q, n, e.target.checked)}
                      />
                      {opt}
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
        );
      })}
      {error && (
        <p id="dq-error" className="ds-text-danger ds-mt-8" role="alert">
          {error.text}
        </p>
      )}
      {sample && <p className="pp-note ds-mt-8">샘플 화면이라 제출할 수 없어요.</p>}
      <div className="pp-actions">
        <Link href={LIST_HREF} className="ds-btn ds-btn--secondary">
          취소
        </Link>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending || sample}>
          {pending ? "제출하는 중…" : "제출"}
        </button>
      </div>
      <p className="pp-note ds-text-center ds-mt-8">제출한 뒤에는 고칠 수 없어요.</p>
    </form>
  );
}
