import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { isDbConfigured } from "./db/client";
import { getMemberStatus } from "./db/members";
import { MEMBER_COOKIE, MEMBER_COOKIE_SECONDS, readMemberToken, signMemberSession, type MemberSession } from "./memberSession";
import { passwordVersion } from "./password";

export async function createMemberSession(session: MemberSession): Promise<void> {
  (await cookies()).set(MEMBER_COOKIE, await signMemberSession(session), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MEMBER_COOKIE_SECONDS,
  });
}

export async function deleteMemberSession(): Promise<void> {
  (await cookies()).delete(MEMBER_COOKIE);
}

/**
 * 지금 로그인한 회원 — 없으면 null. 홈페이지는 로그인 없이도 보이므로 로그인 화면으로 보내지 않는다.
 * 쿠키 서명만 믿지 않고 DB 의 계정 상태까지 본다: 관리자가 미사용으로 바꿨거나 비밀번호가 바뀌었으면 null.
 */
export const getCurrentMember = cache(async (): Promise<MemberSession | null> => {
  const r = await checkMember();
  return r.kind === "ok" ? r.session : null;
});

/**
 * 로그인 상태 — none(로그인 안 함) · idle(120분 동안 쓰지 않음) · dup(다른 기기에서 같은 아이디로 로그인, DB 065 — 옛 usr_login_chk.asp) ·
 * ended(사용 중지 · 비밀번호 바뀜 · 로그아웃) · ok. renew = 쿠키를 새로 구울 때(화면을 그리는 중에는 못 굽는다 — /member/session 이 굽는다)
 */
export type MemberCheck = { kind: "none" | "idle" | "dup" | "ended" } | { kind: "ok"; session: MemberSession; renew: boolean };
export const checkMember = cache(async (): Promise<MemberCheck> => {
  if (!isDbConfigured()) return { kind: "none" };
  const token = await readMemberToken((await cookies()).get(MEMBER_COOKIE)?.value);
  if (!token) return { kind: "none" };
  if (token === "expired") return { kind: "idle" };
  const { session, renew } = token;
  // 관리자가 보는 회원 화면(DB 067)은 보기만 — 서버 액션(저장 · 신청 · 시험 …)에서는 로그인하지 않은 것으로. 앞단(proxy.ts)이 먼저 막고 여기서 한 번 더
  if (session.viewer && (await headers()).has("next-action")) return { kind: "none" };
  const status = await getMemberStatus(session.memberId);
  if (!status || !status.isActive || passwordVersion(status.passwordHash) !== session.passwordVersion) return { kind: "ended" };
  if (!session.viewer && !status.allowMultiLogin && (session.sessionKey ?? "") !== (status.sessionKey ?? "")) return { kind: status.sessionKey ? "dup" : "ended" };
  return { kind: "ok", session, renew };
});

/** 관리자가 「회원 화면 보기」로 보는 중인가 (DB 067) — 화면을 여는 것만으로 남는 기록(발급 · 조회수 · 학습 시간)을 막을 때 */
export const isAdminViewing = async (): Promise<boolean> => !!(await getCurrentMember())?.viewer;
