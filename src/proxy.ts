import { NextResponse, type NextRequest } from "next/server";
import { MEMBER_COOKIE, readMemberToken } from "@/lib/memberSession";

/**
 * 관리자가 보는 회원 화면(DB 067 「회원 화면 보기」)에서 저장 · 신청 · 시험 · 학습 기록을 막는다 — 그 밖의 요청은 그대로 지나간다.
 * 화면을 여는 요청에는 돌지 않게, 무언가를 보내는 요청(서버 액션 · 폼 · 학습 기록)만 고른다. 로그인 화면은 다시 로그인할 수 있게 둔다.
 */
export async function proxy(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD" || request.nextUrl.pathname === "/member/login") return NextResponse.next();
  const read = await readMemberToken(request.cookies.get(MEMBER_COOKIE)?.value).catch(() => null);
  if (read === null || read === "expired" || !read.session.viewer) return NextResponse.next();
  // 서버 액션은 보통 응답을 알아듣지 못해 오류 화면이 된다 — Next 가 알아듣는 머리글로 안내 화면에 보낸다
  if (request.headers.has("next-action")) {
    return new NextResponse(null, { status: 200, headers: { "x-action-redirect": "/popup/view-only;push", "Cache-Control": "no-store" } });
  }
  return new NextResponse("보기 전용 화면이에요. 저장하지 않았어요.", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

export const config = {
  matcher: [
    { source: "/:path*", has: [{ type: "header", key: "next-action" }, { type: "cookie", key: "hc_member" }] },
    { source: "/:path*", has: [{ type: "header", key: "content-type", value: "(multipart/form-data|application/x-www-form-urlencoded).*" }, { type: "cookie", key: "hc_member" }] },
    "/popup/lesson/progress",
  ],
};
