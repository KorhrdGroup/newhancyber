/**
 * 과목 개요 · 목표 편집기 글 (DB 062 — 옛 CKEditor lect_info · lect_goal) 거르기 · 글자 바꾸기.
 * **세 사이트가 같은 파일**(newhancyber · newhancyber-lms · newhancyber-tor src/lib/richText.ts — 고치면 세 곳 다). 브라우저 · 서버 둘 다 쓴다.
 *
 * 방식: 들어온 HTML 을 지우고 고치는 게 아니라, 글자와 아래 허용 태그 · 속성만 읽어 **새로 쓴다**.
 * 모르는 태그는 버리고 안의 글자만 남기며, script · style 같은 태그는 안의 글자까지 버린다. 속성 값은 모양이 맞는 것만 다시 적는다.
 * 저장할 때 한 번, 보여 줄 때 한 번 더 거른다. 모든 단계가 글 길이에 비례하게(되짚는 정규식 없이) 움직인다.
 */

/** 편집기 글 하나의 최대 길이 (거른 HTML 글자 수) */
export const RICH_MAX = 60_000;
/** 글자만 뽑은 값(courses.intro · goal)의 최대 길이 */
export const RICH_PLAIN_MAX = 4_000;

const IMAGE_RE = /^\/course-images\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 편집기 그림 주소 — 세 사이트가 같은 주소로 보여 준다 */
export const courseImageUrl = (key: string) => `/course-images/${key.toLowerCase()}`;
export const isCourseImageKey = (key: string) => IMAGE_RE.test(`/course-images/${key}`);

const BLOCK = new Set(["p", "div", "h3", "h4", "blockquote", "ul", "ol", "li", "table", "thead", "tbody", "tr", "th", "td"]);
const INLINE = new Set(["strong", "em", "u", "s", "span", "a", "sub", "sup"]);
const VOID = new Set(["br", "hr", "img"]);
/** 같은 뜻의 태그는 하나로 */
const ALIAS: Record<string, string> = { b: "strong", i: "em", strike: "s", del: "s", ins: "u", h1: "h3", h2: "h3", h5: "h4", h6: "h4", center: "div", font: "span", tfoot: "tbody" };
/** 안의 글자까지 버리는 태그 */
const DROP = new Set(["script", "style", "title", "template", "iframe", "object", "embed", "svg", "math", "noscript", "textarea", "select", "xml", "audio", "video", "canvas"]);
/** 이 바로 안에는 표 조각만 올 수 있다 */
const TABLE_PARTS = new Set(["table", "thead", "tbody", "tfoot", "tr"]);
/** 목록 줄 · 표 조각은 제자리에 있을 때만 (밖에 떨어진 td 는 둘러싼 화면의 표를, 엉킨 li 는 글 상자를 깨뜨린다) */
const PARENT: Record<string, readonly string[]> = { li: ["ul", "ol"], thead: ["table"], tbody: ["table"], tr: ["table", "thead", "tbody"], th: ["tr"], td: ["tr"] };
/** 앞의 것을 닫지 않고 새것이 오면 앞의 것부터 닫는다 (브라우저와 같게 — 겹치면 글 상자가 엉킨다). stop 이 사이에 있으면 다른 목록 · 표 안이라 그대로 */
const CLOSE_BEFORE: Record<string, { same: readonly string[]; stop: readonly string[] }> = {
  li: { same: ["li"], stop: ["ul", "ol", "td", "th"] },
  h3: { same: ["h3", "h4"], stop: ["li", "td", "th"] },
  h4: { same: ["h3", "h4"], stop: ["li", "td", "th"] },
  td: { same: ["td", "th"], stop: ["table"] },
  th: { same: ["td", "th"], stop: ["table"] },
  tr: { same: ["tr"], stop: ["table"] },
  thead: { same: ["thead", "tbody"], stop: ["table"] },
  tbody: { same: ["thead", "tbody"], stop: ["table"] },
};
const DEPTH_MAX = 40;
/** 문단(p) 안에 들어갈 수 없는 것 — 브라우저는 이것을 만나면 문단을 먼저 닫는다 (편집기가 <p><ul> 을 만든다) */
const CLOSES_P = new Set(["p", "div", "h3", "h4", "blockquote", "ul", "ol", "table", "hr"]);

const escapeText = (s: string) =>
  s
    .replace(/&(?!(?:#\d{1,7}|#x[0-9a-f]{1,6}|[a-z][a-z0-9]{1,30});)/gi, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", middot: "·", bull: "•", hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", times: "×",
};
function decode(s: string): string {
  return s.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,6}));/gi, (m, d?: string, h?: string, n?: string) => {
    if (n) return NAMED[n.toLowerCase()] ?? m;
    const code = d ? Number(d) : parseInt(h ?? "0", 16);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "";
  });
}

function readAttrs(raw: string): Map<string, string> {
  const out = new Map<string, string>();
  const re = /(?:^|[\s/"'])([a-z-]{1,20})\s{0,3}=\s{0,3}(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    const name = m[1].toLowerCase();
    if (!out.has(name)) out.set(name, decode(m[2] ?? m[3] ?? m[4] ?? "").slice(0, 2000));
  }
  return out;
}

const COLOR = /^(?:#[0-9a-f]{3}|#[0-9a-f]{6}|[a-z]{3,20}|rgba?\(\s?\d{1,3}(?:\s?,\s?|\s)\d{1,3}(?:\s?,\s?|\s)\d{1,3}(?:\s?[,/]\s?[\d.]{1,5}%?)?\s?\))$/i;
const FONT_SIZE = /^(?:(?:[89]|[1-4]\d)(?:\.\d{1,2})?(?:px|pt)|(?:x{1,3}-)?(?:small|large)|medium)$/i;

/** 남기는 모양(style) — 글자 색 · 바탕색 · 크기 · 굵기 · 기울임 · 줄 · 가운데 맞춤 · 그림 너비만 */
function cleanStyle(raw: string, tag: string): string {
  const out: string[] = [];
  for (const part of raw.slice(0, 1000).split(";")) {
    const i = part.indexOf(":");
    if (i < 0) continue;
    const prop = part.slice(0, i).trim().toLowerCase();
    const value = part.slice(i + 1).trim().toLowerCase();
    if ((prop === "color" || prop === "background-color") && COLOR.test(value)) out.push(`${prop}:${value}`);
    else if (prop === "font-size" && FONT_SIZE.test(value)) out.push(`font-size:${value}`);
    else if (prop === "font-weight" && /^(?:bold|normal|[1-9]00)$/.test(value)) out.push(`font-weight:${value}`);
    else if (prop === "font-style" && /^(?:italic|normal)$/.test(value)) out.push(`font-style:${value}`);
    else if ((prop === "text-decoration" || prop === "text-decoration-line") && /^(?:none|underline|line-through|underline line-through|line-through underline)$/.test(value)) out.push(`text-decoration:${value}`);
    else if (prop === "text-align" && BLOCK.has(tag) && /^(?:left|center|right|justify)$/.test(value)) out.push(`text-align:${value}`);
    else if (prop === "width" && tag === "img" && /^(?:\d{1,4}px|\d{1,3}%)$/.test(value)) out.push(`width:${value}`);
  }
  return out.join(";");
}

/** 여는 태그를 새로 쓴다. 쓸 수 없는 것(주소가 이상한 그림 등)은 null */
function openTag(tag: string, rawAttrs: string): string | null {
  const attrs = readAttrs(rawAttrs);
  const out: string[] = [];
  if (tag === "img") {
    const src = attrs.get("src") ?? "";
    if (!IMAGE_RE.test(src)) return null;
    out.push(`src="${escapeAttr(src.toLowerCase())}"`, `alt="${escapeAttr((attrs.get("alt") ?? "").slice(0, 200))}"`, 'loading="lazy"');
    const width = attrs.get("width") ?? "";
    if (/^\d{1,4}$/.test(width)) out.push(`width="${width}"`);
  }
  if (tag === "a") {
    const href = (attrs.get("href") ?? "").trim();
    // http(s) 주소만 — 공백 · 따옴표 · 꺾쇠 · 역슬래시가 든 주소는 버린다
    if (/^https?:\/\/[^\s"'<>\\]{1,1000}$/i.test(href)) out.push(`href="${escapeAttr(href)}"`, 'target="_blank"', 'rel="noopener noreferrer"');
    else return null; // 주소가 없는 빈 링크는 글자만 남긴다
  }
  if (tag === "td" || tag === "th") {
    for (const k of ["colspan", "rowspan"]) {
      const n = attrs.get(k) ?? "";
      if (/^\d{1,2}$/.test(n) && Number(n) > 1) out.push(`${k}="${Number(n)}"`);
    }
  }
  const align = attrs.get("align")?.toLowerCase();
  // <font color> — 지운 자리에 다시 쓰면 브라우저가 이 태그로 색을 이어 간다
  const color = tag === "span" ? attrs.get("color") : undefined;
  const style = cleanStyle(`${align && !attrs.has("style") ? `text-align:${align};` : ""}${color ? `color:${color};` : ""}${attrs.get("style") ?? ""}`, tag);
  if (style) out.push(`style="${escapeAttr(style)}"`);
  return `<${[tag, ...out].join(" ")}>`;
}

/**
 * 태그가 끝나는 「>」 자리 — 따옴표로 묶은 속성 값 안의 「>」 는 건너뛴다(브라우저와 같게, 따옴표는 「=」 바로 뒤에서만 시작). 못 찾으면 -1.
 * 찾으면 그 자리까지 다 읽은 것이고, 못 찾으면 부르는 쪽이 다시 부르지 않으므로 전체가 글 길이에 비례한다.
 */
function tagEnd(html: string, from: number): number {
  let afterEq = false;
  for (let k = from; k < html.length; k++) {
    const c = html[k];
    if (c === ">") return k;
    if (afterEq && (c === '"' || c === "'")) {
      k = html.indexOf(c, k + 1);
      if (k < 0) return -1;
      afterEq = false;
    } else if (c === "=") afterEq = true;
    else if (c !== " " && c !== "\n" && c !== "\t" && c !== "\r") afterEq = false;
  }
  return -1;
}

/** 허용한 태그 · 속성만 남긴 HTML — 저장할 때와 보여 줄 때 모두 이것을 지난다 */
export function sanitizeRichText(input: string | null | undefined): string {
  const html = (input ?? "").replace(/\u0000/g, "");
  const lower = html.replace(/[A-Z]+/g, (c) => c.toLowerCase()); // 길이가 바뀌지 않게 영문만
  const out: string[] = [];
  const stack: string[] = [];
  const opened: string[] = []; // stack 과 같은 자리의 여는 태그
  const open = (tag: string, t: string) => {
    out.push(t);
    stack.push(tag);
    opened.push(t);
  };
  /** 맨 위 하나를 닫는다 — 안이 빈 문단 · 꾸밈은 여는 태그까지 없앤다 */
  const close = () => {
    const tag = stack.pop() as string;
    const t = opened.pop();
    if (out[out.length - 1] === t && (tag === "p" || INLINE.has(tag))) out.pop();
    else out.push(`</${tag}>`);
  };
  /** 열려 있는 문단을 닫고, 그 안에서 열려 있던 꾸밈(굵게 등)은 이어서 다시 연다 */
  const closeParagraph = () => {
    const at = stack.lastIndexOf("p");
    if (at < 0 || stack.slice(at + 1).some((x) => !INLINE.has(x))) return;
    const again = stack.slice(at + 1).map((tag, k) => [tag, opened[at + 1 + k]] as const);
    while (stack.length > at) close();
    for (const [tag, t] of again) open(tag, t);
  };
  let i = 0;
  let quoted = true; // 따옴표가 닫히지 않은 글을 만나면 그 뒤는 첫 「>」 에서 끊는다
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt < 0) {
      out.push(escapeText(html.slice(i)));
      break;
    }
    if (lt > i) out.push(escapeText(html.slice(i, lt)));
    // 주석 · 선언 (워드가 붙이는 <!--[if …]--> 포함)
    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      if (end < 0) break;
      i = end + 3;
      continue;
    }
    // 태그 이름부터 본다 — 글자 「<」 마다 끝까지 훑지 않게
    const m = /^(\/?)([a-z][a-z0-9:-]{0,30})(?=[\s/>]|$)/i.exec(html.slice(lt + 1, lt + 40));
    if (!m && !/[!?/]/.test(html[lt + 1] ?? "")) {
      // 「a < b」 같은 글자
      out.push("&lt;");
      i = lt + 1;
      continue;
    }
    let gt = quoted ? tagEnd(html, lt + 1) : -1;
    if (gt < 0) {
      quoted = false;
      gt = html.indexOf(">", lt + 1);
    }
    if (gt < 0) {
      // 닫히지 않은 「<」 뒤는 모두 글자
      out.push(escapeText(html.slice(lt)));
      break;
    }
    if (!m) {
      // <!DOCTYPE …> · <?xml …> 처럼 버릴 것
      i = gt + 1;
      continue;
    }
    const closing = m[1] === "/";
    const raw = m[2].toLowerCase();
    const tag = ALIAS[raw] ?? raw;
    i = gt + 1;
    if (DROP.has(raw)) {
      if (closing || html[gt - 1] === "/") continue;
      const end = lower.indexOf(`</${raw}`, i);
      if (end < 0) break;
      const endGt = html.indexOf(">", end);
      if (endGt < 0) break;
      i = endGt + 1;
      continue;
    }
    if (VOID.has(tag)) {
      if (closing) continue;
      if (tag === "hr") closeParagraph();
      const t = tag === "br" || tag === "hr" ? `<${tag}>` : openTag(tag, html.slice(lt + 1 + m[0].length, gt));
      if (t) out.push(t);
      continue;
    }
    if (!BLOCK.has(tag) && !INLINE.has(tag)) continue;
    if (closing) {
      const at = stack.lastIndexOf(tag);
      if (at < 0) continue;
      // 표 칸 안의 닫는 태그가 바깥 것을 닫지 못하게 — 표 조각이 아닌데 사이에 표 칸이 있으면 버린다
      if (!(tag in PARENT) && tag !== "table" && stack.slice(at + 1).some((x) => x === "td" || x === "th" || x === "table")) continue;
      while (stack.length > at) close();
      continue;
    }
    if (CLOSES_P.has(tag)) closeParagraph();
    const before = CLOSE_BEFORE[tag];
    if (before) {
      const at = Math.max(...before.same.map((x) => stack.lastIndexOf(x)));
      if (at >= 0 && !stack.slice(at + 1).some((x) => before.stop.includes(x))) while (stack.length > at) close();
    }
    if (stack.length >= DEPTH_MAX) continue;
    const parents = PARENT[tag];
    if (parents && !parents.includes(stack[stack.length - 1] ?? "")) continue;
    // 표 바로 안(칸 밖)의 글 상자 · 꾸밈은 브라우저가 표 앞으로 빼내며 엉키므로 태그만 뺀다 (글자는 남는다)
    if (!parents && TABLE_PARTS.has(stack[stack.length - 1] ?? "")) continue;
    const t = openTag(tag, html.slice(lt + 1 + m[0].length, gt));
    if (t) open(tag, t);
  }
  while (stack.length > 0) close();
  return out.join("");
}

/** 거른 HTML 에서 글자만 — 문단 · 줄 · 목록 항목마다 줄을 바꾼다 */
export function richToPlain(html: string | null | undefined): string {
  return decode(
    sanitizeRichText(html)
      .replace(/\s+/g, " ")
      .replace(/<(?:br|hr)>|<\/(?:p|div|h3|h4|blockquote|li|tr|table)>/g, "\n")
      .replace(/<\/t[dh]>/g, " ")
      .replace(/<[^>]{0,5000}>/g, ""),
  )
    .replace(/[^\S\n]{2,}/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 글도 그림도 없으면 빈 글 */
export const isEmptyRich = (html: string) => !/<(?:img|hr)\b/.test(html) && richToPlain(html) === "";

/** 예전에 글자로 쓴 값을 편집기 글로 — 옛 사이트에서 옮겨 온 HTML 이면 거르기만 한다 */
export function plainToRich(text: string | null | undefined): string {
  const t = (text ?? "").trim();
  if (!t) return "";
  if (/<\/?(?:p|br|hr|div|span|font|center|pre|strong|b|em|i|u|s|strike|sub|sup|a|h[1-6]|blockquote|ul|ol|li|table|tbody|tr|td|th|img)(?:\s[^<>]*)?\/?>/i.test(t)) return sanitizeRichText(t);
  return t
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((p) => `<p>${p.split("\n").map((l) => escapeAttr(l)).join("<br>")}</p>`)
    .join("");
}
