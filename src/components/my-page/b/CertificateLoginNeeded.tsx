import Link from "next/link";

/** 증명서 발급 — 로그인 안 함 안내 (돌아올 주소 next) */
export default function CertificateLoginNeeded({ next }: { next: string }) {
  return (
    <div className="cr-empty">
      <p>증명서는 로그인한 뒤 발급받을 수 있어요.</p>
      <p className="ds-mt-16">
        <Link href={`/member/login?next=${encodeURIComponent(next)}`} className="ds-btn ds-btn--primary">
          로그인
        </Link>
      </p>
    </div>
  );
}
