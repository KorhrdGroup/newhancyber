"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { askSession, SESSION_ENDED_TEXT } from "@/lib/sessionState";

const ASK_EVERY_MS = 60_000;
/** 배우고 시험 보는 창만 — 증명서 · 강의계획서 창을 켜 둔 것만으로 로그인이 계속 늘어나지 않게 */
const KEEP = /^\/popup\/(lesson|exam|assessments)(\/|$)/;

/**
 * 학습창 · 시험창 등 팝업이 열려 있는 동안 1분마다 로그인 상태를 묻는다 (DB 065).
 * - 영상을 보거나 답을 쓰는 동안 120분이 지나도 로그아웃되지 않게 로그인 시간을 늘린다 (옛 사이트도 학습 · 시험 요청이 세션을 늘렸다)
 * - 다른 기기에서 로그인하면 영상을 멈추고 창을 덮어 알린다 (옛 ajaxLoginChk.asp 「중복 로그인으로 인해 현재 학습이 종료됩니다」)
 * 본 창에서 로그아웃했거나 다른 창이 끊긴 쿠키를 먼저 지워 「로그인 안 함」으로 오면, 로그인했던 창일 때만 알린다.
 */
export default function SessionKeeper() {
  const [text, setText] = useState<string | null>(null);
  const keep = KEEP.test(usePathname());
  useEffect(() => {
    if (!keep) return;
    let stopped = false;
    let wasIn = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      let next = true;
      try {
        const r = await askSession();
        if (r.state === "ok") wasIn = true;
        const ended = SESSION_ENDED_TEXT[r.state] ?? (wasIn && r.state === "none" ? "로그인이 끝났어요. 계속하려면 다시 로그인해 주세요." : undefined);
        if (ended) {
          if (!stopped) setText(ended);
          document.querySelectorAll("video").forEach((v) => v.pause());
          // 틀 안의 옛 학습 화면은 멈출 수 없어 비운다 (소리가 계속 나지 않게)
          document.querySelectorAll("iframe").forEach((f) => (f.src = "about:blank"));
        }
        next = r.state === "ok" || r.state === "unknown";
      } catch {
        // 인터넷이 잠깐 끊긴 것 — 다음에 다시 묻는다
      }
      if (next && !stopped) timer = setTimeout(ask, ASK_EVERY_MS);
    };
    void ask();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [keep]);

  if (!text) return null;
  return (
    <div className="pp-session-ended" role="alertdialog" aria-modal="true" aria-labelledby="pp-session-text">
      <div className="pp-session-box">
        <p id="pp-session-text">{text}</p>
        <button type="button" className="ds-btn ds-btn--primary" autoFocus onClick={() => window.close()}>
          창 닫기
        </button>
      </div>
    </div>
  );
}
