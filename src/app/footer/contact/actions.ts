"use server";

import { headers } from "next/headers";
import { APPLY_WINDOW_MINUTES } from "@/lib/db/applyGuard";
import { isDbConfigured } from "@/lib/db/client";
import { createConsultation } from "@/lib/db/consultations";
import { isValidIp, trustedIp } from "@/lib/ip";
import { getCurrentMember } from "@/lib/memberAuth";
import { formatMobile } from "@/lib/phone";

/**
 * 푸터 「고객센터 › 불편사항 접수」 → dbo.consultations (source 불편사항 — DB 030, 사용자 결정 12/8).
 * 관리자 「상담 관리 › 간편 상담 관리」에서 본다. 내용은 칸이 없어 메모에 「불편사항:」 다음 줄부터 넣는다.
 * 같은 번호 10분 · 같은 IP 10분 3건 한도와 숨은 칸 거르기는 간편 상담과 같다.
 */
export interface ComplaintResult {
  ok: boolean;
  message: string;
  /** 문제가 있는 칸의 name — 화면이 그 칸으로 커서를 옮긴다 */
  field?: string;
}

/** 내용 글자 수 한도 — 화면 ContactForm 의 maxLength(2000)와 같게 */
const COMPLAINT_MAX = 2000;

const DONE = "불편사항이 접수되었어요. 확인한 뒤 남겨 주신 연락처로 연락드릴게요.";
const NOT_NOW = "지금은 불편사항을 접수할 수 없어요. 잠시 뒤 다시 시도하거나 고객센터로 전화해 주세요.";

const fail = (message: string, field?: string): ComplaintResult => ({ ok: false, message, field });

function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

export async function submitComplaint(formData: FormData): Promise<ComplaintResult> {
  // 사람 눈에 안 보이는 칸이 채워져 오면 자동 등록 프로그램 — 저장하지 않고 성공처럼 답한다
  if (String(formData.get("cf-extra") ?? "") !== "") {
    console.warn("불편사항 — 숨은 칸이 채워진 접수를 받지 않음");
    return { ok: true, message: DONE };
  }

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return fail("이름을 입력해 주세요.", "name");
  if (name.length > 50) return fail("이름은 50자 이하로 입력해 주세요.", "name");

  const raw = String(formData.get("contact") ?? "").trim();
  if (!raw) return fail("연락처를 입력해 주세요.", "contact");
  const phone = formatMobile(raw.slice(0, 30));
  if (!phone) return fail("휴대폰 번호를 확인해 주세요. 예) 01012345678", "contact");

  const content = String(formData.get("content") ?? "").replace(/\r\n?/g, "\n").trim();
  if (!content) return fail("내용을 입력해 주세요.", "content");
  if (content.length > COMPLAINT_MAX) return fail(`내용은 ${COMPLAINT_MAX.toLocaleString()}자 이하로 입력해 주세요.`, "content");

  if (formData.get("consent") !== "on") return fail("개인정보 활용에 동의해 주세요.", "consent");

  if (!isDbConfigured()) return fail(NOT_NOW);

  // 로그인한 회원이면 이어 둔다(관리자 화면에 회원이 보인다). 못 읽어도 비회원 접수로 받는다.
  let memberId: number | null = null;
  try {
    memberId = (await getCurrentMember())?.memberId ?? null;
  } catch (err) {
    console.error("불편사항 — 로그인 상태 확인 실패", errorSummary(err));
  }

  try {
    const ip = trustedIp(await headers());
    const requestIp = ip && isValidIp(ip) ? ip : null;
    const result = await createConsultation({
      source: "불편사항",
      category: "기타",
      courseInterest: null,
      name,
      phone,
      memberId,
      // 관리자 화면은 「──── 관리자 메모 ────」 줄로 접수 내용과 관리자 메모를 나눈다 — 학습자 글의 가로줄 글자(─)를 「-」로 바꿔 그 줄을 흉내 내지 못하게 한다(겹쳐 넣어도 다시 생기지 않음)
      memo: `불편사항:\n${content.replace(/─/g, "-")}`,
      requestIp,
    });
    if (result === "phone") return fail(`이 번호로 방금 들어온 상담 · 불편사항 접수가 있어요. ${APPLY_WINDOW_MINUTES}분 뒤에 다시 접수해 주세요.`);
    if (result === "ip") return fail(`같은 곳에서 짧은 시간에 접수가 많이 들어왔어요. ${APPLY_WINDOW_MINUTES}분쯤 뒤에 다시 접수해 주세요.`);
  } catch (err) {
    console.error("불편사항 저장 실패", errorSummary(err));
    return fail(NOT_NOW);
  }
  return { ok: true, message: DONE };
}
