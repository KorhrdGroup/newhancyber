import type { Metadata } from "next";
import RegisterContent from "@/components/course-registration/RegisterContent";
import MobilePageBanner from "@/components/layout/MobilePageBanner";
import { getRegisterData } from "@/lib/courses";
import { callCentersOf, getLayoutSite } from "@/lib/site";

export const metadata: Metadata = { title: "수강신청" };

/** 수강신청 — 학기 · 과목은 LMS 「학사일정 관리 · 차수 관리 · 과목 관리」(DB). DB 를 쓸 수 없으면 샘플 */
export default async function CourseRegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [data, sp, site] = await Promise.all([getRegisterData(), searchParams, getLayoutSite()]);
  // ?t=학기 번호 — 메인 「수강신청 받는 학기」 줄이 그 학기 탭으로 보낸다
  const t = typeof sp.t === "string" && /^\d{1,9}$/.test(sp.t) ? `semester-${sp.t}` : undefined;
  return (
    <>
      <MobilePageBanner name="register" text="수강신청" />
      <RegisterContent data={data} initialSemester={t} phone={callCentersOf(site.info).registration.phone} />
    </>
  );
}
