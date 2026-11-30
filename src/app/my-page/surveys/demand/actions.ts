"use server";

import { isDbConfigured } from "@/lib/db/client";
import { submitDemandSurvey } from "@/lib/db/demandSurveys";
import type { SurveyAnswerInput } from "@/lib/db/surveys";
import { getCurrentMember } from "@/lib/memberAuth";

/**
 * 수요 조사 제출 서버 액션 (src/lib/db/demandSurveys.ts). 회원 번호는 로그인 쿠키에서만, 기간 · 한 번 · 문항은 SQL 이 잠근 뒤 다시 본다.
 */
export async function submitDemandSurveyAction(
  surveyId: number,
  answers: SurveyAnswerInput,
): Promise<{ ok: boolean; message: string; needLogin?: boolean }> {
  if (!isDbConfigured()) return { ok: false, message: "지금은 설문에 참여할 수 없어요." };
  const id = Number(surveyId);
  if (!Number.isSafeInteger(id) || id <= 0 || typeof answers !== "object" || answers === null || Array.isArray(answers)) {
    return { ok: false, message: "설문을 찾을 수 없어요." };
  }
  // 모양만 거른다 (문항 · 보기 검사는 submitDemandSurvey)
  const clean: SurveyAnswerInput = {};
  for (const [k, v] of Object.entries(answers).slice(0, 100)) {
    if (!/^\d{1,10}$/.test(k)) continue;
    if (typeof v === "string") clean[k] = v.slice(0, 4000);
    else if (Array.isArray(v)) clean[k] = v.slice(0, 100).map(Number); // 보기 수보다 넉넉히 — 범위 검사는 checkSurveyAnswers
  }
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인한 뒤 참여할 수 있어요." };
    const r = await submitDemandSurvey(member.memberId, id, clean);
    return r.ok ? { ok: true, message: "설문을 제출했어요. 참여해 주셔서 고맙습니다." } : { ok: false, message: r.error };
  } catch (err) {
    const e = err as { name?: string; code?: string; number?: number };
    console.error("[demand-survey] submit failed", [e?.name, e?.code, e?.number].filter(Boolean).join(" "));
    return { ok: false, message: "설문을 저장하지 못했어요. 잠시 뒤 다시 해 주세요." };
  }
}
