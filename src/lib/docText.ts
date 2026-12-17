import "server-only";
import { inflateRawSync } from "node:zlib";

/**
 * 과제 파일 안의 글 읽기 — 모사 검사(035)용. 옛 솔비스 SOLCHECKER(checker.jar)가 hwplib 으로 hwp 글을 읽어 견줬던 것과 같은 일.
 *   hwp  (한글 5.0, OLE 복합 문서) — FileHeader 의 압축 · 암호 표시 → BodyText/Section0.. 의 문단 글(HWPTAG_PARA_TEXT)
 *   docx (zip) — word/document.xml 의 글(<w:t>), 문단마다 줄바꿈
 *   txt  — UTF-8(BOM 포함), 아니면 EUC-KR
 *   doc 등 그 밖은 읽지 않는다(null) — 모사 검사에서 빠진다.
 * 망가진 파일 · 압축 폭탄은 오류 대신 null (크기 · 반복 한도를 둔다).
 */
const MAX_TEXT = 200_000; // 글자
const MAX_INFLATE = 30 * 1024 * 1024; // 풀었을 때 바이트

export function extractText(ext: string, data: Buffer): string | null {
  try {
    const raw = ext === "hwp" ? hwpText(data) : ext === "docx" ? docxText(data) : ext === "txt" ? txtText(data) : null;
    if (raw == null) return null;
    // 정리 전에 길이부터 자른다 (정리 비용이 글 길이에 묶이게)
    const lines = raw
      .slice(0, MAX_TEXT * 2)
      .replace(/\r\n?/g, "\n")
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
      .split("\n")
      .map((l) => l.trimEnd());
    // 빈 줄은 두 줄 넘게 잇지 않는다 (되짚는 정규식 없이)
    const out: string[] = [];
    let blank = 0;
    for (const l of lines) {
      blank = l === "" ? blank + 1 : 0;
      if (blank <= 1) out.push(l);
    }
    const text = out.join("\n").trim();
    return text ? text.slice(0, MAX_TEXT) : null;
  } catch {
    return null;
  }
}

/* ── txt ───────────────────────────────────────────── */
function txtText(b: Buffer): string {
  // 메모장 「유니코드」 저장(UTF-16, BOM FF FE / FE FF)
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b.subarray(2));
  const body = b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf ? b.subarray(3) : b;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch {
    return new TextDecoder("euc-kr").decode(body);
  }
}

/* ── docx (zip) ─────────────────────────────────────── */
function zipEntry(b: Buffer, want: string): Buffer | null {
  // 끝 쪽에서 중앙 디렉터리 끝 표시(0x06054b50)를 찾는다 (주석 최대 64KB)
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) {
    if (b.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const count = b.readUInt16LE(eocd + 10);
  let p = b.readUInt32LE(eocd + 16);
  for (let n = 0; n < count && p + 46 <= b.length; n++) {
    if (b.readUInt32LE(p) !== 0x02014b50) return null;
    const method = b.readUInt16LE(p + 10);
    const compSize = b.readUInt32LE(p + 20);
    const nameLen = b.readUInt16LE(p + 28);
    const extraLen = b.readUInt16LE(p + 30);
    const commentLen = b.readUInt16LE(p + 32);
    const local = b.readUInt32LE(p + 42);
    const name = b.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    if (name === want) {
      if (local + 30 > b.length || b.readUInt32LE(local) !== 0x04034b50) return null;
      const start = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28);
      const comp = b.subarray(start, start + compSize);
      if (method === 0) return comp;
      if (method === 8) return inflateRawSync(comp, { maxOutputLength: MAX_INFLATE });
      return null;
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

const XML_ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const codePoint = (n: number) => (Number.isInteger(n) && n > 0 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : "");
const unXml = (s: string) =>
  s.replace(/&(#x[0-9a-f]{1,8}|#\d{1,10}|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === "#" ? codePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (XML_ENT[e.toLowerCase()] ?? ""),
  );

/** word/document.xml 을 한 번 훑어 <w:t> 글 · 탭 · 줄바꿈 · 문단 끝만 모은다 (정규식 되짚기 없음) */
function docxText(b: Buffer): string | null {
  const xml = zipEntry(b, "word/document.xml")?.toString("utf8");
  if (!xml) return null;
  const out: string[] = [];
  let size = 0;
  let i = 0;
  let inText = false;
  let inTabs = false;
  while (i < xml.length && size < MAX_TEXT * 2) {
    const lt = xml.indexOf("<", i);
    if (lt < 0) break;
    if (inText && lt > i) {
      const t = xml.slice(i, lt);
      out.push(t);
      size += t.length;
    }
    const gt = xml.indexOf(">", lt + 1);
    if (gt < 0) break;
    const tag = xml.slice(lt + 1, gt);
    // 태그 이름 — 닫는 태그는 「/」를 붙여 둔다 (</w:t> → "/w:t")
    const name = tag[0] === "/" ? "/" + tag.slice(1).split(/[\s/]/, 1)[0] : tag.split(/[\s/]/, 1)[0];
    if (name === "w:t") inText = !tag.endsWith("/");
    else if (name === "/w:t") inText = false;
    else if (name === "w:tabs") inTabs = !tag.endsWith("/");
    else if (name === "/w:tabs") inTabs = false;
    else if (name === "w:tab" && !inTabs) {
      out.push("\t"); // 문단 설정의 탭 위치(<w:tabs><w:tab/>)는 글이 아님
      size++;
    } else if (name === "w:br" || name === "w:cr" || name === "/w:p") {
      out.push("\n");
      size++;
    }
    i = gt + 1;
  }
  return unXml(out.join(""));
}

/* ── hwp (OLE 복합 문서) ─────────────────────────────── */
type CfbEntry = { name: string; type: number; left: number; right: number; child: number; start: number; size: number };

function cfbStreams(b: Buffer) {
  if (!b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return null;
  const secSize = 1 << b.readUInt16LE(30);
  const miniSize = 1 << b.readUInt16LE(32);
  if (secSize !== 512 && secSize !== 4096) return null;
  if (miniSize !== 64) return null; // 표준은 늘 64 — 다른 값은 망가졌거나 꾸민 파일 (작은 값이면 사슬이 끝없이 길어짐)
  if (b.length < secSize * 2) return null;
  // 머리말은 섹터 하나 크기(512 섹터면 512, 4096 섹터면 4096) — n 번 섹터는 (n + 1) × 섹터 크기
  const sec = (n: number) => (n + 1) * secSize;
  const END = 0xfffffffe;
  // 파일에 실제로 들어갈 수 있는 섹터 수 — 표 · 사슬 길이를 이 안으로 묶는다 (망가진 파일로 메모리가 커지지 않게)
  const totalSecs = Math.floor(b.length / secSize);
  const validSec = (n: number) => n < totalSecs - 1;
  // DIFAT → FAT 섹터 목록 (같은 섹터는 한 번만, 머리말에 적힌 개수 · 파일 크기를 넘지 않게)
  const fatCount = Math.min(b.readUInt32LE(44), totalSecs);
  const fatSecs: number[] = [];
  const seenFat = new Set<number>();
  const addFat = (v: number) => {
    if (v < END && validSec(v) && !seenFat.has(v) && fatSecs.length < fatCount) {
      seenFat.add(v);
      fatSecs.push(v);
    }
  };
  for (let i = 0; i < 109; i++) addFat(b.readUInt32LE(76 + i * 4));
  const seenDifat = new Set<number>();
  for (let difat = b.readUInt32LE(68); difat < END && validSec(difat) && !seenDifat.has(difat) && fatSecs.length < fatCount; ) {
    seenDifat.add(difat);
    const o = sec(difat);
    for (let i = 0; i < secSize / 4 - 1; i++) addFat(b.readUInt32LE(o + i * 4));
    difat = b.readUInt32LE(o + secSize - 4);
  }
  const fat: number[] = [];
  for (const s of fatSecs) {
    const o = sec(s);
    for (let i = 0; i < secSize / 4; i++) fat.push(b.readUInt32LE(o + i * 4));
  }
  /** 사슬 — 필요한 칸 수(limit)까지만 따라간다 (고리면 null) */
  const chain = (start: number, table: number[], limit: number) => {
    const out: number[] = [];
    const seen = new Set<number>();
    for (let s = start; s < END && out.length < limit; s = table[s] ?? END) {
      if (seen.has(s)) return null;
      seen.add(s);
      out.push(s);
    }
    return out;
  };
  const readChain = (start: number, limit = totalSecs) => {
    const c = chain(start, fat, Math.min(limit, totalSecs));
    if (!c || c.some((s) => !validSec(s))) return null;
    return Buffer.concat(c.map((s) => b.subarray(sec(s), sec(s) + secSize)));
  };
  const dirBuf = readChain(b.readUInt32LE(48));
  if (!dirBuf) return null;
  const entries: CfbEntry[] = [];
  for (let o = 0; o + 128 <= dirBuf.length; o += 128) {
    const nameLen = dirBuf.readUInt16LE(o + 64);
    entries.push({
      name: dirBuf.subarray(o, o + Math.max(0, Math.min(64, nameLen) - 2)).toString("utf16le"),
      type: dirBuf[o + 66],
      left: dirBuf.readUInt32LE(o + 68),
      right: dirBuf.readUInt32LE(o + 72),
      child: dirBuf.readUInt32LE(o + 76),
      start: dirBuf.readUInt32LE(o + 116),
      size: dirBuf.readUInt32LE(o + 120),
    });
  }
  const root = entries[0];
  if (!root || root.type !== 5) return null;
  const miniStream = readChain(root.start) ?? Buffer.alloc(0);
  const miniFat: number[] = [];
  const mf = readChain(b.readUInt32LE(60));
  if (mf && b.readUInt32LE(64) > 0) for (let i = 0; i + 4 <= mf.length; i += 4) miniFat.push(mf.readUInt32LE(i));
  const cutoff = b.readUInt32LE(56) || 4096;

  const read = (e: CfbEntry): Buffer | null => {
    if (e.size > MAX_INFLATE) return null;
    if (e.size < cutoff) {
      const c = chain(e.start, miniFat, Math.min(Math.ceil(e.size / miniSize), Math.ceil(miniStream.length / miniSize)));
      if (!c) return null;
      return Buffer.concat(c.map((s) => miniStream.subarray(s * miniSize, (s + 1) * miniSize))).subarray(0, e.size);
    }
    return readChain(e.start, Math.ceil(e.size / secSize))?.subarray(0, e.size) ?? null;
  };
  /** 한 저장소 아래 이름들 (빨강-검정 나무를 돈다) */
  const children = (storage: CfbEntry) => {
    const out: CfbEntry[] = [];
    const stack = [storage.child];
    const seen = new Set<number>();
    while (stack.length) {
      const i = stack.pop()!;
      if (i >= entries.length || seen.has(i)) continue;
      seen.add(i);
      out.push(entries[i]);
      stack.push(entries[i].left, entries[i].right);
    }
    return out;
  };
  /** 같은 데이터인지 견줄 열쇠 — 미니 스트림과 일반 섹터는 번호가 같아도 다른 곳 */
  const where = (e: CfbEntry) => `${e.size < cutoff ? "m" : "f"}:${e.start}`;
  return { root, children, read, where };
}

function hwpText(b: Buffer): string | null {
  const cfb = cfbStreams(b);
  if (!cfb) return null;
  const top = cfb.children(cfb.root);
  const header = top.find((e) => e.name === "FileHeader" && e.type === 2);
  const headerBuf = header ? cfb.read(header) : null;
  if (!headerBuf || headerBuf.length < 40 || !headerBuf.subarray(0, 17).toString("latin1").startsWith("HWP Document File")) return null;
  const props = headerBuf.readUInt32LE(36);
  const compressed = (props & 1) !== 0;
  if (props & 2) return null; // 암호
  if (props & 4) return null; // 배포용 문서(글이 암호화됨)
  const body = top.find((e) => e.name === "BodyText" && e.type === 1);
  if (!body) return null;
  // 같은 이름 · 같은 시작 섹터를 가리키는 구역은 한 번만 (꾸민 파일이 같은 데이터를 수백 번 읽게 하지 않게)
  const byName = new Map<string, CfbEntry>();
  const starts = new Set<string>();
  for (const e of cfb.children(body))
    if (e.type === 2 && /^Section\d{1,4}$/.test(e.name) && !byName.has(e.name) && (e.size === 0 || !starts.has(cfb.where(e)))) {
      byName.set(e.name, e);
      if (e.size > 0) starts.add(cfb.where(e));
    }
  const sections = [...byName.values()].sort((x, y) => Number(x.name.slice(7)) - Number(y.name.slice(7))).slice(0, 200);
  const parts: string[] = [];
  let used = 0; // 모든 구역을 합친 (풀린) 바이트 — 압축 여부와 관계없이 MAX_INFLATE 를 넘지 않게
  let chars = 0;
  const charLimit = MAX_TEXT * 2;
  for (const s of sections) {
    const room = MAX_INFLATE - used;
    if (room <= 0 || chars >= charLimit) break;
    let buf = cfb.read(s);
    if (!buf) continue;
    if (compressed) {
      try {
        buf = inflateRawSync(buf, { maxOutputLength: room });
      } catch {
        break; // 한도를 넘거나 망가진 구역 — 거기까지 읽은 글만
      }
    }
    used += buf.length;
    const t = hwpRecordsText(buf, charLimit - chars);
    parts.push(t);
    chars += t.length;
  }
  return parts.join("\n");
}

const HWPTAG_PARA_TEXT = 67;
/** 문단 글 레코드 — 제어 문자: 1글자짜리(0 · 10 · 13 · 24~31), 8글자짜리 인라인(4~9 · 19 · 20) · 확장(1~3 · 11~12 · 14~18 · 21~23) */
function hwpRecordsText(buf: Buffer, limit: number): string {
  const out: string[] = [];
  let got = 0; // 모은 글자 수 — limit 를 넘으면 멈춤
  let p = 0;
  while (p + 4 <= buf.length) {
    const h = buf.readUInt32LE(p);
    p += 4;
    const tag = h & 0x3ff;
    let size = h >>> 20;
    if (size === 0xfff) {
      if (p + 4 > buf.length) break;
      size = buf.readUInt32LE(p);
      p += 4;
    }
    if (p + size > buf.length) break;
    if (tag === HWPTAG_PARA_TEXT) {
      // 제어 문자 사이 구간은 한 번에 풀어 붙인다 (한 글자씩 붙이면 큰 문단에서 메모리가 크게 듦)
      const end = p + size - (size % 2);
      const pieces: string[] = [];
      let seg = p;
      let i = p;
      while (i < end && got < limit) {
        const c = buf.readUInt16LE(i);
        if (c >= 32) {
          i += 2;
          continue;
        }
        if (i > seg) {
          const t = buf.toString("utf16le", seg, i);
          pieces.push(t);
          got += t.length;
        }
        const mark = c === 10 ? "\n" : c === 9 ? "\t" : c === 30 || c === 31 ? " " : ""; // 31·30 = 고정폭 · 묶음 빈칸
        if (mark) {
          pieces.push(mark);
          got++; // 줄바꿈 · 빈칸만 가득한 문단도 한도에 걸리게
        }
        i += c === 0 || c === 10 || c === 13 || c >= 24 ? 2 : 16;
        seg = i;
      }
      if (i > seg && got < limit) {
        const t = buf.toString("utf16le", seg, Math.min(i, end));
        pieces.push(t);
        got += t.length;
      }
      out.push(pieces.join(""));
      got++; // 문단 사이 줄바꿈(join) · 빈 문단도 센다
      if (got >= limit) break;
    }
    p += size;
  }
  return out.join("\n");
}
