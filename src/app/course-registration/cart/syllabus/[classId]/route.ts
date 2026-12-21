import { markCartSyllabusRead } from "@/lib/db/cart";
import { isDbConfigured } from "@/lib/db/client";
import { getCurrentMember } from "@/lib/memberAuth";

/**
 * 장바구니 「강의계획서」 — 옛 inc/study_plan.asp mode CART 처럼 그 회원의 장바구니 줄에 「봄」을 남기고(DB 071)
 * 강의실과 같은 강의계획서 창(/popup/syllabus/{차수})으로 보낸다. 회원은 로그인 쿠키로만 정하고, 자기 장바구니 줄만 바뀐다.
 * from=cart 면 그 창에서 장바구니 순서대로 이전 · 다음 과목으로 넘기고, 넘길 때마다 이 주소를 다시 지나 「봄」이 남는다.
 * 기록에 실패해도 강의계획서는 보여 준다 (결제 때 서버가 다시 확인한다).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  if (!/^\d{1,9}$/.test(classId)) return new Response("강의계획서를 찾을 수 없습니다.", { status: 404 });
  if (isDbConfigured()) {
    try {
      const member = await getCurrentMember();
      if (member) await markCartSyllabusRead(member.memberId, Number(classId));
    } catch (err) {
      const e = err as { name?: string; number?: number };
      console.error("장바구니 강의계획서 기록 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    }
  }
  return new Response(null, {
    status: 303,
    headers: { Location: `/popup/syllabus/${classId}?from=cart`, "Cache-Control": "no-store" },
  });
}
