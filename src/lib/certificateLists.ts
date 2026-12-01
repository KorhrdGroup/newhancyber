import "server-only";
import type { CertificateRow } from "@/components/my-page/myPageDataB";
import { readEnrollments, type EnrollmentRow } from "./db/classroom";
import { listMemberPayments } from "./db/payments";

/**
 * 마이페이지 「증명서 발급」 목록 — 로그인한 회원 자신의 수강 · 결제 (출력 창 src/app/popup/print/[docType]/[id]/page.tsx 와 같은 기준).
 */

/**
 * 교육비 납입 증명서에 넣는 결제 — 연말정산용이라 보수적으로(Opus 리뷰 12/1):
 *  - 환불이 끝났거나 없는 결제만 (환불 접수 · 진행 중은 끝난 뒤 금액이 바뀌어 뺀다)
 *  - 평생교육바우처(나라 지원금)로 낸 결제는 뺀다 — 본인이 낸 교육비가 아니라서
 *  - 금액 = 결제 금액 − 환불 금액 > 0
 */
export const TUITION_STATUSES = ["결제 완료", "부분 환불", "환불 반려", "환불 완료"];
export const isTuitionPayment = (p: { paidAt?: string; status: string; method: string; paid: number; refunded: number }) =>
  !!p.paidAt && TUITION_STATUSES.includes(p.status) && !p.method.includes("바우처") && p.paid - p.refunded > 0;
/** 연도 주소 — 결제 번호(숫자)와 겹치지 않게 앞에 y (예: /popup/print/tuition/y2026) */
export const tuitionYearId = (year: string) => `y${year}`;

const title = (e: EnrollmentRow) => `${e.courseName} ${e.classNo}반`;
const period = (e: EnrollmentRow) => `${e.studyStart} ~ ${e.studyEnd}`;
/** 성적 확정 — 관리자 성적 보고에서 확정했고(수료 · 미수료로 바뀜) 총점 · 등급이 있는 수강 */
export const isGraded = (e: EnrollmentRow) =>
  e.gradeConfirmed && (e.status === "수료" || e.status === "미수료") && e.totalScore !== null && !!e.grade;

/** 수강 확인서 — 수강 중인 과목 (한 장에 모두 나온다) */
export async function enrollmentRows(memberId: number): Promise<CertificateRow[]> {
  return (await readEnrollments(memberId))
    .filter((e) => e.status === "수강 중")
    .map((e) => ({ id: String(e.classId), term: e.semester, title: title(e), period: period(e), status: "수강 중", tone: "brand", printHref: "/popup/print/enrollment/all" }));
}

/** 성적 증명서 — 성적이 확정된 과목만 발급, 나머지는 「성적 미확정」 */
export async function transcriptRows(memberId: number): Promise<CertificateRow[]> {
  return (await readEnrollments(memberId)).map((e) =>
    isGraded(e)
      ? { id: String(e.classId), term: e.semester, title: title(e), period: period(e), status: `성적 확정 (${e.grade})`, tone: "success", printHref: `/popup/print/transcript/${e.classId}` }
      : { id: String(e.classId), term: e.semester, title: title(e), period: period(e), status: "성적 미확정", tone: "neutral" },
  );
}

export interface TuitionPaymentRow {
  id: string;
  title: string;
  paidAt: string;
  method: string;
  /** 실제로 낸 금액 = 결제 금액 − 환불 금액 */
  amount: number;
  status: string;
}

/** 교육비 납입 증명서 — 결제 건과 뗄 수 있는 해(결제일 기준, 최근 해부터) */
export async function tuitionPayments(memberId: number): Promise<{ payments: TuitionPaymentRow[]; years: string[] }> {
  const payments = (await listMemberPayments(memberId))
    .filter(isTuitionPayment)
    .map((p) => ({ id: p.id, title: p.title, paidAt: p.paidAt!, method: p.method, amount: p.paid - p.refunded, status: p.status }));
  const years = [...new Set(payments.map((p) => p.paidAt.slice(0, 4)))].sort().reverse();
  return { payments, years };
}
