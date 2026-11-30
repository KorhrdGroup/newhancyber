/**
 * 학습자 기기(PC) 등록 규칙 — 화면과 서버가 같이 쓴다. DB 는 dbo.pc_registrations (DB 007 · 009).
 * 기기 = 브라우저 하나(hc_device 쿠키, src/lib/memberDevice.ts). 휴대폰 · 태블릿 브라우저도 한 대로 센다.
 * 회원당 3대까지 (DB 009 맨 위 주석 — 옛 사이트 · 평생교육진흥원 고시). 4번째 기기는 등록하지 않는다.
 */
export const MAX_MEMBER_PCS = 3;

/** 브라우저가 보낸 user-agent 를 사람이 알아볼 이름으로 — 「Windows · Chrome」 */
export function deviceName(userAgent: string | null | undefined): string {
  const ua = userAgent ?? "";
  const os = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /CrOS/.test(ua)
          ? "ChromeOS"
          : /Windows/.test(ua)
            ? "Windows"
            : /Mac OS X|Macintosh/.test(ua)
              ? "Mac"
              : /Linux/.test(ua)
                ? "Linux"
                : "";
  // 앞의 것이 뒤의 것 이름을 함께 달고 오므로(Edge 도 Chrome · Safari 를 적는다) 좁은 것부터 본다
  const browser = /Edg(e|A|iOS)?\//.test(ua)
    ? "Edge"
    : /Whale\//.test(ua)
      ? "Whale"
      : /SamsungBrowser\//.test(ua)
        ? "삼성 인터넷"
        : /OPR\/|Opera/.test(ua)
          ? "Opera"
          : /Firefox\/|FxiOS\//.test(ua)
            ? "Firefox"
            : /Chrome\/|CriOS\//.test(ua)
              ? "Chrome"
              : /Safari\//.test(ua)
                ? "Safari"
                : "";
  return [os, browser].filter(Boolean).join(" · ") || "알 수 없는 기기";
}
