import Link from "next/link";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import type { AppealGroup } from "@/lib/appealRules";
import { isDbConfigured } from "@/lib/db/client";
import { listMyAppealClasses, listMyAppealExams } from "@/lib/db/appeals";
import { myPageAppealTabs } from "@/lib/navigation";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";
import AppealForm, { type AppealFormClass, type AppealFormExam } from "./AppealForm";
import Guide from "./Guide";

const backOf = { exam: "/my-page/appeals", etc: "/my-page/appeals/etc" } as const;

/** 한국 날짜 YYYY-MM-DD */
const kstToday = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10).replaceAll("-", ".");

async function Body({ group }: { group: AppealGroup }) {
  const backHref = backOf[group];
  if (!isDbConfigured()) return <AppealForm group={group} exams={[]} classes={[]} backHref={backHref} today={kstToday()} sample />;
  const member = await loadCurrentMember();
  if (member === null) {
    return (
      <div className="cr-empty">
        <p>이의신청은 로그인한 뒤 할 수 있어요.</p>
        <p className="ds-mt-16">
          <Link href={`/member/login?next=${encodeURIComponent(`${backHref}/new`)}`} className="ds-btn ds-btn--primary">
            로그인
          </Link>
        </p>
      </div>
    );
  }
  const unavailable = <p className="cr-empty">지금은 신청서를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>;
  if (member === "failed") return unavailable;
  let exams: AppealFormExam[] = [];
  let classes: AppealFormClass[] = [];
  try {
    if (group === "exam") exams = await listMyAppealExams(member.memberId);
    else classes = await listMyAppealClasses(member.memberId);
  } catch (err) {
    console.error("이의신청 신청서 읽기 실패", errorSummary(err));
    return unavailable;
  }
  return <AppealForm group={group} exams={exams} classes={classes} backHref={backHref} today={kstToday()} />;
}

/** U34 이의신청 쓰기 화면 — 원본처럼 신청서만. 기타 이의신청은 원본 안내 한 줄을 위에 둔다 */
export default async function AppealNew({ group }: { group: AppealGroup }) {
  await connection();
  return (
    <>
      <PageTabs items={myPageAppealTabs} />
      <Guide
        items={
          group === "exam"
            ? ["응시 기간이 끝난 중간고사 · 기말고사 · 퀴즈의 문항만 신청할 수 있어요. 성적이 확정된 과목 · 실습 과목은 신청할 수 없어요."]
            : ["수강 중이거나 수강을 마친 과목에 신청할 수 있어요. 성적이 확정된 과목 · 실습 과목은 신청할 수 없어요."]
        }
      />
      <Body group={group} />
    </>
  );
}
