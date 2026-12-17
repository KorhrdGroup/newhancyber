"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { recordProgressAction } from "@/app/popup/lesson/actions";
import { Badge, ProgressBar } from "../ClassroomUI";

export interface FramePage {
  pageId: number;
  playSeconds: number;
  watchedSeconds: number;
  completed: boolean;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const SEND_EVERY = 15;
/** 한 번에 보내는 가장 긴 시간(초) — 서버가 한 번에 받는 만큼 (lessons.ts recordLessonProgress) */
const SEND_MAX = 90;
/** 완료로 치는 비율 — lessons.ts COMPLETE_RATIO 와 같게 */
const COMPLETE_RATIO = 0.8;

/**
 * 옛 사이트 학습 화면(html)을 틀 안에 띄우는 학습창 — 옛 popStd.asp 의 iframe 처럼 「화면을 띄워 둔 시간」을 학습 시간으로 센다
 * (영상이 틀 안에 있어 재생 여부는 알 수 없다). 창이 가려져 있는 동안은 세지 않는다.
 * 옛 화면은 틀 안에서 다음 쪽으로 넘어가는데 다른 사이트라 몇 쪽인지 알 수 없으므로, 처음 연 쪽부터 차례로 시간을 채운다 —
 * pages 는 처음 연 쪽이 맨 앞. 한 쪽은 그 쪽 재생 시간까지만.
 */
export default function LessonFrame({
  src,
  title,
  width,
  classId,
  pages,
  canRecord,
}: {
  src: string;
  title: string;
  /** 관리자 콘텐츠의 학습창 가로(px) */
  width: number;
  classId: number;
  pages: FramePage[];
  canRecord: boolean;
}) {
  const [list, setList] = useState(pages);
  const listRef = useRef(pages);
  const pending = useRef(0);
  const lastTick = useRef<number | null>(null);
  const sending = useRef(false);
  /** 지금 보내는 중인 조각 — 그사이 창이 닫히면 이만큼은 빼고 나머지를 보낸다 */
  const inflight = useRef<{ pageId: number; delta: number } | null>(null);
  const blocked = useRef(false);
  const [saveError, setSaveError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const apply = useCallback((pageId: number, watchedSeconds: number, completed: boolean) => {
    listRef.current = listRef.current.map((p) => (p.pageId === pageId ? { ...p, watchedSeconds, completed: p.completed || completed } : p));
    setList(listRef.current);
  }, []);

  /** 보이는 동안 흐른 시간을 더한다 */
  const tick = useCallback(() => {
    const t = performance.now();
    const visible = document.visibilityState === "visible";
    if (visible && lastTick.current !== null) pending.current += Math.min(5, (t - lastTick.current) / 1000); // 절전에서 돌아온 큰 틈은 5초까지만
    lastTick.current = visible ? t : null;
  }, []);

  /** 다음에 보낼 쪽과 시간 — 채울 쪽이 없으면 null */
  const nextPart = useCallback((skip?: Set<number>) => {
    const pages = listRef.current.filter((x) => !skip?.has(x.pageId));
    // 먼저 쪽마다 완료(80%)까지, 그다음 나머지를 — 쪽마다 조금씩 빨리 넘겨도 뒤쪽이 비지 않게
    const unfinished = pages.find((x) => !x.completed);
    const p = unfinished ?? pages.find((x) => x.watchedSeconds < x.playSeconds);
    if (!p) {
      if (!skip) pending.current = 0;
      return null;
    }
    const goal = unfinished ? Math.ceil(p.playSeconds * COMPLETE_RATIO) : p.playSeconds;
    const left = Math.max(0, goal - p.watchedSeconds);
    const delta = Math.min(SEND_MAX, Math.floor(pending.current), left);
    return delta < 1 && left > 0 ? null : { p, delta };
  }, []);

  const flush = useCallback(async () => {
    tick();
    if (!canRecord || sending.current || blocked.current) return;
    sending.current = true;
    try {
      for (let part = nextPart(); part; part = nextPart()) {
        const { p, delta } = part;
        pending.current -= delta;
        inflight.current = { pageId: p.pageId, delta };
        let r: Awaited<ReturnType<typeof recordProgressAction>>;
        try {
          r = await recordProgressAction(classId, p.pageId, delta, p.watchedSeconds + delta);
        } catch {
          r = { ok: false };
        }
        inflight.current = null;
        if (r.ok) {
          setSaveError(false);
          // 서버가 센 값 그대로 — 창을 가릴 때 보낸 것이 사라졌으면 화면 값이 앞서 있으므로 여기서 되돌아온다
          apply(p.pageId, r.watchedSeconds ?? p.watchedSeconds + delta, !!r.completed);
          if (delta === 0 && !r.completed) return; // 끝나지 않는 되풀이 막기
        } else if (r.gate || r.stop) {
          blocked.current = true; // 다시 보내도 같으니 멈추고 안내
          setSaveError(false);
          setNotice(r.gate ? `학습 시간이 저장되지 않아요. ${r.gate} 기기를 정리했거나 승인을 받았으면 이 창을 닫고 다시 열어 주세요.` : r.stop!);
          return;
        } else {
          setSaveError(true);
          pending.current += delta; // 다음에 다시
          return;
        }
      }
    } finally {
      inflight.current = null;
      sending.current = false;
    }
  }, [apply, canRecord, classId, nextPart, tick]);

  /** 창이 닫히거나 가려질 때 — 서버 액션은 취소되므로 sendBeacon 으로 (app/popup/lesson/progress) */
  const flushOnHide = useCallback(() => {
    tick();
    if (!canRecord || blocked.current || !navigator.onLine) return;
    // 보내는 중인 조각이 있으면 그만큼은 들어간 것으로 치고 나머지만 (두 번 세지 않게)
    const f = inflight.current;
    const sent = f && listRef.current.find((x) => x.pageId === f.pageId);
    if (f && sent) apply(f.pageId, sent.watchedSeconds + f.delta, false);
    inflight.current = null;
    const full = new Set<number>(); // 화면 값으로는 다 채운 쪽 — 완료 표시는 서버가 답할 때만 바꾼다
    for (let part = nextPart(full); part; part = nextPart(full)) {
      const { p, delta } = part;
      if (delta < 1) {
        full.add(p.pageId);
        continue;
      }
      const body = JSON.stringify({ classId, pageId: p.pageId, delta, position: p.watchedSeconds + delta });
      if (!navigator.sendBeacon("/popup/lesson/progress", new Blob([body], { type: "application/json" }))) return;
      pending.current -= delta;
      apply(p.pageId, p.watchedSeconds + delta, false);
    }
  }, [apply, canRecord, classId, nextPart, tick]);

  useEffect(() => {
    if (!canRecord) return;
    tick();
    const clock = setInterval(tick, 1000);
    const timer = setInterval(() => void flush(), SEND_EVERY * 1000);
    const onVisible = () => {
      if (document.visibilityState === "hidden") flushOnHide();
      else tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pagehide", flushOnHide);
    return () => {
      clearInterval(clock);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", flushOnHide);
      void flush();
    };
  }, [canRecord, flush, flushOnHide, tick]);

  const total = list.reduce((s, p) => s + p.playSeconds, 0);
  const watched = list.reduce((s, p) => s + Math.min(p.watchedSeconds, p.playSeconds), 0);
  const done = list.every((p) => p.completed);

  return (
    <div>
      <div className="pp-frame" style={{ maxWidth: width }}>
        {/* 틀 안 화면이 이 창을 다른 곳으로 옮기지 못하게(top-navigation 없음). 강의 자료 받기 · 새 창은 된다 */}
        <iframe
          src={src}
          title={title}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads allow-presentation"
        />
      </div>
      <div className="pp-box ds-mt-16">
        <div className="pp-row pp-row--between">
          <span className="ds-body-14-semibold">이 차시 학습 시간</span>
          <Badge>{done ? "완료" : watched > 0 ? "학습 중" : "미학습"}</Badge>
        </div>
        <div className="ds-mt-8">
          <ProgressBar value={total > 0 ? Math.round((watched / total) * 100) : 0} />
        </div>
        <p className="pp-note ds-mt-8">
          {fmt(watched)} / {fmt(total)} · 강의 화면을 띄워 둔 시간을 세요. 다른 창으로 가려 두면 그동안은 세지 않아요.
          {!canRecord && " 지금은 보기만 할 수 있어 학습 시간이 남지 않아요."}
        </p>
        {notice && (
          <p className="ds-text-danger ds-mt-8" role="alert">
            {notice}
          </p>
        )}
        {saveError && (
          <p className="ds-text-danger ds-mt-8" role="alert">
            학습 시간을 저장하지 못했어요. 인터넷 연결을 확인해 주세요 — 다시 연결되면 이어서 저장돼요.
          </p>
        )}
      </div>
    </div>
  );
}
