import Link from "next/link";

/** 설문조사 화면 — 로그인 안 함 · 불러오기 실패 안내 */
export function SurveyLoginNeeded({ next }: { next: string }) {
  return (
    <div className="cr-empty">
      <p>설문조사는 로그인한 뒤 참여할 수 있어요.</p>
      <p className="ds-mt-16">
        <Link href={`/member/login?next=${encodeURIComponent(next)}`} className="ds-btn ds-btn--primary">
          로그인
        </Link>
      </p>
    </div>
  );
}

export function SurveyUnavailable() {
  return <p className="cr-empty">지금은 설문을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>;
}
