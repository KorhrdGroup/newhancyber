import "server-only";
import { FOUND_ID_MAX, type FoundLoginId } from "../findId";
import type { MemberExtra } from "../memberExtra";
import { getPool, sql } from "./client";

/**
 * 홈페이지 회원 — 가입 · 로그인 · 상태 확인. 표는 dbo.members (LMS 관리자 「회원 관리」와 같은 표).
 * 모든 값은 파라미터로 넘겨 SQL 에 직접 붙이지 않는다.
 */

export interface MemberLogin {
  memberId: number;
  loginId: string;
  name: string;
  passwordHash: string | null;
  isActive: boolean;
}

export async function findMemberForLogin(loginId: string): Promise<MemberLogin | null> {
  const pool = await getPool();
  const r = await pool.request().input("loginId", sql.NVarChar(50), loginId).query<MemberLogin>(`
    SELECT member_id AS memberId, login_id AS loginId, name, password_hash AS passwordHash, is_active AS isActive
    FROM dbo.members WHERE login_id = @loginId`);
  return r.recordset[0] ?? null;
}

export async function getMemberStatus(
  memberId: number,
): Promise<{ isActive: boolean; passwordHash: string | null; sessionKey: string | null; allowMultiLogin: boolean } | null> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("memberId", sql.Int, memberId)
    .query<{ isActive: boolean; passwordHash: string | null; sessionKey: string | null; allowMultiLogin: boolean }>(
      `SELECT is_active AS isActive, password_hash AS passwordHash, session_key AS sessionKey, allow_multi_login AS allowMultiLogin FROM dbo.members WHERE member_id = @memberId`,
    );
  return r.recordset[0] ?? null;
}

/** 아이디 중복 확인 (대소문자 구분 없음 — DB 정렬 규칙이 CI) */
export async function isLoginIdTaken(loginId: string): Promise<boolean> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("loginId", sql.NVarChar(50), loginId)
    .query<{ n: number }>(`SELECT COUNT(*) AS n FROM dbo.members WHERE login_id = @loginId`);
  return (r.recordset[0]?.n ?? 0) > 0;
}

/**
 * 아이디 찾기 — 이름과 이메일이 같은 사용 중인 회원(영문 대소문자는 무시). 최근 가입부터, 더 있는지 알 수 있게 하나 더 읽는다.
 * 이름은 BIN2 로 견준다 — 기본 정렬은 드문 글자를 「없는 글자」로 보아 다른 이름과 같다고 할 수 있다.
 * rawName 은 넣은 그대로의 이름 — 가입 때 공백 두 칸 · 전각 글자로 저장된 회원도 찾게.
 * 탈퇴 · 미사용 회원은 로그인할 수 없으므로 찾아 주지 않는다 (옛 사이트는 정상 · 신규 회원만).
 */
export async function findLoginIds(name: string, email: string, rawName = name): Promise<FoundLoginId[]> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("name", sql.NVarChar(50), name)
    .input("rawName", sql.NVarChar(200), rawName)
    .input("email", sql.NVarChar(100), email)
    .input("max", sql.Int, FOUND_ID_MAX + 1).query<FoundLoginId>(`
      SELECT TOP (@max) login_id AS loginId, REPLACE(CONVERT(CHAR(10), DATEADD(HOUR, 9, created_at), 23), '-', '.') AS joinedAt
      FROM dbo.members
      WHERE email = @email AND LOWER(name) COLLATE Korean_Wansung_BIN2 IN (LOWER(@name) COLLATE Korean_Wansung_BIN2, LOWER(@rawName) COLLATE Korean_Wansung_BIN2)
        AND is_active = 1 AND withdrawn_at IS NULL
      ORDER BY created_at DESC, member_id DESC`);
  return r.recordset;
}

/**
 * 옛 사이트 SHA-256 비밀번호로 로그인에 성공했을 때 새 방식(scrypt)으로 바꿔 저장한다.
 * 그사이 다른 곳에서 비밀번호가 바뀌었으면(저장값이 옛 값과 다르면) 바꾸지 않는다. 바꿨으면 true.
 */
export async function upgradeMemberPasswordHash(memberId: number, oldHash: string, newHash: string): Promise<boolean> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("id", sql.Int, memberId)
    .input("oldHash", sql.NVarChar(200), oldHash)
    .input("newHash", sql.NVarChar(200), newHash)
    .query(`UPDATE dbo.members SET password_hash = @newHash WHERE member_id = @id AND password_hash = @oldHash`);
  return (r.rowsAffected[0] ?? 0) > 0;
}

/** 마지막 로그인 시각과 접속 기록 */
export async function recordMemberLogin(memberId: number, ip: string, userAgent: string): Promise<void> {
  const pool = await getPool();
  await pool
    .request()
    .input("memberId", sql.Int, memberId)
    .input("ip", sql.NVarChar(45), ip.slice(0, 45))
    .input("ua", sql.NVarChar(300), userAgent.slice(0, 300)).query(`
      UPDATE dbo.members SET last_login_at = SYSDATETIME() WHERE member_id = @memberId;
      INSERT INTO dbo.login_logs (user_type, user_id, ip, user_agent) VALUES (N'member', @memberId, @ip, @ua);`);
}

export interface NewMember extends MemberExtra {
  loginId: string;
  passwordHash: string;
  name: string;
  /** YYYY-MM-DD */
  birthDate: string;
  phone: string;
  email: string;
  postalCode: string;
  address: string;
  addressDetail: string;
  smsAgree: boolean;
  emailAgree: boolean;
  educationLevel: string;
  schoolName: string;
  major: string | null;
  interestArea: string | null;
  joinPaths: string | null;
  refundBank: string | null;
  refundAccount: string | null;
  signupCoupon: string | null;
  /** false 면 번호는 남기되 쿠폰은 주지 않는다 (쿠폰번호 맞혀 보기 잠금 중) */
  issueCoupon: boolean;
  privacyOptionalAgree: boolean;
  marketingAgree: boolean;
}

/**
 * 가입 — 같은 아이디가 동시에 들어오면 UNIQUE 제약이 막는다 (호출하는 쪽에서 isDuplicateKey 로 구분).
 * 같은 휴대폰 번호(숫자만 견줌)로 사용 중인 회원이 있으면 아무것도 저장하지 않고 memberId = null 을 돌려준다
 * (옛 usr_join_ok.asp · 사용자 결정 12/8 「한 번호 한 계정」). 탈퇴 · 미사용 회원의 번호는 다시 쓸 수 있다.
 * 같은 번호로 동시에 가입해도 하나만 되게 번호마다 잠근다(applock). 이미 있던 회원 · 내 정보 수정 · 관리자 수정은 보지 않는다(옛 사이트와 같음).
 * 쿠폰번호(안내판 9장 11/18 · DB 018 · 019): signup_coupon 에는 맞든 틀리든 넣은 번호 그대로(대문자) 남기고,
 * 맞는 주문 쿠폰(사용 중 · 기간 쿠폰이면 오늘이 기간 안)이면 같은 트랜잭션에서 coupons 한 장(코드 등록 · 미사용) 발급 +
 * 그 쿠폰의 담당자(coupon_masters.manager_admin_id)가 있으면 members.manager_admin_id 로. 쿠폰 이름을 돌려준다(없으면 null).
 */
export async function createMember(m: NewMember): Promise<{ memberId: number | null; couponName: string | null }> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("loginId", sql.NVarChar(50), m.loginId)
    .input("passwordHash", sql.NVarChar(200), m.passwordHash)
    .input("name", sql.NVarChar(50), m.name)
    .input("birthDate", sql.NVarChar(10), m.birthDate)
    .input("phone", sql.NVarChar(20), m.phone)
    .input("email", sql.NVarChar(100), m.email)
    .input("postalCode", sql.NVarChar(10), m.postalCode)
    .input("address", sql.NVarChar(200), m.address)
    .input("addressDetail", sql.NVarChar(200), m.addressDetail)
    .input("smsAgree", sql.Bit, m.smsAgree)
    .input("emailAgree", sql.Bit, m.emailAgree)
    .input("educationLevel", sql.NVarChar(30), m.educationLevel)
    .input("schoolName", sql.NVarChar(100), m.schoolName)
    .input("major", sql.NVarChar(100), m.major)
    .input("educationStatus", sql.NVarChar(10), m.educationStatus)
    .input("graduatedOn", sql.NVarChar(10), m.graduatedOn)
    .input("degreePurpose", sql.NVarChar(20), m.degreePurpose)
    .input("degreePurposeEtc", sql.NVarChar(100), m.degreePurposeEtc)
    .input("hopeMajor", sql.NVarChar(20), m.hopeMajor)
    .input("hopeMajorEtc", sql.NVarChar(100), m.hopeMajorEtc)
    .input("qualifications", sql.NVarChar(100), m.qualifications)
    .input("interestArea", sql.NVarChar(30), m.interestArea)
    .input("joinPaths", sql.NVarChar(200), m.joinPaths)
    .input("refundBank", sql.NVarChar(30), m.refundBank)
    .input("refundAccount", sql.NVarChar(50), m.refundAccount)
    .input("signupCoupon", sql.NVarChar(50), m.signupCoupon)
    .input("issueCoupon", sql.Bit, m.issueCoupon)
    .input("privacyOptionalAgree", sql.Bit, m.privacyOptionalAgree)
    .input("marketingAgree", sql.Bit, m.marketingAgree).query<{ memberId: number | null; couponName: string | null }>(`
      SET XACT_ABORT ON;
      BEGIN TRAN;
      DECLARE @digits NVARCHAR(20) = REPLACE(REPLACE(@phone, N'-', N''), N' ', N''), @rc INT, @lockRes NVARCHAR(60);
      SET @lockRes = N'member-phone:' + @digits;
      EXEC @rc = sp_getapplock @Resource = @lockRes, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 15000;
      IF @rc < 0 THROW 50060, N'같은 번호의 가입을 처리하는 중입니다.', 1;
      IF EXISTS (SELECT 1 FROM dbo.members WHERE is_active = 1 AND withdrawn_at IS NULL AND REPLACE(REPLACE(phone, N'-', N''), N' ', N'') = @digits)
      BEGIN
        ROLLBACK TRAN;
        SELECT CAST(NULL AS INT) AS memberId, CAST(NULL AS NVARCHAR(100)) AS couponName;
        RETURN;
      END
      INSERT INTO dbo.members (
        login_id, password_hash, name, birth_date, phone, email, postal_code, address, address_detail,
        sms_agree, email_agree, education_level, school_name, major, interest_area, join_paths,
        education_status, graduated_on, degree_purpose, degree_purpose_etc, hope_major, hope_major_etc, qualifications,
        refund_bank, refund_account, signup_coupon, privacy_optional_agree, marketing_agree, terms_agreed_at)
      VALUES (
        @loginId, @passwordHash, @name, CONVERT(DATE, @birthDate, 23), @phone, @email, @postalCode, @address, @addressDetail,
        @smsAgree, @emailAgree, @educationLevel, @schoolName, @major, @interestArea, @joinPaths,
        @educationStatus, CONVERT(DATE, @graduatedOn, 23), @degreePurpose, @degreePurposeEtc, @hopeMajor, @hopeMajorEtc, @qualifications,
        @refundBank, @refundAccount, @signupCoupon, @privacyOptionalAgree, @marketingAgree, SYSDATETIME());
      DECLARE @id INT = CAST(SCOPE_IDENTITY() AS INT);
      DECLARE @couponName NVARCHAR(100);
      IF @signupCoupon IS NOT NULL AND @issueCoupon = 1
      BEGIN
        DECLARE @today DATE = CAST(DATEADD(HOUR, 9, SYSUTCDATETIME()) AS DATE);
        DECLARE @master INT, @manager INT, @expiresOn DATE, @masterName NVARCHAR(100);
        SELECT TOP 1 @master = master_id, @manager = manager_admin_id, @masterName = name,
          @expiresOn = CASE WHEN expire_type = N'기간' THEN end_date ELSE DATEADD(DAY, ISNULL(valid_days, 1) - 1, @today) END
        FROM dbo.coupon_masters
        WHERE code = @signupCoupon AND scope = N'주문' AND is_active = 1
          AND (expire_type <> N'기간' OR ((start_date IS NULL OR start_date <= @today) AND end_date >= @today));
        IF @master IS NOT NULL AND @expiresOn >= @today
        BEGIN
          INSERT INTO dbo.coupons (master_id, member_id, issue_type, status, expires_on)
            VALUES (@master, @id, N'코드 등록', N'미사용', @expiresOn);
          IF @manager IS NOT NULL UPDATE dbo.members SET manager_admin_id = @manager WHERE member_id = @id;
          SET @couponName = @masterName;
        END
      END
      COMMIT;
      SELECT @id AS memberId, @couponName AS couponName;`);
  return r.recordset[0];
}

/** UNIQUE 제약 위반(2627 · 2601) — 같은 아이디로 동시에 가입한 경우 */
export function isDuplicateKey(err: unknown): boolean {
  const n = (err as { number?: number; originalError?: { info?: { number?: number } } })?.number
    ?? (err as { originalError?: { info?: { number?: number } } })?.originalError?.info?.number;
  return n === 2627 || n === 2601;
}

// ── 내 정보 수정 (마이페이지) ─────────────────────────────

export interface MemberProfile extends MemberExtra {
  loginId: string;
  name: string;
  /** YYYY.MM.DD (없으면 null) */
  birthDate: string | null;
  phone: string | null;
  email: string | null;
  postalCode: string | null;
  address: string | null;
  addressDetail: string | null;
  /** 고른 보기 글 그대로 (예: 「고등학교」 — 졸업 · 재학은 educationStatus) */
  educationLevel: string | null;
  schoolName: string | null;
  major: string | null;
  smsAgree: boolean;
  emailAgree: boolean;
}

export async function readMemberProfile(memberId: number): Promise<MemberProfile | null> {
  const pool = await getPool();
  const r = await pool.request().input("id", sql.Int, memberId).query<MemberProfile>(`
    SELECT login_id AS loginId, name, REPLACE(CONVERT(CHAR(10), birth_date, 23), '-', '.') AS birthDate, phone, email,
      postal_code AS postalCode, address, address_detail AS addressDetail, education_level AS educationLevel,
      school_name AS schoolName, major, sms_agree AS smsAgree, email_agree AS emailAgree,
      education_status AS educationStatus, CONVERT(CHAR(10), graduated_on, 23) AS graduatedOn,
      degree_purpose AS degreePurpose, degree_purpose_etc AS degreePurposeEtc,
      hope_major AS hopeMajor, hope_major_etc AS hopeMajorEtc, qualifications
    FROM dbo.members WHERE member_id = @id AND is_active = 1`);
  return r.recordset[0] ?? null;
}

/** 주민번호 상태 — 저장됐는지 · 화면용 가린 번호 · 회원 생년월일(YYYY-MM-DD). 번호 자체(암호문)는 읽지 않는다 */
export interface ResidentState {
  hasNo: boolean;
  masked: string | null;
  birthDate: string | null;
}

export async function readResidentState(memberId: number): Promise<ResidentState | null> {
  const pool = await getPool();
  const r = await pool.request().input("id", sql.Int, memberId).query<{ hasNo: boolean; masked: string | null; birthDate: string | null }>(`
    SELECT CAST(CASE WHEN resident_no_enc IS NULL THEN 0 ELSE 1 END AS BIT) AS hasNo,
      resident_no_masked AS masked, CONVERT(CHAR(10), birth_date, 23) AS birthDate
    FROM dbo.members WHERE member_id = @id AND is_active = 1`);
  return r.recordset[0] ?? null;
}

/**
 * 주민번호를 처음 한 번만 저장한다 (사용자 결정 12/4 — 이미 있으면 학습자는 바꾸지 못하고 관리자 회원 관리에서 고친다).
 * 관리자 저장과 같이 resident_no_updated_at · updated_at 을 함께 바꾼다.
 * 결과: ok · exists(이미 저장됨 — 그사이 다른 곳에서 저장한 경우 포함) · missing(계정 없음 · 사용 중지)
 */
export async function saveResidentNoOnce(memberId: number, enc: Buffer, masked: string): Promise<"ok" | "exists" | "missing"> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("id", sql.Int, memberId)
    .input("enc", sql.VarBinary(256), enc)
    .input("masked", sql.NVarChar(14), masked).query<{ result: string }>(`
      UPDATE dbo.members
      SET resident_no_enc = @enc, resident_no_masked = @masked, resident_no_updated_at = SYSDATETIME(), updated_at = SYSDATETIME()
      WHERE member_id = @id AND is_active = 1 AND resident_no_enc IS NULL;
      DECLARE @n INT = @@ROWCOUNT;
      SELECT CASE WHEN @n > 0 THEN N'ok'
                  WHEN EXISTS (SELECT 1 FROM dbo.members WHERE member_id = @id AND is_active = 1) THEN N'exists'
                  ELSE N'missing' END AS result;`);
  return (r.recordset[0]?.result as "ok" | "exists" | "missing") ?? "missing";
}

export interface MemberProfileInput extends MemberExtra {
  phone: string;
  email: string;
  postalCode: string;
  address: string;
  addressDetail: string;
  educationLevel: string;
  schoolName: string;
  major: string | null;
  smsAgree: boolean;
  emailAgree: boolean;
}

/**
 * 회원이 고칠 수 있는 칸만 바꾼다 (아이디 · 이름 · 생년월일은 관리자 회원 관리에서만, 주민번호는 비어 있을 때 한 번만 — saveResidentNoOnce).
 * newHash 가 있으면 비밀번호도 바꾸는데, 확인한 뒤 그사이 비밀번호가 바뀌었으면(oldHash 와 다르면) 아무것도 저장하지 않는다.
 * 결과: ok · changed(그사이 비밀번호가 바뀜) · missing(계정 없음 · 사용 중지)
 */
export async function updateMemberProfile(
  memberId: number,
  input: MemberProfileInput,
  password: { oldHash: string; newHash: string } | null,
): Promise<"ok" | "changed" | "missing"> {
  const pool = await getPool();
  const r = await pool
    .request()
    .input("id", sql.Int, memberId)
    .input("phone", sql.NVarChar(20), input.phone)
    .input("email", sql.NVarChar(100), input.email)
    .input("postalCode", sql.NVarChar(10), input.postalCode)
    .input("address", sql.NVarChar(200), input.address)
    .input("addressDetail", sql.NVarChar(200), input.addressDetail)
    .input("educationLevel", sql.NVarChar(30), input.educationLevel)
    .input("schoolName", sql.NVarChar(100), input.schoolName)
    .input("major", sql.NVarChar(100), input.major)
    .input("educationStatus", sql.NVarChar(10), input.educationStatus)
    .input("graduatedOn", sql.NVarChar(10), input.graduatedOn)
    .input("degreePurpose", sql.NVarChar(20), input.degreePurpose)
    .input("degreePurposeEtc", sql.NVarChar(100), input.degreePurposeEtc)
    .input("hopeMajor", sql.NVarChar(20), input.hopeMajor)
    .input("hopeMajorEtc", sql.NVarChar(100), input.hopeMajorEtc)
    .input("qualifications", sql.NVarChar(100), input.qualifications)
    .input("smsAgree", sql.Bit, input.smsAgree)
    .input("emailAgree", sql.Bit, input.emailAgree)
    .input("oldHash", sql.NVarChar(200), password?.oldHash ?? null)
    .input("newHash", sql.NVarChar(200), password?.newHash ?? null).query<{ result: string }>(`
      UPDATE dbo.members
      SET phone = @phone, email = @email, postal_code = @postalCode, address = @address, address_detail = @addressDetail,
          education_level = @educationLevel, school_name = @schoolName, major = @major,
          education_status = @educationStatus, graduated_on = CONVERT(DATE, @graduatedOn, 23),
          degree_purpose = @degreePurpose, degree_purpose_etc = @degreePurposeEtc,
          hope_major = @hopeMajor, hope_major_etc = @hopeMajorEtc, qualifications = @qualifications,
          sms_agree = @smsAgree, email_agree = @emailAgree,
          password_hash = COALESCE(@newHash, password_hash), updated_at = SYSDATETIME()
      WHERE member_id = @id AND is_active = 1 AND (@newHash IS NULL OR password_hash = @oldHash);
      DECLARE @n INT = @@ROWCOUNT;
      SELECT CASE WHEN @n > 0 THEN N'ok'
                  WHEN EXISTS (SELECT 1 FROM dbo.members WHERE member_id = @id AND is_active = 1) THEN N'changed'
                  ELSE N'missing' END AS result;`);
  return (r.recordset[0]?.result as "ok" | "changed" | "missing") ?? "missing";
}

/** 지금 로그인한 곳의 열쇠를 바꾼다 (DB 065) — 앞서 로그인한 곳은 끊긴다 */
export async function startMemberSession(memberId: number, key: string): Promise<void> {
  const pool = await getPool();
  await pool.request().input("id", sql.Int, memberId).input("key", sql.NVarChar(40), key).query(`UPDATE dbo.members SET session_key = @key WHERE member_id = @id`);
}

/** 로그아웃 — 이 쿠키의 열쇠일 때만 비운다 (그사이 다른 곳에서 로그인했으면 그쪽은 그대로) */
export async function endMemberSession(memberId: number, key: string): Promise<void> {
  const pool = await getPool();
  await pool.request().input("id", sql.Int, memberId).input("key", sql.NVarChar(40), key).query(`UPDATE dbo.members SET session_key = NULL WHERE member_id = @id AND session_key = @key`);
}
