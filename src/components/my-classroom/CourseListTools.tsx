import Link from "next/link";
import type { CourseListFilter, CourseListTab } from "@/lib/classroom";

/**
 * 나의 강의실 목록 위 — 학기 탭 · 검색 줄 (옛 user/stdMng/stdList.asp · stdFinList.asp).
 * 탭을 누르면 그 학기만(검색은 비움 — 옛 탭 링크와 같음). 검색은 주소(GET)로 보내 서버가 거른다.
 *   진행 중: 과목명 · 수강 상태(수강 대기 · 수강 중) · 수강 기간(시작 · 끝 날짜)
 *   종료  : 과목명 · 수료 여부(미수료 · 수료)
 */
export default function CourseListTools({
  basePath,
  tabs,
  activeTab,
  filter,
  statusLabel,
  statuses,
  withPeriod,
}: {
  basePath: string;
  tabs: CourseListTab[];
  activeTab: number | null;
  filter: CourseListFilter;
  statusLabel: string;
  statuses: readonly string[];
  withPeriod?: boolean;
}) {
  if (tabs.length === 0) return null;
  return (
    <div className="cr-list-tools">
      <nav className="ds-tabs-box ds-tabs-box--segment cr-term-tabs" aria-label="학기">
        {tabs.map((t) => {
          const active = t.semesterId === activeTab;
          return (
            <Link
              key={t.semesterId}
              href={`${basePath}?s=${t.semesterId}`}
              aria-current={active ? "page" : undefined}
              className={`ds-tab-box${active ? " is-active" : ""}`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      <form className="cr-filter" action={basePath} method="get" role="search">
        {activeTab !== null && <input type="hidden" name="s" value={activeTab} />}
        <input type="search" name="q" className="ds-input" placeholder="과목을 검색해 주세요." defaultValue={filter.q ?? ""} aria-label="과목명" />
        <select name="st" className="ds-select" defaultValue={filter.st ?? ""} aria-label={statusLabel}>
          <option value="">{statusLabel}</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {withPeriod && (
          <>
            <input type="date" name="sd" className="ds-input" defaultValue={filter.sd ?? ""} aria-label="수강 기간 시작" />
            <span className="cr-filter-sep" aria-hidden>
              ~
            </span>
            <input type="date" name="ed" className="ds-input" defaultValue={filter.ed ?? ""} aria-label="수강 기간 끝" />
          </>
        )}
        <button type="submit" className="ds-btn ds-btn--primary">
          검색
        </button>
      </form>
    </div>
  );
}
