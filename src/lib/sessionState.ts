/** 브라우저가 묻는 로그인 상태 (/member/session) — 머리말 · 학습 팝업이 같이 쓴다 */
export interface SessionState {
  state: "ok" | "none" | "idle" | "dup" | "ended" | "unknown";
  /** viewer = 「회원 화면 보기」로 보는 관리자 이름 (DB 067) */
  member: { name: string; loginId: string; viewer?: string } | null;
}

/** 로그인이 끊긴 까닭 — 없으면 알리지 않는다 */
export const SESSION_ENDED_TEXT: Partial<Record<SessionState["state"], string>> = {
  dup: "다른 기기에서 같은 아이디로 로그인해 로그아웃됐어요. 계속하려면 다시 로그인해 주세요.",
  idle: "120분 동안 사용하지 않아 로그아웃됐어요. 계속하려면 다시 로그인해 주세요.",
  ended: "다른 곳에서 로그아웃했거나 계정 정보가 바뀌어 로그아웃됐어요. 다시 로그인해 주세요.",
};

export async function askSession(): Promise<SessionState> {
  const res = await fetch("/member/session", { method: "POST", credentials: "same-origin", cache: "no-store" });
  if (!res.ok) throw new Error(`session ${res.status}`);
  return (await res.json()) as SessionState;
}
