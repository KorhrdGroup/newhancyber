"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { hasMobileNav, mobileMenu, mobileQuickLinks } from "@/lib/navigation";
import { REGISTRATION_PHONE, SUPPORT_PHONE } from "@/lib/contact";
import type { SiteInfo } from "@/lib/site";
import { useMember } from "./MemberContext";
import MobileIcon from "./MobileIcons";

const MOBILE_IMG = "/resources/images/mobile";
import { useMobileMenu } from "./MobileMenuContext";

/** 모바일 헤더 + 햄버거 사이드바 (데스크톱에서는 CSS 로 숨김) */
/** info: 관리자 「기본정보 관리」 — 옆 메뉴 아래 문의 번호 (없으면 코드 값). 옆 메뉴 목록은 아이콘이 붙은 모바일 전용 구성이라 코드 그대로 */
export default function MobileHeader({ info }: { info: SiteInfo | null }) {
  const pathname = usePathname();
  const { member, signOut } = useMember();
  const { isOpen, open, close } = useMobileMenu();
  const [expanded, setExpanded] = useState<string | null>(null);

  // 사이드바가 열려 있는 동안 본문 스크롤 막기
  useBodyScrollLock(isOpen);

  return (
    <>
      <header className="mobile-header">
        <div className="mobile-header-top">
          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label="메뉴"
            onClick={open}
          >
            <MobileIcon name="menu" className="mobile-menu-toggle-icon" />
          </button>
          <Link href="/" className="mobile-logo">
            <img
              src={`${MOBILE_IMG}/mobile-logo.png`}
              alt="한평생원격교육원"
              className="mobile-logo-img"
            />
          </Link>
          {member === undefined ? (
            <span className="mobile-login-btn" aria-hidden />
          ) : member ? (
            <button type="button" className="mobile-login-btn" onClick={() => void signOut()}>
              로그아웃
            </button>
          ) : (
            <Link href="/member/login" className="mobile-login-btn">
              로그인
            </Link>
          )}
        </div>
        {hasMobileNav(pathname) && (
          <div className="mobile-nav">
            {!member && (
              <Link href="/member/signup" className="mobile-nav-item">
                회원가입
              </Link>
            )}
            <Link href="/course-registration/register" className="mobile-nav-item">
              수강신청
            </Link>
            <Link href="/my-classroom" className="mobile-nav-item">
              나의 강의실
            </Link>
          </div>
        )}
      </header>

      <div
        className={`mobile-sidebar-overlay${isOpen ? " active" : ""}`}
        onClick={close}
      />

      {/* 사이드바 안의 링크를 누르면(페이지 이동) 닫는다 */}
      <div
        className={`mobile-sidebar${isOpen ? " active" : ""}`}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) close();
        }}
      >
        <div className="mobile-sidebar-header">
          <div className="mobile-sidebar-login">
            {member ? (
              <>
                <h3>{member.name}님, 반가워요</h3>
                <div className="mobile-sidebar-buttons">
                  <button
                    type="button"
                    className="mobile-sidebar-login-btn"
                    onClick={() => {
                      close();
                      void signOut();
                    }}
                  >
                    로그아웃
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3>로그인을 해주세요</h3>
                <div className="mobile-sidebar-buttons">
                  <Link href="/member/login" className="mobile-sidebar-login-btn">
                    로그인
                  </Link>
                  <Link href="/member/signup" className="mobile-sidebar-signup-btn">
                    회원가입
                  </Link>
                </div>
              </>
            )}
          </div>
          <button type="button" className="mobile-sidebar-close" aria-label="닫기" onClick={close}>
            <MobileIcon name="close" className="mobile-sidebar-close-icon" />
          </button>
        </div>

        <div className="mobile-sidebar-quick">
          {mobileQuickLinks.map((link) => (
            <Link key={link.label} href={link.href} className="mobile-sidebar-quick-item">
              <MobileIcon name={link.icon} className="mobile-sidebar-quick-icon" />
              <span className="mobile-sidebar-quick-item-text">{link.label}</span>
            </Link>
          ))}
        </div>

        <nav className="mobile-sidebar-nav">
          {mobileMenu.map((item) => {
            const icon = (
              <MobileIcon name={item.icon} className="mobile-sidebar-nav-icon" />
            );

            if (!item.children) {
              return (
                <Link key={item.label} href={item.href} className="mobile-sidebar-nav-item">
                  {icon}
                  <span>{item.label}</span>
                </Link>
              );
            }

            const isExpanded = expanded === item.label;
            return (
              <div key={item.label}>
                <div
                  className={`mobile-sidebar-nav-item mobile-sidebar-nav-item-expandable${
                    isExpanded ? " active" : ""
                  }`}
                  onClick={() => setExpanded(isExpanded ? null : item.label)}
                >
                  <div className="mobile-sidebar-nav-left">
                    {icon}
                    <span>{item.label}</span>
                  </div>
                  <MobileIcon name="chevronDown" className="mobile-sidebar-nav-arrow" />
                </div>
                <div className={`mobile-sidebar-nav-submenu${isExpanded ? " active" : ""}`}>
                  {item.children.map((child) => (
                    <Link
                      key={child.href}
                      href={child.href}
                      className="mobile-sidebar-nav-item mobile-sidebar-nav-subitem"
                    >
                      {child.label}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="mobile-sidebar-footer">
          {/* 전화 문의: 목록 맨 끝 회색 판 (예전엔 파란 상자가 목록을 덮었다) — 누르면 바로 전화 */}
          <p className="mobile-sidebar-contact-title">전화 문의</p>
          <a href={`tel:${info?.enrollPhone ?? REGISTRATION_PHONE}`} className="mobile-sidebar-contact">
            수강신청 <b>{info?.enrollPhone ?? REGISTRATION_PHONE}</b>
          </a>
          <a href={`tel:${info?.supportPhone ?? SUPPORT_PHONE}`} className="mobile-sidebar-contact">
            학습지원 <b>{info?.supportPhone ?? SUPPORT_PHONE}</b>
          </a>
        </div>
      </div>
    </>
  );
}
