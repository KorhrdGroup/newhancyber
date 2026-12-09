"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { applyAppeal } from "@/app/my-page/appeals/actions";
import { APPEAL_CONTENT_MAX, APPEAL_TITLE_MAX, ETC_APPEAL_KINDS, type AppealGroup } from "@/lib/appealRules";

/** 화면에 넘기는 고를 것 — DB(src/lib/db/appeals.ts)와 같은 모양 */
export interface AppealFormExam {
  submissionId: number;
  label: string;
  questions: { questionId: number; questionNo: number; preview: string; result: string; appealed: boolean }[];
}
export interface AppealFormClass {
  classId: number;
  label: string;
}

/** 필수 칸 표시 */
const Req = () => (
  <>
    <span className="mp-req" aria-hidden="true">
      *
    </span>
    <span className="mp-sr-only">(필수)</span>
  </>
);

/**
 * U34 이의신청 쓰기 — 교강사 사이트와 같은 나눔(사용자 결정 11/30).
 * 성적(exam): 내 시험(중간 · 기말 · 퀴즈) · 문항 · 제목 · 내용 — 제목은 내용 첫 줄로 저장, 첨부는 받지 않는다.
 * 기타(etc): 신청일 · 과목 · 구분(과제 · 토론 · 학습심화활동 · 진도 · 출석 · 기타) · 내용.
 * sample = DB 설정이 없는 샘플 화면(신청 버튼을 누르지 못한다). 안내는 화면 안에(alert 쓰지 않음).
 */
export default function AppealForm({
  group,
  exams,
  classes,
  backHref,
  today,
  sample = false,
}: {
  group: AppealGroup;
  exams: AppealFormExam[];
  classes: AppealFormClass[];
  backHref: string;
  /** 신청일 — 서버가 한국 날짜로 넘긴다 (브라우저 · 서버 시간대가 달라 화면이 어긋나지 않게) */
  today: string;
  sample?: boolean;
}) {
  const router = useRouter();
  const isExam = group === "exam";
  const [examId, setExamId] = useState("");
  const [message, setMessage] = useState<{ text: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  /** 두 번 누름 막기 — pending 은 다시 그려진 뒤에야 바뀐다 */
  const sending = useRef(false);
  const exam = exams.find((x) => String(x.submissionId) === examId) ?? null;

  const bad = (field: string) => (message?.field === field ? { "aria-invalid": true, "aria-describedby": "appeal-msg" } : {});
  const clearFor = (field: string) => setMessage((m) => (m?.field === field ? null : m));

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending || sample || sending.current) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const focus = (field: string) => requestAnimationFrame(() => form.querySelector<HTMLElement>(`[name="${field}"]`)?.focus());
    const need: [string, string][] = isExam
      ? [
          ["exam", "시험을 골라 주세요."],
          ["question", "이의가 있는 문항을 골라 주세요."],
          ["title", "제목을 적어 주세요."],
          ["content", "내용을 적어 주세요."],
        ]
      : [
          ["course", "과목을 골라 주세요."],
          ["kind", "구분을 골라 주세요."],
          ["content", "내용을 적어 주세요."],
        ];
    const missing = need.find(([field]) => !String(data.get(field) ?? "").trim());
    if (missing) {
      setMessage({ text: missing[1], field: missing[0] });
      focus(missing[0]);
      return;
    }
    data.set("group", group);
    setMessage(null);
    sending.current = true;
    start(async () => {
      try {
        const r = await applyAppeal(data);
        if (r.needLogin) {
          router.push(`/member/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        if (r.ok) {
          // 화면이 넘어갈 때까지 다시 보내지 않는다 (sending 을 풀지 않음)
          router.push(backHref);
          return;
        }
        sending.current = false;
        setMessage({ text: r.message, field: r.field });
        if (r.field) focus(r.field);
      } catch {
        sending.current = false;
        setMessage({ text: "지금은 신청할 수 없어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });
  };

  if (!sample && isExam && exams.length === 0) {
    return <p className="cr-empty">이의신청할 수 있는 시험이 없어요. 중간고사 · 기말고사 · 퀴즈의 응시 기간이 끝난 뒤 신청할 수 있어요.</p>;
  }
  if (!sample && !isExam && classes.length === 0) {
    return <p className="cr-empty">이의신청할 수 있는 과목이 없어요. 수강 중이거나 수강을 마친 과목에 신청할 수 있고, 성적이 확정된 과목 · 실습 과목은 신청할 수 없어요.</p>;
  }

  return (
    <form onSubmit={submit} className="pp-box mp-form" noValidate>
      <div className="mp-form-head">
        <h3 className="pp-box-title">{isExam ? "성적 이의신청" : "기타 항목 이의신청"}</h3>
        <p className="pp-note">
          <span className="mp-req" aria-hidden="true">
            *
          </span>{" "}
          표시는 필수 입력 사항입니다.
        </p>
      </div>

      {!isExam && (
        <div className="pp-field">
          <span className="ds-label">신청일</span>
          <p className="mp-static">{today}</p>
        </div>
      )}

      {isExam ? (
        <>
          <div className="pp-field">
            <label className="ds-label" htmlFor="appeal-exam">
              시험
              <Req />
            </label>
            <select
              id="appeal-exam"
              name="exam"
              className="ds-select"
              value={examId}
              {...bad("exam")}
              onChange={(e) => {
                setExamId(e.target.value);
                clearFor("exam");
              }}
            >
              <option value="">시험을 선택해 주세요.</option>
              {exams.map((x) => (
                <option key={x.submissionId} value={x.submissionId}>
                  {x.label}
                </option>
              ))}
            </select>
          </div>
          <div className="pp-field">
            <label className="ds-label" htmlFor="appeal-question">
              문항
              <Req />
            </label>
            <select id="appeal-question" name="question" className="ds-select" defaultValue="" key={examId} disabled={!exam} {...bad("question")} onChange={() => clearFor("question")}>
              <option value="">{exam ? "문항을 선택해 주세요." : "시험을 먼저 선택해 주세요."}</option>
              {exam?.questions.map((q) => (
                <option key={q.questionId} value={q.questionId} disabled={q.appealed}>
                  {q.questionNo}번 ({q.appealed ? "신청함" : q.result}) {q.preview}
                </option>
              ))}
            </select>
          </div>
          <div className="pp-field">
            <label className="ds-label" htmlFor="appeal-title">
              제목
              <Req />
            </label>
            <input id="appeal-title" name="title" className="ds-input" maxLength={APPEAL_TITLE_MAX} placeholder="제목을 입력해 주세요." {...bad("title")} onChange={() => clearFor("title")} />
          </div>
        </>
      ) : (
        <>
          <div className="pp-field">
            <label className="ds-label" htmlFor="appeal-course">
              과목
              <Req />
            </label>
            <select id="appeal-course" name="course" className="ds-select" defaultValue="" {...bad("course")} onChange={() => clearFor("course")}>
              <option value="">선택해 주세요.</option>
              {classes.map((c) => (
                <option key={c.classId} value={c.classId}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="pp-field">
            <label className="ds-label" htmlFor="appeal-kind">
              구분
              <Req />
            </label>
            <select id="appeal-kind" name="kind" className="ds-select" defaultValue="" {...bad("kind")} onChange={() => clearFor("kind")}>
              <option value="">선택해 주세요.</option>
              {ETC_APPEAL_KINDS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
        </>
      )}

      <div className="pp-field">
        <label className="ds-label" htmlFor="appeal-content">
          내용
          <Req />
        </label>
        <textarea
          id="appeal-content"
          name="content"
          className="ds-textarea"
          maxLength={APPEAL_CONTENT_MAX}
          placeholder="이의가 있는 까닭을 구체적으로 적어 주세요."
          {...bad("content")}
          onChange={() => clearFor("content")}
        />
      </div>

      {message && (
        <p id="appeal-msg" className="ds-text-danger" role="alert">
          {message.text}
        </p>
      )}
      {sample && <p className="pp-note">샘플 화면이라 신청할 수 없어요.</p>}

      <div className="pp-actions">
        <Link href={backHref} className="ds-btn ds-btn--secondary">
          취소
        </Link>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending || sample}>
          {pending ? "신청 중…" : isExam ? "등록" : "신청"}
        </button>
      </div>
    </form>
  );
}
