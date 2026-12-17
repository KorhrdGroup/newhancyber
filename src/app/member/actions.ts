"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isDbConfigured } from "@/lib/db/client";
import {
  createMember,
  findMemberForLogin,
  isDuplicateKey,
  isLoginIdTaken,
  recordMemberLogin,
  startMemberSession,
  getMemberStatus,
  upgradeMemberPasswordHash,
} from "@/lib/db/members";
import { checkSignupCouponCode } from "@/lib/db/coupons";
import { touchMemberPc } from "@/lib/db/pcRegistrations";
import { COUPON_CODE_PATTERN, normalizeCouponCode } from "@/lib/coupons";
import { couponLockedMinutes, lookupLockedMinutes, noteCouponFailure, noteLookup } from "@/lib/couponThrottle";
import { clearFailures, lockedMinutes, recordFailure } from "@/lib/loginThrottle";
import { createMemberSession } from "@/lib/memberAuth";
import { trustedIp } from "@/lib/ip";
import { safeSamePath } from "@/lib/safePath";
import { ensureDeviceId } from "@/lib/memberDevice";
import { hashPassword, needsRehash, passwordVersion, verifyPassword } from "@/lib/password";
import { readMemberExtra } from "@/lib/memberExtra";
import {
  EDUCATION_LEVELS,
  INTEREST_AREAS,
  JOIN_PATHS,
  LOGIN_ID_PATTERN,
  LOGIN_ID_RULE,
  isAtLeastAge,
  MIN_SIGNUP_AGE,
  PHONE_PREFIXES,
  parseBirthDate,
  passwordProblem,
  type SignupDone,
} from "@/lib/signupOptions";

const NOT_READY = "지금은 회원 서비스를 준비 중이에요. 잠시 뒤 다시 시도해 주세요.";
const SERVER_PROBLEM = "지금은 처리할 수 없어요. 잠시 뒤 다시 시도해 주세요.";
// 아이디가 없는지, 비밀번호가 틀렸는지, 사용 중지 계정인지 구분하지 않는다 (계정이 있는지 알려 주지 않기 위해).
const LOGIN_FAILED = "아이디 또는 비밀번호가 맞지 않아요.";

const text = (formData: FormData, key: string, max: number) => String(formData.get(key) ?? "").trim().slice(0, max);
const checked = (formData: FormData, key: string) => formData.get(key) === "on" || formData.get(key) === "1";

/**
 * 접속한 사람의 주소 — Vercel 이 x-forwarded-for 를 덮어써 준다.
 * cf-connecting-ip 는 Cloudflare 뒤에 있을 때만 믿을 수 있어서(지금은 아니다 — 아무나 붙여 보낼 수 있다) 읽지 않는다.
 * 직접 노출된 서버에서는 x-forwarded-for 도 꾸밀 수 있어서, 잠금은 아이디만 기준으로 한 제한(loginThrottle)을 함께 둔다.
 */
async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

/** 오류를 기록할 때 SQL 오류 문구(입력값이 들어갈 수 있다)는 빼고 번호만 남긴다 */
function errorSummary(err: unknown): string {
  const e = err as { name?: string; code?: string; number?: number };
  return [e?.name, e?.code, e?.number].filter((v) => v !== undefined && v !== "").join(" ") || "알 수 없는 오류";
}

async function noteFailure(ip: string, id: string): Promise<void> {
  try {
    await recordFailure(ip, id);
  } catch (err) {
    console.error("로그인 실패 기록 실패", errorSummary(err));
  }
}

/**
 * 로그인 뒤 돌아갈 곳 — 이 사이트 안의 주소만 받는다 (다른 사이트로 보내는 데 쓰이지 않게).
 * 브라우저는 주소 속 탭 · 줄바꿈을 지우고 읽으므로("/\t/evil.com" → "//evil.com") 공백 · 역슬래시가 있으면 버린다.
 */
const safeNext = (value: FormDataEntryValue | null): string => safeSamePath(value);

// ── 로그인 · 로그아웃 ─────────────────────────────────────

export interface LoginState {
  error?: string;
  /** 오류가 나도 입력한 아이디를 다시 채워 주기 위해 돌려준다 */
  id?: string;
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const id = text(formData, "userId", 50);
  const password = String(formData.get("userPassword") ?? "");
  if (!id) return { error: "아이디를 입력해 주세요." };
  if (!password) return { error: "비밀번호를 입력해 주세요.", id };
  if (!isDbConfigured()) return { error: NOT_READY, id };
  // 쿠폰번호 · 공개 조회 잠금 칸(~coupon|… · ~coupon-m|… · ~coupon-lookup-…)을 로그인 실패로 일부러 채우지 못하게, 그 모양 아이디는 기록 없이 돌려보낸다(회원 아이디는 이렇게 시작할 수 없다)
  // DB 는 「～」 같은 닮은 글자 · 드문 한자를 같은 것(없는 글자)으로 보므로, 등록할 수 있는 글자(영문 · 숫자 · _ . -)로 시작하지 않는 아이디를 모두 거절한다
  if (!/^[A-Za-z0-9_.-]/.test(id)) return { error: LOGIN_FAILED, id };

  const ip = await clientIp();
  let locked;
  try {
    locked = await lockedMinutes(ip, id);
  } catch (err) {
    console.error("로그인 잠금 확인 실패", errorSummary(err));
    return { error: SERVER_PROBLEM, id };
  }
  if (locked > 0) return { error: `비밀번호를 여러 번 틀려 잠시 막혔어요. ${locked}분 뒤 다시 시도해 주세요.`, id };

  if (password.length > 200) {
    await noteFailure(ip, id);
    return { error: LOGIN_FAILED, id };
  }

  let member;
  try {
    member = await findMemberForLogin(id);
  } catch (err) {
    console.error("회원 로그인 조회 실패", errorSummary(err));
    return { error: SERVER_PROBLEM, id };
  }
  const passwordOk = await verifyPassword(password, member?.passwordHash);
  if (!member || !member.isActive || !passwordOk) {
    await noteFailure(ip, id);
    return { error: LOGIN_FAILED, id };
  }
  try {
    await clearFailures(ip, id);
  } catch (err) {
    console.error("로그인 실패 기록 지우기 실패", errorSummary(err));
  }

  // 옛 사이트에서 옮겨 온 SHA-256 비밀번호면 지금 새 방식(scrypt)으로 바꿔 저장한다.
  // 저장에 실패하면 로그인은 그대로 진행하고(다음 로그인 때 다시 바꾼다), 그사이 저장값이 바뀌었으면 다시 확인한다.
  let hashForSession = member.passwordHash;
  if (member.passwordHash && needsRehash(member.passwordHash)) {
    try {
      const upgraded = await hashPassword(password);
      if (await upgradeMemberPasswordHash(member.memberId, member.passwordHash, upgraded)) {
        hashForSession = upgraded;
      } else {
        // 그사이 다른 로그인(다른 탭 · 기기)이 먼저 바꿨거나 관리자가 비밀번호를 바꿨다.
        // 지금 저장값으로 다시 확인해서 맞으면 그 값으로 세션을 만들고(바로 튕기지 않게), 틀리면 로그인 실패로 돌린다.
        let current: string | null;
        try {
          current = (await getMemberStatus(member.memberId))?.passwordHash ?? null;
        } catch {
          // 다시 읽지 못하면 옛 지문으로 세션을 만들게 되어 바로 튕긴다 — 차라리 잠시 뒤 다시 하게 한다
          return { error: SERVER_PROBLEM, id };
        }
        if (!(await verifyPassword(password, current))) {
          await noteFailure(ip, id);
          return { error: LOGIN_FAILED, id };
        }
        hashForSession = current;
      }
    } catch (err) {
      console.error("회원 비밀번호 새 방식 저장 실패", errorSummary(err));
    }
  }

  // 지금 로그인한 곳 하나만 남긴다 (DB 065 — 옛 login_run.asp 의 session_id) — 앞서 로그인한 다른 컴퓨터는 다음 화면에서 끊긴다
  const sessionKey = crypto.randomUUID();
  try {
    await startMemberSession(member.memberId, sessionKey);
    await createMemberSession({
      memberId: member.memberId,
      loginId: member.loginId,
      name: member.name,
      passwordVersion: passwordVersion(hashForSession),
      sessionKey,
    });
  } catch (err) {
    // 대개 SESSION_SECRET 설정 문제 — 서버 로그에 원인이 남는다.
    console.error("회원 세션 만들기 실패", errorSummary(err));
    return { error: SERVER_PROBLEM, id };
  }
  const userAgent = (await headers()).get("user-agent") ?? "";
  try {
    await recordMemberLogin(member.memberId, ip, userAgent);
  } catch (err) {
    // 마지막 로그인 시각·접속 기록에 실패해도 로그인은 막지 않는다.
    console.error("회원 접속 기록 실패", errorSummary(err));
  }
  const next = safeNext(formData.get("next"));
  let pcFull = false;
  try {
    // 이 기기를 PC 등록에 남긴다 — 처음 보는 기기는 3대까지 등록, 등록한 기기는 마지막 접속 IP · 시각을 새로 적는다.
    // IP 는 같은 IP 판정 · 관리자 허용 목록과 같은 모양(normalizeIp)으로. 관리자 「PC등록 관리」가 본다. 실패해도 로그인은 막지 않는다.
    pcFull = (await touchMemberPc(member.memberId, await ensureDeviceId(), trustedIp(await headers()) || null, userAgent)) === "full";
  } catch (err) {
    console.error("PC 등록 실패", errorSummary(err));
  }
  // 기기가 이미 다 차서 이 기기를 등록하지 못했으면 「학습자 PC 등록」에서 알려 준다(가려던 곳으로 가는 링크도 함께)
  redirect(pcFull ? `/my-page/pc?full=1&next=${encodeURIComponent(next)}` : next);
}

// 머리말이 로그인 상태를 묻는 곳은 src/app/member/session/route.ts (쿠키를 새로 구워도 화면을 다시 그리지 않게)
// 로그아웃은 서버 액션이 아니라 src/app/member/logout/route.ts (화면을 다시 그리지 않게)

// ── 회원가입 ────────────────────────────────────────────

export interface IdCheckResult {
  ok: boolean;
  message: string;
}

/** 「중복확인」 버튼 */
export async function checkLoginId(rawId: string): Promise<IdCheckResult> {
  const id = String(rawId ?? "").trim();
  if (!LOGIN_ID_PATTERN.test(id)) return { ok: false, message: LOGIN_ID_RULE };
  if (!isDbConfigured()) return { ok: false, message: NOT_READY };
  try {
    return (await isLoginIdTaken(id))
      ? { ok: false, message: "이미 쓰고 있는 아이디예요. 다른 아이디를 입력해 주세요." }
      : { ok: true, message: "쓸 수 있는 아이디예요." };
  } catch (err) {
    console.error("아이디 중복 확인 실패", errorSummary(err));
    return { ok: false, message: SERVER_PROBLEM };
  }
}

export interface CouponCheckResult {
  ok: boolean;
  message: string;
}

/**
 * 회원가입 「쿠폰 확인」 — 로그인 없이 번호만 확인한다(발급은 가입할 때). 틀린 번호여도 가입은 할 수 있다.
 * 안내판 9장 11/18 「회원가입 쿠폰번호」 ② — 주문 쿠폰 · 사용 중 · 기간 쿠폰이면 오늘이 기간 안.
 */
export async function checkSignupCoupon(raw: string): Promise<CouponCheckResult> {
  const code = normalizeCouponCode(raw);
  if (!code) return { ok: false, message: "쿠폰번호를 입력해 주세요." };
  if (!COUPON_CODE_PATTERN.test(code)) return { ok: false, message: "쿠폰번호는 영문 · 숫자 · - 로만 입력해 주세요." };
  if (!isDbConfigured()) return { ok: false, message: NOT_READY };
  try {
    const ip = trustedIp(await headers());
    const locked = await couponLockedMinutes(ip);
    if (locked > 0) return { ok: false, message: `쿠폰 확인을 너무 여러 번 했어요. ${locked}분 뒤 다시 시도해 주세요.` };
    const r = await checkSignupCouponCode(code);
    if (r.ok) return { ok: true, message: `「${r.name}」 · ${r.discount} — 가입하면 받아요 (${r.expiresOn}까지).` };
    try {
      await noteCouponFailure(ip);
    } catch (err) {
      console.error("가입 쿠폰 실패 기록 실패", errorSummary(err));
    }
    return {
      ok: false,
      message:
        r.reason === "notStarted"
          ? "아직 쓸 수 없는 쿠폰번호예요. 번호 없이도 가입할 수 있어요."
          : r.reason === "expired"
            ? "기간이 지난 쿠폰번호예요. 번호 없이도 가입할 수 있어요."
            : "없는 쿠폰번호예요. 번호 없이도 가입할 수 있어요.",
    };
  } catch (err) {
    console.error("가입 쿠폰 확인 실패", errorSummary(err));
    return { ok: false, message: SERVER_PROBLEM };
  }
}

export interface SignupState {
  error?: string;
  /** 문제가 있는 칸의 id — 화면이 그 칸으로 커서를 옮긴다 */
  field?: string;
  done?: SignupDone;
}

const fail = (error: string, field?: string): SignupState => ({ error, field });

export async function signup(_prev: SignupState, formData: FormData): Promise<SignupState> {
  // 1단계 약관 — 필수 3개 동의가 없으면 받지 않는다
  if (formData.get("consentRequired") !== "1") return fail("약관 동의가 필요해요. 처음 단계부터 다시 진행해 주세요.");

  const name = text(formData, "userName", 60);
  if (!name) return fail("이름을 입력해 주세요.", "userName");
  if (name.length > 50) return fail("이름은 50자 이하로 입력해 주세요.", "userName");

  const birthDate = parseBirthDate(text(formData, "birthDate", 20));
  if (!birthDate) return fail("생년월일을 8자리 숫자로 확인해 주세요. 예) 19900101", "birthDate");
  if (!isAtLeastAge(birthDate, MIN_SIGNUP_AGE)) {
    return fail(`만 ${MIN_SIGNUP_AGE}세 이상만 회원가입할 수 있어요.`, "birthDate");
  }

  const loginId = text(formData, "userId", 50);
  if (!LOGIN_ID_PATTERN.test(loginId)) return fail(LOGIN_ID_RULE, "userId");

  const password = String(formData.get("userPassword") ?? "");
  const pwProblem = passwordProblem(password);
  if (pwProblem) return fail(pwProblem, "userPassword");
  if (password !== String(formData.get("userPasswordConfirm") ?? "")) {
    return fail("비밀번호 확인이 비밀번호와 달라요.", "userPasswordConfirm");
  }

  const prefix = text(formData, "phonePrefix", 3);
  const middle = text(formData, "phoneMiddle", 4);
  const last = text(formData, "phoneLast", 4);
  if (!(PHONE_PREFIXES as readonly string[]).includes(prefix) || !/^\d{3,4}$/.test(middle)) {
    return fail("핸드폰 번호를 확인해 주세요.", "phoneMiddle");
  }
  if (!/^\d{4}$/.test(last)) return fail("핸드폰 번호를 확인해 주세요.", "phoneLast");
  const phone = `${prefix}-${middle}-${last}`;

  const postalCode = text(formData, "postalCode", 10);
  const address = text(formData, "userAddress", 200);
  const addressDetail = text(formData, "userAddressDetail", 200);
  if (!/^\d{5}$/.test(postalCode) || !address) return fail("「주소 찾기」로 주소를 골라 주세요.", "postalCode");
  if (!addressDetail) return fail("상세주소를 입력해 주세요.", "userAddressDetail");

  const emailLocal = text(formData, "userEmail", 64);
  const emailDomain = text(formData, "emailDomain", 100) || text(formData, "emailDomainInput", 100);
  const email = `${emailLocal}@${emailDomain}`;
  if (!/^[A-Za-z0-9._%+-]+$/.test(emailLocal)) return fail("이메일 주소를 확인해 주세요.", "userEmail");
  if (!/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(emailDomain)) return fail("이메일 주소를 확인해 주세요.", "emailDomainInput");
  if (email.length > 100) return fail("이메일 주소가 너무 길어요.", "userEmail");

  const education = EDUCATION_LEVELS.find((e) => e.value === formData.get("educationLevel"));
  if (!education) return fail("최종학력을 골라 주세요.", "educationLevel");
  const schoolName = text(formData, "schoolName", 100);
  if (!schoolName) return fail("학교명을 입력해 주세요.", "schoolName");

  const extra = readMemberExtra((key) => formData.get(key));
  if ("error" in extra) return fail(extra.error, extra.field);

  const interest = INTEREST_AREAS.find((i) => i.value === formData.get("interestArea"));
  const joinPaths = formData
    .getAll("registrationPath")
    .map((v) => JOIN_PATHS.find((p) => p.value === v)?.label)
    .filter((v): v is (typeof JOIN_PATHS)[number]["label"] => Boolean(v));

  const refundBank = text(formData, "bankName", 30) || null;
  const refundAccount = text(formData, "accountNumber", 50) || null;
  if (refundAccount && !/^[0-9-]{6,50}$/.test(refundAccount)) {
    return fail("환불 계좌번호는 숫자와 - 로만 입력해 주세요.", "accountNumber");
  }

  if (!isDbConfigured()) return fail(NOT_READY);

  // 맞지 않는 번호도 남긴다 — 관리자가 누가 어떤 번호로 왔는지 본다 (앞뒤 공백 빼고 대문자)
  const signupCoupon = normalizeCouponCode(text(formData, "couponNumber", 50)) || null;
  // 쿠폰번호를 맞혀 보는 데 가입을 쓰지 못하게 — 쿠폰 확인과 같은 잠금. 잠겨 있으면 가입은 받고 쿠폰만 주지 않는다
  const couponIp = signupCoupon ? trustedIp(await headers()) : null;
  let issueCoupon = false;
  if (couponIp !== null) {
    try {
      issueCoupon = (await couponLockedMinutes(couponIp)) === 0;
    } catch (err) {
      // 잠금 표를 못 읽으면 쿠폰은 주고 가입을 이어 간다 (가입한 사람에게 「막혔어요」로 잘못 안내하지 않게)
      console.error("가입 쿠폰 잠금 확인 실패", errorSummary(err));
      issueCoupon = true;
    }
  }

  let created: { memberId: number | null; couponName: string | null };
  const joinIp = trustedIp(await headers());
  try {
    // 번호를 바꿔 가며 「가입한 번호인지」 알아내지 못하게 — 이미 있는 번호로 10분에 5번 막히면 그 접속 주소는 10분 쉰다
    // (세는 기록이 안 될 때는 가입을 막지 않는다 — 쿠폰 확인과 같음)
    const wait = await lookupLockedMinutes("join", joinIp).catch((err) => {
      console.error("가입 잠금 확인 실패", errorSummary(err));
      return 0;
    });
    if (wait > 0) return fail(`이 인터넷 주소에서 가입 시도가 많아 잠시 멈췄어요. ${wait}분 뒤 다시 시도해 주세요.`, "phoneMiddle");
    if (await isLoginIdTaken(loginId)) return fail("이미 쓰고 있는 아이디예요. 다른 아이디를 입력해 주세요.", "userId");
    created = await createMember({
      loginId,
      passwordHash: await hashPassword(password),
      name,
      birthDate,
      phone,
      email,
      postalCode,
      address,
      addressDetail,
      smsAgree: checked(formData, "smsConsent"),
      emailAgree: checked(formData, "emailConsent"),
      educationLevel: education.label,
      schoolName,
      major: text(formData, "major", 100) || null,
      ...extra.value,
      interestArea: interest?.label ?? null,
      // 보기글 「포스터(길거리, 버스, 지하철)」에 쉼표가 있어서 「 / 」로 잇는다
      joinPaths: joinPaths.length ? [...new Set(joinPaths)].join(" / ") : null,
      refundBank,
      refundAccount,
      signupCoupon,
      issueCoupon,
      privacyOptionalAgree: formData.get("consentPrivacyOptional") === "1",
      marketingAgree: formData.get("consentMarketing") === "1",
    });
    if (created.memberId === null) {
      await noteLookup("join", joinIp).catch((err) => console.error("가입 시도 기록 실패", errorSummary(err)));
      return fail("이미 등록된 정보가 있습니다. 가입하신 아이디가 있는지 「아이디 찾기」에서 확인해 주세요. (휴대폰 번호 하나로 한 계정만 만들 수 있어요)", "phoneMiddle");
    }
  } catch (err) {
    if (isDuplicateKey(err)) return fail("이미 쓰고 있는 아이디예요. 다른 아이디를 입력해 주세요.", "userId");
    console.error("회원가입 실패", errorSummary(err));
    return fail(SERVER_PROBLEM);
  }

  if (couponIp !== null && issueCoupon && !created.couponName) {
    try {
      await noteCouponFailure(couponIp);
    } catch (err) {
      console.error("가입 쿠폰 실패 기록 실패", errorSummary(err));
    }
  }
  const couponMissed = !!signupCoupon && !created.couponName ? (issueCoupon ? "wrong" : "locked") : null;
  return { done: { name, loginId, phone, email, coupon: created.couponName, couponMissed } };
}
