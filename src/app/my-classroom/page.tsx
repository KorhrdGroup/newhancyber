import type { Metadata } from "next";
import MobilePageBanner from "@/components/layout/MobilePageBanner";
import OngoingCourses from "@/components/my-classroom/OngoingCourses";

export const metadata: Metadata = { title: "나의 강의실" };

/** 진행 중인 과목 — 학기 탭 · 검색은 주소(?s · q · st · sd · ed)로 */
export default async function MyClassroomPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <MobilePageBanner name="my-classroom" text="나의 강의실" />
      <OngoingCourses searchParams={await searchParams} />
    </>
  );
}
