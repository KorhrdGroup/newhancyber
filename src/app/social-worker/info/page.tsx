import type { Metadata } from "next";
import ConsultationFloatingBar from "@/components/social-worker/ConsultationFloatingBar";
import ConsultationOptions from "@/components/social-worker/ConsultationOptions";
import PaddinglessMain from "@/components/social-worker/PaddinglessMain";
import SocialWorkerLanding from "@/components/social-worker/SocialWorkerLanding";
import { callCentersOf, getLayoutSite } from "@/lib/site";

export const metadata: Metadata = { title: "사회복지사란?" };

export default async function SocialWorkerInfoPage() {
  const { registration } = callCentersOf((await getLayoutSite()).info);
  return (
    <>
      <div className="mobile-social-worker-banner mobile-only" style={{ position: "relative" }}>
        <div className="mobile-social-worker-title-banner">
          <span className="mobile-social-worker-title-text">사회복지사란?</span>
        </div>
        <SocialWorkerLanding />
        <ConsultationOptions variant="mobile" phone={registration.phone} />
      </div>
      <PaddinglessMain>
        <section className="page-header-banner desktop-only" style={{ position: "relative" }}>
          <SocialWorkerLanding />
          <ConsultationOptions variant="desktop" phone={registration.phone} />
        </section>
      </PaddinglessMain>
      <ConsultationFloatingBar />
    </>
  );
}
