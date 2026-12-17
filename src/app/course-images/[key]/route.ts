import { isDbConfigured } from "@/lib/db/client";
import { readEditorImage } from "@/lib/db/editorImages";
import { isCourseImageKey } from "@/lib/richText";

/**
 * 과목 개요 · 목표 편집기 그림 (DB 062) — /course-images/{열쇠}. 세 사이트가 같은 주소로 같은 그림을 보여 준다.
 * 홈페이지 강의계획서(로그인 없이 봄)에 나오는 그림이라 로그인 없이 준다. jpg · png · gif 만.
 */
const TYPES = new Set(["image/jpeg", "image/png", "image/gif"]);

export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!isCourseImageKey(key) || !isDbConfigured()) return new Response(null, { status: 404 });
  let img;
  try {
    img = await readEditorImage(key);
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("편집기 그림 읽기 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return new Response(null, { status: 503 });
  }
  if (!img || !TYPES.has(img.type)) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(img.data), {
    headers: {
      "Content-Type": img.type,
      "Content-Length": String(img.data.length),
      "X-Content-Type-Options": "nosniff",
      // 열쇠마다 그림이 바뀌지 않으므로 길게
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
