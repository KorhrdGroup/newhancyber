"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { applyException } from "@/app/my-page/exceptions/actions";
import FileField from "@/components/common/FileField";
import type { ExceptionClassOption } from "@/lib/db/exceptions";
import {
  CASE_DOCS,
  CASE_TYPES,
  checkExceptionFile,
  EXCEPTION_FILE_ACCEPT,
  EXCEPTION_FILE_NOTE,
  EXCEPTION_REASON_MAX,
  ALLOWED_COUNT_MAX,
  ALLOWED_COUNT_MIN,
  PARTNER_ID_MAX,
  RESULTS_PATH,
} from "@/lib/exceptionOptions";
import { absenceKinds, absenceProofs, absenceReasons, EXCEPTION_WEEKS, exceptionLabels, type ExceptionType } from "../myPageDataA";
import { weekEndOffset, weekStartOffset } from "@/lib/weeks";

const WEEKS = Array.from({ length: EXCEPTION_WEEKS }, (_, i) => i + 1);

/** YYYY-MM-DD 를 날짜로 (시간대 영향 없이 그 날짜 그대로) */
const fromYmd = (v: string) => {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** 주차 칩 아래 짧은 날짜 (M/D) */
const toShort = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;

/** 필수 칸 표시 */
const Req = () => <span className="mp-req">*</span>;

/**
 * U31 각종 예외 신청서 — 원본 /stdMng/exception.asp(공인인증서·중복 PC), absentApply.asp(공결 및 추가시험) 와 같은 칸.
 * 학기는 그 회원이 수강한 학기 한 칸으로 고른다(사용자 결정 11/30 — 옛 연도 · 학기 · 기수 세 칸 대신).
 * 저장은 서버 액션(src/app/my-page/exceptions/actions.ts) → 관리자 「예외처리 관리」. 안내는 화면 안에(alert 쓰지 않음).
 */
export default function ExceptionForm({
  type,
  classes,
  dateMin,
  dateMax,
}: {
  type: ExceptionType;
  classes: ExceptionClassOption[];
  /** 고를 수 있는 기간 YYYY-MM-DD — 서버 검사와 같게(오늘 한국 날짜 앞뒤 366일), 페이지가 넘긴다 */
  dateMin: string;
  dateMax: string;
}) {
  const router = useRouter();
  const [semesterId, setSemesterId] = useState("");
  const [weeks, setWeeks] = useState<number[]>([]);
  const [caseType, setCaseType] = useState<(typeof CASE_TYPES)[number] | "">("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const isAbsence = type === "absence";
  const isDuplicatePc = type === "duplicate-pc";

  // 학기 목록 (수강한 학기, 최근 것부터) · 고른 학기의 과목
  const semesters = useMemo(() => {
    const seen = new Map<number, { semesterId: number; semester: string; studyStart: string }>();
    for (const c of classes) if (!seen.has(c.semesterId)) seen.set(c.semesterId, c);
    return [...seen.values()];
  }, [classes]);
  const chosen = semesters.find((s) => String(s.semesterId) === semesterId) ?? null;
  const courses = chosen ? classes.filter((c) => c.semesterId === chosen.semesterId) : [];
  /** 학기를 고르기 전에는 주차를 고를 수 없다 (주차 날짜가 학기 시작일에 따라 달라서) */
  const pickedWeeks = chosen ? weeks : [];
  const weekRange = (n: number) => {
    if (!chosen) return null;
    // 옛 주차표(src/lib/weeks.ts) — 보통 주 14일, 8 · 15주차는 시험 주
    const start = fromYmd(chosen.studyStart);
    return { from: addDays(start, weekStartOffset(n)), to: addDays(start, weekEndOffset(n)) };
  };
  const toggleWeek = (n: number) =>
    setWeeks(weeks.includes(n) ? weeks.filter((w) => w !== n) : [...weeks, n].sort((a, b) => a - b));

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const form = e.currentTarget;
    if (!chosen) {
      setMessage({ ok: false, text: "학기를 골라 주세요." });
      form.querySelector<HTMLElement>('[name="semester"]')?.focus();
      return;
    }
    if (isAbsence && pickedWeeks.length === 0) {
      setMessage({ ok: false, text: "신청할 주차를 하나 이상 골라 주세요." });
      form.querySelector<HTMLElement>(".mp-week")?.focus();
      return;
    }
    const data = new FormData(form);
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await applyException(data);
        if (result.needLogin) {
          router.push(`/member/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        setMessage({ ok: result.ok, text: result.message });
        if (result.ok) {
          router.push(isAbsence ? RESULTS_PATH.absence : RESULTS_PATH.exceptions);
        } else if (result.field) {
          // 주차는 숨은 칸이라 첫 주차 버튼으로
          const target = result.field === "week" ? ".mp-week" : `[name="${result.field}"]`;
          form.querySelector<HTMLElement>(target)?.focus();
        }
      } catch {
        setMessage({ ok: false, text: "지금은 신청을 받을 수 없어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });
  };

  if (classes.length === 0) {
    return <p className="cr-empty">수강한 과목이 없어 신청할 수 없어요. 수강신청을 한 뒤 이용해 주세요.</p>;
  }

  return (
    <form onSubmit={submit} className="pp-box mp-form" noValidate>
      <input type="hidden" name="type" value={type} />
      <div className="mp-form-head">
        <h3 className="pp-box-title">{exceptionLabels[type]} 신청</h3>
        <p className="pp-note">
          <Req /> 표시는 필수 입력 사항입니다.
        </p>
      </div>

      {isAbsence && (
        <div className="pp-field">
          <span className="ds-label" id="ex-kind-label">신청 종류</span>
          <div className="mp-choices" role="radiogroup" aria-labelledby="ex-kind-label">
            {absenceKinds.map((k, i) => (
              <label key={k} className="ds-check">
                <input type="radio" name="absence-kind" value={k} className="ds-radio" defaultChecked={i === 0} />
                {k}
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="pp-field">
        <label className="ds-label" htmlFor="ex-semester">
          학기
          <Req />
        </label>
        <select
          id="ex-semester"
          name="semester"
          aria-required="true"
          className="ds-select"
          value={semesterId}
          onChange={(e) => {
            setSemesterId(e.target.value);
            setWeeks([]);
          }}
        >
          <option value="">학기 선택</option>
          {semesters.map((s) => (
            <option key={s.semesterId} value={s.semesterId}>
              {s.semester}
            </option>
          ))}
        </select>
      </div>

      <div className="pp-field">
        <span className="ds-label" id="ex-course-label">
          신청 과목
          <Req />
        </span>
        {chosen ? (
          <div className="mp-choices" role="group" aria-labelledby="ex-course-label">
            {courses.map((c) => (
              <label key={c.classId} className="ds-check">
                <input type="checkbox" name="course" value={c.classId} />
                {c.label}
              </label>
            ))}
          </div>
        ) : (
          <p className="mp-empty-field">학기를 먼저 선택하면 수강 과목이 나옵니다.</p>
        )}
      </div>

      {isDuplicatePc && (
        <>
          <div className="pp-field">
            <span className="ds-label" id="ex-case-label">
              어떤 경우인가요
              <Req />
            </span>
            <div className="mp-choices" role="radiogroup" aria-labelledby="ex-case-label" aria-required="true">
              {CASE_TYPES.map((c) => (
                <label key={c} className="ds-check">
                  <input type="radio" name="case-type" value={c} className="ds-radio" checked={caseType === c} onChange={() => setCaseType(c)} />
                  {c}
                </label>
              ))}
            </div>
            {caseType && <p className="pp-note ds-mt-4">필요한 서류: {CASE_DOCS[caseType]}</p>}
            <p className="pp-note ds-mt-4">
              수강이 막힌 그 PC · 인터넷에서 신청해 주세요. 지금 접속한 인터넷 주소가 함께 저장되고, 승인되면 그 주소에서 수강할 수 있습니다.
            </p>
          </div>
          <div className="pp-field">
            <label className="ds-label" htmlFor="ex-partner">
              함께 쓰는 사람 아이디
            </label>
            <input id="ex-partner" name="partner" className="ds-input" maxLength={PARTNER_ID_MAX} placeholder="같은 PC · 인터넷을 함께 쓰는 학습자의 아이디 (알면)" />
          </div>
          <div className="pp-field">
            <label className="ds-label" htmlFor="ex-allowed-count">
              함께 쓰는 인원 (나 포함)
              <Req />
            </label>
            <select id="ex-allowed-count" name="allowed-count" className="ds-input" defaultValue={String(ALLOWED_COUNT_MIN)} required>
              {Array.from({ length: ALLOWED_COUNT_MAX - ALLOWED_COUNT_MIN + 1 }, (_, i) => ALLOWED_COUNT_MIN + i).map((n) => (
                <option key={n} value={n}>
                  {n}명
                </option>
              ))}
            </select>
            <p className="pp-note ds-mt-4">승인되면 이 인터넷 주소를 쓰는 학습자가 이 인원까지일 때 수강할 수 있어요.</p>
          </div>
        </>
      )}

      {isAbsence ? (
        <div className="pp-field">
          <span className="ds-label" id="ex-absence-label">
            공결 사유
            <Req />
          </span>
          <div className="mp-choices mp-choices--column" role="radiogroup" aria-labelledby="ex-absence-label">
            {absenceReasons.map((r, i) => (
              <label key={r} className="ds-check">
                <input type="radio" name="absence-reason" value={r} className="ds-radio" defaultChecked={i === 0} />
                {r}
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div className="pp-field">
          <label className="ds-label" htmlFor="ex-reason">
            예외 사유
            <Req />
          </label>
          <input id="ex-reason" name="reason" className="ds-input" maxLength={EXCEPTION_REASON_MAX} aria-required="true" />
        </div>
      )}

      <div className="pp-field">
        <span className="ds-label">
          {isAbsence ? "신청 기간 및 주차" : "신청 기간"}
          <Req />
        </span>
        <div className="pp-row mp-dates">
          <input type="date" name="start" className="ds-input" aria-label="시작일" min={dateMin} max={dateMax} />
          <span>~</span>
          <input type="date" name="end" className="ds-input" aria-label="종료일" min={dateMin} max={dateMax} />
        </div>
        {isAbsence && (
          <>
            <p className="pp-note mp-weeks-hint">
              {chosen ? "신청할 주차를 모두 골라 주세요. (학기 시작일부터 한 주씩)" : "학기를 먼저 선택하면 주차를 고를 수 있습니다."}
            </p>
            <div className="mp-weeks" role="group" aria-label="신청 주차">
              {WEEKS.map((n) => {
                const on = pickedWeeks.includes(n);
                const range = weekRange(n);
                return (
                  <button key={n} type="button" className="mp-week" aria-pressed={on} disabled={!chosen} onClick={() => toggleWeek(n)}>
                    <span className="mp-week-name">{n}주차</span>
                    {range && (
                      <span className="mp-week-date">
                        {toShort(range.from)}~{toShort(range.to)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {pickedWeeks.map((n) => (
              <input key={n} type="hidden" name="week" value={`${n}주차`} />
            ))}
            {pickedWeeks.length > 0 && (
              <p className="mp-weeks-picked">
                선택한 주차 <strong>{pickedWeeks.map((n) => `${n}주차`).join(", ")}</strong>
              </p>
            )}
          </>
        )}
      </div>

      <div className="pp-field">
        <label className="ds-label" htmlFor="ex-file">
          증빙서류 업로드
        </label>
        {isAbsence && (
          <select name="proof" className="ds-select mp-proof" aria-label="증빙서류 종류" defaultValue="">
            <option value="">증빙서류 선택</option>
            {absenceProofs.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        )}
        <FileField id="ex-file" name="file" accept={EXCEPTION_FILE_ACCEPT} validate={checkExceptionFile} />
        <p className="pp-note ds-mt-4">{EXCEPTION_FILE_NOTE}</p>
      </div>

      {message && (
        <p className={message.ok ? "pp-note" : "ds-text-danger"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}

      <div className="pp-actions">
        <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={pending}>
          {pending ? "신청 중…" : "신청하기"}
        </button>
      </div>
    </form>
  );
}
