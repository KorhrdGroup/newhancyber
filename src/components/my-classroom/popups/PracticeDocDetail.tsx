"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { practiceDocComment, savePracticeRegion, uploadPracticeDoc, type PracticeUploadResult } from "@/app/popup/practice-documents/actions";
import type { PracticeDocComment } from "@/lib/db/practicumFiles";
import { checkPracticeFile, practiceAcceptFor, PRACTICE_COMMENT_MAX, PRACTICE_GUGUN_MAX, PRACTICE_NOTE_MAX, PRACTICE_SIDO_MAX } from "@/lib/practiceDocs";
import { LAW_NOTICE, type PracticumSubject } from "@/lib/practicumDocs";

/**
 * 실습 서류 한 개 창 — 파일 + 내용 올리기 · 댓글(쓰기 · 내 댓글 고치기 · 지우기). DB 044.
 * 서버 액션 결과를 화면 안에 안내하고(alert 쓰지 않음), 잘 되면 화면을 새로 읽는다.
 */

type Msg = { text: string; ok: boolean; n: number } | null;

function useSender() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<Msg>(null);
  const tries = useRef(0);
  const sending = useRef(false);
  const send = (job: () => Promise<PracticeUploadResult>, onOk?: () => void) => {
    if (pending || sending.current) return;
    const n = ++tries.current;
    sending.current = true;
    start(async () => {
      try {
        const r = await job();
        setMessage({ text: r.message, ok: r.ok, n });
        if (r.ok) {
          onOk?.();
          router.refresh();
        }
      } catch {
        setMessage({ text: "지금은 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요.", ok: false, n });
      } finally {
        sending.current = false;
      }
    });
  };
  const fail = (text: string) => setMessage({ text, ok: false, n: ++tries.current });
  return { pending, message, send, fail };
}

function Notice({ message }: { message: Msg }) {
  if (!message) return null;
  return (
    <p key={message.n} className={`ds-mt-8 ${message.ok ? "ds-text-success" : "ds-text-danger"}`} role={message.ok ? "status" : "alert"}>
      {message.text}
    </p>
  );
}

/** 파일 칸 (이름 · 이미 낸 파일 번호) */
export interface UploadSlot {
  key: string;
  label: string;
  fileId: number | null;
}

/**
 * 파일 + 내용 올리기. 칸이 여럿이면(실습기관현황서) 고른 파일을 한 칸씩 차례로 보낸다 — 한 번에 4.5MB 까지만 보낼 수 있어서.
 * 세 파일이 모두 있어야 서버가 「제출」로 바꾼다. 성적증명서면 이수 과목 체크 · 구분을 함께 보낸다.
 */
export function PracticeDocUpload({
  classId,
  docId,
  note,
  slots,
  subjects = null,
  law = null,
}: {
  classId: number;
  docId: string;
  note: string;
  slots: UploadSlot[];
  /** 성적증명서 — 선이수 과목 + 내 체크 */
  subjects?: PracticumSubject[] | null;
  /** 구분 — 사회복지 성적증명서만(지금 값, 아직이면 빈 글), 아니면 null */
  law?: string | null;
}) {
  const { pending, message, send, fail } = useSender();
  const formRef = useRef<HTMLFormElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const lawPick = picked ?? (law || "신법");
  const many = slots.length > 1;
  const [step, setStep] = useState(""); // 여러 파일을 올릴 때 몇 번째인지
  const again = slots.every((x) => x.fileId !== null);
  const some = !again && slots.some((x) => x.fileId !== null);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const chosen: { slot: UploadSlot; file: File }[] = [];
    for (const slot of slots) {
      const file = fd.get(`file_${slot.key}`);
      fd.delete(`file_${slot.key}`);
      if (!(file instanceof File) || file.size === 0) {
        if (slot.fileId === null) return fail(many ? `${slot.label} 파일을 골라 주세요.` : "올릴 파일을 골라 주세요.");
        continue;
      }
      const bad = checkPracticeFile(file, { id: docId });
      if (bad) return fail(many ? `${slot.label}: ${bad}` : bad);
      chosen.push({ slot, file });
    }
    if (chosen.length === 0) return fail("올릴 파일을 골라 주세요.");
    if (law !== null && lawPick === "구법" && fd.get("lawOk") !== "1") return fail("구법 대상자 기준을 확인하고 체크해 주세요.");
    fd.set("classId", String(classId));
    fd.set("doc", docId);
    if (subjects) fd.set("subjects", "1");
    send(
      async () => {
        let last: PracticeUploadResult = { ok: false, message: "" };
        for (const [i, { slot, file }] of chosen.entries()) {
          if (many) setStep(`${i + 1}/${chosen.length}`);
          const one = new FormData();
          for (const [k, v] of fd.entries()) one.append(k, v);
          one.set("slot", slot.key);
          one.set("file", file);
          last = await uploadPracticeDoc(one);
          if (!last.ok) {
            const done = chosen.slice(0, i).map((x) => x.slot.label);
            return many ? { ...last, message: `${slot.label}: ${last.message}${done.length > 0 ? ` (올린 파일: ${done.join(" · ")})` : ""}` } : last;
          }
        }
        return last;
      },
      () => formRef.current?.querySelectorAll<HTMLInputElement>('input[type="file"]').forEach((input) => (input.value = "")),
    );
  };

  return (
    <form ref={formRef} onSubmit={onSubmit} method="post" noValidate>
      {subjects && subjects.length > 0 && (
        <>
          <SubjectChecks title="필수 과목" rows={subjects.filter((s) => s.kind === "필수")} disabled={pending} />
          <SubjectChecks title="선택 과목" rows={subjects.filter((s) => s.kind === "선택")} disabled={pending} />
        </>
      )}
      {law !== null && (
        <fieldset className="pd-fieldset">
          <legend className="ds-label">구분 (필수)</legend>
          <input type="hidden" name="lawWas" value={law} />
          <div className="pd-radios">
            {["신법", "구법"].map((x) => (
              <label key={x}>
                <input type="radio" name="law" value={x} checked={lawPick === x} onChange={() => setPicked(x)} disabled={pending} /> {x}
              </label>
            ))}
          </div>
          {lawPick === "구법" && (
            <div className="pd-law" role="note">
              <strong>구법 대상자가 맞는지 다시 확인해 주세요.</strong>
              {LAW_NOTICE.map((x) => (
                <p key={x}>{x}</p>
              ))}
              <label>
                <input type="checkbox" name="lawOk" value="1" defaultChecked={law === "구법"} disabled={pending} /> 기준을 확인했고, 구법 대상자로 신청합니다.
              </label>
            </div>
          )}
        </fieldset>
      )}
      {slots.map((slot) => (
        <div key={slot.key} className="pd-slot">
          <label className="ds-label" htmlFor={`pd-file-${slot.key}`}>
            {slot.label} {slot.fileId !== null ? "새 파일 (올리면 앞 파일과 바뀌어요)" : "파일 (필수)"}
          </label>
          {/* 올라간 칸만 비운다(파일 번호가 바뀌면 새로 그림) — 안내 문구와 못 올린 칸은 그대로 */}
          <input key={slot.fileId ?? 0} id={`pd-file-${slot.key}`} name={`file_${slot.key}`} type="file" accept={practiceAcceptFor({ id: docId })} className="ds-input" disabled={pending} />
        </div>
      ))}
      <label className="ds-label ds-mt-16" htmlFor="pd-note">
        내용 (선택 — 담당 교강사 · 운영팀에게 보여요)
      </label>
      <textarea id="pd-note" name="note" className="ds-textarea ds-textarea--sm" maxLength={PRACTICE_NOTE_MAX} defaultValue={note} disabled={pending} />
      <div className="ds-mt-12">
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending}>
          {pending ? `올리는 중…${many && step ? ` (${step})` : ""}` : again ? "다시 내기" : some ? "이어서 내기" : "제출"}
        </button>
      </div>
      <Notice message={message} />
    </form>
  );
}

/** 이수 과목 체크 (옛 popPraComp 의 과목 표) — 빨간색 과목은 「구법 제외」 글자도 같이 */
function SubjectChecks({ title, rows, disabled }: { title: string; rows: PracticumSubject[]; disabled: boolean }) {
  if (rows.length === 0) return null;
  return (
    <fieldset className="pd-fieldset">
      <legend className="ds-label">{title} — 이수한 과목에 체크해 주세요</legend>
      <ul className="pd-subjects">
        {rows.map((s) => (
          <li key={s.subjectId}>
            <label>
              <input type="checkbox" name="subject" value={s.subjectId} defaultChecked={s.checked} disabled={disabled} />
              <span className={s.oldLawExcluded ? "ds-text-danger" : undefined}>
                {s.name}
                {s.oldLawExcluded && <small> 구법 제외</small>}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

/** 실습 예정 지역 (옛 popPraMain 위쪽) — 시·도 필수 */
export function PracticeRegionForm({ classId, sido, gugun }: { classId: number; sido: string; gugun: string }) {
  const { pending, message, send, fail } = useSender();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!String(fd.get("sido") ?? "").trim()) return fail("시·도를 적어 주세요.");
    fd.set("classId", String(classId));
    send(() => savePracticeRegion(fd));
  };
  return (
    <form onSubmit={onSubmit} method="post" noValidate>
      <div className="pd-region">
        <div>
          <label className="ds-label" htmlFor="pd-sido">
            시·도 (필수)
          </label>
          <input id="pd-sido" name="sido" className="ds-input" defaultValue={sido} maxLength={PRACTICE_SIDO_MAX} placeholder="예: 경기도" disabled={pending} />
        </div>
        <div>
          <label className="ds-label" htmlFor="pd-gugun">
            군·구
          </label>
          <input id="pd-gugun" name="gugun" className="ds-input" defaultValue={gugun} maxLength={PRACTICE_GUGUN_MAX} placeholder="예: 화성시" disabled={pending} />
        </div>
        <button type="submit" className="ds-btn ds-btn--secondary" disabled={pending}>
          {pending ? "저장 중…" : "지역 저장"}
        </button>
      </div>
      <Notice message={message} />
    </form>
  );
}

export function PracticeDocComments({
  classId,
  docId,
  canWrite,
  comments,
}: {
  classId: number;
  docId: string;
  /** 서류 줄이 있어야 댓글을 쓸 수 있다 */
  canWrite: boolean;
  comments: PracticeDocComment[];
}) {
  const { pending, message, send, fail } = useSender();
  const [editing, setEditing] = useState<{ id: number; mode: "edit" | "delete" } | null>(null);

  const submit = (e: FormEvent<HTMLFormElement>, after?: () => void) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.set("classId", String(classId));
    fd.set("doc", docId);
    if (fd.get("intent") !== "delete" && !String(fd.get("content") ?? "").trim()) return fail("댓글을 써 주세요.");
    send(
      () => practiceDocComment(fd),
      () => {
        form.reset();
        after?.();
      },
    );
  };

  return (
    <>
      {canWrite ? (
        <form onSubmit={(e) => submit(e)} method="post" noValidate>
          <input type="hidden" name="intent" value="add" />
          <label className="ds-label" htmlFor="pd-comment">
            댓글 (담당 교강사 · 운영팀에게 보여요)
          </label>
          <textarea id="pd-comment" name="content" className="ds-textarea ds-textarea--sm" maxLength={PRACTICE_COMMENT_MAX} disabled={pending} />
          <div className="ds-mt-8">
            <button type="submit" className="ds-btn ds-btn--secondary ds-btn--sm" disabled={pending}>
              댓글 남기기
            </button>
          </div>
        </form>
      ) : (
        <p className="pp-note">서류 파일을 낸 뒤에 댓글을 남길 수 있어요.</p>
      )}
      <Notice message={message} />

      {comments.length === 0 ? (
        <p className="pp-note ds-mt-16">아직 댓글이 없어요.</p>
      ) : (
        <ul className="pd-comments">
          {comments.map((c) => (
            <li key={c.commentId}>
              <p className="pd-comment-head">
                <strong>{c.authorType === "member" ? `${c.author} (나)` : c.author}</strong>
                <span className="pp-note">
                  {c.createdAt}
                  {c.edited ? " · 고침" : ""}
                </span>
              </p>
              {editing?.id === c.commentId && editing.mode === "edit" ? (
                <form onSubmit={(e) => submit(e, () => setEditing(null))} method="post" noValidate>
                  <input type="hidden" name="intent" value="edit" />
                  <input type="hidden" name="commentId" value={c.commentId} />
                  <textarea name="content" className="ds-textarea ds-textarea--sm" maxLength={PRACTICE_COMMENT_MAX} defaultValue={c.content} aria-label="댓글 고치기" disabled={pending} />
                  <div className="pd-comment-tools">
                    <button type="submit" className="ds-btn ds-btn--primary ds-btn--sm" disabled={pending}>
                      고친 댓글 저장
                    </button>
                    <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => setEditing(null)} disabled={pending}>
                      그만두기
                    </button>
                  </div>
                </form>
              ) : (
                <p className="pd-comment-body">{c.content}</p>
              )}
              {c.mine && editing?.id !== c.commentId && (
                <div className="pd-comment-tools">
                  <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => setEditing({ id: c.commentId, mode: "edit" })} disabled={pending}>
                    고치기
                  </button>
                  <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => setEditing({ id: c.commentId, mode: "delete" })} disabled={pending}>
                    지우기
                  </button>
                </div>
              )}
              {editing?.id === c.commentId && editing.mode === "delete" && (
                <form onSubmit={(e) => submit(e, () => setEditing(null))} method="post" className="pd-comment-tools">
                  <input type="hidden" name="intent" value="delete" />
                  <input type="hidden" name="commentId" value={c.commentId} />
                  <span className="ds-text-danger">이 댓글을 지울까요?</span>
                  <button type="submit" className="ds-btn ds-btn--danger ds-btn--sm" disabled={pending}>
                    지우기
                  </button>
                  <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => setEditing(null)} disabled={pending}>
                    그만두기
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
