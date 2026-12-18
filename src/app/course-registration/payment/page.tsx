import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PaymentForm from "@/components/course-registration/extra/PaymentForm";
import MobilePageBanner from "@/components/layout/MobilePageBanner";
import ResidentNoInput from "@/components/member/ResidentNoInput";
import { getPaymentData, parseClassIdsParam } from "@/lib/courses";
import { listSyllabusUnread } from "@/lib/db/cart";
import { readResidentState } from "@/lib/db/members";
import { getCurrentMember } from "@/lib/memberAuth";
import { previewScreens } from "@/lib/previewScreens";
import { residentMode } from "@/lib/residentNo";
import "@/styles/classroom.css";
import "@/styles/extra-pages.css";

export const metadata: Metadata = { title: "결제하기" };

/**
 * 결제하기 — ?c=4.7 (장바구니 · 수강신청에서 고른 차수 번호). 과목 · 금액은 DB 에서 지금 값으로 다시 읽는다.
 * 로그인하지 않았으면 로그인 화면으로 보냈다가 이 주소로 돌아온다. DB 설정이 없으면 샘플 화면.
 * 주민등록번호가 없는 회원은 결제 위에 입력 칸을 보이고 결제 버튼을 막는다 (사용자 결정 12/4 — 서버 액션도 다시 막는다).
 */
export default async function CoursePaymentPage({ searchParams }: { searchParams: Promise<{ c?: string | string[] }> }) {
  const { c } = await searchParams;
  const classIds = parseClassIdsParam(c);
  const data = await getPaymentData(classIds);
  if (data.needLogin) {
    const back = classIds.length ? `/course-registration/payment?c=${classIds.join(".")}` : "/course-registration/payment";
    redirect(`/member/login?next=${encodeURIComponent(back)}`);
  }
  // DB 모드에서 고른 과목이 없으면(주소를 직접 열었을 때) 장바구니에서 고르게 한다
  if (data.source === "db" && classIds.length === 0) redirect("/course-registration/cart");
  // 옛 cart.asp goPay — 장바구니에서 고른 모든 과목의 강의계획서를 열어 봐야 결제로 (DB 071, 결제 버튼도 서버가 다시 본다)
  if (data.source === "db" && (await syllabusUnread(classIds))) redirect("/course-registration/cart?syllabus=1");
  const resident = data.source === "db" ? await residentNeed() : "ok";
  const needResident = resident !== "ok";

  return (
    <>
      {/* 장바구니와 같은 파란 제목 띠 모양을 쓴다 (course-registration.css 의 mobile-cart-banner) */}
      <MobilePageBanner name="cart" text="결제하기" />
      <main className="wrapper">
        <div className="ex-page">
          <div className="ex-page-head">
            <h1 className="ex-title">결제하기</h1>
            <p className="ex-desc">수강신청 과목과 결제 금액을 확인하고 결제 수단을 골라 주세요.</p>
          </div>
          {needResident && (
            <section className="ex-box rn-box" aria-labelledby="pay-resident-title">
              <h2 className="ex-section-title" id="pay-resident-title">
                주민등록번호 입력
              </h2>
              {resident === "broken" ? (
                <p className="rn-box-desc" role="alert">
                  지금은 주민등록번호를 저장할 수 없어 결제할 수 없어요. 잠시 뒤 다시 시도하거나 학습지원센터로 문의해 주세요.
                </p>
              ) : (
                <>
                  <p className="rn-box-desc">결제하기 전에 한 번만 입력해 주세요. 저장하면 결제할 수 있어요.</p>
                  <ResidentNoInput idPrefix="pay-resident" />
                </>
              )}
            </section>
          )}
          <PaymentForm data={data} residentMissing={needResident} residentHint={resident === "missing"} preview={previewScreens()} />
        </div>
      </main>
    </>
  );
}

/**
 * 결제 전에 주민번호가 필요한지 — missing: 로그인한 회원에게 번호가 없음(입력 칸) · broken: 운영인데 암호화 키가 없음(결제 막고 안내) ·
 * ok: 이미 있음 · 키 없는 개발/미리보기 서버(건너뜀) · 로그인 전(결제 화면이 로그인으로 보냄)
 */
async function residentNeed(): Promise<"ok" | "missing" | "broken"> {
  const mode = residentMode();
  if (mode === "off") return "ok";
  if (mode === "broken") {
    console.error("RESIDENT_NO_KEY 없음(운영) — 주민번호를 받을 수 없어 결제를 막음");
    return "broken";
  }
  const member = await getCurrentMember();
  if (!member) return "ok";
  const state = await readResidentState(member.memberId);
  return state !== null && !state.hasNo ? "missing" : "ok";
}

/** 고른 차수 가운데 장바구니에서 강의계획서를 열어 보지 않은 것이 있는가 (로그인 전이면 false — 위에서 로그인으로 보냄) */
async function syllabusUnread(classIds: number[]): Promise<boolean> {
  const member = await getCurrentMember();
  if (!member) return false;
  return (await listSyllabusUnread(member.memberId, classIds)).length > 0;
}
