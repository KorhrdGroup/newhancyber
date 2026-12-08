"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ChangeEvent } from "react";
import { uploadPracticeDoc } from "@/app/popup/practice-documents/actions";
import { Badge } from "@/components/my-classroom/ClassroomUI";
import { checkPracticeFile, PRACTICE_FILE_ACCEPT, type PracticeDocState } from "@/lib/practiceDocs";

/** 파일 고르기 칸은 숨기고 라벨(버튼 모양)로 연다 — 화면 읽기 프로그램에도 숨김 */
const HIDDEN = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;

export interface PracticeDocRowView {
  id: string;
  label: string;
  description: string;
  state: PracticeDocState;
  /** 지금 쓰는 파일 — 없으면 null */
  file: { fileId: number; fileName: string; uploadedAt: string } | null;
  /** 올릴 수 있는지 (묶음 확인 완료 · 성적 확정 · 수강 상태로 막힘) */
  canUpload: boolean;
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
    const bad = checkPracticeFile(file);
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
                  {doc.state === "다시 올려 주세요" && <p className="pp-note ds-text-danger ds-mt-4">담당 교강사가 다시 내도록 표시했어요. 서류를 확인하고 다시 올려 주세요.</p>}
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
                </td>
                <td data-label="올리기">
                  {doc.canUpload ? (
                    <>
                      <input id={inputId} type="file" accept={PRACTICE_FILE_ACCEPT} style={HIDDEN} tabIndex={-1} aria-hidden="true" onChange={onPick(doc.id)} disabled={pending} />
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
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
