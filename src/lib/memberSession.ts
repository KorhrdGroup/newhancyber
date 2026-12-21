/**
 * 홈페이지 회원 로그인 세션 — 서명된 쿠키(JWT, HS256). LMS 관리자 · 교강사 사이트와 같은 방식이다.
 * 쿠키를 만들고 지우는 일은 src/lib/memberAuth.ts 가 한다.
 */
import { jwtVerify, SignJWT } from "jose";

export const MEMBER_COOKIE = "hc_member";
/** 이만큼 아무것도 안 하면 로그아웃 (옛 usr_session_time — 60분이던 것을 실서버에서 120분으로) — 화면을 옮길 때 · 학습창/시험창이 열려 있는 동안 /member/session 이 다시 늘린다 */
export const MEMBER_IDLE_MINUTES = 120;
/** 쿠키는 더 오래 둔다 — 끝난 쿠키를 보고 「오래 사용하지 않아」 안내를 하려고. 안에 든 로그인은 MEMBER_IDLE_MINUTES 에 끝난다 */
export const MEMBER_COOKIE_SECONDS = 8 * 60 * 60;
/** 이만큼 지난 쿠키만 새로 굽는다 */
const RENEW_AFTER_SECONDS = 5 * 60;

export interface MemberSession {
  /** members.member_id */
  memberId: number;
  loginId: string;
  name: string;
  /** 로그인할 때의 비밀번호 해시 지문 — 비밀번호를 바꾸면 달라져서 예전 세션이 끊긴다 */
  passwordVersion: string;
  /** 지금 로그인한 곳의 열쇠 (DB 065) — 다른 기기에서 로그인하면 DB 값이 바뀌어 이 쿠키는 끊긴다. 065 전 쿠키는 "" */
  sessionKey?: string;
  /** 관리자가 「회원 화면 보기」로 들어온 것이면 그 관리자 이름 (DB 067) — 보기만 되고(proxy.ts · memberAuth.ts), 2시간(MEMBER_IDLE_MINUTES) 동안 안 쓰면 끝난다 */
  viewer?: string;
}

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET 이 없습니다. .env.local(서버는 환경 변수)에 32자 이상으로 넣어 주세요.");
  if (secret.length < 32) throw new Error("SESSION_SECRET 이 32자보다 짧습니다.");
  return new TextEncoder().encode(secret);
}

export async function signMemberSession(session: MemberSession): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MEMBER_IDLE_MINUTES}m`)
    .sign(secretKey());
}

/** 서명·만료를 확인한다. 틀리거나 비밀키가 없으면 null. */
export async function readMemberSession(token: string | undefined): Promise<MemberSession | null> {
  const r = await readMemberToken(token);
  return r === null || r === "expired" ? null : r.session;
}

/** 쿠키 읽기 — 서명은 맞는데 시간이 지났으면 "expired"(오래 사용하지 않음), renew = 새로 구울 때가 됐다 */
export async function readMemberToken(token: string | undefined): Promise<{ session: MemberSession; renew: boolean } | "expired" | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const { memberId, loginId, name, passwordVersion, sessionKey, viewer, iat } = payload;
    if (typeof memberId !== "number" || typeof loginId !== "string" || typeof name !== "string") return null;
    const isViewer = typeof viewer === "string" && viewer !== "";
    return {
      session: {
        memberId,
        loginId,
        name,
        passwordVersion: typeof passwordVersion === "string" ? passwordVersion : "",
        sessionKey: typeof sessionKey === "string" ? sessionKey : "",
        ...(isViewer && { viewer }),
      },
      renew: !isViewer && (typeof iat !== "number" || Date.now() / 1000 - iat > RENEW_AFTER_SECONDS),
    };
  } catch (err) {
    return (err as { code?: string }).code === "ERR_JWT_EXPIRED" ? "expired" : null;
  }
}
