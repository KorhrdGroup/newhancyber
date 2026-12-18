import { isDbConfigured } from "@/lib/db/client";
import { readMyScholarshipFile } from "@/lib/db/scholarships";
import { getCurrentMember } from "@/lib/memberAuth";
import { attachmentHeaders } from "@/lib/uploadFile";

/** 내 장학 증빙 파일 받기 — 로그인 회원 자기 신청의 지우지 않은 파일만 (남의 번호 · 지운 파일은 404) */
export async function GET(_req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  if (!isDbConfigured() || !/^\d{1,9}$/.test(fileId)) return new Response("Not Found", { status: 404 });
  try {
    const member = await getCurrentMember();
    if (!member) return new Response("Unauthorized", { status: 401, headers: { "Cache-Control": "private, no-store" } });
    const file = await readMyScholarshipFile(member.memberId, Number(fileId));
    if (!file) return new Response("Not Found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
    return new Response(new Uint8Array(file.data), { headers: attachmentHeaders(file.fileName, file.data.length) });
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("장학 증빙 받기 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return new Response("Error", { status: 500, headers: { "Cache-Control": "private, no-store" } });
  }
}
