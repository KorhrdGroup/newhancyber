import { isDbConfigured } from "@/lib/db/client";
import { readReferenceFile } from "@/lib/db/classroom";
import { getCurrentMember } from "@/lib/memberAuth";
import { attachmentHeaders } from "@/lib/uploadFile";

/**
 * 과목 참고 자료 받기 (DB 057) — /my-classroom/reference/{파일 번호}
 * 그 과목을 수강하는 회원만. 보조 교재 · 지운 파일 · 없는 번호는 404. 늘 내려받게 한다(열어 보지 않게).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  if (!/^\d{1,9}$/.test(fileId)) return new Response("파일을 찾을 수 없습니다.", { status: 404 });
  if (!isDbConfigured()) return new Response("지금은 파일을 받을 수 없습니다.", { status: 503 });

  let file;
  try {
    const member = await getCurrentMember();
    if (!member) return new Response("로그인한 뒤 받을 수 있습니다.", { status: 401 });
    file = await readReferenceFile(member.memberId, Number(fileId));
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("참고 자료 읽기 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return new Response("지금은 파일을 받을 수 없습니다.", { status: 503 });
  }
  if (!file) return new Response("파일을 찾을 수 없습니다.", { status: 404 });
  return new Response(new Uint8Array(file.data), { headers: attachmentHeaders(file.fileName, file.data.length) });
}
