import type { Metadata } from "next";
import { callCentersOf, getLayoutSite } from "@/lib/site";
import FindUserForms from "@/components/member/FindUserForms";
import { previewScreens } from "@/lib/previewScreens";

export const metadata: Metadata = { title: "아이디 찾기/비밀번호 재발급" };

export default async function FindUserPage() {
  const { support } = callCentersOf((await getLayoutSite()).info);
  return (
    <main className="wrapper">
      <div className="container member-page">
        <h1 className="member-title">아이디 찾기/비밀번호 재발급</h1>
        <FindUserForms preview={previewScreens()} />

        <div className="member-help">
          <p className="member-help-item">
            휴대폰 번호 변경 등 로그인에 문제가 있을 경우
            <br />
            <a href={`tel:${support.phone}`} className="member-help-phone">
              학습지원센터 {support.phone}
            </a>
            으로 문의바랍니다.
          </p>
          <p className="member-help-item">
            <strong>운영시간 {support.hours}</strong>
            <br />
            <small>
              점심시간 {support.lunch} 제외{support.closed && `, ${support.closed}`}
            </small>
          </p>
        </div>
      </div>
    </main>
  );
}
