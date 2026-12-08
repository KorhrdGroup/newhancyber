import "server-only";
import { createCipheriv, randomBytes } from "node:crypto";

/**
 * 주민등록번호 — 학점은행 학습자 등록 · 학점인정 신청 보고에 쓴다 (DB 020, 관리자 요청 11/18 · 사용자 결정 12/4).
 * 관리자 newhancyber-lms/src/lib/residentNo.ts 와 같은 방식: 앱이 AES-256-GCM 으로 13자리 전체를 암호화하고,
 * 키는 환경 변수 RESIDENT_NO_KEY(base64 32바이트, 관리자와 같은 값)에만 둔다.
 * 저장 모양: iv(12바이트) + tag(16바이트) + 암호문 — 관리자 보고 파일이 같은 키로 푼다.
 * 홈페이지는 저장만 하고 풀지 않는다(풀기 함수를 두지 않음). 평문은 DB · 로그 · 오류 어디에도 남기지 않는다.
 */

function residentKey(): Buffer | null {
  const b64 = process.env.RESIDENT_NO_KEY;
  if (!b64) return null;
  const key = Buffer.from(b64, "base64");
  return key.length === 32 ? key : null;
}

/** 키가 있는지 */
export const hasResidentKey = () => residentKey() !== null;

/**
 * 주민번호 받기 상태 — on: 키가 있어 받는다 · off: 키 없는 개발 · 미리보기 서버라 건너뜀 ·
 * broken: 운영(Vercel production)인데 키가 없거나 모양이 틀림 → 받을 수 없으니 결제를 막는다(조용히 꺼지지 않게).
 */
export function residentMode(): "on" | "off" | "broken" {
  if (residentKey()) return "on";
  return process.env.VERCEL_ENV === "production" ? "broken" : "off";
}

/**
 * 입력값을 13자리 숫자로 — 하이픈 · 공백은 지운다. 앞 6자리가 실제 날짜이고 7번째가 1~8 일 때만 (관리자와 같은 검사).
 * (2020년 10월 뒤 발급 번호는 검증 숫자가 없어 마지막 자리 검사는 하지 않는다)
 */
export function normalizeResidentNo(value: string): string | null {
  const d = value.replace(/[\s-]/g, "");
  if (!/^\d{13}$/.test(d)) return null;
  const g = Number(d[6]);
  if (g < 1 || g > 8) return null;
  const century = g === 1 || g === 2 || g === 5 || g === 6 ? 1900 : 2000;
  const y = century + Number(d.slice(0, 2));
  const m = Number(d.slice(2, 4));
  const day = Number(d.slice(4, 6));
  const dt = new Date(Date.UTC(y, m - 1, day));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== day) return null;
  return d;
}

/** 주민번호의 생년월일 (YYYY-MM-DD) — 회원 생년월일과 맞는지 볼 때 */
export function birthDateOf(d13: string): string {
  const g = Number(d13[6]);
  const century = g === 1 || g === 2 || g === 5 || g === 6 ? 1900 : 2000;
  return `${century + Number(d13.slice(0, 2))}-${d13.slice(2, 4)}-${d13.slice(4, 6)}`;
}

/** 화면용 「900101-1******」 (관리자와 같은 모양 — resident_no_masked) */
export const maskResidentNo = (d13: string) => `${d13.slice(0, 6)}-${d13[6]}******`;

export function encryptResidentNo(d13: string): Buffer {
  const key = residentKey();
  if (!key) throw new Error("RESIDENT_NO_KEY 가 없습니다.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(d13, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]);
}
