"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveExamDraftAction, submitExamAction } from "@/app/popup/exam/actions";
import type { ExamQuestion } from "../classroomData";
import { closePopup } from "../PopupActions";
import QuestionImage from "../QuestionImage";

/** 답을 바꾼 뒤 이만큼 조용하면 서버에 저장한다 (ms) */
const SAVE_DELAY = 1500;

/** 저장해 둔 답(question_id → 답, 객관식은 1부터) → 화면 답(문항 번호 → 보기 순번 0부터 · 글) */
function initialAnswers(questions: ExamQuestion[], saved?: Record<number, string>): Record<number, number | string> {
  const out: Record<number, number | string> = {};
  if (!saved) return out;
  for (const q of questions) {
    const v = q.id === undefined ? undefined : saved[q.id];
    if (v === undefined) continue;
    if (q.options.length > 0) {
      const i = Number(v) - 1;
      if (Number.isInteger(i) && i >= 0 && i < q.options.length) out[q.no] = i;
    } else out[q.no] = v;
  }
  return out;
}

/**
 * 시험 · 퀴즈 답안지. 남은 시간: DB 는 secondsLeft(서버가 시작 시각으로 센 값 — 제한 시간이 없으면 없음), 샘플은 minutes.
 * db 가 있으면 실제로 낸다 (submitExamAction — 객관식은 보기 번호 1부터, 단답 · 서술은 글). 결과는 화면 안에 보인다.
 * 옛 사이트처럼 답은 고를 때마다 저장하고(saveExamDraftAction — 다시 열면 이어서), 시간이 0 이 되면 확인 없이 자동 제출한다.
 * 보기가 없는 문항(단답형 · 서술형)은 글 칸으로 받는다.
 */
export default function ExamSheet({
  questions,
  minutes,
  submitLabel,
  db,
  secondsLeft,
  saved,
}: {
  questions: ExamQuestion[];
  minutes?: number;
  submitLabel: string;
  db?: { classId: number; assessmentId: number };
  /** 남은 초 (DB 시험에 제한 시간이 있을 때) */
  secondsLeft?: number;
  /** 저장해 둔 답 (question_id → 답) */
  saved?: Record<number, string>;
}) {
  /** 문항 번호(no) → 객관식은 보기 순번(0부터), 글 문항은 글 */
  const [answers, setAnswers] = useState<Record<number, number | string>>(() => initialAnswers(questions, saved));
  const startSeconds = secondsLeft ?? (minutes ? minutes * 60 : null);
  const hasDb = db !== undefined;
  const timed = startSeconds !== null;
  const [left, setLeft] = useState(startSeconds ?? 0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed" | "closed" | "late" | "done" | "login">("idle");
  const [timeUp, setTimeUp] = useState(false);
  const dirty = useRef(false);
  /** 다음 저장까지 기다릴 시간 — 고르는 답은 바로(옛 사이트처럼), 글로 쓰는 답은 잠시 쉬었다가 */
  const saveDelay = useRef(SAVE_DELAY);
  const sentRef = useRef(false);
  const autoSend = useRef<(() => void) | undefined>(undefined);
  const [askConfirm, setAskConfirm] = useState(false);
  /** 안 푼 문항 안내 (제출을 눌렀을 때) */
  const [missing, setMissing] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSending, startSending] = useTransition();
  const router = useRouter();
  const isAnswered = (q: ExamQuestion) => {
    const v = answers[q.no];
    return typeof v === "number" || (typeof v === "string" && v.trim() !== "");
  };
  const answered = questions.filter(isAnswered).length;
  const blanks = questions.filter((q) => !isAnswered(q));
  // 처음부터 번호가 잔뜩 보이면 부담스러워서, 남은 문항이 10개 이하일 때만 번호를 보여 준다
  const SHOW_BLANKS_AT = 10;

  // 남은 시간 — 시작한 때의 마감 시각에서 빼서 센다 (탭이 쉬어도 어긋나지 않게)
  useEffect(() => {
    if (startSeconds === null) return;
    const deadline = Date.now() + startSeconds * 1000;
    const tick = () => {
      const rest = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(rest);
      if (rest === 0) {
        clearInterval(timer);
        // DB 시험이면 확인 없이 자동 제출 (옛 사이트 submitExamForm(true)) — 한 번만 (send 가 sentRef 로 막는다)
        if (hasDb) {
          setAskConfirm(false);
          setTimeUp(true);
          autoSend.current?.();
        }
      }
    };
    // 첫 확인도 250ms 뒤 — 그때는 autoSend 가 채워져 있다 (처음부터 0 초면 곧바로 자동 제출)
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [startSeconds, hasDb]);

  const payloadOf = useCallback(
    (a: Record<number, number | string>) => {
      const payload: Record<string, string> = {};
      for (const q of questions) {
        if (q.id === undefined) continue;
        const v = a[q.no];
        payload[String(q.id)] = typeof v === "number" ? String(v + 1) : (v ?? "");
      }
      return payload;
    },
    [questions],
  );

  // 답을 바꾸면 서버에 저장 (DB 시험만) — 고른 답은 바로, 글 답은 잠시 뒤. 네트워크 오류도 「저장 못 함」으로 보인다
  useEffect(() => {
    if (!db || !dirty.current || sentRef.current) return;
    const t = setTimeout(async () => {
      setSaveState("saving");
      let next: "saved" | "login" | "failed" | "closed" | "late" | "done" = "failed";
      try {
        const r = await saveExamDraftAction(db.classId, db.assessmentId, payloadOf(answers));
        next = r.ok ? "saved" : r.needLogin ? "login" : r.late ? "late" : r.closed ? "closed" : r.submitted ? "done" : "failed";
      } catch {
        next = "failed";
      }
      if (!sentRef.current) setSaveState(next);
    }, saveDelay.current);
    return () => clearTimeout(t);
  }, [answers, db, payloadOf]);

  const changeAnswer = (no: number, v: number | string) => {
    dirty.current = true;
    saveDelay.current = typeof v === "number" ? 0 : SAVE_DELAY;
    setAnswers((a) => ({ ...a, [no]: v }));
  };

  const send = () => {
    if (!db) {
      setResult({ ok: false, text: "샘플 화면이라 답안을 내지 않아요." });
      return;
    }
    if (sentRef.current) return;
    sentRef.current = true;
    const payload = payloadOf(answers);
    startSending(async () => {
      let r: Awaited<ReturnType<typeof submitExamAction>>;
      try {
        r = await submitExamAction(db.classId, db.assessmentId, payload);
      } catch {
        // 연결이 끊겨도 화면을 지키고 다시 낼 수 있게 (답은 그때까지 저장돼 있다)
        sentRef.current = false;
        setResult({ ok: false, text: "답안을 보내지 못했어요. 인터넷 연결을 확인하고 「제출하기」를 다시 눌러 주세요." });
        return;
      }
      if (r.needLogin) {
        router.push(`/member/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      setResult({ ok: r.ok, text: r.message });
      // 실패하면 다시 낼 수 있게
      if (!r.ok) sentRef.current = false;
      // 내면 여는 창(강의실)을 새로 그려 「참여 완료」로
      if (r.ok) window.opener?.location.reload();
    });
  };

  // 타이머가 부를 최신 send (지금 고른 답으로) — 렌더마다 바꿔 둔다
  useEffect(() => {
    autoSend.current = send;
  });

  // 확인 창(confirm) 대신 버튼을 한 번 더 누르게 한다 — 앱 안 브라우저는 확인 창을 막기도 한다
  const submit = () => {
    // 안 푼 문항이 있으면 내지 않는다 — 옛 midParser.asp · quizParser.asp goSubmit: 객관식 먼저 「n번 정답을 선택해 주세요.」,
    // 그다음 글 문항 「n번 정답을 입력해 주세요.」 로 알리고 그 문항으로 옮겨 간다(알림 창 대신 화면 안). 시간이 다 돼 자동으로 낼 때는 묻지 않는다.
    const miss = questions.find((q) => q.options.length > 0 && !isAnswered(q)) ?? questions.find((q) => q.options.length === 0 && !isAnswered(q));
    if (miss) {
      setAskConfirm(false);
      setMissing(`${miss.no}번 정답을 ${miss.options.length > 0 ? "선택" : "입력"}해 주세요.`);
      const box = document.getElementById(`q-${miss.no}`);
      box?.scrollIntoView({ behavior: "smooth", block: "center" });
      box?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea")?.focus({ preventScroll: true });
      return;
    }
    setMissing(null);
    if (!askConfirm) {
      setAskConfirm(true);
      return;
    }
    setAskConfirm(false);
    send();
  };

  if (result?.ok) {
    return (
      <div className="pp-box">
        <h2 className="pp-box-title">답안 제출</h2>
        <p role="status">{result.text}</p>
        <div className="pp-actions">
          <button type="button" className="ds-btn ds-btn--primary" onClick={closePopup}>
            닫기
          </button>
        </div>
      </div>
    );
  }

  // 한 시간이 넘으면 시간도 (제한 시간이 없는 시험은 마감까지 센다)
  const hh = Math.floor(left / 3600);
  const mm = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const blank = questions.length - answered;

  return (
    <div className="pp-exam">
      <div>
        {questions.map((q) => (
          <fieldset key={q.no} id={`q-${q.no}`} className="pp-question">
            <legend className="pp-question-text">
              {q.no}. {q.text}
              {q.score !== undefined && <span className="pp-note"> ({q.score}점)</span>}
            </legend>
            <QuestionImage imageKey={q.images?.q} alt={`${q.no}번 문제 그림`} />
            {q.options.length > 0 ? (
              <div className="pp-options">
                {q.options.map((opt, i) => (
                  <label key={i} className="ds-check">
                    <input type="radio" name={`q${q.no}`} checked={answers[q.no] === i} disabled={timeUp} onChange={() => changeAnswer(q.no, i)} />
                    <span>
                      {["①", "②", "③", "④", "⑤", "⑥"][i] ?? `${i + 1}.`} {opt}
                      <QuestionImage imageKey={q.images?.[`c${i + 1}`]} alt={`보기 ${i + 1} 그림`} />
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <textarea
                className={`ds-textarea${q.type === "단답형" ? " ds-textarea--sm" : ""}`}
                aria-label={`${q.no}번 답`}
                placeholder={q.type === "단답형" ? "답을 적어 주세요" : "답안을 적어 주세요"}
                maxLength={4000}
                value={typeof answers[q.no] === "string" ? (answers[q.no] as string) : ""}
                readOnly={timeUp}
                onChange={(e) => changeAnswer(q.no, e.target.value)}
              />
            )}
          </fieldset>
        ))}
      </div>
      <aside className="pp-side">
        {timed ? (
          <>
            <div className="pp-note ds-text-center">
              남은 시간
            </div>
            <div className={`pp-timer${left < 300 ? " is-low" : ""}`}>
              {hh > 0 ? `${hh}:` : ""}{mm}:{ss}
            </div>
          </>
        ) : null}
        <div className="pp-progress">
          <p className="pp-progress-head">
            <span>푼 문항</span>
            <strong>
              {answered}
              <small> / {questions.length}</small>
            </strong>
          </p>
          <div className="pp-progress-bar" aria-hidden="true">
            <i style={{ width: `${questions.length ? (answered / questions.length) * 100 : 0}%` }} />
          </div>
        </div>
        {/* 안 푼 문항만 번호로 보여 준다(거의 다 풀었을 때만). 누르면 그 문항으로 간다 */}
        {blanks.length === 0 ? (
          <p className="pp-blanks-done">모두 풀었어요</p>
        ) : blanks.length <= SHOW_BLANKS_AT ? (
          <nav className="pp-blanks" aria-label="안 푼 문항 바로가기">
            <p className="pp-blanks-title">안 푼 문항</p>
            <div className="pp-blanks-list">
              {blanks.map((q) => (
                <a key={q.no} href={`#q-${q.no}`} aria-label={`${q.no}번 문항으로`}>
                  {q.no}
                </a>
              ))}
            </div>
          </nav>
        ) : null}
        {db && saveState !== "idle" && !timeUp && (
          <p className={`pp-note${saveState === "failed" || saveState === "login" || saveState === "closed" || saveState === "late" || saveState === "done" ? " ds-text-danger" : ""}`} role="status">
            {saveState === "saving"
              ? "답을 저장하는 중…"
              : saveState === "saved"
                ? "고른 답을 저장했어요."
                : saveState === "done"
                  ? "이미 제출된 시험이에요. 창을 닫아 주세요."
                  : saveState === "late"
                  ? "시험 시간이 끝나 답을 더 저장할 수 없어요. 시간 안에 저장된 답으로 제출돼요."
                  : saveState === "closed"
                    ? "지금은 답을 저장할 수 없어요(참여 기간이 끝났거나 수강 상태가 바뀌었어요). 지금 답안을 제출해 주세요."
                    : saveState === "login"
                    ? "로그인이 풀려 답이 저장되지 않아요. 다시 로그인한 뒤 시험 창을 새로 열어 주세요. 시간 안에 저장된 답은 남아 있어요."
                    : "답을 저장하지 못했어요. 인터넷 연결을 확인해 주세요."}
          </p>
        )}
        {timeUp && (
          <p className="ds-text-danger" role="alert">
            시험 시간이 끝나 답안을 제출하고 있어요.
          </p>
        )}
        {missing && !askConfirm && (
          <p className="ds-text-danger" role="alert">
            {missing}
          </p>
        )}
        {askConfirm && (
          <p className="ds-text-danger" role="alert">
            {blank > 0 ? `아직 ${blank}문항을 풀지 않았어요. ` : ""}제출하면 고칠 수 없어요. 한 번 더 누르면 제출돼요.
          </p>
        )}
        {result && !result.ok && (
          <p className="ds-text-danger" role="alert">
            {result.text}
          </p>
        )}
        <button type="button" className="ds-btn ds-btn--primary" onClick={submit} disabled={isSending || (timeUp && !result)}>
          {askConfirm ? "정말 제출하기" : submitLabel}
        </button>
      </aside>
    </div>
  );
}
