"use server";

import { headers } from "next/headers";
import { lookupLockedMinutes, noteLookup } from "@/lib/couponThrottle";
import { isDbConfigured } from "@/lib/db/client";
import { findStudyPlans, STUDY_PLAN_LOOKUP_MAX, type StudyPlanResultRow } from "@/lib/db/studyPlans";
import { trustedIp } from "@/lib/ip";
import { formatMobile } from "@/lib/phone";

export interface PlanLookupResult {
  ok: boolean;
  /** 안내 문구 (찾은 신청이 없을 때 · 막혔을 때) */
  message?: string;
  /** 고칠 칸 이름 */
  field?: "lookupName" | "lookupPhone";
  rows?: StudyPlanResultRow[];
  /** 최근 1년 신청이 보여 준 것보다 더 있음 */
  more?: boolean;
}

const FAILED = "지금은 조회할 수 없어요. 잠시 뒤 다시 시도해 주세요.";

function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

/**
 * 무료 학습설계 신청 결과 확인 — 이름과 휴대폰 번호가 꼭 같은 신청(최근 1년)을 보여 준다. 로그인 없이 쓴다.
 * 남의 신청을 이름 · 번호를 바꿔 가며 찾아보지 못하게, 조회마다(찾았든 못 찾았든) 접속 주소별로 세어 10분 안 5번째부터 10분 막는다.
 * 세는 것은 DB 조회 전에 — 한꺼번에 보낸 요청도 잠금 뒤에는 조회하지 못한다. 세기에 실패하면 조회하지 않는다.
 */
export async function lookupStudyPlans(formData: FormData): Promise<PlanLookupResult> {
  const name = String(formData.get("lookupName") ?? "").trim();
  if (!name) return { ok: false, field: "lookupName", message: "이름을 입력해 주세요." };
  if (name.length > 50) return { ok: false, field: "lookupName", message: "이름은 50자 이하로 입력해 주세요." };
  const phone = formatMobile(String(formData.get("lookupPhone") ?? "").slice(0, 30));
  if (!phone) return { ok: false, field: "lookupPhone", message: "휴대폰 번호를 확인해 주세요. 예) 010-1234-5678" };
  if (!isDbConfigured()) return { ok: false, message: FAILED };

  try {
    const ip = trustedIp(await headers());
    const lockedMessage = (m: number) => ({ ok: false, message: `조회를 너무 여러 번 했어요. ${m}분 뒤 다시 시도해 주세요.` });
    // 이미 잠겼으면 세지 않고 돌려보낸다 (잠금이 끝없이 늘지 않게)
    const before = await lookupLockedMinutes("plan", ip);
    if (before > 0) return lockedMessage(before);
    await noteLookup("plan", ip);
    const after = await lookupLockedMinutes("plan", ip);
    if (after > 0) return lockedMessage(after);
    const rows = await findStudyPlans(name, phone);
    if (rows.length === 0) {
      return { ok: false, message: "이 이름과 휴대폰 번호로 접수된 신청이 없어요. 신청할 때 쓴 이름과 번호를 확인해 주세요. (최근 1년 신청만 볼 수 있어요)" };
    }
    return { ok: true, rows: rows.slice(0, STUDY_PLAN_LOOKUP_MAX), more: rows.length > STUDY_PLAN_LOOKUP_MAX };
  } catch (err) {
    console.error("학습설계 신청 결과 조회 실패", errorSummary(err));
    return { ok: false, message: FAILED };
  }
}
