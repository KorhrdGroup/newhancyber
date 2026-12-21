import { KAKAO_CHANNEL_URL } from "@/lib/contact";

/** 실습기관 목록 · 상세 위의 상담 띠 (옛 practiceOrg_inc.asp po_HelpBanner) */
export default function OrgHelp() {
  return (
    <aside className="po-help" aria-label="학습지원팀 상담">
      <p>
        <strong>실습 너무 복잡하고 어렵다면?</strong>
        전문 학습지원팀에게 도움받아보세요!
      </p>
      <a className="ds-btn ds-btn--secondary" href={KAKAO_CHANNEL_URL} target="_blank" rel="noopener noreferrer">
        카카오톡 상담하기
      </a>
    </aside>
  );
}
