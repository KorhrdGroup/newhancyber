"use client";

/** SNS 채널 링크 (새 창). 주소가 아직 없는 채널(href 가 null)은 누르면 준비 중이라고 알린다 */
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
    <a
      href="#"
      role="button"
      className={className}
      onClick={(e) => {
        e.preventDefault();
        alert(`${label}는 준비 중이에요.`);
      }}
    >
      {children}
    </a>
  );
}
