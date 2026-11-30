import type { SVGProps } from "react";

/**
 * 휴대폰 헤더 · 옆 메뉴 · 아래 바 선 아이콘 (예전 PNG 아이콘 대신, 2026-11-24).
 * 24 칸 기준 선 굵기 1.8, 색은 글자색(currentColor)을 따른다.
 */
const paths = {
  menu: <path d="M4 6.5h16M4 12h16M4 17.5h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  apply: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4.5h6M9 12l2 2 4-4" />
    </>
  ),
  cart: (
    <>
      <path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6" />
      <circle cx="9.5" cy="19.5" r="1.3" />
      <circle cx="17" cy="19.5" r="1.3" />
    </>
  ),
  receipt: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c1.5-4 4.5-5.5 8-5.5s6.5 1.5 8 5.5" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="m9 14-1.5 7L12 19l4.5 2L15 14" />
    </>
  ),
  cap: <path d="M2.5 9 12 4.5 21.5 9 12 13.5zM6 11v5c3.5 2.7 8.5 2.7 12 0v-5M21.5 9v5.5" />,
  briefcase: <path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16" />,
  book: <path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5zM12 6v13.5" />,
  home: <path d="M4 10.5 12 4l8 6.5V20H4zM10 20v-5h4v5" />,
  headset: (
    <>
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3.5" y="13" width="4" height="6" rx="1.5" />
      <rect x="16.5" y="13" width="4" height="6" rx="1.5" />
    </>
  ),
  play: (
    <>
      <rect x="3" y="5" width="18" height="12" rx="2" />
      <path d="m10.5 8.5 4 2.5-4 2.5zM8 21h8" />
    </>
  ),
  phone: <path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z" />,
  chat: (
    <path d="M12 4c4.7 0 8.5 3 8.5 6.8s-3.8 6.7-8.5 6.7c-.8 0-1.6-.1-2.4-.3L5.5 19.5l1-3.5C4.6 14.8 3.5 12.9 3.5 10.8 3.5 7 7.3 4 12 4z" />
  ),
};

export type MobileIconName = keyof typeof paths;

export default function MobileIcon({ name, ...props }: { name: MobileIconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}
