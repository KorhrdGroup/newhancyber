"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SocialLink from "@/components/common/SocialLink";
import { useMobileMenu } from "@/components/layout/MobileMenuContext";
import { KAKAO_CHANNEL_URL } from "@/lib/contact";
import { quickMenuLinks, socialLinks } from "./homeData";

/** 이 높이(px) 이상 스크롤하면 TOP 버튼을 보인다 */
const TOP_BUTTON_THRESHOLD = 300;

/**
 * 데스크톱 플로팅 메뉴(빠른 메뉴·빠른 상담·소셜·TOP) + 모바일 하단 플로팅 메뉴.
 * 모바일 사이드바가 열려 있으면 둘 다 숨긴다.
 */
export default function FloatingMenu({ phone }: { /** 수강신청 문의 번호 (관리자 「기본정보 관리」) */ phone: string }) {
  const { isOpen: isSidebarOpen } = useMobileMenu();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > TOP_BUTTON_THRESHOLD);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const hidden = isSidebarOpen ? " hidden" : "";

  return (
    <>
      <div className={`floating-menu${hidden}${showTop ? " is-scrolled" : ""}`}>
        <div className="floating-quick-menu">
          <div className="quick-menu-header">빠른 메뉴</div>
          <ul className="quick-menu-list">
            {quickMenuLinks.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className={link.active ? "active" : undefined}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* 빠른 상담 · SNS 를 한 줄로 쌓아 간격을 고정 (전에는 각자 top 값을 따로 줘서 높이가 바뀌면 겹쳤다) */}
        <div className="floating-right">
          <div className="floating-consultation">
            <div className="consultation-content">
              <div className="consultation-subtitle">처음 오셨나요?</div>
              <div className="consultation-title">빠른 상담</div>
              {/* 원본처럼 줄을 나눠 크게 보여 준다 (하이픈 뒤에서 줄바꿈) */}
              <a href={`tel:${phone}`} className="consultation-phone">
                {phone.split(/(?<=-)/).map((part) => (
                  <div key={part} className="phone-number">
                    {part}
                  </div>
                ))}
              </a>
            </div>
            <a href={KAKAO_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="consultation-kakao-btn">
              <img src="/resources/images/main/kakaotalkFloting.png" alt="카카오톡" className="kakao-icon" />
              <span>카톡 상담</span>
            </a>
          </div>

          <div className="floating-social">
            {socialLinks.map((social) => (
              <SocialLink key={social.label} label={social.label} href={social.href} className="social-item">
                <img src={social.icon} alt={social.label} className="social-icon" />
                <span>{social.label}</span>
              </SocialLink>
            ))}
          </div>
        </div>

        <button
          type="button"
          className={`floating-top-btn${showTop ? " show" : ""}`}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <img src="/resources/images/main/button_top.png" alt="TOP" className="top-btn-img" />
        </button>
      </div>

      {/* 모바일 아래 바: 바닥에 붙은 초록 · 노랑 · 파랑 세 칸 */}
      <div className={`mobile-bottom-floating-menu${hidden}`}>
        <a href={`tel:${phone}`} className="mobile-floating-btn mobile-floating-btn-phone">
          <img src="/resources/images/mobile/mobile-phone.png" alt="" className="mobile-floating-icon" />
          <span className="mobile-floating-text">전화상담</span>
        </a>
        <a href={KAKAO_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="mobile-floating-btn mobile-floating-btn-kakao">
          <img src="/resources/images/mobile/mobile-kakaotalk.png" alt="" className="mobile-floating-icon" />
          <span className="mobile-floating-text">카톡상담</span>
        </a>
        {/* 원본은 href="#" — 장바구니 페이지가 있어 연결 */}
        <Link href="/course-registration/cart" className="mobile-floating-btn mobile-floating-btn-cart">
          <img src="/resources/images/mobile/mobile-cart.png" alt="" className="mobile-floating-icon" />
          <span className="mobile-floating-text">장바구니</span>
        </Link>
      </div>
    </>
  );
}
