import { isDbConfigured } from "@/lib/db/client";
import { readPracticeForm } from "@/lib/db/practiceOrgs";
import { attachmentHeaders } from "@/lib/uploadFile";

/** 실습 서류 양식 · 샘플 받기 (DB 066) — 공개 서식이라 로그인 없이. 바뀌거나 지운 파일은 404 */
export async function GET(_req: Request, { params }: { params: Promise<{ formId: string }> }) {
  const { formId } = await params;
  if (!/^\d{1,9}$/.test(formId)) return new Response("파일을 찾을 수 없습니다.", { status: 404 });
  if (!isDbConfigured()) return new Response("지금은 파일을 받을 수 없습니다.", { status: 503 });
  let file;
  try {
    file = await readPracticeForm(Number(formId));
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("실습 서식 읽기 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return new Response("지금은 파일을 받을 수 없습니다.", { status: 503 });
  }
  if (!file) return new Response("서식이 새 파일로 바뀌었어요. 화면을 새로 고친 뒤 다시 받아 주세요.", { status: 404 });
  return new Response(new Uint8Array(file.data), { headers: attachmentHeaders(file.fileName, file.data.length) });
}
