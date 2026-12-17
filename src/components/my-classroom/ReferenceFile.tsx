"use client";

import { useState } from "react";

/** 강의실 바로가기 「참고자료」 — 과목 참고 자료 파일 받기(DB 057). 올린 파일이 없으면 바로가기 줄 아래에 안내 */
export default function ReferenceFile({ fileId, children }: { fileId: number | null; children: React.ReactNode }) {
  const [asked, setAsked] = useState(false);
  if (fileId !== null) {
    return (
      <a href={`/my-classroom/reference/${fileId}`} download className="cr-shortcut">
        {children}
      </a>
    );
  }
  return (
    <>
      <button type="button" className="cr-shortcut" onClick={() => setAsked(true)}>
        {children}
      </button>
      {asked && (
        <p className="cr-shortcut-note" role="status">
          참고 자료가 없습니다.
        </p>
      )}
    </>
  );
}
