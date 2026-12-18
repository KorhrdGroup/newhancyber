/**
 * 메인 페이지 표시용 데이터 (index.html 퍼블리싱 샘플 그대로).
 * TODO: 공지사항·학사일정·개강 일정은 API 연동 시 서버에서 받아온다.
 */

const MAIN_IMG = "/resources/images/main";

export interface HeroSlide {
  /** 바탕·글자 색 묶음 (hero.css 의 hb-slide--{theme}) */
  theme: "blue" | "green" | "purple";
  eyebrow: string;
  title: string;
  desc: string;
  /** 오른쪽 그림 (바탕 투명) */
  art: string;
  /** 휴대폰(폭 768px 이하 — hero.css 휴대폰 배치와 같은 경계) 그림 — 관리자 배너의 모바일 이미지(DB 036), 없으면 art */
  artMobile?: string;
  /** 없으면 링크·자세히보기 없는 슬라이드 */
  href?: string;
}

/** 메인 배너 — 글자는 코드, 오른쪽 그림만 파일 (예전엔 글자까지 한 장짜리 그림이었음) */
export const heroSlides: HeroSlide[] = [
  {
    theme: "blue",
    eyebrow: "교육부 평가인정 학점은행제 기관",
    title: "한평생원격교육원",
    desc: "배움의 과정, 한평생이 함께합니다.",
    art: `${MAIN_IMG}/hero-art-01.png`,
  },
  {
    theme: "green",
    eyebrow: "비전 있는 복지 전문직으로 커리어 전환",
    title: "사회복지사 2급",
    desc: "100% 온라인 수업으로 평생 직장 자격증을 취득해보세요!",
    art: `${MAIN_IMG}/hero-art-02.png`,
    href: "/social-worker/info",
  },
  {
    theme: "purple",
    eyebrow: "친구와 함께 시작해보세요",
    title: "친구추천 이벤트",
    desc: "친구가 수강신청하면 친구도 혜택, 나도 혜택!",
    art: `${MAIN_IMG}/hero-art-03.png`,
    href: "/event",
  },
];

/** 메인 「지금 모집 중」 한 줄 — DB 는 src/lib/courses.ts getRecruitingTerm() 이 이 모양으로 */
export interface RecruitingTerm {
  name: string;
  openingDate: string;
  applyPeriod: string;
  studyPeriod: string;
  /** 수강신청 마감 (모바일 카운트다운) — ISO, 한국 시각 */
  applyDeadline: string;
  /** 지금 수강신청을 받는 학기 (옛 main.asp 「main-lect-list」 — 받는 학기 5개까지, 개강 D-day · 개강일 · 학기 · 신청 기간 · 수강신청) */
  openTerms?: OpenTermItem[];
}

export interface OpenTermItem {
  semesterId: number;
  name: string;
  /** 개강일 YYYY-MM-DD (D-day 는 화면에서 한국 날짜로 센다) */
  studyStart: string;
  /** 11월 12일 */
  openingDate: string;
  /** 2026.10.15 ~ 2026.11.11 */
  applyPeriod: string;
}

/** DB 를 쓸 수 없을 때의 모집 정보 (코드 값 — 실제 사이트 수강신청 화면 2026-11 기준) */
export const currentTerm: RecruitingTerm = {
  name: "2026년도 2학기 4차",
  openingDate: "11월 12일",
  applyPeriod: "2026.10.15 ~ 2026.11.11",
  studyPeriod: "2026.11.12 ~ 2027.02.24",
  /** 수강신청 마감 (모바일 카운트다운) */
  applyDeadline: "2026-11-11T23:59:59+09:00",
};

export interface CourseOpening {
  semester: string;
  /** 없으면 "준비 중" */
  date?: string;
}

/** 모바일 카드 폭이 좁아 연도는 빼고 쓴다 */
export const courseOpenings: CourseOpening[] = [
  { semester: "2학기 4차", date: currentTerm.openingDate },
  { semester: "다음 개강반" },
];

export interface NoticePost {
  id: number;
  title: string;
  date: string;
  isNew?: boolean;
}

export type NoticeTabKey = "notice" | "schedule" | "practice";

export interface NoticeTab {
  key: NoticeTabKey;
  label: string;
  /** 글 상세 주소 앞부분. 원본은 /notice/1 처럼 없는 주소였다 */
  basePath: string;
  posts: NoticePost[];
}

export const noticeTabs: NoticeTab[] = [
  {
    key: "notice",
    label: "공지사항",
    basePath: "/learning-support/notice",
    posts: [
      { id: 1, title: "[2026년 11월] 카드사 무이자 할부 안내", date: "26.10.31", isNew: true },
      { id: 2, title: "[공지] 2026년도 2학기 4차(11월 12일 개강) 학사 안내", date: "26.10.28", isNew: true },
      { id: 3, title: "2026년 4분기 학습자 등록 및 학점 인정 신청 안내", date: "26.10.20" },
      { id: 4, title: "[국가평생교육진흥원] 26-4차 사회복지사 자격증 발급 안내", date: "26.10.15" },
      { id: 5, title: "[2026년 10월] 카드사 무이자 할부 안내", date: "26.10.08" },
      { id: 6, title: "[2026년 9월] 카드사 무이자 할부 안내", date: "26.10.08" },
      { id: 7, title: "[공지] 2026년도 2학기 3차(10월 15일 개강) 학사 안내", date: "26.10.01" },
    ],
  },
  {
    key: "schedule",
    label: "학사일정",
    basePath: "/learning-support/schedule",
    posts: [
      { id: 1, title: "2026년도 2학기 4차 학사일정 안내", date: "26.10.28", isNew: true },
      { id: 2, title: "2026년도 2학기 4차 중간고사 일정 안내", date: "26.10.28" },
      { id: 3, title: "2026년도 2학기 3차 기말고사 일정 안내", date: "26.10.20" },
      { id: 4, title: "2026년도 2학기 3차 학사일정 안내", date: "26.09.30" },
      { id: 5, title: "추석 연휴 학습지원센터 운영 안내", date: "26.09.18" },
      { id: 6, title: "2026년도 2학기 3차 중간고사 일정 안내", date: "26.09.11" },
      { id: 7, title: "2026년도 2학기 2차 기말고사 일정 안내", date: "26.09.04" },
    ],
  },
  {
    key: "practice",
    label: "실습공지",
    basePath: "/practice-support/notice",
    posts: [
      { id: 1, title: "2027년 1학기 사회복지현장실습 신청 안내", date: "26.10.25", isNew: true },
      { id: 2, title: "실습 기관 선정 및 서류 제출 안내", date: "26.10.18" },
      { id: 3, title: "실습 지도교수 배정 안내", date: "26.10.08" },
      { id: 4, title: "실습 보고서 제출 안내", date: "26.09.30" },
      { id: 5, title: "실습 세미나 수업 일정 안내", date: "26.09.22" },
      { id: 6, title: "실습 기관 변경 신청 절차 안내", date: "26.09.15" },
      { id: 7, title: "2026년 2학기 사회복지현장실습 오리엔테이션 안내", date: "26.09.05" },
    ],
  },
];

export interface EssentialCard {
  /** 줄바꿈 위치는 "\n" 으로 표시 */
  label: string;
  alt: string;
  icon: string;
  href: string;
  external?: boolean;
  /** 휴대폰에서 쓰는 짧은 이름 (칸이 좁아 세 줄이 되는 것만) */
  mobileLabel?: string;
  /** 줄바꿈을 데스크톱에서만 적용 */
  desktopOnlyBreak?: boolean;
}

export const essentialCards: EssentialCard[] = [
  { label: "교육원 소개", alt: "교육원 소개", icon: "check001.png", href: "/footer/about" },
  { label: "장학제도", alt: "장학제도", icon: "check002.png", href: "/footer/about#tab-scholarship" },
  { label: "학점은행", alt: "학점은행", icon: "check003.png", href: "/credit-bank/info" },
  { label: "실습지원센터", alt: "실습지원센터", icon: "check004.png", href: "/practice-support/notice" },
  { label: "자주 하는 질문", alt: "자주 하는 질문", icon: "check005.png", href: "/learning-support/faq" },
  {
    label: "사회복지사 자격증\n신청 가이드",
    mobileLabel: "자격증 신청 가이드",
    alt: "사회복지사 자격증 신청 가이드",
    icon: "check006.png",
    href: "/learning-support/forms-data-room",
    desktopOnlyBreak: true,
  },
  {
    label: "교육부 기관\n인증 확인",
    alt: "교육부 기관 인증 확인",
    icon: "check007.png",
    href: "https://www.cb.or.kr/creditbank/eduOrg/nEduOrg1_1_List.do",
    external: true,
  },
  { label: "증명서 발급", alt: "증명서 발급", icon: "check008.png", href: "/my-page/certificates" },
];

export interface SelectOption {
  value: string;
  label: string;
}

export const interestOptions: SelectOption[] = [
  { value: "social-welfare", label: "사회복지사" },
  { value: "etc", label: "기타" },
];

/** 상담 희망 시간 — 고객센터 운영시간(평일 09:00~18:00, 점심 12:00~13:00 제외) 안에서 1시간 단위 */
export const consultTimeOptions: SelectOption[] = [
  { value: "09", label: "9~10시" },
  { value: "10", label: "10~11시" },
  { value: "11", label: "11~12시" },
  { value: "13", label: "13~14시" },
  { value: "14", label: "14~15시" },
  { value: "15", label: "15~16시" },
  { value: "16", label: "16~17시" },
  { value: "17", label: "17~18시" },
];

export const quickMenuLinks = [
  { label: "원격지원", href: "/learning-support/remote-support" },
  { label: "공지사항", href: "/learning-support/notice" },
  { label: "모바일 학습가이드", href: "/learning-support/mobile-guide", active: true },
  { label: "증명서 발급", href: "/my-page/certificates" },
  { label: "서식 자료실", href: "/learning-support/forms-data-room" },
];

/** 소셜 채널 — 인스타 · 블로그는 기존 사이트와 같은 주소(SampleSideMenu), 유튜브는 준비 중(주소가 나오면 href 에) */
export const socialLinks = [
  { label: "블로그", icon: `${MAIN_IMG}/naver-blog.png`, href: "https://blog.naver.com/korhrdgroup" },
  { label: "인스타그램", icon: `${MAIN_IMG}/insta.png`, href: "https://www.instagram.com/hpsedu_official" },
  { label: "유튜브", icon: `${MAIN_IMG}/youtube.png`, href: null },
];

