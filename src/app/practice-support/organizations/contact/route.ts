import { headers } from "next/headers";
import { lookupLockedMinutes, noteLookup } from "@/lib/couponThrottle";
import { isDbConfigured } from "@/lib/db/client";
import { getOrgContact } from "@/lib/db/practiceOrgs";
import { trustedIp } from "@/lib/ip";
import { errorSummary } from "@/lib/publicBoards";

/**
 * 실습기관 연락처 · 실습비 (옛 stdSup/practiceOrgContact.asp) — 「실습 신청」 창에서 「다른 교육원에서 수강 중」을 고르고
 * 교육원 이름을 적은 사람에게만 그때 보여 준다. 화면에 미리 적어 두지 않고, 검색 엔진이 따라오지 않게 POST 만 받는다.
 * 목록을 차례로 긁어 가지 못하게 접속 주소마다 10분 안 20번째(같은 기관은 5번째) 조회에 10분 잠근다.
 */
export async function POST(req: Request) {
  const reply = (body: object) => Response.json(body, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  const no = await req
    .json()
    .then((b: { no?: unknown } | null) => (typeof b?.no === "string" ? b.no : ""))
    .catch(() => "");
  if (!/^\d{4}-\d{3}-\d{4}$/.test(no) || !isDbConfigured()) return reply({ ok: false });
  try {
    const ip = trustedIp(await headers());
    if ((await lookupLockedMinutes("org", ip, no)) > 0) return reply({ ok: false, busy: true });
    await noteLookup("org", ip, no);
    // 한꺼번에 보낸 요청이 모두 위 확인을 지나가지 못하게 세고 나서 한 번 더 본다 (아이디 찾기와 같게)
    if ((await lookupLockedMinutes("org", ip, no)) > 0) return reply({ ok: false, busy: true });
    const found = await getOrgContact(no);
    return reply(found ? { ok: true, tel: found.phone ?? "", fee: found.fee ?? "기관 문의" } : { ok: false });
  } catch (err) {
    console.error("실습기관 연락처 읽기 실패", errorSummary(err));
    return reply({ ok: false });
  }
}
