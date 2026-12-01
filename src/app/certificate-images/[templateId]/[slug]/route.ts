import { isDbConfigured } from "@/lib/db/client";
import { readMyCertificateImage } from "@/lib/db/certificates";
import { getCurrentMember } from "@/lib/memberAuth";
import { errorSummary } from "@/lib/publicBoards";

/**
 * 수료증 양식 이미지 (배경 · 직인) — 수료증 출력 화면이 그린다. LMS 「수료증 관리」가 올린 jpg · png(DB 016 CHECK).
 * 직인 그림이라 로그인한 회원 가운데 그 양식으로 수료증을 받을 수 있는 사람에게만 준다(src/lib/db/certificates.ts).
 * 브라우저에만 캐시한다(private) — 주소 끝 ?v=(올린 시각)가 바뀌면 새 그림.
 */
const KINDS = { background: "배경", stamp: "직인" } as const;

export async function GET(_req: Request, { params }: { params: Promise<{ templateId: string; slug: string }> }) {
  const { templateId, slug } = await params;
  const id = Number(templateId);
  if (!isDbConfigured() || !Number.isSafeInteger(id) || id <= 0 || !Object.hasOwn(KINDS, slug)) return new Response(null, { status: 404 });
  try {
    const member = await getCurrentMember();
    if (!member) return new Response(null, { status: 404 });
    const img = await readMyCertificateImage(member.memberId, id, KINDS[slug as keyof typeof KINDS]);
    if (!img || (img.contentType !== "image/jpeg" && img.contentType !== "image/png")) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(img.data), {
      headers: {
        "Content-Type": img.contentType,
        "Content-Length": String(img.data.length),
        "X-Content-Type-Options": "nosniff",
        // 직인 그림이라 브라우저에 오래 두지 않는다 — 로그아웃한 뒤 같은 브라우저에서 다시 보이지 않게 매번 서버가 확인 (Opus QA 12/1)
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("수료증 이미지 읽기 실패", errorSummary(err));
    return new Response(null, { status: 500 });
  }
}
