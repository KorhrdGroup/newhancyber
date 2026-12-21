"use client";

import { useEffect, useState, useSyncExternalStore, useTransition, type MouseEvent } from "react";
import { addToCart } from "@/app/course-registration/cart/actions";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useMobileMenu } from "@/components/layout/MobileMenuContext";
import { formatPrice, registerDiscount, sampleLectureHref, syllabusHref, type RegisterCourse, type RegisterData } from "./courseData";
import { openPopup } from "@/components/my-classroom/PopupButton";
import Link from "next/link";
import ButtonTabs from "@/components/common/ButtonTabs";
import ConsultDialog from "@/components/home/ConsultDialog";
import "@/styles/classroom.css";
import "@/styles/extra-pages.css";

const noopSubscribe = () => () => {};

type Course = RegisterCourse;

interface MajorPopupState {
  course: Course;
  top: number;
  left: number;
}

/** 전공구분 배지(types) · 마감 표시 — 둘 다 없으면 「-」 */
function CourseBadges({ course, types }: { course: Course; types: string[] }) {
  if (types.length === 0 && !course.statusLabel) return <span className="rg-badges">-</span>;
  return (
    <span className="rg-badges">
      {course.statusLabel && <span className="ds-badge ds-badge--neutral">{course.statusLabel}</span>}
      {types.map((type) => (
        <span key={type} className="ds-badge ds-badge--neutral">
          {type}
        </span>
      ))}
    </span>
  );
}

/** 고른 과목 한 줄: 이름 · 수강료 · 빼기 (PC 요약 상자와 휴대폰 아래 메뉴가 같이 쓴다) */
function PickedItem({ course, onRemove }: { course: Course; onRemove: () => void }) {
  return (
    <li className="rg-picked-item">
      <span className="rg-picked-name">{course.name}</span>
      <span className="rg-picked-price">{formatPrice(course.fee)}원</span>
      <button type="button" className="rg-picked-remove" aria-label={`${course.name} 빼기`} onClick={onRemove}>
        ×
      </button>
    </li>
  );
}

/**
 * 수강신청 (원본 register.html 본문 + 인라인 스크립트) — 디자인 시스템 표 · 탭 · 버튼.
 * 학기 · 과목은 data(LMS 학사일정 · 차수 · 과목, DB 가 없으면 샘플). 고르는 열쇠는 차수(class_id) — 장바구니 · 결제가 그대로 쓴다.
 */
export default function RegisterContent({ data, initialSemester, phone }: { data: RegisterData; initialSemester?: string; phone: string }) {
  const { semesters, categoryTabs } = data;
  // 메인 「수강신청」 줄에서 고른 학기 탭으로 연다 (옛 lectClsList.asp?tab_idx=) — 없는 학기면 첫 학기
  const [activeSemester, setActiveSemester] = useState(
    semesters.find((s) => s.key === initialSemester)?.key ?? semesters[0]?.key ?? "",
  );
  /** 과목 구분 — 1차 탭, 그 아래 2차 탭 ("all" = 전체) */
  const [category, setCategory] = useState<string>("all");
  const [subCategory, setSubCategory] = useState<string>("all");
  /** 고른 순서대로 쌓이는 과목 열쇠 (요약·플로팅 메뉴 순서) */
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [majorPopup, setMajorPopup] = useState<MajorPopupState | null>(null);
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const { isOpen: isSidebarOpen } = useMobileMenu();
  const router = useRouter();
  const [isAdding, startAdding] = useTransition();
  // 알림창(alert) 대신 장바구니 · 수강신청 버튼 위 안내 (PC 오른쪽 상자 · 휴대폰 아래 메뉴 둘 다)
  // cart: 일부라도 담겼으면 「장바구니 보기」 링크를 붙인다 (못 담은 과목이 고른 목록에 남아 다시 눌러도 같은 안내가 나오므로)
  const [notice, setNotice] = useState<{ text: string; n: number; cart?: boolean } | null>(null);
  const say = (text: string, cart = false) => setNotice((prev) => ({ text, n: (prev?.n ?? 0) + 1, cart }));
  /** 장학 안내 버튼 → 간편 상담신청 창 (옛 lclOpenConsult) */
  const [consultOpen, setConsultOpen] = useState(false);
  const openConsult = () => setConsultOpen(true);
  /** 과목명 검색 (옛 lectClsList.asp schClsByLectNm — 지금 고른 구분 탭 안에서) */
  const [keyword, setKeyword] = useState("");
  /**
   * 「장바구니」 · 「수강신청」 — 고른 차수를 장바구니(회원별 DB)에 담고 장바구니 화면으로. 고른 게 없으면 그냥 장바구니로 간다.
   * 옛 사이트도 「수강신청」은 장바구니로 갔다(goCartPage) — 결제는 장바구니에서 강의계획서를 모두 확인한 뒤에만 (DB 071).
   * 담기 전 검사(같은 과목)는 서버가 한다. 샘플(DB 없음)은 담지 않고 넘어가기만 한다.
   */
  const goCart = () => {
    const classIds = selectedCourses.map((c) => c.classId).filter((id): id is number => id !== null);
    setNotice(null);
    if (classIds.length === 0) {
      router.push("/course-registration/cart");
      return;
    }
    startAdding(async () => {
      const result = await addToCart(classIds);
      // 장바구니는 회원별(DB) — 로그인하고 수강신청 화면으로 돌아와 다시 담는다
      if (result.needLogin) {
        router.push(`/member/login?next=${encodeURIComponent("/course-registration/register")}`);
        return;
      }
      // 다 담았으면 조용히 넘어가고, 일부만 담았거나 못 담았으면 까닭을 알린다
      // 일부만 담았으면 장바구니 화면에서 까닭을 볼 수 없으니 여기 머물러 안내하고 「장바구니 보기」 링크를 둔다
      if (!result.ok || result.message !== "장바구니에 담았어요.") {
        say(result.message, result.ok);
        return;
      }
      router.push("/course-registration/cart");
    });
  };

  /**
   * 「수강신청」 — 옛 goCartPage 처럼 장바구니를 거친다(고른 과목을 담고 장바구니로). 고른 과목이 없으면 안내.
   * 샘플(DB 없음)은 결제하기 샘플 화면으로 넘어가기만 한다.
   */
  const goPayment = () => {
    if (data.source === "sample") {
      router.push("/course-registration/payment");
      return;
    }
    if (selectedCourses.length === 0) {
      say("수강신청할 과목을 골라 주세요.");
      return;
    }
    goCart();
  };

  /** 안내 줄 — 장바구니 보기 링크 (PC 오른쪽 상자 · 휴대폰 아래 메뉴) */
  const noticeBody = (cls: string) =>
    notice && (
      <div key={notice.n} className={cls} role="alert">
        <p>
          {notice.text}
          {notice.cart && (
            <>
              {" "}
              <Link href="/course-registration/cart">장바구니 보기</Link>
            </>
          )}
        </p>
      </div>
    );

  // 이 학기에 열리는 과목 (샘플은 모든 학기 "*")
  const semesterCourses = data.courses.filter((c) => c.semesterKey === "*" || c.semesterKey === activeSemester);
  // 과목 구분 탭은 이 학기에 과목이 있는 것만
  const visibleTabs = categoryTabs.filter((t) => t.key === "all" || semesterCourses.some((c) => c.categories.some((p) => p.top === t.key)));
  const subTabs = (visibleTabs.find((t) => t.key === category)?.subs ?? []).filter((s) =>
    semesterCourses.some((c) => c.categories.some((p) => p.top === category && p.sub === s.key)),
  );
  /** 과목이 지금 고른 탭에 드는 줄 */
  const pathsHere = (course: Course) => course.categories.filter((p) => p.top === category && (subCategory === "all" || p.sub === subCategory));
  const inCategory = category === "all" ? semesterCourses : semesterCourses.filter((course) => pathsHere(course).length > 0);
  const needle = keyword.trim().toLowerCase();
  const filteredCourses = needle ? inCategory.filter((course) => course.name.toLowerCase().includes(needle)) : inCategory;
  /** 전공구분 — 같은 과목도 전공마다 달라서 2차 탭을 골랐을 때 그 줄의 3차 이름만 (옛 사이트와 같음) */
  const majorTypes = (course: Course) =>
    subCategory === "all" ? course.majorType : [...new Set(pathsHere(course).flatMap((p) => (p.badge ? [p.badge] : [])))];
  const selectedCourses = selectedIds
    .map((id) => semesterCourses.find((course) => course.id === id))
    .filter((course): course is Course => course !== undefined);
  // 표에는 정가 합계, 할인액은 차수 할인가(DB sale_price) 차이 — 샘플은 원본 예시 규칙(3과목 30%)
  const totalPrice = selectedCourses.reduce((sum, course) => sum + (data.source === "db" ? course.listPrice : course.fee), 0);
  const discount =
    data.source === "db"
      ? selectedCourses.reduce((sum, course) => sum + (course.listPrice - course.fee), 0)
      : registerDiscount(selectedCourses.length, totalPrice);
  const isSelected = (course: Course) => selectedIds.includes(course.id);
  const selectable = filteredCourses.filter((course) => !course.closed);
  const allFilteredSelected = selectable.length > 0 && selectable.every(isSelected);

  // 고른 과목이 바뀌면 지난 안내(「과목을 골라 주세요」 · 장바구니 결과)는 지운다
  const setCourseSelected = (course: Course, selected: boolean) => {
    setNotice(null);
    setSelectedIds((prev) =>
      selected
        ? prev.includes(course.id) || course.closed
          ? prev
          : [...prev, course.id]
        : prev.filter((id) => id !== course.id),
    );
  };

  // 원본: 강의계획서 전체선택은 지금 보이는 과목만 담거나 뺀다 (마감 과목은 담지 않는다)
  const setFilteredSelected = (selected: boolean) => {
    setNotice(null);
    setSelectedIds((prev) => {
      const ids = selectable.map((course) => course.id);
      return selected ? [...prev, ...ids.filter((id) => !prev.includes(id))] : prev.filter((id) => !ids.includes(id));
    });
  };

  // 학기를 바꾸면 고른 과목을 비운다 — 한 번에 한 학기만 신청
  const changeSemester = (key: string) => {
    setActiveSemester(key);
    setSelectedIds([]);
    setNotice(null);
    setCategory("all");
    setSubCategory("all");
    setMajorPopup(null);
  };

  const removeCourse = (course: Course) => {
    setCourseSelected(course, false);
    setMajorPopup(null); // 원본: 목록을 다시 그리면서 팝업도 닫힌다
  };

  const changeCategory = (next: string) => {
    setCategory(next);
    setSubCategory("all");
    setMajorPopup(null);
  };

  const changeSubCategory = (next: string) => {
    setSubCategory(next);
    setMajorPopup(null);
  };

  // 전공보기: 열려 있으면 (어느 버튼이든) 닫고, 닫혀 있으면 버튼 오른쪽에 연다
  const toggleMajorPopup = (e: MouseEvent<HTMLButtonElement>, course: Course) => {
    e.stopPropagation();
    if (majorPopup) {
      setMajorPopup(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setMajorPopup({
      course,
      top: rect.top + window.scrollY + rect.height / 2,
      left: rect.left + window.scrollX + rect.width + 20,
    });
  };

  // 팝업 바깥을 누르면 닫기
  useEffect(() => {
    if (!majorPopup) return;
    const onClick = (e: globalThis.MouseEvent) => {
      if (!(e.target as Element).closest(".rg-major, .rg-major-btn")) setMajorPopup(null);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [majorPopup]);

  const major = majorPopup?.course.majors ?? null;
  const activeSchedule = semesters.find((semester) => semester.key === activeSemester) ?? semesters[0];

  return (
    <>
      <main className="wrapper">
        <div className="ex-page rg-page">
          <div className="ex-page-head">
            <h1 className="ex-title">수강신청</h1>
            <p className="ex-desc">개강 차수와 일정을 확인한 뒤 들을 과목을 골라 주세요.</p>
          </div>

          <div className="rg-banner">
            <p className="rg-banner-text">
              <strong>잠깐! 전문 플래너의 무료 학습설계</strong>를 받으신 후 수강신청 하세요!
            </p>
            <Link href="/course-registration/learning-design" className="ds-btn ds-btn--primary">
              무료 학습설계 신청하기
            </Link>
          </div>

          {/* 받는 학기가 없으면(관리자가 다음 학기를 아직 열지 않았으면) 안내만 */}
          {!activeSchedule ? (
            <section className="ex-section">
              <p className="ex-empty">
                지금은 수강신청을 받는 차수가 없어요.
                <br />
                다음 개강 일정은 학습지원센터 학사일정에서 확인해 주세요.
              </p>
            </section>
          ) : (
            <>
          {/* 개강 차수 · 학사일정 */}
          <section className="ex-section rg-semester">
            <ButtonTabs
              items={semesters.map((semester) => ({
                key: semester.key,
                label: (
                  <>
                    <span className="ds-tab-title">{semester.title}</span>
                    <span className="ds-tab-sub">{semester.openingNote}</span>
                  </>
                ),
              }))}
              active={activeSchedule.key}
              onSelect={changeSemester}
              className="ds-tabs-box--2line rg-semester-tabs"
              ariaLabel="개강 차수"
            />
            <dl className="rg-schedule" id={`tab-${activeSchedule.key}`}>
              {activeSchedule.rows.map((row) => (
                <div key={row.label} className="rg-schedule-item">
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
            <ul className="rg-notes">
              <li>수강신청 전 해당 일정을 반드시 확인하시기 바랍니다.</li>
              <li>학사일정은 교육원 사정에 따라 변경될 수 있습니다.</li>
            </ul>
          </section>

          {/* 과목 선택 */}
          <section className="ex-section">
            {/* 장학 안내 · 상담신청 유도 (옛 lectClsList.asp 2026-12-14) */}
            <div className="rg-scholar">
              <div>
                <p className="rg-scholar-title">아래 수강료는 장학 적용 전 금액입니다</p>
                <p className="rg-scholar-desc">상담신청을 하시면 받을 수 있는 장학 혜택을 먼저 안내해 드립니다. 결제 전에 꼭 확인하세요.</p>
              </div>
              <button type="button" className="ds-btn ds-btn--primary" onClick={openConsult}>
                내 장학 혜택 확인하기
              </button>
            </div>
            <h2 className="ex-section-title">과목 선택</h2>
            {/* 메인 공지사항 · 학사일정 · 실습공지와 같은 세그먼트 */}
            <div className="rg-category">
              <ButtonTabs
                items={visibleTabs}
                active={category}
                onSelect={(key) => changeCategory(key)}
                className="ds-tabs-box--segment rg-category-tabs"
                ariaLabel="과목 구분"
              />
              {subTabs.length > 0 && (
                <ButtonTabs
                  items={[{ key: "all", label: "전체" }, ...subTabs]}
                  active={subCategory}
                  onSelect={changeSubCategory}
                  className="ds-tabs-box--segment rg-category-tabs"
                  ariaLabel="전공"
                />
              )}
              {/* 과목명 검색 — 옛 lectClsList.asp 과목명 검색(지금 고른 구분 안에서, 입력하면 바로 거름) */}
              <div className="rg-search" role="search">
                <input
                  type="search"
                  className="ds-input"
                  placeholder="과목명을 입력하세요"
                  aria-label="과목명 검색"
                  maxLength={50}
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
            </div>

            <div className="ex-pay rg-layout">
              <div className="rg-main">
                {/* PC 과목 표 */}
                <table className="ds-table rg-table">
                  <thead>
                    <tr>
                      <th className="rg-col-check">
                        <label className="ds-check">
                          <input
                            type="checkbox"
                            aria-label="보이는 과목 모두 선택"
                            checked={allFilteredSelected}
                            onChange={(e) => setFilteredSelected(e.target.checked)}
                          />
                        </label>
                      </th>
                      <th className="is-left">과목명</th>
                      <th>전공구분</th>
                      <th>해당전공</th>
                      <th>수강료</th>
                      <th>샘플강의</th>
                      <th>강의계획서</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCourses.length === 0 && (
                      <tr>
                        <td colSpan={7} className="ex-empty">
                          {needle ? "찾는 과목이 없어요." : "이 차수에 열린 과목이 없어요."}
                        </td>
                      </tr>
                    )}
                    {filteredCourses.map((course) => (
                      <tr key={course.id} className={isSelected(course) ? "is-current" : undefined}>
                        <td className="rg-col-check">
                          <label className="ds-check">
                            <input
                              type="checkbox"
                              aria-label={course.closed ? `${course.name} 마감` : `${course.name} 선택`}
                              checked={isSelected(course)}
                              disabled={course.closed}
                              onChange={(e) => setCourseSelected(course, e.target.checked)}
                            />
                          </label>
                        </td>
                        <td className="is-left rg-name">
                          {course.name}
                          <button type="button" className="rg-scholar-chip" onClick={openConsult}>
                            장학 적용 가능 · 상담 후 안내
                          </button>
                        </td>
                        <td>
                          <CourseBadges course={course} types={majorTypes(course)} />
                        </td>
                        <td>
                          {course.majors ? (
                            <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm rg-major-btn" onClick={(e) => toggleMajorPopup(e, course)}>
                              전공보기
                            </button>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="rg-fee">
                          {course.fee < course.listPrice && <del>{formatPrice(course.listPrice)}원</del>} {formatPrice(course.fee)}원
                        </td>
                        <td>
                          <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => openPopup(sampleLectureHref(course.name, course.classId))}>
                            샘플강의
                          </button>
                        </td>
                        <td>
                          <SyllabusButton classId={course.classId} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* 휴대폰 과목 카드 */}
                <ul className="rg-cards">
                  {filteredCourses.length === 0 && <li className="ex-empty">{needle ? "찾는 과목이 없어요." : "이 차수에 열린 과목이 없어요."}</li>}
                  {filteredCourses.map((course) => (
                    <li key={course.id} className={`rg-card${isSelected(course) ? " is-selected" : ""}`}>
                      <div className="rg-card-head">
                        <label className="ds-check rg-card-check">
                          <input
                            type="checkbox"
                            checked={isSelected(course)}
                            disabled={course.closed}
                            onChange={(e) => setCourseSelected(course, e.target.checked)}
                          />
                          <span className="rg-card-title">
                            <span className="rg-card-name">{course.name}</span>
                            {(majorTypes(course).length > 0 || course.statusLabel) && <CourseBadges course={course} types={majorTypes(course)} />}
                          </span>
                        </label>
                        <span className="rg-card-fee">
                          {course.fee < course.listPrice && <del>{formatPrice(course.listPrice)}원</del>} {formatPrice(course.fee)}원
                        </span>
                      </div>
                      <div className="rg-card-foot">
                        <button type="button" className="rg-scholar-chip" onClick={openConsult}>
                          장학 적용 가능
                        </button>
                        <span className="rg-card-btns">
                          <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => openPopup(sampleLectureHref(course.name, course.classId))}>
                            샘플강의
                          </button>
                          <SyllabusButton classId={course.classId} />
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* 고른 과목 요약 (휴대폰은 금액만, 목록·버튼은 아래 메뉴) */}
              <aside className="ex-pay-side ex-box rg-side" aria-label="고른 과목">
                <h3 className="ex-section-title rg-side-title">고른 과목</h3>
                {selectedCourses.length > 0 ? (
                  <ul className="rg-picked">
                    {selectedCourses.map((course) => (
                      <PickedItem key={course.id} course={course} onRemove={() => removeCourse(course)} />
                    ))}
                  </ul>
                ) : (
                  <p className="rg-picked-empty">과목을 고르면 여기에 담겨요.</p>
                )}
                <div className="ex-sum">
                  <div className="ex-sum-row">
                    <span>총 수강료 ({selectedCourses.length}과목)</span>
                    <strong>{formatPrice(totalPrice)}원</strong>
                  </div>
                  <div className="ex-sum-row">
                    <span>총 할인액</span>
                    <strong className={discount > 0 ? "is-discount" : undefined}>-{formatPrice(discount)}원</strong>
                  </div>
                  <div className="ex-sum-total">
                    <span>
                      총 결제 예정 금액 <small className="rg-scholar-note">장학 적용 전</small>
                    </span>
                    <strong>{formatPrice(totalPrice - discount)}원</strong>
                  </div>
                </div>
                {/* 결제 전 장학 상담 — 옛 장바구니 상자의 lcl-cart-consult */}
                <div className="rg-scholar-box">
                  <p className="rg-scholar-title">결제 전, 장학 혜택부터 확인하세요</p>
                  <p className="rg-scholar-desc">장학은 상담신청 후에 적용됩니다. 이름과 연락처만 남기시면 담당 선생님이 안내해 드립니다.</p>
                  <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" onClick={openConsult}>
                    상담신청하고 장학 받기
                  </button>
                  <p className="rg-scholar-foot">
                    회원가입 없이 1분 · 상담은 무료입니다
                    <br />
                    전화 상담 <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`}>{phone}</a>
                  </p>
                </div>
                {noticeBody("ex-pay-error")}
                {/* 「장바구니」 · 「수강신청」 모두 고른 차수를 담고 장바구니로 (결제는 장바구니에서 강의계획서를 확인한 뒤) */}
                <div className="rg-side-btns">
                  <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={() => goCart()} disabled={isAdding}>
                    장바구니
                  </button>
                  <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" onClick={goPayment} disabled={isAdding}>
                    수강신청
                  </button>
                </div>
              </aside>
            </div>
          </section>
            </>
          )}
        </div>
      </main>

      {/* 휴대폰 아래 고정 메뉴 — 과목을 담으면 목록·합계까지, 사이드바가 열리면 숨김 */}
      <div className="rg-float" hidden={isSidebarOpen}>
        {selectedCourses.length > 0 && (
          <div className="rg-float-summary">
            <ul className="rg-picked">
              {selectedCourses.map((course) => (
                <PickedItem key={course.id} course={course} onRemove={() => removeCourse(course)} />
              ))}
            </ul>
            <div className="rg-float-total">
              <span>
                총 <strong>{selectedCourses.length}</strong>과목 <small className="rg-scholar-note">장학 적용 전</small>
              </span>
              <strong>{formatPrice(totalPrice)}원</strong>
            </div>
          </div>
        )}
        {noticeBody("ex-pay-error rg-float-msg")}
        <div className="rg-float-btns">
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--lg" onClick={() => goCart()} disabled={isAdding}>
            장바구니
          </button>
          <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" onClick={goPayment} disabled={isAdding}>
            수강신청
          </button>
        </div>
      </div>

      {consultOpen && <ConsultDialog onClose={() => setConsultOpen(false)} />}

      {/* 전공보기 팝업 — 원본처럼 body 에 붙여 버튼 위치 기준으로 띄운다 */}
      {isClient &&
        majorPopup &&
        major &&
        createPortal(
          <div className="rg-major" role="dialog" aria-label={`${majorPopup.course.name} 관련 전공영역`} style={{ top: `${majorPopup.top}px`, left: `${majorPopup.left}px` }}>
            <p className="rg-major-title">관련 전공영역</p>
            <table className="ds-table ds-table--info">
              <tbody>
                <tr>
                  <th scope="row">학사</th>
                  <td>{major.bachelor}</td>
                </tr>
                <tr>
                  <th scope="row">전문 학사</th>
                  <td>{major.associate}</td>
                </tr>
              </tbody>
            </table>
          </div>,
          document.body,
        )}
    </>
  );
}

/** 강의계획서 버튼 — 차수 번호가 있으면 강의실과 같은 강의계획서 창을 연다 (샘플 과목은 꺼 둠) */
function SyllabusButton({ classId }: { classId: number | null }) {
  const href = syllabusHref(classId);
  return (
    <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" disabled={!href} onClick={() => href && openPopup(href)}>
      강의계획서
    </button>
  );
}
