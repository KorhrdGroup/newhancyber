import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isDbConfigured } from "@/lib/db/client";
import { issueMyCertificate } from "@/lib/db/certificates";
import { createHash } from "node:crypto";
import { isGraded, isTuitionPayment } from "@/lib/certificateLists";
import { readEnrollments, type EnrollmentRow } from "@/lib/db/classroom";
import { readMemberProfile } from "@/lib/db/members";
import { getMemberPayment, listMemberPayments } from "@/lib/db/payments";
import { getCurrentMember } from "@/lib/memberAuth";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";
import { getLayoutSite } from "@/lib/site";
import "@/styles/certificate.css";
import CertificatePaper from "@/components/my-classroom/CertificatePaper";
import { CloseButton, PrintButton } from "@/components/my-classroom/PopupActions";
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

/** 증명서 위 학습자 표 — DB 면 로그인한 회원, 아니면 샘플 */
interface DocLearner {
  name: string;
  birth: string;
  learnerNo: string;
}

/** 증명서 과목 줄 — 수강확인서 · 성적증명서가 같이 쓴다 */
interface DocCourse {
  id: string;
  term: string;
  title: string;
  category: string;
  credit: number;
  period: string;
  grade?: { letter: string; total: number };
  /** 학점을 얻었는지 (수료) — 취득 학점 합계에 */
  earned?: boolean;
}

/** 교육비 납입 줄 — 실제로 낸 금액(결제 금액 − 환불 금액) */
interface DocPayment {
  id: string;
  paidAt: string;
  title: string;
  method: string;
  amount: number;
}

const sampleCourse = (c: Course): DocCourse => ({
  id: c.id,
  term: c.term,
  title: c.title,
  category: c.category,
  credit: c.credit,
  period: `${c.studyStart} ~ ${c.studyEnd}`,
  grade: c.grade ? { letter: c.grade.letter, total: c.grade.total } : undefined,
  earned: c.grade?.passed,
});

function LearnerTable({ learner }: { learner: DocLearner }) {
  return (
    <table className="doc-table">
      <tbody>
        <tr>
          <th>성명</th>
          <td>{learner.name}</td>
          <th>생년월일</th>
          <td>{learner.birth}</td>
        </tr>
        <tr>
          <th>확인 번호</th>
          <td colSpan={3}>{learner.learnerNo}</td>
        </tr>
      </tbody>
    </table>
  );
}

function CourseTable({ courses, withGrade }: { courses: DocCourse[]; withGrade?: boolean }) {
  return (
    <table className="doc-table doc-table--list ds-mt-16">
      <thead>
        <tr>
          <th>차수</th>
          <th>과목명</th>
          <th>이수 구분</th>
          <th>학점</th>
          {withGrade ? <th>성적</th> : <th>수강 기간</th>}
        </tr>
      </thead>
      <tbody>
        {courses.map((c) => (
          <tr key={c.id}>
            <td>{c.term}</td>
            <td>{c.title}</td>
            <td>{c.category}</td>
            <td>{c.credit}</td>
            {withGrade ? (
              <td>
                {c.grade?.letter} ({c.grade?.total})
              </td>
            ) : (
              <td>{c.period}</td>
            )}
          </tr>
        ))}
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
    return { p: getPayment(id), receiver: sampleLearner.name, org: institution, issuedOn: issueDate };
  }
  const paymentId = Number(id);
  if (!Number.isSafeInteger(paymentId) || paymentId <= 0) notFound();
  const member = await getCurrentMember();
  if (!member) redirect(`/member/login?next=${encodeURIComponent(`/popup/print/payment-receipt/${paymentId}`)}`);
  const [p, org] = await Promise.all([getMemberPayment(member.memberId, paymentId), loadOrg()]);
  if (!p || !RECEIPT_STATUSES.includes(p.status)) notFound();
  return { p, receiver: member.name, org, issuedOn: todayKstLong() };
}

/** 교육원 정보 — LMS 「홈페이지 관리 › 기본정보 관리」(site_info) 값, 없으면 코드 값 */
async function loadOrg() {
  const { info } = await getLayoutSite();
  return {
    ...institution,
    representative: info?.ceoName?.trim() || institution.representative,
    businessNo: info?.businessNo?.trim() || institution.businessNo,
    address: info?.address?.trim() || institution.address,
    phone: info?.enrollPhone?.trim() || institution.phone,
  };
}

/** 증명서 번호 앞글자 — 같은 날 뽑은 종류끼리 번호가 겹치지 않게 */
const DOC_PREFIX = { enrollment: "수강", transcript: "성적", tuition: "납입" } as const;

/**
 * 확인 번호 — 회원 번호에서 만든 12자리(차례 번호가 눈으로 바로 보이지 않게, 같은 회원은 늘 같은 값).
 * 서버 키를 섞지 않아 계산 방식을 알면 되찾을 수 있다 — 진위 확인이 필요해지면 발급 기록 표의 번호로 바꾼다.
 */
const learnerCode = (memberId: number) => createHash("sha256").update(`learner:${memberId}`).digest("hex").slice(0, 12).toUpperCase();

/** 한국 날짜 YYYYMMDD — 증명서 번호에 */
const kstYmd = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replaceAll("-", "");

type DbDoc =
  | { kind: "ok"; learner: DocLearner; courses: DocCourse[]; payments: DocPayment[]; period: string; org: Awaited<ReturnType<typeof loadOrg>>; docNo: string }
  | { kind: "message"; text: string };

/**
 * 수강확인서 · 성적증명서 · 교육비 납입 증명서 (DB) — 로그인한 회원 자신의 자료만.
 *  - 수강확인서: 수강 상태 「수강 중」인 과목 모두 (id 는 무엇이든 같은 한 장)
 *  - 성적증명서: 성적이 확정된(수료 · 미수료이고 총점 · 등급이 있는) 과목 — id = 차수 번호 하나 또는 all
 *  - 교육비 납입: 환불이 끝났거나 없는 결제(바우처 뺌)에서 환불을 뺀 금액 — id = y연도(그 해 결제일) 또는 결제 번호 (isTuitionPayment)
 * 발급 기록 표가 없어 증명서 번호는 「종류-발급일-확인 번호」로 만든다(같은 날 같은 종류를 다시 뽑으면 같은 번호).
 */
async function loadDbDoc(type: "enrollment" | "transcript" | "tuition", id: string): Promise<DbDoc> {
  const unavailable: DbDoc = { kind: "message", text: "지금은 증명서를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요." };
  // 주소 모양부터 (로그인 · DB 를 보기 전에)
  const classId = type === "transcript" && id !== "all" ? Number(id) : null;
  if (classId !== null && (!Number.isSafeInteger(classId) || classId <= 0)) notFound();
  // 연도는 y2026 모양 (결제 번호 2026 과 겹치지 않게), 샘플은 2026 그대로도 받는다
  const year = type === "tuition" && /^y\d{4}$/.test(id) ? id.slice(1) : null;
  const paymentId = type === "tuition" && !year ? Number(id) : null;
  if (paymentId !== null && (!Number.isSafeInteger(paymentId) || paymentId <= 0)) notFound();
  const member = await loadCurrentMember();
  if (member === "failed") return unavailable;
  if (!member) redirect(`/member/login?next=${encodeURIComponent(`/popup/print/${type}/${id}`)}`);

  let profile: Awaited<ReturnType<typeof readMemberProfile>>;
  let enrollments: EnrollmentRow[] = [];
  let paymentRows: Awaited<ReturnType<typeof listMemberPayments>> = [];
  let org: Awaited<ReturnType<typeof loadOrg>>;
  try {
    [profile, org] = await Promise.all([readMemberProfile(member.memberId), loadOrg()]);
    if (type === "tuition") paymentRows = await listMemberPayments(member.memberId);
    else enrollments = await readEnrollments(member.memberId);
  } catch (err) {
    console.error("증명서 읽기 실패", errorSummary(err));
    return unavailable;
  }
  if (!profile) return { kind: "message", text: "회원 정보를 찾을 수 없어요. 다시 로그인해 주세요." };
  // 학습자 번호 · 증서 번호에 아이디 · 회원 번호를 그대로 찍지 않는다(종이로 밖에 나가서 — Opus 리뷰 12/1)
  const learnerNo = learnerCode(member.memberId);
  const learner: DocLearner = { name: profile.name, birth: profile.birthDate ?? "-", learnerNo };
  const docNo = `제 ${DOC_PREFIX[type]}-${kstYmd()}-${learnerNo} 호`;
  const toCourse = (e: EnrollmentRow): DocCourse => ({
    id: String(e.classId),
    term: e.semester,
    title: `${e.courseName} ${e.classNo}반`,
    category: e.isPractice ? "실습" : (e.category ?? "-"),
    credit: e.credit,
    period: `${e.studyStart} ~ ${e.studyEnd}`,
    grade: e.totalScore !== null && e.grade ? { letter: e.grade, total: Math.round(e.totalScore * 10) / 10 } : undefined,
    earned: e.status === "수료",
  });

  if (type === "enrollment") {
    const courses = enrollments.filter((e) => e.status === "수강 중").map(toCourse);
    if (courses.length === 0) return { kind: "message", text: "지금 수강 중인 과목이 없어 수강확인서를 발급할 수 없어요." };
    return { kind: "ok", learner, courses, payments: [], period: "", org, docNo };
  }
  if (type === "transcript") {
    const courses = enrollments
      .filter((e) => isGraded(e) && (classId === null || e.classId === classId))
      .map(toCourse);
    if (courses.length === 0) return { kind: "message", text: "성적이 확정된 과목이 없어 성적증명서를 발급할 수 없어요." };
    return { kind: "ok", learner, courses, payments: [], period: "", org, docNo };
  }
  const payments = paymentRows
    .filter(isTuitionPayment)
    .filter((p) => (year ? p.paidAt!.startsWith(year) : p.id === String(paymentId)))
    .map<DocPayment>((p) => ({ id: p.id, paidAt: p.paidAt!, title: p.title, method: p.method, amount: p.paid - p.refunded }));
  if (payments.length === 0) return { kind: "message", text: "교육비를 낸 결제가 없어 납입 증명서를 발급할 수 없어요." };
  return { kind: "ok", learner, courses: [], payments, period: year ? `${year}.01.01 ~ ${year}.12.31` : payments[0].paidAt, org, docNo };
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
  const org = db?.kind === "ok" ? db.org : (receipt?.org ?? institution);
  const issuedOn = db?.kind === "ok" ? todayKstLong() : (receipt?.issuedOn ?? issueDate);
  const learner: DocLearner = db?.kind === "ok" ? db.learner : sampleLearner;

  let body: React.ReactNode;
  if (type === "enrollment") {
    const courses = db?.kind === "ok" ? db.courses : getOngoingCourses().map(sampleCourse);
    body = (
      <>
        <LearnerTable learner={learner} />
        <CourseTable courses={courses} />
        <p className="doc-text">위 사람은 본 교육원에서 위 과목을 수강하고 있음을 확인합니다.</p>
      </>
    );
  } else if (type === "transcript") {
    const courses =
      db?.kind === "ok" ? db.courses : (id === "all" ? getFinishedCourses() : [getCourse(id)].filter((c) => c.grade)).map(sampleCourse);
    // 수료한 과목만 학점을 얻는다 (미수료는 합계에서 뺀다)
    const credits = courses.filter((c) => c.earned).reduce((s, c) => s + c.credit, 0);
    body = (
      <>
        <LearnerTable learner={learner} />
        <CourseTable courses={courses} withGrade />
        <p className="doc-foot ds-text-right">
          취득 학점 합계 {credits}학점
        </p>
        <p className="doc-text">위와 같이 성적을 증명합니다.</p>
      </>
    );
  } else if (type === "certificate") {
    const c = getCourse(id);
    body = (
      <>
        <LearnerTable learner={learner} />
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
  } else if (type === "tuition") {
    // id: 연도(2026)면 그 해 결제 전체, 결제 번호면 그 한 건
    const sample = db?.kind === "ok" ? null : getTuitionPayments(id);
    const payments: DocPayment[] =
      db?.kind === "ok"
        ? db.payments
        : sample!.payments.map((p) => ({ id: p.id, paidAt: p.paidAt ?? "-", title: p.title, method: p.method, amount: p.paid }));
    const period = db?.kind === "ok" ? db.period : sample!.period;
    if (payments.length === 0) notFound();
    const total = payments.reduce((s, p) => s + p.amount, 0);
    body = (
      <>
        <LearnerTable learner={learner} />
        <table className="doc-table ds-mt-16">
          <tbody>
            <tr>
              <th>교육기관</th>
              <td>{org.name}</td>
            </tr>
            <tr>
              <th>사업자등록번호</th>
              <td>{org.businessNo}</td>
            </tr>
            <tr>
              <th>납입 기간</th>
              <td>{period}</td>
            </tr>
          </tbody>
        </table>
        <table className="doc-table doc-table--list ds-mt-16">
          <thead>
            <tr>
              <th>납입일</th>
              <th>결제명</th>
              <th>결제 수단</th>
              <th>납입 금액</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td>{p.paidAt}</td>
                <td>{p.title}</td>
                <td>{p.method}</td>
                <td>{formatWon(p.amount)}</td>
              </tr>
            ))}
            <tr>
              <th colSpan={3}>합계</th>
              <th>{formatWon(total)}</th>
            </tr>
          </tbody>
        </table>
        <p className="doc-text">위 사람이 본 교육원에 위 금액을 교육비로 납입하였음을 증명합니다.</p>
        <p className="doc-foot">이 증명서는 연말정산 교육비 공제 신청용입니다. 환불된 금액과 평생교육바우처로 낸 금액은 들어가지 않습니다.</p>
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
                <td>{c.title}</td>
                <td>{formatWon(c.price)}</td>
              </tr>
            ))}
            {/* 과목 줄은 정가, 할인(쿠폰 · 할인가 · 장학 감면은 결제 금액에 이미 반영) 뒤 합계는 실제 결제 금액 */}
            <tr>
              <td>할인</td>
              <td>- {formatWon(p.coupon)}</td>
            </tr>
            <tr>
              <th>합계</th>
              <th>{formatWon(p.paid)}</th>
            </tr>
          </tbody>
        </table>
        <p className="doc-text">위 금액을 정히 영수합니다.</p>
        <p className="doc-foot">
          사업자등록번호 {org.businessNo} · 대표 {org.representative} · {org.address}
        </p>
      </>
    );
  }

  return (
    <>
      <div className="doc-toolbar no-print">
        <CloseButton variant="button" />
        <PrintButton />
      </div>
      <article className="doc-page">
        <p className="doc-no">{docNo}</p>
        <h1 className="doc-title">{titles[type]}</h1>
        {body}
        <p className="doc-date">{issuedOn}</p>
        <p className="doc-sign">
          {org.name}장
          <span className="doc-seal" aria-hidden>
            직인
          </span>
        </p>
        <p className="doc-foot">문의 {org.phone}</p>
      </article>
    </>
  );
}
