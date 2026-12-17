"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  type AboutPhones,
  DirectionsTab,
  FeaturesTab,
  GreetingTab,
  MOBILE_SCHOLARSHIP_ID,
  MobileAboutContent,
  PhilosophyTab,
  ScholarshipTab,
} from "./AboutContent";
import ButtonTabs from "@/components/common/ButtonTabs";

const tabs = [
  { key: "greeting", label: "인사말", Panel: GreetingTab },
  { key: "philosophy", label: "교육 이념", Panel: PhilosophyTab },
  { key: "features", label: "교육원 특징", Panel: FeaturesTab },
  { key: "scholarship", label: "장학제도", Panel: ScholarshipTab },
  { key: "directions", label: "오시는길", Panel: DirectionsTab },
] as const;

type TabKey = (typeof tabs)[number]["key"];

const isTabKey = (value: string): value is TabKey => tabs.some((tab) => tab.key === value);

const subscribeHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/** 주소의 #tab-xxx 로 열 탭 (사이트맵·메인 "장학제도" 카드가 이 주소로 들어온다) */
function useHashTab(): TabKey | null {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => "",
  );
  const name = hash.startsWith("#tab-") ? hash.slice("#tab-".length) : "";
  return isTabKey(name) ? name : null;
}

const subscribePopState = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};

/** 주소의 ?tab=xxx 로 열 탭 — 해시와 달리 탭 위치로 내려가지 않고 페이지 맨 위에서 보여 준다 (메인 '수강 혜택' 띠) */
function useQueryTab(): TabKey | null {
  const search = useSyncExternalStore(
    subscribePopState,
    () => window.location.search,
    () => "",
  );
  const name = new URLSearchParams(search).get("tab") ?? "";
  return isTabKey(name) ? name : null;
}

/** 교육원 소개 탭 (데스크톱). 모바일은 탭 없이 MobileAboutContent 를 보여준다. */
export default function AboutTabs({ phones }: { phones: AboutPhones }) {
  const hashTab = useHashTab();
  const queryTab = useQueryTab();
  const [selected, setSelected] = useState<TabKey | null>(null);
  const activeTab = selected ?? hashTab ?? queryTab ?? "greeting";

  // 해시가 바뀌면(사이트맵 링크·뒤로가기 등) 클릭으로 고른 탭을 버리고 해시 탭을 따른다
  useEffect(() => {
    const onHashChange = () => setSelected(null);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  const navRef = useRef<HTMLElement>(null);

  // 해시로 들어오면 탭 네비게이션이 보이게 스크롤 (원본: nav 위치 - 100px)
  useEffect(() => {
    if (!hashTab || !navRef.current) return;
    const top = navRef.current.getBoundingClientRect().top + window.scrollY - 100;
    window.scrollTo({ top, behavior: "smooth" });
  }, [hashTab]);

  // 휴대폰은 탭이 없으므로 장학제도로 들어오면(#tab- · ?tab= 모두) 그 자리로 내린다
  const linkedTab = hashTab ?? queryTab;
  useEffect(() => {
    if (linkedTab !== "scholarship") return;
    document.getElementById(MOBILE_SCHOLARSHIP_ID)?.scrollIntoView();
  }, [linkedTab]);

  return (
    <>
      <MobileAboutContent phones={phones} />

      <div className="container lx-page lx-page--top lx-page--plain about-page desktop-only">
        <h1 className="page-title">교육원 소개</h1>
        <p className="lx-desc">한평생원격교육원의 인사말, 교육 이념, 특징, 장학제도, 오시는 길을 안내합니다.</p>

        <nav ref={navRef} className="about-nav" aria-label="교육원 소개">
          <ButtonTabs
            variant="line"
            className="about-tabs"
            items={[...tabs]}
            active={activeTab}
            onSelect={(key) => setSelected(key as TabKey)}
          />
        </nav>

        {tabs.map(({ key, Panel }) => (
          <div key={key} id={`tab-${key}`} hidden={key !== activeTab}>
            <Panel phones={phones} />
          </div>
        ))}
      </div>
    </>
  );
}
