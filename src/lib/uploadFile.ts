import "server-only";

/**
 * 올린 파일 검사 — 각종 예외 신청 증빙 · 실습 서류가 같이 쓴다.
 * 확장자와 파일 앞머리(매직 바이트)가 맞는 것만 받고, 저장할 종류(content_type)는 서버가 정한다
 * (관리자 · 교강사 내려받기가 이 값을 쓴다 — 안내판 9장 11/16 「첨부 content_type 은 표준 값」).
 */
const OLE = (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
const ZIP = (b: Buffer) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
/** HEIC · HEIF (휴대폰 사진) — 4~8바이트 「ftyp」 + 상표(heic · heix · hevc · hevx · heim · heis · mif1 · msf1) */
const HEIF_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);
const HEIF = (b: Buffer) => b.length >= 12 && b.subarray(4, 8).toString("latin1") === "ftyp" && HEIF_BRANDS.has(b.subarray(8, 12).toString("latin1"));

export const FILE_KINDS = {
  pdf: { type: "application/pdf", magic: (b: Buffer) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  jpg: { type: "image/jpeg", magic: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  jpeg: { type: "image/jpeg", magic: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { type: "image/png", magic: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  gif: { type: "image/gif", magic: (b: Buffer) => b.subarray(0, 4).toString("latin1") === "GIF8" },
  heic: { type: "image/heic", magic: HEIF },
  heif: { type: "image/heif", magic: HEIF },
  hwp: { type: "application/x-hwp", magic: OLE },
  hwpx: { type: "application/vnd.hancom.hwpx", magic: ZIP },
  doc: { type: "application/msword", magic: OLE },
  docx: { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", magic: ZIP },
  xls: { type: "application/vnd.ms-excel", magic: OLE },
  xlsx: { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", magic: ZIP },
  // 실습일지 묶음 (옛 사이트처럼) — 받는 곳이 allowed 에 zip 을 넣을 때만
  zip: { type: "application/zip", magic: ZIP },
  // 과제 파일 (옛 사이트 extTxtChk: hwp · doc · docx · txt) — 텍스트는 앞머리가 없다 — 0 바이트가 없고 OLE · zip 이 아니면 글로 본다. 메모장 「유니코드」(UTF-16, BOM FF FE / FE FF)도 받음
  txt: {
    type: "text/plain",
    magic: (b: Buffer) => (b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff) || (!OLE(b) && !ZIP(b) && !b.subarray(0, 8192).includes(0)),
  },
} as const;
export type FileExt = keyof typeof FILE_KINDS;

/** 파일 이름 — 경로 · 제어 문자를 빼고 200자 안 (확장자는 남긴다) */
export const cleanFileName = (name: string, fallback: string) => {
  let n = (name.split(/[\\/]/).pop() ?? "").replace(/[\u0000-\u001f\u007f"<>|*?:]/g, "").trim();
  if (n.length > 200) n = n.slice(-200).replace(/^[\udc00-\udfff]/, ""); // 200자에서 자를 때 이모지 반쪽이 남지 않게 (반쪽이면 내려받기 헤더가 깨짐)
  return n || fallback;
};

export type CheckedFile = { fileName: string; contentType: string; data: Buffer };

/**
 * 받은 파일을 검사한다 — 통과하면 저장할 값, 아니면 학습자에게 보일 문장.
 * allowed: 받을 확장자, max: 바이트 한도 (Vercel 서버 액션 한도 4.5MB 안)
 */
export async function checkUpload(
  file: File,
  opts: { allowed: readonly FileExt[]; max: number; fallbackName: string },
): Promise<{ ok: true; file: CheckedFile } | { ok: false; message: string }> {
  if (file.size === 0) return { ok: false, message: "빈 파일은 올릴 수 없어요." };
  if (file.size > opts.max) return { ok: false, message: `파일은 ${Math.floor(opts.max / 1024 / 1024)}MB 까지 올릴 수 있어요.` };
  const fileName = cleanFileName(file.name, opts.fallbackName);
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!(opts.allowed as readonly string[]).includes(ext)) return { ok: false, message: "올릴 수 없는 파일 형식이에요." };
  const kind = FILE_KINDS[ext as FileExt];
  const data = Buffer.from(await file.arrayBuffer());
  if (!kind.magic(data)) return { ok: false, message: `「${fileName}」: 파일 내용이 확장자(.${ext})와 맞지 않아요.` };
  return { ok: true, file: { fileName, contentType: kind.type, data } };
}

/** 내려받기 응답 머리 — 늘 내려받게(열어 보지 않게) 해서 올린 파일 안의 스크립트가 이 사이트에서 돌지 않게 */
export function attachmentHeaders(fileName: string, length: number): HeadersInit {
  const asciiName = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "file";
  const utf8Name = encodeURIComponent(fileName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return {
    "Content-Type": "application/octet-stream",
    "Content-Length": String(length),
    "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${utf8Name}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  };
}
