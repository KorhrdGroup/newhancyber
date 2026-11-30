import Link from "next/link";
import { connection } from "next/server";
import { listMyExceptionClasses, type ExceptionClassOption } from "@/lib/db/exceptions";
import { exceptionDateRange } from "@/lib/exceptionOptions";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";
import type { ExceptionType } from "../myPageDataA";
import ExceptionForm from "./ExceptionForm";

/** 각종 예외 신청서 세 화면이 같이 쓰는 몸통 — 로그인 회원의 수강 학기 · 과목을 읽어 신청서에 넘긴다 */
export default async function ExceptionPageBody({ type }: { type: ExceptionType }) {
  // 회원마다 다른 화면 — 빌드 때 한 번 만들어 굳히지 않고 요청마다 그린다(DB 설정이 없는 빌드에서 「로그인하세요」가 굳지 않게)
  await connection();
  const member = await loadCurrentMember();
  if (member === null) return <ExceptionLoginNeeded />;
  if (member === "failed") return <ExceptionUnavailable />;
  let classes: ExceptionClassOption[];
  try {
    classes = await listMyExceptionClasses(member.memberId);
  } catch (err) {
    console.error("예외 신청 — 수강 과목 읽기 실패", errorSummary(err));
    return <ExceptionUnavailable />;
  }
  // 고를 수 있는 기간 — 서버 액션 검사와 같은 함수
  const range = exceptionDateRange();
  return <ExceptionForm type={type} classes={classes} dateMin={range.min} dateMax={range.max} />;
}

export function ExceptionLoginNeeded() {
  return (
    <div className="cr-empty">
      <p>각종 예외 신청은 로그인한 뒤 이용할 수 있어요.</p>
      <p className="ds-mt-16">
        <Link href="/member/login" className="ds-btn ds-btn--primary">
          로그인
        </Link>
      </p>
    </div>
  );
}

export function ExceptionUnavailable() {
  return <p className="cr-empty">지금은 신청 화면을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>;
}
