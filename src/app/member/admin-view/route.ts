import { redeemViewTicket } from "@/lib/db/memberView";
import { createMemberSession } from "@/lib/memberAuth";
import { passwordVersion } from "@/lib/password";
import { errorSummary } from "@/lib/publicBoards";

const text = (status: number, body: string) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

/**
 * 관리자 사이트 「회원 화면 보기」가 여는 곳 (DB 067 — 옛 user/login/force_login.asp). 입장권은 60초 안에 한 번만.
 * 회원의 로그인(session_key)은 건드리지 않고, 쿠키에 보는 관리자 이름을 넣어 보기 전용으로 만든다.
 */
export async function GET(req: Request): Promise<Response> {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return text(400, "잘못된 주소예요. 관리자 화면에서 다시 눌러 주세요.");
  try {
    const t = await redeemViewTicket(token);
    if (!t) return text(403, "이미 썼거나 시간이 지난 주소예요. 관리자 화면에서 「회원 화면 보기」를 다시 눌러 주세요.");
    await createMemberSession({ memberId: t.memberId, loginId: t.loginId, name: t.name, passwordVersion: passwordVersion(t.passwordHash), sessionKey: "", viewer: t.adminName || "관리자" });
  } catch (err) {
    console.error("회원 화면 보기 실패", errorSummary(err));
    return text(500, "지금은 열 수 없어요. 잠시 뒤 다시 눌러 주세요.");
  }
  return new Response(null, { status: 303, headers: { Location: "/", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
