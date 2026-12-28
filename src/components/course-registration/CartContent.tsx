"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { removeFromCart } from "@/app/course-registration/cart/actions";
import { useMobileMenu } from "@/components/layout/MobileMenuContext";
import { pickCourseCoupons } from "@/lib/coupons";
import { openPopup } from "@/components/my-classroom/PopupButton";
import { formatPrice, sampleLectureHref, syllabusHref, type CartData, type CartItem } from "./courseData";
import MajorBadges from "./MajorBadges";

/** 옛 cart.asp goPay — 8과목을 넘겨 결제하려 하면 한 번 더 묻는다 */
const PAY_CONFIRM_OVER = 8;
const SYLLABUS_TEXT = "모든 과목의 강의계획서를 확인해 주세요.";

/**
 * 장바구니 — 결제하기 화면과 같은 틀 (휴대폰은 한 줄로 쌓고 결제 버튼을 아래에 고정).
 * 줄은 data(DB 차수 또는 샘플). 마감 · 수강신청 기간이 지난 차수는 까닭을 보이고 고를 수 없다 (빼기만 된다).
 * 금액 상자는 옛 cart.asp 의 이름 · 차례 그대로(학습비 정가 · 특별 할인가 · 쿠폰 적용가 · 선택 과목 수 · 최종 결제 금액), 과목에 붙은 쿠폰은 저절로 적용한다.
 * 옛 cart.asp 처럼 고른 모든 과목의 강의계획서를 열어 봐야 결제로 간다 (DB 071 — 연 기록은 서버가 남기고, 결제 때 서버가 다시 본다).
 */
export default function CartContent({ data, syllabusNotice = false }: { data: CartData; syllabusNotice?: boolean }) {
  const { items } = data;
  // 처음에는 결제할 수 있는 줄을 모두 고른 상태 (원본 샘플과 같다)
  const [checkedIds, setCheckedIds] = useState<string[]>(() => items.filter((i) => i.available).map((i) => i.id));
  const [isRemoving, startRemoving] = useTransition();
  // 알림창(alert) 대신 「선택 삭제」 줄 아래 안내
  const [removeError, setRemoveError] = useState<string | null>(null);
  const { isOpen: isSidebarOpen } = useMobileMenu();
  const router = useRouter();
  // 결제 버튼 안내 — 강의계획서 안 봄 · 8과목 넘음 확인 (알림창 대신 결제 버튼 위)
  const [payNotice, setPayNotice] = useState<string | null>(syllabusNotice ? SYLLABUS_TEXT : null);
  const [confirmOver, setConfirmOver] = useState(false);
  // 이 화면에서 강의계획서를 연 줄 — 서버 기록이 화면에 다시 읽힐 때까지 먼저 「확인함」으로 보인다
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const syllabusRead = (item: CartItem) => item.syllabusRead !== false || openedIds.includes(item.id);
  // 강의계획서 창을 닫고 돌아오면 서버 기록을 다시 읽는다
  const someUnread = items.some((i) => i.syllabusRead === false);
  useEffect(() => {
    if (!someUnread) return;
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [someUnread, router]);

  const isChecked = (item: CartItem) => checkedIds.includes(item.id);
  const checkedItems = items.filter(isChecked);
  const payable = checkedItems.filter((i) => i.available);
  const totalFee = payable.reduce((sum, item) => sum + item.fee, 0);
  const listTotal = payable.reduce((sum, item) => sum + item.listPrice, 0);
  const applied = pickCourseCoupons(data.coupons ?? [], items);
  const couponOf = (item: CartItem) => (item.available ? applied.find((c) => c.classId === item.classId) : undefined);
  const couponTotal = payable.reduce((sum, item) => sum + (couponOf(item)?.discount ?? 0), 0);
  const finalTotal = totalFee - couponTotal;
  // 강의계획서를 안 봐서 신청이 막혔을 때, 맨 위 안 본 과목의 강의계획서 버튼에 말풍선을 띄운다 (그 버튼을 누르면 안내와 함께 사라진다)
  const tipId = payNotice === SYLLABUS_TEXT ? payable.find((i) => !syllabusRead(i))?.id : undefined;
  const selectedCount = checkedItems.length;
  const payCount = payable.length;
  const allChecked = items.length > 0 && selectedCount === items.length;
  const toggle = (item: CartItem, value: boolean) =>
    setCheckedIds((prev) => (value ? (prev.includes(item.id) ? prev : [...prev, item.id]) : prev.filter((id) => id !== item.id)));

  /** 결제하기 — 고른 과목의 강의계획서를 모두 봤는지, 8과목을 넘으면 한 번 더 묻고 넘어간다 (옛 cart.asp goPay) */
  const goPayment = (confirmed = false) => {
    if (payable.some((i) => !syllabusRead(i))) {
      setConfirmOver(false);
      setPayNotice(SYLLABUS_TEXT);
      return;
    }
    if (payable.length > PAY_CONFIRM_OVER && !confirmed) {
      setPayNotice(null);
      setConfirmOver(true);
      return;
    }
    setPayNotice(null);
    setConfirmOver(false);
    const ids = payable.map((i) => i.classId).filter((id): id is number => id !== null);
    router.push(ids.length ? `/course-registration/payment?c=${ids.join(".")}` : "/course-registration/payment");
  };

  /** 강의계획서 — DB 장바구니는 서버가 「봄」을 남기고 강의계획서 창으로 보낸다 (옛 inc/study_plan.asp mode CART) */
  const openSyllabus = (item: CartItem) => {
    const href = syllabusHref(item.classId);
    if (!href) return;
    if (data.source === "db" && item.classId !== null) {
      openPopup(`/course-registration/cart/syllabus/${item.classId}`);
      setOpenedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
      setPayNotice((prev) => (prev === SYLLABUS_TEXT ? null : prev));
      return;
    }
    openPopup(href);
  };

  const payMessage = (payNotice || confirmOver) && (
    <div className="ex-pay-error" role="alert">
      {confirmOver ? (
        <>
          <p>{PAY_CONFIRM_OVER}과목을 넘겨 장바구니에 담았어요. 계속 진행할까요?</p>
          <span className="ex-cart-links ds-mt-8">
            <button type="button" className="ds-btn ds-btn--primary ds-btn--sm" onClick={() => goPayment(true)}>
              계속 진행
            </button>
            <button type="button" className="ds-btn ds-btn--secondary ds-btn--sm" onClick={() => setConfirmOver(false)}>
              취소
            </button>
          </span>
        </>
      ) : (
        <p>{payNotice}</p>
      )}
    </div>
  );

  const removeChecked = () => {
    if (data.source === "sample") {
      setRemoveError("샘플 화면에서는 뺄 수 없어요.");
      return;
    }
    setRemoveError(null);
    const ids = checkedItems.map((i) => i.classId).filter((id): id is number => id !== null);
    // 확인 창은 띄우지 않는다 — 앱 안 브라우저는 확인 창을 막기도 하고, 뺀 과목은 수강신청에서 다시 담을 수 있다
    if (ids.length === 0) return;
    startRemoving(async () => {
      const result = await removeFromCart(ids);
      if (!result.ok) {
        setRemoveError(result.message);
        // 로그인이 풀렸으면 다시 그려서 로그인 안내를 보인다
        if (result.needLogin) router.refresh();
        return;
      }
      setCheckedIds((prev) => prev.filter((id) => !ids.map(String).includes(id)));
      router.refresh();
    });
  };

  return (
    <main className="wrapper">
      {/* 과목에 붙은 쿠폰은 저절로, 주문 쿠폰은 결제하기 화면에서 고른다 */}
      <div className="ex-page ex-cart">
        <div className="ex-page-head">
          <h1 className="ex-title">장바구니</h1>
          <p className="ex-desc">
            수강할 과목을 골라 신청해 주세요.
            <br />* 쿠폰은 할인 금액 기준으로 적용됩니다.
          </p>
        </div>
        <div className="ex-pay">
          <section className="ex-box">
            <div className="ex-cart-head">
              <label className="ds-check">
                <input
                  type="checkbox"
                  checked={allChecked}
                  disabled={items.length === 0}
                  onChange={(e) => setCheckedIds(e.target.checked ? items.map((i) => i.id) : [])}
                />
                <span>
                  전체 선택 ({selectedCount}/{items.length})
                </span>
              </label>
              <button
                type="button"
                className="ds-btn ds-btn--secondary ds-btn--sm"
                disabled={selectedCount === 0 || isRemoving}
                onClick={removeChecked}
              >
                선택 삭제
              </button>
            </div>
            {removeError && (
              <p className="ex-pay-error" role="alert">
                {removeError}
              </p>
            )}
            {data.needLogin ? (
              <p className="ex-empty">
                로그인하면 담아 둔 과목을 볼 수 있어요.
                <br />
                <Link
                  href={`/member/login?next=${encodeURIComponent("/course-registration/cart")}`}
                  className="ds-btn ds-btn--primary ds-btn--lg ex-pay-btn"
                >
                  로그인
                </Link>
              </p>
            ) : items.length === 0 ? (
              <p className="ex-empty">
                장바구니가 비어 있어요.
                <br />
                수강신청 화면에서 과목을 골라 담아 주세요.
              </p>
            ) : (
              <ul className="ex-order">
                {items.map((item) => (
                  <li key={item.id} className="ex-order-item">
                    <label className="ds-check ex-cart-check">
                      <input
                        type="checkbox"
                        aria-label={`${item.name} 선택`}
                        checked={isChecked(item)}
                        onChange={(e) => toggle(item, e.target.checked)}
                      />
                    </label>
                    <span className="ex-order-name">
                      {item.semester && <span className="ex-order-sub">{item.semester}</span>}
                      {item.name}
                      {couponOf(item) && (
                        <span className="ex-order-badges">
                          <span className="ds-badge ds-badge--neutral">
                            쿠폰 적용 · {couponOf(item)?.name} -{formatPrice(couponOf(item)?.discount ?? 0)}원
                          </span>
                        </span>
                      )}
                      {item.note ? (
                        <span className="ex-order-badges">
                          <span className="ds-badge ds-badge--neutral">{item.note}</span>
                        </span>
                      ) : (
                        data.source === "sample" && <MajorBadges name={item.name} />
                      )}
                    </span>
                    {/* 샘플강의 = 차수 번호로 맛보기 영상(courses.preview_url), 강의계획서 = 강의실과 같은 강의계획서 창 */}
                    <span className="ex-cart-links">
                      <button
                        type="button"
                        className="ds-btn ds-btn--secondary ds-btn--sm"
                        onClick={() => openPopup(sampleLectureHref(item.name, item.classId))}
                      >
                        샘플강의
                      </button>
                      {/* 열어 봐야 결제되는 버튼 — 평소에는 샘플강의와 같은 모양, 봤는지는 aria-label 이 알린다 */}
                      <span className="ex-cart-tip-wrap">
                        <button
                          type="button"
                          className="ds-btn ds-btn--sm ds-btn--secondary"
                          disabled={!syllabusHref(item.classId)}
                          aria-label={item.syllabusRead === undefined ? undefined : `${item.name} 강의계획서 ${syllabusRead(item) ? "(확인함)" : "(확인 전)"}`}
                          onClick={() => openSyllabus(item)}
                        >
                          강의계획서
                        </button>
                        {/* 같은 안내를 결제 버튼 위 문구(role=alert)가 읽어 주므로 말풍선은 읽지 않게 */}
                        {item.id === tipId && (
                          <span className="ex-cart-tip" aria-hidden="true">
                            강의계획서를 확인해 주세요
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="ex-order-price">
                      {(item.listPrice !== item.fee || couponOf(item)) && <del>{formatPrice(item.listPrice)}원</del>}
                      {formatPrice(item.fee - (couponOf(item)?.discount ?? 0))}원
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="ex-pay-side ex-box">
            <h2 className="ex-section-title">결제 예정 금액</h2>
            <div className="ex-sum">
              <div className="ex-sum-row">
                <span>학습비 정가</span>
                <strong>{formatPrice(listTotal)}원</strong>
              </div>
              <div className="ex-sum-row">
                <span>특별 할인가</span>
                <strong>{formatPrice(totalFee)}원</strong>
              </div>
              <div className="ex-sum-row">
                <span>쿠폰 적용가</span>
                <strong className="is-discount">-{formatPrice(couponTotal)}원</strong>
              </div>
              <div className="ex-sum-row">
                <span>선택 과목 수</span>
                <strong>{payCount}과목</strong>
              </div>
              <div className="ex-sum-total">
                <span>최종 결제 금액</span>
                <strong>{formatPrice(finalTotal)}원</strong>
              </div>
            </div>
            {payMessage}
            <button
              type="button"
              className="ds-btn ds-btn--primary ds-btn--lg ex-pay-btn"
              disabled={payCount === 0}
              onClick={() => goPayment()}
            >
              신청하기
            </button>
            <Link href="/course-registration/register" className="ds-btn ds-btn--secondary ds-btn--lg ex-pay-btn">
              과목 더 담기
            </Link>
          </aside>
        </div>
      </div>

      {/* 휴대폰 아래 고정 결제 버튼 — 사이드바가 열리면 숨김 */}
      <div className="ex-cart-float" hidden={isSidebarOpen}>
        {payMessage}
        <button type="button" className="ds-btn ds-btn--primary ds-btn--lg" disabled={payCount === 0} onClick={() => goPayment()}>
          신청하기 · {payCount}과목 {formatPrice(finalTotal)}원
        </button>
      </div>
    </main>
  );
}
