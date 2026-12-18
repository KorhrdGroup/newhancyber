"use server";

import { headers } from "next/headers";
import type { ExceptionType } from "@/components/my-page/myPageDataA";
import { absenceProofs, absenceReasons, EXCEPTION_WEEKS } from "@/components/my-page/myPageDataA";
import { isDbConfigured } from "@/lib/db/client";
import { createException, deleteMyException, deleteMyExceptionFile, listMyExceptionClasses } from "@/lib/db/exceptions";
import {
  CASE_DOCS,
  CASE_TYPES,
  EXCEPTION_FILE_EXTENSIONS,
  EXCEPTION_FILE_MAX,
  EXCEPTION_REASON_MAX,
  exceptionDateRange,
  kindOf,
  ALLOWED_COUNT_MAX,
  ALLOWED_COUNT_MIN,
  PARTNER_ID_MAX,
  type CaseType,
} from "@/lib/exceptionOptions";
import { isValidIp, trustedIp } from "@/lib/ip";
import { getCurrentMember } from "@/lib/memberAuth";
import { cleanFileName, FILE_KINDS } from "@/lib/uploadFile";

/**
 * 각종 예외 신청 저장 — 마이페이지 공인인증서 예외 · 중복 PC 등록 · 공결 및 추가시험 신청서.
 * 화면이 보낸 값은 믿지 않는다: 로그인 회원 · 그 회원이 수강한 학기 · 차수인지 · 고르기 값이 목록 안인지 · 날짜 · 파일(확장자 + 앞머리)을 서버가 다시 본다.
 */
export interface ExceptionApplyResult {
  ok: boolean;
  message: string;
  needLogin?: boolean;
  /** 문제가 있는 칸의 name — 화면이 그 칸으로 옮긴다 */
  field?: string;
}

const NOT_NOW = "지금은 신청을 받을 수 없어요. 잠시 뒤 다시 시도해 주세요.";
const fail = (message: string, field?: string): ExceptionApplyResult => ({ ok: false, message, field });
const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max + 1);

/** 파일 종류 · 이름 정리는 실습 서류와 같이 쓴다 (src/lib/uploadFile.ts) */
const cleanName = (name: string) => cleanFileName(name, "증빙서류");

const isYmd = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

export async function applyException(formData: FormData): Promise<ExceptionApplyResult> {
  const typeRaw = String(formData.get("type") ?? "");
  if (typeRaw !== "cert" && typeRaw !== "duplicate-pc" && typeRaw !== "absence") return fail(NOT_NOW);
  const type = typeRaw as ExceptionType;
  if (!isDbConfigured()) return fail(NOT_NOW);

  let member;
  try {
    member = await getCurrentMember();
  } catch (err) {
    console.error("예외 신청 — 로그인 확인 실패", errorSummary(err));
    return fail(NOT_NOW);
  }
  if (!member) return { ok: false, message: "로그인한 뒤 신청할 수 있어요.", needLogin: true };

  // 신청 종류 (공결 신청서만)
  const kind = kindOf(type, String(formData.get("absence-kind") ?? ""));
  if (!kind) return fail("신청 종류를 골라 주세요.", "absence-kind");

  // 학기 · 과목 — 그 회원이 수강한 차수만
  let myClasses;
  try {
    myClasses = await listMyExceptionClasses(member.memberId);
  } catch (err) {
    console.error("예외 신청 — 수강 과목 읽기 실패", errorSummary(err));
    return fail(NOT_NOW);
  }
  const semesterId = Number(formData.get("semester"));
  const inSemester = myClasses.filter((c) => c.semesterId === semesterId);
  if (!inSemester.length) return fail("학기를 골라 주세요.", "semester");
  const pickedIds = new Set(formData.getAll("course").map((v) => Number(v)));
  const picked = inSemester.filter((c) => pickedIds.has(c.classId));
  if (!picked.length) return fail("신청할 과목을 하나 이상 골라 주세요.", "course");
  if (picked.length !== pickedIds.size) return fail("과목을 다시 골라 주세요.", "course");

  // 사유
  let reason: string;
  if (type === "absence") {
    reason = String(formData.get("absence-reason") ?? "");
    if (!absenceReasons.includes(reason)) return fail("공결 사유를 골라 주세요.", "absence-reason");
  } else {
    // 한 줄 칸 — 줄바꿈을 넣어 가짜 「과목:」 줄을 만들지 못하게 한 줄로 편다
    reason = text(formData, "reason", EXCEPTION_REASON_MAX).replace(/\s*\n\s*/g, " ");
    if (!reason) return fail("예외 사유를 적어 주세요.", "reason");
    if (reason.length > EXCEPTION_REASON_MAX) return fail(`예외 사유는 ${EXCEPTION_REASON_MAX}자 이하로 적어 주세요.`, "reason");
  }

  // 기간 (한국 날짜)
  const startDate = String(formData.get("start") ?? "");
  const endDate = String(formData.get("end") ?? "");
  if (!isYmd(startDate)) return fail("신청 기간 시작일을 골라 주세요.", "start");
  if (!isYmd(endDate)) return fail("신청 기간 종료일을 골라 주세요.", "end");
  if (startDate > endDate) return fail("신청 기간 종료일이 시작일보다 앞이에요.", "end");
  // 엉뚱한 해를 막는다 — 오늘(한국 날짜) 앞뒤 1년 안. 중복 PC 는 이 기간이 승인 뒤 허용 기간이 된다
  const { min: lo, max: hi } = exceptionDateRange();
  if (startDate < lo) return fail("신청 기간은 오늘부터 앞뒤 1년 안에서 골라 주세요.", "start");
  if (endDate > hi) return fail("신청 기간은 오늘부터 앞뒤 1년 안에서 골라 주세요.", "end");

  // 주차 (공결 신청서)
  const weeks =
    type === "absence"
      ? [
          // 숫자로 바꿔 겹친 것을 빼고(「01주차」 · 「1주차」) 1~16 만, 다시 「n주차」로
          ...new Set(
            formData
              .getAll("week")
              .map((w) => Number(/^(\d{1,2})주차$/.exec(String(w))?.[1]))
              .filter((n) => n >= 1 && n <= EXCEPTION_WEEKS),
          ),
        ]
          .sort((a, b) => a - b)
          .map((n) => `${n}주차`)
      : [];
  if (type === "absence" && weeks.length === 0) return fail("신청할 주차를 하나 이상 골라 주세요.", "week");

  // 중복 PC 등록 — 경우 · 함께 쓰는 사람 · 지금 IP
  let caseType: CaseType | null = null;
  let partnerLoginId: string | null = null;
  let allowedCount: number | null = null;
  let requestIp: string | null = null;
  if (type === "duplicate-pc") {
    const c = String(formData.get("case-type") ?? "");
    if (!(CASE_TYPES as readonly string[]).includes(c)) return fail("어떤 경우인지 골라 주세요.", "case-type");
    caseType = c as CaseType;
    const partner = text(formData, "partner", PARTNER_ID_MAX);
    if (partner.length > PARTNER_ID_MAX || (partner && !/^[A-Za-z0-9_.-]+$/.test(partner))) {
      return fail("함께 쓰는 사람의 아이디를 확인해 주세요. (영문 · 숫자)", "partner");
    }
    partnerLoginId = partner || null;
    // 숫자만(「0x3」 · 「1e1」 같은 모양은 받지 않음)
    const raw = String(formData.get("allowed-count") ?? "").trim();
    const n = /^\d{1,2}$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isInteger(n) || n < ALLOWED_COUNT_MIN || n > ALLOWED_COUNT_MAX) {
      return fail(`함께 쓰는 인원을 ${ALLOWED_COUNT_MIN}~${ALLOWED_COUNT_MAX}명 중에서 골라 주세요.`, "allowed-count");
    }
    allowedCount = n;
    // 막힌 IP — 관리자가 승인하면 이 IP 가 풀린다(관리자와 같은 모양)
    const ip = trustedIp(await headers());
    requestIp = ip && isValidIp(ip) ? ip : null;
  }

  // 증빙 서류 (한 개, 선택)
  const fileRaw = formData.get("file");
  let file: { docType: string | null; fileName: string; contentType: string; data: Buffer } | null = null;
  // 파일 칸을 비우면 Next 가 이름 「undefined」 · 크기 0 인 File 을 넘긴다 — 그건 「안 고름」, 이름이 있는 0바이트 파일은 거절
  if (fileRaw instanceof File && fileRaw.size === 0 && fileRaw.name && fileRaw.name !== "undefined") {
    return fail("빈 파일은 올릴 수 없어요. 내용이 있는 파일을 골라 주세요.", "file");
  }
  if (fileRaw instanceof File && fileRaw.size > 0) {
    if (fileRaw.size > EXCEPTION_FILE_MAX) return fail("파일은 4MB 까지 올릴 수 있어요.", "file");
    const fileName = cleanName(fileRaw.name);
    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    const kindInfo = (EXCEPTION_FILE_EXTENSIONS as readonly string[]).includes(ext) ? FILE_KINDS[ext as keyof typeof FILE_KINDS] : undefined;
    if (!kindInfo) return fail("올릴 수 없는 파일 형식이에요.", "file");
    const data = Buffer.from(await fileRaw.arrayBuffer());
    if (!kindInfo.magic(data)) return fail(`「${fileName}」: 파일 내용이 확장자(.${ext})와 맞지 않아요.`, "file");
    let docType: string | null = null;
    if (caseType) docType = CASE_DOCS[caseType];
    else if (type === "absence") {
      const proof = String(formData.get("proof") ?? "");
      docType = absenceProofs.includes(proof) ? proof.slice(0, 20) : "기타";
    } else docType = "기타";
    file = { docType, fileName, contentType: kindInfo.type, data };
  }

  // 관리자 목록은 앞 40자를 보여 줘 사유를 맨 앞에 둔다
  const content = [
    `사유: ${reason}`,
    `학기: ${picked[0].semester}`,
    `과목: ${picked.map((c) => c.label).join(", ")}`,
    weeks.length ? `주차: ${weeks.join(", ")}` : "",
    caseType ? `경우: ${caseType}` : "",
    partnerLoginId ? `함께 쓰는 사람: ${partnerLoginId}` : "",
    allowedCount ? `함께 쓰는 인원: ${allowedCount}명 (나 포함)` : "",
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 2000);

  try {
    await createException({
      memberId: member.memberId,
      kind,
      content,
      startDate,
      endDate,
      caseType,
      partnerLoginId,
      allowedCount,
      requestIp,
      file,
      classIds: type === "absence" ? picked.map((c) => c.classId) : undefined,
      weekNos: weeks.map((w) => Number.parseInt(w, 10)),
    });
  } catch (err) {
    console.error("예외 신청 저장 실패", errorSummary(err));
    return fail(NOT_NOW);
  }
  return { ok: true, message: "신청이 접수되었어요. 담당자가 확인한 뒤 「신청 결과」에서 알려 드릴게요." };
}

/** 신청 지우기 · 첨부 지우기 결과 문장 */
const CHANGE_TEXT = {
  notFound: "신청을 찾을 수 없어요.",
  locked: "담당자가 이미 처리한 신청이라 고치거나 지울 수 없어요. 화면을 새로 고쳐 확인해 주세요.",
} as const;

/** 신청 지우기 (옛 excDel.asp) — 로그인 회원 자기 신청 · 「신청」 상태만 */
export async function deleteException(exceptionId: number): Promise<{ ok: boolean; message: string; needLogin?: boolean }> {
  if (!isDbConfigured() || !Number.isSafeInteger(exceptionId) || exceptionId <= 0 || exceptionId > 2147483647) return { ok: false, message: CHANGE_TEXT.notFound };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await deleteMyException(member.memberId, exceptionId);
    return r === "ok" ? { ok: true, message: "신청을 지웠어요." } : { ok: false, message: CHANGE_TEXT[r] };
  } catch (err) {
    console.error("예외 신청 삭제 실패", errorSummary(err));
    return { ok: false, message: NOT_NOW };
  }
}

/** 첨부 지우기 (옛 excFileDel.asp) */
export async function deleteExceptionFile(fileId: number): Promise<{ ok: boolean; message: string; needLogin?: boolean }> {
  if (!isDbConfigured() || !Number.isSafeInteger(fileId) || fileId <= 0 || fileId > 2147483647) return { ok: false, message: "파일을 찾을 수 없어요." };
  try {
    const member = await getCurrentMember();
    if (!member) return { ok: false, needLogin: true, message: "로그인이 필요해요." };
    const r = await deleteMyExceptionFile(member.memberId, fileId);
    return r === "ok" ? { ok: true, message: "증빙 서류를 지웠어요." } : { ok: false, message: r === "notFound" ? "파일을 찾을 수 없어요." : CHANGE_TEXT[r] };
  } catch (err) {
    console.error("예외 신청 첨부 삭제 실패", errorSummary(err));
    return { ok: false, message: NOT_NOW };
  }
}
