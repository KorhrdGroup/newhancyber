"use server";

import { isDbConfigured } from "@/lib/db/client";
import { readResidentState, saveResidentNoOnce } from "@/lib/db/members";
import { getCurrentMember } from "@/lib/memberAuth";
import { birthDateOf, encryptResidentNo, hasResidentKey, maskResidentNo, normalizeResidentNo } from "@/lib/residentNo";

/**
 * 주민등록번호 저장 — 결제하기(번호가 없을 때 결제 전에)와 마이페이지 내 정보 수정에서 부른다 (사용자 결정 12/4).
 * 로그인한 본인 것만, 비어 있을 때 한 번만 저장한다 (고치는 건 관리자 회원 관리).
 * 회원 생년월일과 앞자리가 다르면 저장하지 않는다(잘못 넣은 번호가 학점은행 보고로 가지 않게).
 * 평문은 어디에도 남기지 않는다 — 오류 기록도 오류 이름 · 코드만.
 */

export interface ResidentSaveResult {
  ok: boolean;
  message: string;
  /** 저장했으면 화면용 가린 번호 */
  masked?: string;
  field?: "front" | "back";
  needLogin?: boolean;
  /** 이미 저장돼 있음 — 다른 창에서 저장한 경우라 화면을 새로 그리면 입력 칸이 사라지고 결제가 풀린다 */
  alreadySaved?: boolean;
}

const ALREADY: ResidentSaveResult = {
  ok: false,
  alreadySaved: true,
  message: "이미 저장된 주민등록번호가 있어요. 잘못 들어갔다면 학습지원센터로 문의해 주세요.",
};

function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

export async function saveResidentNo(front: unknown, back: unknown): Promise<ResidentSaveResult> {
  if (typeof front !== "string" || typeof back !== "string") return { ok: false, message: "주민등록번호를 다시 입력해 주세요.", field: "front" };
  const f = front.trim();
  const b = back.trim();
  if (!/^\d{6}$/.test(f)) return { ok: false, message: "주민등록번호 앞 6자리를 숫자로 입력해 주세요.", field: "front" };
  if (!/^\d{7}$/.test(b)) return { ok: false, message: "주민등록번호 뒤 7자리를 숫자로 입력해 주세요.", field: "back" };
  const d13 = normalizeResidentNo(f + b);
  if (!d13) return { ok: false, message: "올바른 주민등록번호가 아니에요. 다시 확인해 주세요.", field: "front" };

  if (!isDbConfigured() || !hasResidentKey()) return { ok: false, message: "지금은 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요." };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인한 뒤 입력할 수 있어요." };
    const state = await readResidentState(member.memberId);
    if (!state) return { ok: false, needLogin: true, message: "로그인한 뒤 입력할 수 있어요." };
    if (state.hasNo) return ALREADY;
    if (state.birthDate && birthDateOf(d13) !== state.birthDate) {
      // 앞 6자리는 생년월일과 같은데 세기만 다르면 뒤 첫 자리(성별 · 세기)를 잘못 넣은 것
      if (d13.slice(0, 6) === state.birthDate.replace(/-/g, "").slice(2)) {
        return { ok: false, field: "back", message: "주민등록번호 뒤 첫 자리를 다시 확인해 주세요. 회원 정보의 생년월일과 맞지 않아요." };
      }
      return {
        ok: false,
        field: "front",
        message: "회원 정보의 생년월일과 주민등록번호 앞자리가 달라요. 번호를 다시 확인하고, 생년월일이 틀렸다면 학습지원센터로 문의해 주세요.",
      };
    }
    const masked = maskResidentNo(d13);
    const result = await saveResidentNoOnce(member.memberId, encryptResidentNo(d13), masked);
    if (result === "exists") return ALREADY;
    if (result === "missing") return { ok: false, needLogin: true, message: "로그인한 뒤 입력할 수 있어요." };
    return { ok: true, masked, message: "주민등록번호를 암호화해 저장했어요." };
  } catch (err) {
    console.error("주민번호 저장 실패", errorSummary(err));
    return { ok: false, message: "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}
