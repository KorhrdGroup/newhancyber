import { isDbConfigured } from "@/lib/db/client";
import { readAssessmentGuideFile, readMySubmissionFile } from "@/lib/db/assessments";
import { getCurrentMember } from "@/lib/memberAuth";
import { attachmentHeaders } from "@/lib/uploadFile";

/**
 * 과제 파일 받기 (DB 048)
 *   /popup/assessments/files/mine/{번호}  — 내가 낸 과제 파일(지금 것)만
 *   /popup/assessments/files/guide/{번호} — 과제 안내 파일, 그 차수를 수강하는 회원만
 * 남의 파일 · 없는 번호는 404. 늘 내려받게 한다(열어 보지 않게).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; fileId: string }> }) {
  const { kind, fileId } = await params;
  if ((kind !== "mine" && kind !== "guide") || !/^\d{1,9}$/.test(fileId)) return new Response("파일을 찾을 수 없습니다.", { status: 404 });
  if (!isDbConfigured()) return new Response("지금은 파일을 받을 수 없습니다.", { status: 503 });

  let file;
  try {
    const member = await getCurrentMember();
    if (!member) return new Response("로그인한 뒤 받을 수 있습니다.", { status: 401 });
    file = kind === "mine" ? await readMySubmissionFile(member.memberId, Number(fileId)) : await readAssessmentGuideFile(member.memberId, Number(fileId));
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("과제 파일 읽기 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return new Response("지금은 파일을 받을 수 없습니다.", { status: 503 });
  }
  if (!file) return new Response("파일을 찾을 수 없습니다.", { status: 404 });
  return new Response(new Uint8Array(file.data), { headers: attachmentHeaders(file.fileName, file.data.length) });
}
