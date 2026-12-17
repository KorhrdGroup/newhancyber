"use server";

import { headers } from "next/headers";
import { lookupLockedMinutes, noteLookup } from "@/lib/couponThrottle";
import { isDbConfigured } from "@/lib/db/client";
import { findLoginIds } from "@/lib/db/members";
import { FOUND_ID_MAX, type FindIdResult } from "@/lib/findId";
import { trustedIp } from "@/lib/ip";
import { previewScreens } from "@/lib/previewScreens";

const FAILED = "지금은 찾을 수 없어요. 잠시 뒤 다시 시도해 주세요.";

function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

/**
 * 아이디 찾기 — 옛 idpw_r.asp 처럼 이름과 이메일이 꼭 같은 사용 중인 회원의 아이디를 화면에 보여 준다. 로그인 없이 쓴다.
 * 남의 아이디를 이름 · 이메일을 바꿔 가며 찾아보지 못하게, 조회마다(찾았든 못 찾았든) 세어 같은 접속 주소에서 10분 안에 같은 이메일 5번째 · 모두 20번째부터 10분 막는다.
 * 세는 것은 DB 조회 전에 — 한꺼번에 보낸 요청도 잠금 뒤에는 조회하지 못한다. 세기에 실패하면 조회하지 않는다.
 */
export async function findMyLoginId(formData: FormData): Promise<FindIdResult> {
  // 전각 영문 · 겹친 공백은 보통 글자로 맞춰 견준다. 가입은 앞뒤 공백만 떼고 저장하므로 넣은 그대로도 함께 견준다
  const rawName = String(formData.get("findIdName") ?? "").slice(0, 200).trim();
  const name = rawName.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!name) return { ok: false, field: "findIdName", message: "이름을 입력해 주세요." };
  if (name.length > 50) return { ok: false, field: "findIdName", message: "이름은 50자 이하로 입력해 주세요." };
  const email = String(formData.get("findIdEmail") ?? "").trim();
  if (email.length > 100 || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(email)) {
    return { ok: false, field: "findIdEmail", message: "이메일 주소를 확인해 주세요. 예) example@naver.com" };
  }
  if (!isDbConfigured()) {
    return previewScreens() ? { ok: true, ids: [{ loginId: "sample01", joinedAt: "2024.03.15" }], isSample: true } : { ok: false, message: FAILED };
  }

  try {
    const ip = trustedIp(await headers());
    const lockedMessage = (m: number) => ({ ok: false, message: `조회가 많아 잠시 막혔어요. ${m}분 뒤 다시 시도해 주세요.` });
    // 이미 잠겼으면 세지 않고 돌려보낸다 (잠금이 끝없이 늘지 않게)
    const before = await lookupLockedMinutes("id", ip, email);
    if (before > 0) return lockedMessage(before);
    await noteLookup("id", ip, email);
    const after = await lookupLockedMinutes("id", ip, email);
    if (after > 0) return lockedMessage(after);
    const ids = await findLoginIds(name, email, rawName);
    if (ids.length === 0) return { ok: false, message: "이 이름과 이메일로 등록된 아이디를 찾지 못했어요. 이메일을 바꿨거나 기억나지 않으면 아래 학습지원센터로 전화해 주세요." };
    return { ok: true, ids: ids.slice(0, FOUND_ID_MAX), more: ids.length > FOUND_ID_MAX };
  } catch (err) {
    console.error("아이디 찾기 실패", errorSummary(err));
    return { ok: false, message: FAILED };
  }
}
