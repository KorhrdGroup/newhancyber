import type { CartSyllabusNav } from "@/lib/courses";

/**
 * 장바구니에서 연 강의계획서의 과목 넘기기 (옛 inc/study_plan.asp std_plan_tab_menu) — 넓은 화면은 과목 탭, 좁은 화면은 이전/다음 화살표.
 * 주소가 열 때마다 「강의계획서 확인」을 남기므로 미리 불러오는 Link 를 쓰지 않는다(안 연 과목이 확인한 것으로 남지 않게).
 */
export default function CartSyllabusTabs({ nav }: { nav: CartSyllabusNav }) {
  const { items, index } = nav;
  if (items.length < 2) return null;
  const href = (i: number) => `/course-registration/cart/syllabus/${items[i].classId}`;
  const arrow = (i: number, label: string, mark: string) =>
    items[i] ? (
      <a href={href(i)} className="pp-plan-arrow" aria-label={`${label}: ${items[i].name}`}>
        {mark}
      </a>
    ) : (
      <span className="pp-plan-arrow is-off" aria-hidden="true">
        {mark}
      </span>
    );
  const left = items.filter((it, i) => i !== index && !it.read).length;
  return (
    <nav className="pp-plan-nav no-print" aria-label="장바구니 과목 강의계획서">
      <ul className="pp-plan-tabs">
        {items.map((it, i) => (
          <li key={it.classId}>
            <a href={href(i)} className={`pp-plan-tab${i === index ? " is-current" : ""}`} aria-current={i === index ? "page" : undefined}>
              {it.name}
              {i !== index && <small>{it.read ? "확인함" : "확인 전"}</small>}
            </a>
          </li>
        ))}
      </ul>
      <div className="pp-plan-move">
        {arrow(index - 1, "이전 과목", "‹")}
        <p>
          <strong>{items[index].name}</strong>
          <small>
            {index + 1} / {items.length}과목{left > 0 ? ` · 확인 전 ${left}과목` : " · 모두 확인했어요"}
          </small>
        </p>
        {arrow(index + 1, "다음 과목", "›")}
      </div>
    </nav>
  );
}
