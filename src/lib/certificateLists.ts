import "server-only";
import type { CertificateRow } from "@/components/my-page/myPageDataB";
import { readEnrollments, type EnrollmentRow } from "./db/classroom";
import { listMemberPayments, listTuitionPaid } from "./db/payments";

/**
 * 마이페이지 「증명서 발급」 목록 — 로그인한 회원 자신의 수강 · 결제 (출력 창 src/app/popup/print/[docType]/[id]/page.tsx 와 같은 기준).
 */

/** 연도 주소 — 결제 번호(숫자)와 겹치지 않게 앞에 y (예: /popup/print/tuition/y2026) */
export const tuitionYearId = (year: string) => `y${year}`;

const title = (e: EnrollmentRow) => `${e.courseName} ${e.classNo}반`;
const period = (e: EnrollmentRow) => `${e.studyStart} ~ ${e.studyEnd}`;
/** 성적 확정 — 관리자 성적 보고에서 확정했고(수료 · 미수료로 바뀜) 총점 · 등급이 있는 수강 */
export const isGraded = (e: EnrollmentRow) =>
  e.gradeConfirmed && (e.status === "수료" || e.status === "미수료") && e.totalScore !== null && !!e.grade;

/** 수강 확인서를 발급할 수 있는 수강 — 수강이 시작된 것 모두 (옛 stdConfirmList.asp: 수강 중 · 수료 · 미수료, 수강 대기는 뺌) */
export const isConfirmable = (e: EnrollmentRow) => e.status === "수강 중" || e.status === "수료" || e.status === "미수료";
const STATUS_TONE: Record<string, CertificateRow["tone"]> = { "수강 중": "brand", 수료: "success", 미수료: "danger" };

/** 한 번에 발급할 수 있는 과목 수 — CertificatePicker.tsx 의 MAX 와 같게 */
const DOC_MAX = 100;
/** 출력 창 주소의 과목들 「62-75」 → 차수 번호들 (모양이 틀리거나 너무 많으면 null) */
export function parseDocIds(id: string): number[] | null {
  if (!/^\d{1,9}(-\d{1,9})*$/.test(id)) return null;
  const ids = [...new Set(id.split("-").map(Number))].filter((n) => n > 0);
  return ids.length > 0 && ids.length <= DOC_MAX ? ids : null;
}

const row = (e: EnrollmentRow) => ({ id: String(e.classId), term: e.semester, title: title(e), period: period(e), credit: e.credit });

/** 수강 확인서 — 수강 중 · 수료 · 미수료 과목 (골라서 한 장으로) */
export async function enrollmentRows(memberId: number): Promise<CertificateRow[]> {
  return (await readEnrollments(memberId))
    .filter(isConfirmable)
    .map((e) => ({ ...row(e), status: e.status, tone: STATUS_TONE[e.status] ?? "neutral", printHref: `/popup/print/enrollment/${e.classId}` }));
}

/** 성적 증명서 — 성적이 확정된 과목만 발급, 나머지는 「성적 미확정」 */
export async function transcriptRows(memberId: number): Promise<CertificateRow[]> {
  return (await readEnrollments(memberId)).map((e) =>
    isGraded(e)
      ? { ...row(e), status: `성적 확정 (${e.grade})`, tone: "success", printHref: `/popup/print/transcript/${e.classId}` }
      : { ...row(e), status: "성적 미확정", tone: "neutral" },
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

/** 교육비 납입 증명서 — 결제 건과 뗄 수 있는 해(돈을 낸 날 기준, 최근 해부터). 무엇을 넣는지는 listTuitionPaid */
export async function tuitionPayments(memberId: number): Promise<{ payments: TuitionPaymentRow[]; years: string[] }> {
  const [all, paid] = await Promise.all([listMemberPayments(memberId), listTuitionPaid(memberId)]);
  const payments = all.flatMap((p) => {
    const lines = paid.filter((l) => l.paymentId === p.id);
    if (lines.length === 0) return [];
    const [first, last] = [lines[0].paidAt, lines[lines.length - 1].paidAt];
    return [{ id: p.id, title: p.title, paidAt: first === last ? first : `${first} ~ ${last}`, method: p.method, amount: lines.reduce((n, l) => n + l.amount, 0), status: p.status }];
  });
  const years = [...new Set(paid.map((l) => l.paidAt.slice(0, 4)))].sort().reverse();
  return { payments, years };
}
