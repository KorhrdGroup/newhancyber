"use client";

/** SNS 채널 링크 (새 창). 주소가 아직 없는 채널(href 가 null)은 흐린 아이콘으로 두고 「준비 중」 풍선 도움말만 (알림창 없음) */
export default function SocialLink({
  label,
  href,
  className,
  children,
}: {
  label: string;
  href: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  if (href) {
    return (
      <a href={href} className={className} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <span
      className={className ? `${className} social-link-off` : "social-link-off"}
      role="link"
      aria-disabled="true"
      aria-label={`${label} (준비 중)`}
      title={`${label} 준비 중`}
    >
      {children}
    </span>
  );
}
