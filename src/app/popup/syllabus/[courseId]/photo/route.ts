import { isDbConfigured } from "@/lib/db/client";
import { readSyllabusPhoto } from "@/lib/db/classroom";

/**
 * 강의계획서 교강사 사진 (DB 036) — /popup/syllabus/{차수}/photo?v={바뀐 때}. 강의계획서처럼 로그인 없이 본다.
 * 켜진 차수의 사용 중 교강사만, jpg · png 만(관리자가 올릴 때 파일 앞머리로 확인함). ?v= 가 있으면 길게 캐시.
 */
const TYPES = new Set(["image/jpeg", "image/png"]);

export async function GET(req: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  if (!/^\d{1,9}$/.test(courseId)) return new Response(null, { status: 404 });
  if (!isDbConfigured()) return new Response(null, { status: 404 });
  let img;
  try {
    img = await readSyllabusPhoto(Number(courseId));
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("교강사 사진 읽기 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return new Response(null, { status: 503 });
  }
  if (!img || !TYPES.has(img.type)) return new Response(null, { status: 404 });
  const versioned = new URL(req.url).searchParams.has("v");
  return new Response(new Uint8Array(img.data), {
    headers: {
      "Content-Type": img.type,
      "Content-Length": String(img.data.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": versioned ? "public, max-age=86400" : "public, max-age=300",
    },
  });
}
