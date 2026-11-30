import { useEffect, useRef } from "react";

/**
 * 옆으로 미는 탭 줄: 고른 탭을 화면 안으로 데려오고, 가려진 쪽에 is-more-left / is-more-right 를 붙인다
 * (style.css 가 그쪽 끝을 흐리게 해 탭이 더 있음을 알린다).
 */
export function useTabScroll<T extends HTMLElement>(activeKey: string | undefined) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const markEdges = () => {
      el.classList.toggle("is-more-left", el.scrollLeft > 1);
      el.classList.toggle("is-more-right", el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    };
    const showActive = () => {
      const tab = el.querySelector<HTMLElement>(".is-active");
      if (tab) {
        const gap = tab.getBoundingClientRect().left - el.getBoundingClientRect().left;
        el.scrollLeft += gap - (el.clientWidth - tab.offsetWidth) / 2;
      }
      markEdges();
    };

    // 처음 한 번과 탭 줄 폭이 바뀔 때(휴대폰 돌리기)
    const observer = new ResizeObserver(showActive);
    observer.observe(el);
    el.addEventListener("scroll", markEdges, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", markEdges);
    };
  }, [activeKey]);

  return ref;
}
