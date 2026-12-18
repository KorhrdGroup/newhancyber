"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteScholarshipFile, updateScholarship } from "@/app/my-page/payments/scholarship/actions";
import { closePopup } from "@/components/my-classroom/PopupActions";
import {
  checkScholarshipFile,
  SCHOLARSHIP_FILE_ACCEPT,
  SCHOLARSHIP_FILES_MAX,
  SCHOLARSHIP_FILES_TOTAL,
  SCHOLARSHIP_REASON_MAX,
  SCHOLARSHIP_TYPES,
} from "@/lib/scholarshipOptions";
import ConfirmButton from "./ConfirmButton";

/**
 * 장학 신청 수정 (옛 scholarshipEdit.asp — 장학 구분 · 기타 사유 · 증빙 서류). 결과는 화면 안에.
 * 지금 있는 증빙은 「삭제」(옛 scholarshipFileDel — 하나는 남아야 한다), 새 파일은 더한다(모두 합쳐 3개까지).
 */
export default function ScholarshipEditForm({
  scholarshipId,
  type: initialType,
  etcReason: initialEtc,
  files: current,
}: {
  scholarshipId: number;
  type: string;
  etcReason: string;
  files: { fileId: number; fileName: string; fileSize: number }[];
}) {
  const router = useRouter();
  const [type, setType] = useState(initialType);
  const [etcReason, setEtcReason] = useState(initialEtc);
  const [files, setFiles] = useState<File[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      const err = checkScholarshipFile(f);
      if (err) return setMessage({ ok: false, text: `「${f.name}」: ${err}` });
      next.push(f);
    }
    if (current.length + next.length > SCHOLARSHIP_FILES_MAX) return setMessage({ ok: false, text: `증빙 서류는 모두 ${SCHOLARSHIP_FILES_MAX}개까지 둘 수 있어요.` });
    if (next.reduce((s, f) => s + f.size, 0) > SCHOLARSHIP_FILES_TOTAL) return setMessage({ ok: false, text: "새로 올리는 증빙 서류는 모두 합쳐 4MB 까지예요." });
    setMessage(null);
    setFiles(next);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!type) return setMessage({ ok: false, text: "장학 종류를 골라 주세요." });
    if (type === "기타" && !etcReason.trim()) return setMessage({ ok: false, text: "기타 장학의 내용을 적어 주세요." });
    const fd = new FormData();
    fd.set("scholarshipId", String(scholarshipId));
    fd.set("type", type);
    fd.set("etcReason", etcReason);
    for (const f of files) fd.append("files", f, f.name);
    startTransition(async () => {
      try {
        const r = await updateScholarship(fd);
        if (r.needLogin) return router.push(`/member/login?next=${encodeURIComponent(window.location.pathname)}`);
        setMessage({ ok: r.ok, text: r.message });
        if (r.ok) {
          setFiles([]);
          router.refresh();
          window.opener?.location.reload();
        }
      } catch {
        setMessage({ ok: false, text: "지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요." });
      }
    });
  };

  return (
    <form method="post" onSubmit={submit} className="pp-box">
      <h2 className="pp-box-title">장학 신청 수정</h2>
      <div className="pp-field">
        <label className="ds-label" htmlFor="sch-type">
          장학 종류
        </label>
        <select id="sch-type" className="ds-select" value={type} onChange={(e) => setType(e.target.value)}>
          {SCHOLARSHIP_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {type === "기타" && (
        <div className="pp-field">
          <textarea
            className="ds-textarea ds-textarea--sm"
            placeholder="어떤 장학인지 적어 주세요."
            aria-label="기타 장학 내용"
            maxLength={SCHOLARSHIP_REASON_MAX}
            value={etcReason}
            onChange={(e) => setEtcReason(e.target.value)}
          />
        </div>
      )}
      <div className="pp-field">
        <span className="ds-label">올린 증빙 서류</span>
        {current.length === 0 ? (
          <p className="pp-note">올린 파일이 없어요.</p>
        ) : (
          <ul className="pp-list">
            {current.map((f) => (
              <li key={f.fileId}>
                <a href={`/my-page/payments/scholarship/files/${f.fileId}`}>{f.fileName}</a> ({Math.ceil(f.fileSize / 1024).toLocaleString("ko-KR")}KB){" "}
                <ConfirmButton label="삭제" question="이 파일을 지울까요?" action={deleteScholarshipFile} id={f.fileId} refreshOpener className="ds-btn ds-btn--ghost ds-btn--sm" />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="pp-field">
        <label className="ds-label" htmlFor="sch-files">
          증빙 서류 더하기
        </label>
        <input
          id="sch-files"
          type="file"
          multiple
          accept={SCHOLARSHIP_FILE_ACCEPT}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        {files.length > 0 && (
          <ul className="pp-list ds-mt-8">
            {files.map((f, i) => (
              <li key={`${i}-${f.name}`}>
                {f.name} ({Math.ceil(f.size / 1024).toLocaleString("ko-KR")}KB){" "}
                <button type="button" className="ds-btn ds-btn--ghost ds-btn--sm" onClick={() => setFiles(files.filter((_, j) => j !== i))}>
                  빼기
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="pp-note ds-mt-8">pdf · jpg · png · gif · hwp · hwpx, 모두 {SCHOLARSHIP_FILES_MAX}개까지 · 한 번에 4MB</p>
      </div>
      {message && (
        <p className={message.ok ? "ds-text-success" : "ds-text-danger"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      <div className="pp-actions">
        <button type="button" className="ds-btn ds-btn--secondary" onClick={closePopup}>
          닫기
        </button>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={pending}>
          {pending ? "저장하는 중…" : "수정"}
        </button>
      </div>
    </form>
  );
}
