import "@/styles/about.css";
import type { Metadata } from "next";
import AboutTabs from "@/components/footer/AboutTabs";
import MobilePageBanner from "@/components/layout/MobilePageBanner";
import { callCentersOf, getLayoutSite } from "@/lib/site";

export const metadata: Metadata = { title: "교육원 소개" };

export default async function AboutPage() {
  const { registration, support } = callCentersOf((await getLayoutSite()).info);
  return (
    <>
      <MobilePageBanner name="about" text="교육원소개" />
      <main className="wrapper">
        <AboutTabs phones={{ registration: registration.phone, support: support.phone }} />
      </main>
    </>
  );
}
