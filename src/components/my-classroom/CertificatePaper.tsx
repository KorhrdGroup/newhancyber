import type { CertificatePrint } from "@/lib/db/certificates";
import "@/styles/certificate.css";

/** 학습 시간 — 「90시간」 · 「17시간 15분」 (콘텐츠가 없으면 -) */
function hoursText(seconds: number): string {
  // 전체 분을 먼저 반올림한 뒤 나눈다 (「1시간 60분」 같은 모양이 나오지 않게)
  const total = Math.round(seconds / 60);
  if (total <= 0) return "-";
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

/**
 * 수료증 한 장 — LMS 「수료증 관리 › 미리보기」(newhancyber-lms lect/certi_mng/[id]/preview)와 같은 칸 · 배치.
 * 본문 · 이름 같은 글자는 모두 React 글자로 넣는다(HTML 로 해석하지 않는다). 본문 줄바꿈은 CSS 로 살린다.
 */
export default function CertificatePaper({ print, issuedOn }: { print: CertificatePrint; issuedOn: string }) {
  const img = (slug: "background" | "stamp", v: string) => `/certificate-images/${print.templateId}/${slug}?v=${encodeURIComponent(v)}`;
  const issuer = print.issuerName;
  return (
    // 좁은 화면에서 옆으로 스크롤되므로 키보드로도 들어갈 수 있게
    <div className="cert-stage" tabIndex={0} role="region" aria-label="수료증 보기">
      <article
        className="cert-paper"
        style={print.backgroundVersion ? { backgroundImage: `url(${img("background", print.backgroundVersion)})` } : undefined}
        aria-labelledby="cert-title"
      >
        <p className="cert-no">제 {print.issueNo}</p>
        {/* 글자는 붙여 쓰고 CSS 로 벌린다 — 화면 낭독기가 한 낱말로 읽게 */}
        <h1 id="cert-title" className="cert-title">
          수료증
        </h1>
        <dl className="cert-items">
          <div>
            <dt className="cert-wide">성명</dt>
            <dd>{print.memberName}</dd>
          </div>
          <div>
            <dt className="cert-wide">과목</dt>
            <dd>{print.courseName}</dd>
          </div>
          <div>
            <dt>수강 기간</dt>
            <dd>{print.studyStart && print.studyEnd ? `${print.studyStart} ~ ${print.studyEnd}` : "-"}</dd>
          </div>
          <div>
            <dt>학습 시간</dt>
            <dd>{hoursText(print.learningSeconds)}</dd>
          </div>
        </dl>
        <p className="cert-body">{print.bodyText}</p>
        <p className="cert-date">{issuedOn}</p>
        <p className={issuer.length > 22 ? "cert-issuer longer" : issuer.length > 14 ? "cert-issuer long" : "cert-issuer"}>
          <span className="cert-issuer-name">
            {issuer}
            {print.stampVersion && <img src={img("stamp", print.stampVersion)} alt="직인" className="cert-stamp" />}
          </span>
        </p>
      </article>
    </div>
  );
}
