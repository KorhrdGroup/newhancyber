"use client";

import { useState } from "react";
import "@/styles/contract.css";

type State = "idle" | "missing" | "download";

/**
 * 시험 보안 프로그램 안내 (중간 · 기말고사 유의사항 창) — 옛 사이트의 설치 프로그램(secure-exam-*) 자리.
 * 옛 흐름: 프로그램 설치 → 시험 시작을 누르면 보안 창이 열리고 그 안에서 시험을 본다. 설치돼 있지 않으면 내려받기로.
 * 아직 프로그램이 없어 설치 확인은 늘 「찾지 못함」이고, 시험 시작은 막지 않는다.
 */
export default function SecureExamBox() {
  const [state, setState] = useState<State>("idle");
  return (
    <div className="pp-box">
      <h2 className="pp-box-title">
        시험 보안 프로그램 <span className="ds-badge ds-badge--warning">연결 전 화면</span>
      </h2>
      <p className="pp-note">시험 중에는 다른 창 열기 · 화면 캡처 · 복사가 막혀요. 시험 전에 한 번만 설치해 주세요 (윈도우 PC).</p>
      <ol className="cs-steps">
        <li>
          <span>1</span>
          <span>보안 프로그램 내려받아 설치하기</span>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setState("download")}>
            내려받기
          </button>
        </li>
        <li>
          <span>2</span>
          <span>설치됐는지 확인하기</span>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setState("missing")}>
            설치 확인
          </button>
        </li>
        <li>
          <span>3</span>
          <span>「시험 시작」을 누르면 보안 창에서 시험이 열려요</span>
        </li>
      </ol>
      {state !== "idle" && (
        <p className="cs-note" role="status">
          {state === "download"
            ? "설치 파일이 아직 준비되지 않았어요. 프로그램이 정해지면 여기서 내려받아요."
            : "이 컴퓨터에서 보안 프로그램을 찾지 못했어요. 지금은 프로그램 없이도 시험을 볼 수 있어요."}
        </p>
      )}
    </div>
  );
}
