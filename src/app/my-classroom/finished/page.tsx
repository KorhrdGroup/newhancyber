import type { Metadata } from "next";
import MobilePageBanner from "@/components/layout/MobilePageBanner";
import FinishedCourses from "@/components/my-classroom/FinishedCourses";

export const metadata: Metadata = { title: "종료된 과목 - 나의 강의실" };

/** 종료된 과목 — 학기 탭 · 검색은 주소(?s · q · st)로 */
export default async function FinishedCoursesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <MobilePageBanner name="my-classroom" text="종료된 과목" />
      <FinishedCourses searchParams={await searchParams} />
    </>
  );
}
