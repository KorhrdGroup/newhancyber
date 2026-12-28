import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isDbConfigured } from "@/lib/db/client";
import { issueMyCertificate } from "@/lib/db/certificates";
import { createHash } from "node:crypto";
import { isConfirmable, isGraded, parseDocIds } from "@/lib/certificateLists";
import { readEnrollments, type EnrollmentRow } from "@/lib/db/classroom";
import { issueDocument } from "@/lib/db/documentIssues";
import { readMemberProfile } from "@/lib/db/members";
import { getMemberPayment, listTuitionPaid } from "@/lib/db/payments";
import { getCurrentMember } from "@/lib/memberAuth";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";
import { SUPPORT_PHONE } from "@/lib/contact";
import { callCentersOf, getLayoutSite } from "@/lib/site";
import "@/styles/certificate.css";
import CertificatePaper from "@/components/my-classroom/CertificatePaper";
import { CloseButton, PrintButton } from "@/components/my-classroom/PopupActions";
import TuitionDoc, { type TuitionLine } from "@/components/my-classroom/TuitionDoc";
import {
  formatWon,
  getCourse,
  getFinishedCourses,
  getOngoingCourses,
  getPayment,
  institution,
  issueDate,
  sampleLearner,
  type Course,
} from "@/components/my-classroom/classroomData";
import { getTuitionPayments } from "@/components/my-page/myPageDataB";

const titles = {
  enrollment: "수강확인서",
  transcript: "성적증명서",
  certificate: "수료증",
  "payment-receipt": "영수증",
  tuition: "교육비 납입 증명서",
} as const;
type DocType = keyof typeof titles;

export const metadata: Metadata = { title: "증명서 출력" };

/** 관리자가 보는 회원 화면 (DB 067) — 열기만 해도 발급번호가 매겨지므로 */
const VIEW_ONLY = "관리자가 회원 화면을 보는 중이라 증명서를 발급하지 않아요. (열면 발급번호가 매겨져요)";

/** 증명서 위 학습자 표 — DB 면 로그인한 회원, 아니면 샘플 */
interface DocLearner {
  name: string;
  birth: string;
  learnerNo: string;
  /** 「본인이 신청」에 쓰는 주소 (교육비 납입 증명서) */
  address?: string;
}

/** 증명서 과목 줄 — 수강확인서 · 성적증명서가 같이 쓴다 */
interface DocCourse {
  id: string;
  term: string;
  title: string;
  credit: number;
  period: string;
  grade?: { letter: string; total: number };
  /** 학점을 얻었는지 (수료) — 취득 학점 합계에 */
  earned?: boolean;
}

const sampleCourse = (c: Course): DocCourse => ({
  id: c.id,
  term: c.term,
  title: c.title,
  credit: c.credit,
  period: `${c.studyStart} ~ ${c.studyEnd}`,
  grade: c.grade ? { letter: c.grade.letter, total: c.grade.total } : undefined,
  earned: c.grade?.passed,
});

/** 샘플(DB 없는 화면) — 주소에 고른 과목만 */
const samplePicked = (id: string) => (c: Course) => id === "all" || id.split("-").includes(c.id);

/** 학습자 표 — 발급번호 · 등록번호 (옛 popStdProv.asp 와 같은 칸) */
function LearnerTable({ learner, docNo }: { learner: DocLearner; docNo: string }) {
  return (
    <table className="doc-table">
      <tbody>
        <tr>
          <th>성명</th>
          <td>{learner.name}</td>
          <th>발급번호</th>
          <td>{docNo}</td>
        </tr>
        <tr>
          <th>생년월일</th>
          <td>{learner.birth}</td>
          <th>등록번호</th>
          <td>{learner.learnerNo}</td>
        </tr>
      </tbody>
    </table>
  );
}

/**
 * 과목 표 + 맺음말(closing). 과목이 많아 장이 넘어갈 때 날짜 · 이름만 있는 장이 생기지 않게
 * 마지막 두 과목과 맺음말을 한 묶음(tbody)으로 함께 넘긴다 — 표 머리는 장마다 다시 나온다.
 */
function CourseTable({ courses, withGrade, closing }: { courses: DocCourse[]; withGrade?: boolean; closing: React.ReactNode }) {
  const row = (c: DocCourse) => (
    <tr key={c.id}>
      <td>{c.term}</td>
      <td>{c.title}</td>
      <td>{c.credit}</td>
      <td>{withGrade ? `${c.grade?.letter} (${c.grade?.total})` : c.period}</td>
    </tr>
  );
  return (
    <table className="doc-table doc-table--list ds-mt-16">
      <thead>
        <tr>
          <th>차수</th>
          <th>과목명</th>
          <th>학점</th>
          <th>{withGrade ? "성적" : "수강 기간"}</th>
        </tr>
      </thead>
      <tbody>{courses.slice(0, -2).map(row)}</tbody>
      <tbody className="doc-last">
        {courses.slice(-2).map(row)}
        <tr>
          <td colSpan={4} className="doc-closing">
            {closing}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

/** 영수증을 줄 수 있는 결제 상태 — 돈을 받은 결제만 (입금 대기 · 결제 취소는 영수증이 없다) */
const RECEIPT_STATUSES = ["결제 완료", "부분 환불", "환불 접수", "환불 진행 중", "환불 반려", "환불 완료"];

/** 한국 날짜 「2026년 11월 26일」 */
function todayKstLong(): string {
  const d = new Date(Date.now() + 9 * 3600_000);
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

/**
 * 영수증 데이터 — DB 면 로그인한 회원 자신의 결제(다른 회원 결제 · 받은 돈이 없는 결제면 404),
 * 교육원 정보는 LMS 「홈페이지 관리 › 기본정보 관리」(site_info) 값, 없으면 코드 값. DB 설정이 없으면 샘플.
 */
async function loadReceipt(id: string) {
  if (!isDbConfigured()) {
    return { p: { ...getPayment(id), cancelled: 0 }, receiver: sampleLearner.name, org: SAMPLE_ORG, issuedOn: issueDate };
  }
  const paymentId = Number(id);
  if (!Number.isSafeInteger(paymentId) || paymentId <= 0) notFound();
  const member = await getCurrentMember();
  if (!member) redirect(`/member/login?next=${encodeURIComponent(`/popup/print/payment-receipt/${paymentId}`)}`);
  const [p, org] = await Promise.all([getMemberPayment(member.memberId, paymentId), loadOrg()]);
  if (!p || !RECEIPT_STATUSES.includes(p.status)) notFound();
  return { p, receiver: member.name, org, issuedOn: todayKstLong() };
}

const SAMPLE_ORG = { ...institution, company: "(주)한평생그룹", supportPhone: SUPPORT_PHONE };

/** 교육원 정보 — LMS 「홈페이지 관리 › 기본정보 관리」(site_info) 값, 없으면 코드 값 */
async function loadOrg() {
  const { info } = await getLayoutSite();
  return {
    ...institution,
    /** 증명서에 찍는 이름 — 옛 사이트는 세 증명서 모두 사업자명(CUS_CEN.comp_nm)을 찍었다. 사업자등록번호와 주인이 같아야 한다 */
    company: info?.companyName?.trim() || SAMPLE_ORG.company,
    representative: info?.ceoName?.trim() || institution.representative,
    businessNo: info?.businessNo?.trim() || institution.businessNo,
    address: info?.address?.trim() || institution.address,
    phone: info?.enrollPhone?.trim() || institution.phone,
    /** 교육비 납입 증명서는 옛 사이트처럼 학습지원 번호(sup_pn) */
    supportPhone: callCentersOf(info).support.phone,
  };
}

/**
 * 등록번호 — 회원 번호에서 만든 12자리(같은 회원은 늘 같은 값). 옛 사이트는 로그인 아이디를 찍었지만,
 * 종이로 밖에 나가는 것이라 아이디 · 회원 번호를 그대로 찍지 않는다(Opus 리뷰 12/1). 비밀 키 없이 만든 값이라 회원 번호를 맞혀 볼 수는 있다
 * — 개인정보는 들어 있지 않다. 진위 확인은 발급번호(DB 061)로 한다.
 */
const learnerCode = (memberId: number) => createHash("sha256").update(`learner:${memberId}`).digest("hex").slice(0, 12).toUpperCase();

/** 결제 → 납부 연월마다 한 줄 (같은 달은 더한다, 이른 달부터) */
function tuitionLines(payments: { paidAt: string; amount: number }[]): TuitionLine[] {
  const byMonth = new Map<string, number>();
  for (const p of payments) byMonth.set(p.paidAt.slice(0, 7), (byMonth.get(p.paidAt.slice(0, 7)) ?? 0) + p.amount);
  return [...byMonth].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount }));
}

type DbDoc =
  | { kind: "ok"; learner: DocLearner; courses: DocCourse[]; tuition: TuitionLine[]; org: Awaited<ReturnType<typeof loadOrg>>; docNo: string }
  | { kind: "message"; text: string };

/**
 * 수강확인서 · 성적증명서 · 교육비 납입 증명서 (DB) — 로그인한 회원 자신의 자료만.
 *  - 수강확인서: 수강 중 · 수료 · 미수료 과목 (수강 대기 뺌 — 옛 stdConfirmList.asp) — id = 고른 차수 번호를 「-」로 이은 것, all = 지금 수강 중인 과목 모두
 *  - 성적증명서: 성적이 확정된(수료 · 미수료이고 총점 · 등급이 있는) 과목 — id = 고른 차수 번호 또는 all
 *  - 교육비 납입: 환불이 끝났거나 없는 결제(바우처 뺌)에서 환불을 뺀 금액 — id = y연도(그 해에 낸 것) 또는 결제 번호 (listTuitionPaid)
 * 앞의 두 가지는 창을 열 때마다 발급 기록(DB 061)을 남기고 그 번호를 찍는다(옛 사이트와 같음). 교육비 납입은 번호가 없다.
 */
async function loadDbDoc(type: "enrollment" | "transcript" | "tuition", id: string): Promise<DbDoc> {
  const unavailable: DbDoc = { kind: "message", text: "지금은 증명서를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요." };
  // 주소 모양부터 (로그인 · DB 를 보기 전에)
  const picked = type !== "tuition" && id !== "all" ? parseDocIds(id) : [];
  if (picked === null) notFound();
  // 연도는 y2026 모양 (결제 번호 2026 과 겹치지 않게), 샘플은 2026 그대로도 받는다
  const year = type === "tuition" && /^y\d{4}$/.test(id) ? id.slice(1) : null;
  const paymentId = type === "tuition" && !year ? Number(id) : null;
  if (paymentId !== null && (!Number.isSafeInteger(paymentId) || paymentId <= 0)) notFound();
  const member = await loadCurrentMember();
  if (member === "failed") return unavailable;
  if (!member) redirect(`/member/login?next=${encodeURIComponent(`/popup/print/${type}/${id}`)}`);

  let profile: Awaited<ReturnType<typeof readMemberProfile>>;
  let enrollments: EnrollmentRow[] = [];
  let paid: Awaited<ReturnType<typeof listTuitionPaid>> = [];
  let org: Awaited<ReturnType<typeof loadOrg>>;
  try {
    [profile, org] = await Promise.all([readMemberProfile(member.memberId), loadOrg()]);
    if (type === "tuition") paid = await listTuitionPaid(member.memberId);
    else enrollments = await readEnrollments(member.memberId);
  } catch (err) {
    console.error("증명서 읽기 실패", errorSummary(err));
    return unavailable;
  }
  if (!profile) return { kind: "message", text: "회원 정보를 찾을 수 없어요. 다시 로그인해 주세요." };
  // 학습자 번호 · 증서 번호에 아이디 · 회원 번호를 그대로 찍지 않는다(종이로 밖에 나가서 — Opus 리뷰 12/1)
  const learnerNo = learnerCode(member.memberId);
  const learner: DocLearner = {
    name: profile.name,
    birth: profile.birthDate ?? "-",
    learnerNo,
    address: [profile.address, profile.addressDetail].filter(Boolean).join(" "),
  };
  const toCourse = (e: EnrollmentRow): DocCourse => ({
    id: String(e.classId),
    term: e.semester,
    title: `${e.courseName} ${e.classNo}반`,
    credit: e.credit,
    period: `${e.studyStart} ~ ${e.studyEnd}`,
    grade: e.totalScore !== null && e.grade ? { letter: e.grade, total: Math.round(e.totalScore * 10) / 10 } : undefined,
    earned: e.status === "수료",
  });

  if (type !== "tuition") {
    const isEnrollment = type === "enrollment";
    const rows = enrollments
      .filter(isEnrollment ? isConfirmable : isGraded)
      .filter((e) => (id === "all" ? !isEnrollment || e.status === "수강 중" : picked.includes(e.classId)));
    if (rows.length === 0) {
      return {
        kind: "message",
        text: isEnrollment ? "수강확인서를 발급할 수 있는 과목이 없어요. 수강이 시작된 과목만 발급받을 수 있어요." : "성적이 확정된 과목이 없어 성적증명서를 발급할 수 없어요.",
      };
    }
    if (member.viewer) return { kind: "message", text: VIEW_ONLY };
    let docNo: string;
    try {
      docNo = await issueDocument(member.memberId, isEnrollment ? "수강 확인서" : "성적 증명서", rows.map((e) => e.enrollmentId));
    } catch (err) {
      console.error("증명서 발급 기록 실패", errorSummary(err));
      return unavailable;
    }
    return { kind: "ok", learner, courses: rows.map(toCourse), tuition: [], org, docNo };
  }
  const lines = paid.filter((l) => (year ? l.paidAt.startsWith(year) : l.paymentId === String(paymentId)));
  if (lines.length === 0) return { kind: "message", text: "교육비를 낸 결제가 없어 납입 증명서를 발급할 수 없어요." };
  return { kind: "ok", learner, courses: [], tuition: tuitionLines(lines), org, docNo: "" };
}

/**
 * 수료증 (DB) — id = 차수 번호(class_id). 로그인한 회원 자신의 「수료」 수강만, 처음이면 발급 기록 · 증서번호를 만든다
 * (src/lib/db/certificates.ts). 수료 전이거나 과목에 양식이 없으면 안내만.
 */
async function CertificatePopup({ id }: { id: string }) {
  const classId = Number(id);
  if (!Number.isSafeInteger(classId) || classId <= 0) notFound();
  const toolbar = (print: boolean) => (
    <div className="doc-toolbar no-print">
      <CloseButton variant="button" />
      {print && <PrintButton />}
    </div>
  );
  const message = (text: string) => (
    <>
      {toolbar(false)}
      <div className="cert-message pp-box">
        <h1 className="pp-box-title">수료증</h1>
        <p className="pp-text">{text}</p>
      </div>
    </>
  );
  const unavailable = "지금은 수료증을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.";
  const member = await loadCurrentMember();
  if (member === "failed") return message(unavailable);
  // redirect · notFound 는 try 밖에서 (안에 두면 catch 가 잡는다)
  if (!member) redirect(`/member/login?next=${encodeURIComponent(`/popup/print/certificate/${classId}`)}`);
  if (member.viewer) return message(VIEW_ONLY);
  let r: Awaited<ReturnType<typeof issueMyCertificate>>;
  try {
    r = await issueMyCertificate(member.memberId, classId);
  } catch (err) {
    console.error("수료증 발급 실패", errorSummary(err));
    return message(unavailable);
  }
  if (r.result !== "ok") {
    return message(
      r.result === "notCompleted"
        ? "수료한 과목만 수료증을 발급받을 수 있어요. 수료가 확정된 뒤 다시 시도해 주세요."
        : "이 과목은 아직 수료증 양식이 준비되지 않았어요. 교육원에 문의해 주세요.",
    );
  }
  return (
    <>
      {toolbar(true)}
      <CertificatePaper print={r.print} issuedOn={todayKstLong()} />
    </>
  );
}

export default async function PrintPopup({ params }: { params: Promise<{ docType: string; id: string }> }) {
  const { docType, id } = await params;
  if (!Object.hasOwn(titles, docType)) notFound();
  const type = docType as DocType;
  // 수료증은 DB 발급 기록으로 (DB 설정이 없으면 아래 샘플)
  if (type === "certificate" && isDbConfigured()) return <CertificatePopup id={id} />;
  // 수강확인서 · 성적증명서 · 교육비 납입 증명서는 DB (설정이 없으면 샘플)
  const db = isDbConfigured() && (type === "enrollment" || type === "transcript" || type === "tuition") ? await loadDbDoc(type, id) : null;
  if (db?.kind === "message") {
    return (
      <>
        <div className="doc-toolbar no-print">
          <CloseButton variant="button" />
        </div>
        <div className="cert-message pp-box">
          <h1 className="pp-box-title">{titles[type]}</h1>
          <p className="pp-text">{db.text}</p>
        </div>
      </>
    );
  }
  const docNo = db?.kind === "ok" ? db.docNo : `제 ${new Date().getFullYear()}-${id.toUpperCase()} 호`;
  // 영수증은 DB 결제 — 날짜 · 교육원 정보는 DB 문서일 때 그 값으로
  const receipt = type === "payment-receipt" ? await loadReceipt(id) : null;
  const org = db?.kind === "ok" ? db.org : (receipt?.org ?? SAMPLE_ORG);
  const issuedOn = db?.kind === "ok" ? todayKstLong() : (receipt?.issuedOn ?? issueDate);
  const learner: DocLearner = db?.kind === "ok" ? db.learner : sampleLearner;

  if (type === "tuition") {
    const lines =
      db?.kind === "ok" ? db.tuition : tuitionLines(getTuitionPayments(id).payments.map((p) => ({ paidAt: p.paidAt ?? "-", amount: p.paid })));
    if (lines.length === 0) notFound();
    return <TuitionDoc org={{ ...org, name: org.company, phone: org.supportPhone }} learner={{ name: learner.name, address: learner.address ?? "" }} lines={lines} issuedOn={issuedOn} />;
  }

  let body: React.ReactNode;
  const isCourseDoc = type === "enrollment" || type === "transcript";
  const closing = (
    <>
      {isCourseDoc && <p className="doc-text">위 사실을 증명합니다.</p>}
      <p className="doc-date">{issuedOn}</p>
      {/* 옛 사이트처럼 이름만 — 직인 그림은 정해지면 넣는다(docs/정할것.md) */}
      <p className="doc-sign">{isCourseDoc ? org.company : org.name}</p>
      <p className="doc-foot">문의 {org.phone}</p>
    </>
  );
  if (type === "enrollment") {
    const courses = db?.kind === "ok" ? db.courses : getOngoingCourses().filter(samplePicked(id)).map(sampleCourse);
    if (courses.length === 0) notFound();
    body = (
      <>
        <LearnerTable learner={learner} docNo={docNo} />
        <CourseTable courses={courses} closing={closing} />
      </>
    );
  } else if (type === "transcript") {
    const courses =
      db?.kind === "ok" ? db.courses : getFinishedCourses().filter((c) => c.grade).filter(samplePicked(id)).map(sampleCourse);
    if (courses.length === 0) notFound();
    // 수료한 과목만 학점을 얻는다 (미수료는 합계에서 뺀다)
    const credits = courses.filter((c) => c.earned).reduce((s, c) => s + c.credit, 0);
    body = (
      <>
        <LearnerTable learner={learner} docNo={docNo} />
        <CourseTable
          courses={courses}
          withGrade
          closing={
            <>
              <p className="doc-foot ds-text-right">취득 학점 합계 {credits}학점</p>
              {closing}
            </>
          }
        />
      </>
    );
  } else if (type === "certificate") {
    const c = getCourse(id);
    body = (
      <>
        <LearnerTable learner={learner} docNo={docNo} />
        <table className="doc-table ds-mt-16">
          <tbody>
            <tr>
              <th>과목명</th>
              <td>{c.title}</td>
            </tr>
            <tr>
              <th>수강 기간</th>
              <td>
                {c.studyStart} ~ {c.studyEnd}
              </td>
            </tr>
            <tr>
              <th>학점</th>
              <td>{c.credit}학점</td>
            </tr>
          </tbody>
        </table>
        <p className="doc-text">위 사람은 본 교육원에서 위 과목의 모든 과정을 마쳤기에 이 증서를 드립니다.</p>
      </>
    );
  } else {
    const { p, receiver } = receipt!;
    body = (
      <>
        <table className="doc-table">
          <tbody>
            <tr>
              <th>받는 분</th>
              <td>{receiver}</td>
              <th>결제일</th>
              <td>{p.paidAt ?? "-"}</td>
            </tr>
            <tr>
              <th>결제명</th>
              <td colSpan={3}>{p.title}</td>
            </tr>
            <tr>
              <th>결제 수단</th>
              <td colSpan={3}>{p.method}</td>
            </tr>
          </tbody>
        </table>
        <table className="doc-table doc-table--list ds-mt-16">
          <thead>
            <tr>
              <th>과목명</th>
              <th>금액</th>
            </tr>
          </thead>
          <tbody>
            {p.courses.map((c, i) => (
              <tr key={`${i}-${c.title}`}>
                <td>
                  {c.title}
                  {c.cancelled && " (결제 취소)"}
                </td>
                <td>{formatWon(c.price)}</td>
              </tr>
            ))}
            {/* 과목 줄은 정가, 할인(쿠폰 · 할인가 · 장학 감면은 결제 금액에 이미 반영) 뒤 합계는 실제 결제 금액 */}
            <tr>
              <td>할인</td>
              <td>- {formatWon(p.coupon)}</td>
            </tr>
            {p.cancelled > 0 && (
              <tr>
                <td>결제 취소</td>
                <td>- {formatWon(p.cancelled)}</td>
              </tr>
            )}
          </tbody>
          {/* 합계와 맺음말은 함께 넘어간다 — 이름만 있는 장이 생기지 않게 */}
          <tbody className="doc-last">
            <tr>
              <th>합계</th>
              <th>{formatWon(p.paid)}</th>
            </tr>
            <tr>
              <td colSpan={2} className="doc-closing">
                <p className="doc-text">위 금액을 정히 영수합니다.</p>
                <p className="doc-foot">
                  {org.company} · 사업자등록번호 {org.businessNo} · 대표 {org.representative} · {org.address}
                </p>
                {closing}
              </td>
            </tr>
          </tbody>
        </table>
      </>
    );
  }

  return (
    <>
      <div className="doc-toolbar no-print">
        <CloseButton variant="button" />
        <PrintButton />
      </div>
      <article className={`doc-page${type === "payment-receipt" ? " doc-page--receipt" : ""}`}>
        {/* 영수증은 학습자 표가 없어 번호를 맨 위에 */}
        {type === "payment-receipt" && <p className="doc-no">{docNo}</p>}
        <h1 className="doc-title">{titles[type]}</h1>
        {body}
        {/* 과목 표가 있는 문서는 표 안에서 함께 넘어간다 (CourseTable · 영수증) */}
        {type === "certificate" && closing}
      </article>
    </>
  );
}
