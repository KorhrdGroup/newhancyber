import "server-only";
import { signedVideoUrl, videoKeyOf } from "./video";

/** 강의 주소(content_pages.pc_url · mobile_url, courses.preview_url)를 재생할 모양으로 — 학습창 · 맛보기 강의가 같이 쓴다 */
export type Media = { kind: "video"; src: string } | { kind: "iframe"; src: string; /** 옛 /vod/ 학습 화면 — 틀 안에서 여러 쪽을 넘긴다 */ old: boolean } | { kind: "unsigned" } | null;

/** 옛 사이트 영상이 있는 곳 — 「/vod/…」 주소 앞에 붙인다 (관리자 src/lib/lcms.ts 와 같은 환경 변수 · 기본값) */
const OLD_VOD_ORIGIN = (process.env.NEXT_PUBLIC_OLD_VOD_ORIGIN || "https://www.hancyber.co.kr").replace(/\/+$/, "");

/** https 주소 또는 옛 「/vod/…」 주소만 (관리자도 그것만 받지만 한 번 더) */
function httpsUrl(raw: string | null): URL | null {
  if (!raw) return null;
  try {
    const v = raw.trim();
    if (v.startsWith("/")) {
      const old = new URL(OLD_VOD_ORIGIN + v);
      return old.protocol === "https:" && old.pathname.startsWith("/vod/") ? old : null;
    }
    const u = new URL(v);
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

/** 유튜브 주소면 쿠키 없는 넣기 주소로 */
function youtubeEmbed(u: URL): string | null {
  const host = u.hostname.replace(/^(www|m)\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = u.pathname === "/watch" ? u.searchParams.get("v") : (u.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] ?? null);
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

/**
 * 재생할 것 — 영상 서버(videokorhrd.com) mp4 는 서명해서, 유튜브는 넣기 주소로, 그 밖의 mp4 · webm 은 그대로 영상으로,
 * 나머지 https 주소(옛 /vod/…/1.html 같은 재생 화면)는 틀(iframe) 안에.
 */
export function mediaOf(raw: string | null): Media {
  const u = httpsUrl(raw);
  if (!u) return null;
  const key = videoKeyOf(u.href);
  if (key) {
    const src = signedVideoUrl(key);
    return src ? { kind: "video", src } : { kind: "unsigned" };
  }
  const yt = youtubeEmbed(u);
  if (yt) return { kind: "iframe", src: yt, old: false };
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { kind: "video", src: u.href };
  return { kind: "iframe", src: u.href, old: u.pathname.startsWith("/vod/") && u.origin === new URL(OLD_VOD_ORIGIN).origin };
}
