import "server-only";
import { cookies, headers } from "next/headers";
import { isDbConfigured } from "@/lib/db/client";
import { readPcGate } from "@/lib/db/pcRegistrations";
import { isAdminViewing } from "./memberAuth";
import { trustedIp } from "@/lib/ip";
import { DEVICE_COOKIE } from "@/lib/memberDevice";

/**
 * 같은 IP 막기 · 등록 기기 확인 — 강의실 · 학습창 · 시험(화면과 서버 액션)에 들어갈 때 서버에서 부른다.
 * 규칙은 DB 009 · 032 맨 위 주석. ok · unregistered(이 기기가 내 등록 기기가 아님) · same-ip(먼저 쓰던 다른 회원이 있는 IP).
 * 휴대폰 · 태블릿 브라우저는 통신사가 IP 를 여러 사람에게 나눠 주므로 같은 IP 규칙을 건너뛴다(옛 사이트와 같음 — 안내판 9장 11/16 ⑤).
 * DB 를 읽지 못하면 막지 않는다(그 화면 자체가 DB 를 읽다 안내를 보인다).
 */
export type PcGate = "ok" | "unregistered" | "same-ip";

export const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile/i;

export async function checkPcGate(memberId: number): Promise<PcGate> {
  if (!isDbConfigured()) return "ok";
  try {
    if (await isAdminViewing()) return "ok"; // 관리자가 보는 회원 화면 (DB 067) — 관리자 기기라 등록 기기가 아니다
    const [jar, h] = await Promise.all([cookies(), headers()]);
    const device = jar.get(DEVICE_COOKIE)?.value ?? null;
    const ip = trustedIp(h) || null;
    const checkIp = !MOBILE_UA.test(h.get("user-agent") ?? "");
    const gate = await readPcGate(memberId, device, ip, checkIp);
    if (!gate.mine) return "unregistered";
    if (gate.sameIp) return "same-ip";
    return "ok";
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("PC 확인 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return "ok";
  }
}

/** 막혔을 때 보일 안내 */
export const PC_GATE_MESSAGE: Record<Exclude<PcGate, "ok">, string> = {
  unregistered: "지금 쓰는 기기가 등록된 학습 기기가 아니에요. 학습 기기는 3대까지 등록할 수 있어요 — 마이페이지 「학습자 PC 등록」에서 쓰지 않는 기기를 지우고 이 기기를 등록해 주세요.",
  "same-ip": "같은 인터넷(IP)에서 먼저 학습 중인 다른 회원이 있어 학습을 이어 갈 수 없어요. 가족 · 같은 직장 등으로 함께 쓰는 경우 마이페이지 「중복 PC 등록 신청」을 해 주세요. 승인되면 바로 학습할 수 있어요.",
};
