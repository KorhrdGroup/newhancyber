import { checkMember, createMemberSession, deleteMemberSession } from "@/lib/memberAuth";
import { errorSummary } from "@/lib/publicBoards";

/**
 * 지금 로그인 상태 — 머리말(MemberContext)이 화면을 옮길 때마다, 학습 팝업(SessionKeeper)이 1분마다 묻는다.
 * 쓰는 동안은 로그인 시간(120분)을 다시 늘리고, 다른 기기에서 로그인했거나(dup) 오래 쓰지 않았으면(idle) 쿠키를 지우고 까닭을 알려 준다.
 * 서버 액션으로 쿠키를 바꾸면 Next 가 그 화면을 다시 그려 보내서(member/logout 설명 참고) 화면을 그리지 않는 주소로 둔다. 같은 사이트 요청만.
 */
export async function POST(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  const same = site ? site === "same-origin" : origin !== null && origin === new URL(req.url).origin;
  if (!same) return new Response(null, { status: 403 });
  const reply = (body: object) => Response.json(body, { headers: { "Cache-Control": "no-store" } });
  try {
    const r = await checkMember();
    if (r.kind === "ok") {
      if (r.renew) await createMemberSession(r.session);
      return reply({ state: "ok", member: { name: r.session.name, loginId: r.session.loginId, viewer: r.session.viewer } });
    }
    if (r.kind !== "none") await deleteMemberSession();
    return reply({ state: r.kind, member: null });
  } catch (err) {
    // DB 가 잠깐 안 되면 로그아웃 상태로 보이되 쿠키는 그대로 둔다
    console.error("로그인 상태 확인 실패", errorSummary(err));
    return reply({ state: "unknown", member: null });
  }
}
