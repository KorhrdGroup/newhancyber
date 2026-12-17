"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ChangeEvent } from "react";
import { uploadPracticeDoc } from "@/app/popup/practice-documents/actions";
import { Badge } from "@/components/my-classroom/ClassroomUI";
import { checkPracticeFile, practiceAcceptFor, type PracticeDocState } from "@/lib/practiceDocs";

/** 파일 고르기 칸은 숨기고 라벨(버튼 모양)로 연다 — 화면 읽기 프로그램에도 숨김 */
const HIDDEN = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;

export interface PracticeDocRowView {
  id: string;
  label: string;
  description: string;
  state: PracticeDocState;
  /** 지금 쓰는 파일 — 없으면 null */
  file: { fileId: number; fileName: string; uploadedAt: string } | null;
  /** 파일이 여러 개인 서류(실습기관현황서) — 낸 수 / 내야 할 수 */
  files: { have: number; need: number; /** 아직 제출이 아니고 파일이 모자람 */ short: boolean } | null;
  /** 서류 창에서 내는 서류 (이수 과목 체크 · 파일 세 개) — 표에서는 창을 여는 버튼 */
  inWindow: boolean;
  /** 올릴 수 있는지 (그 서류 확인 완료 · 성적 확정 · 수강 상태로 막힘) */
  canUpload: boolean;
  /** 서류 줄(DB 044)이 있는지 — 있어야 댓글을 남길 수 있다 */
  hasRecord: boolean;
  /** 댓글 수 (지운 것 뺌) */
  commentCount: number;
}

/**
 * 실습 사전 서류 표 — 서류마다 파일 하나를 올린다(서버 액션 uploadPracticeDoc, DB 031).
 * 파일을 고르면 바로 올리고, 끝나면 화면을 새로 읽는다. 안내는 화면 안에(alert 쓰지 않음).
 */
export default function PracticeDocsTable({ classId, rows }: { classId: number; rows: PracticeDocRowView[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busyDoc, setBusyDoc] = useState<string | null>(null);
  // n: 올릴 때마다 늘려 안내 줄을 새로 그린다 — 같은 문구가 또 나와도 화면 읽기 프로그램이 다시 읽게
  const [message, setMessage] = useState<{ text: string; ok: boolean; n: number } | null>(null);
  const tries = useRef(0);
  const sending = useRef(false);

  const onPick = (docId: string) => (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = ""; // 같은 파일을 다시 골라도 change 가 오게
    if (!file || pending || sending.current) return;
    const n = ++tries.current;
    const bad = checkPracticeFile(file, { id: docId });
    if (bad) {
      setMessage({ text: bad, ok: false, n });
      return;
    }
    const data = new FormData();
    data.set("classId", String(classId));
    data.set("doc", docId);
    data.set("file", file);
    sending.current = true;
    setBusyDoc(docId);
    start(async () => {
      try {
        const r = await uploadPracticeDoc(data);
        setMessage({ text: r.message, ok: r.ok, n });
        if (r.ok) router.refresh();
      } catch {
        setMessage({ text: "지금은 서류를 올릴 수 없어요. 파일이 4MB 보다 크지 않은지 확인하고 다시 시도해 주세요.", ok: false, n });
      } finally {
        sending.current = false;
        setBusyDoc(null);
      }
    });
  };

  return (
    <>
      {message && (
        <p key={message.n} className={message.ok ? "ds-text-success" : "ds-text-danger"} style={{ marginBottom: "var(--space-8)" }} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <table className="ds-table ds-table--stack">
        <thead>
          <tr>
            <th>서류</th>
            <th>설명</th>
            <th>상태</th>
            <th>낸 파일</th>
            <th>올리기</th>
            <th>보기 · 댓글</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((doc) => {
            const inputId = `practice-file-${doc.id}`;
            const busy = busyDoc === doc.id;
            return (
              <tr key={doc.id}>
                <td className="ds-table-stack-head">
                  <strong>{doc.label}</strong>
                </td>
                <td className="is-left ds-table-stack-text">
                  {doc.description}
                  {doc.state === "수정 요청" && (
                    <p className="pp-note ds-text-danger ds-mt-4">고쳐 내도록 요청받았어요. 「보기 · 댓글」에서 요청 내용을 확인하고 다시 올려 주세요.</p>
                  )}
                </td>
                <td data-label="상태">
                  <Badge>{doc.state}</Badge>
                </td>
                <td data-label="낸 파일" className="is-left">
                  {doc.file ? (
                    <>
                      <a href={`/practice-support/documents/files/${doc.file.fileId}`} className="ds-text-brand" download>
                        {doc.file.fileName}
                      </a>
                      <span className="pp-note"> · {doc.file.uploadedAt}</span>
                    </>
                  ) : (
                    "-"
                  )}
                  {doc.files && doc.files.have > 0 && (
                    <p className={`pp-note ds-mt-4${doc.files.short ? " ds-text-danger" : ""}`}>
                      파일 {doc.files.have}/{doc.files.need}개{doc.files.short ? " — 모두 올려야 제출돼요" : ""}
                    </p>
                  )}
                </td>
                <td data-label="올리기">
                  {doc.canUpload && doc.inWindow ? (
                    <Link
                      href={`/popup/practice-documents/${classId}/${doc.id}`}
                      className={`ds-btn ds-btn--sm ${doc.file ? "ds-btn--secondary" : "ds-btn--primary"}`}
                      aria-label={`${doc.label} ${doc.state !== "미제출" ? "다시 내기" : doc.hasRecord ? "이어서 내기" : "작성하고 내기"}`}
                    >
                      {doc.state !== "미제출" ? "다시 내기" : doc.hasRecord ? "이어서 내기" : "작성하고 내기"}
                    </Link>
                  ) : doc.canUpload ? (
                    <>
                      <input id={inputId} type="file" accept={practiceAcceptFor(doc)} style={HIDDEN} tabIndex={-1} aria-hidden="true" onChange={onPick(doc.id)} disabled={pending} />
                      <label
                        htmlFor={inputId}
                        className={`ds-btn ds-btn--sm ${doc.file ? "ds-btn--secondary" : "ds-btn--primary"}`}
                        style={pending ? { opacity: 0.5, pointerEvents: "none" } : undefined}
                        role="button"
                        aria-label={`${doc.label} ${busy ? "올리는 중" : doc.file ? "다시 올리기" : "파일 올리기"}`}
                        aria-disabled={pending || undefined}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            if (!pending) document.getElementById(inputId)?.click();
                          }
                        }}
                      >
                        {busy ? "올리는 중…" : doc.file ? "다시 올리기" : "파일 올리기"}
                      </label>
                    </>
                  ) : (
                    "-"
                  )}
                </td>
                <td data-label="보기 · 댓글">
                  <Link href={`/popup/practice-documents/${classId}/${doc.id}`} className="ds-btn ds-btn--sm ds-btn--secondary">
                    보기{doc.commentCount > 0 ? ` · 댓글 ${doc.commentCount}` : ""}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
