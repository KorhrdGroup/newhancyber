import Link from "next/link";
import { BoardTable, MobileBoardList, Pagination, SearchBox, type BoardColumn } from "@/components/learning-support/BoardParts";
import type { BoardPost } from "@/components/learning-support/boardData";
import { ORG_PAGE_SIZE, type OrgListRow } from "@/lib/db/practiceOrgs";
import OrgApplyButton from "./OrgApply";
import { ORG_AREAS, ORG_BASE, orgListHref, type OrgParams } from "./orgData";

const columns: BoardColumn[] = [
  { key: "area", label: "지역", at: "before-title", width: 80 },
  { key: "kind", label: "과정구분", at: "before-title", width: 100 },
  { key: "apply", label: "신청", at: "end", width: 120 },
];

const scopes = [
  { value: "name", label: "기관명" },
  { value: "address", label: "주소" },
];

/** 바깥 링크 화살표 */
export function ExtArrow() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path d="M6 3.5h6.5V10M12.5 3.5 4 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * 실습기관 목록 — 공지사항과 같은 게시판 틀(검색 줄 · 표 · 페이지 번호). 지역 · 검색 · 쪽은 모두 주소로 움직인다.
 * 원본은 왼쪽 묶음에 지역 버튼을 펼쳐 두지만, 다른 게시판과 같은 한 단 구성을 지키려고 목록 위에 펼친다.
 */
export default function OrgBoard({ rows, total, params, failed, phone }: { rows: OrgListRow[]; total: number; params: OrgParams; failed: boolean; /** 접수가 안 될 때 안내할 번호 */ phone: string }) {
  const href = (no: string) => `${ORG_BASE}/${encodeURIComponent(no)}`;
  const num = (i: number) => String(total - (params.page - 1) * ORG_PAGE_SIZE - i);
  const apply = (o: OrgListRow) => (
    <OrgApplyButton org={{ no: o.no, name: o.name, city: o.city }} phone={phone} className="ds-btn ds-btn--secondary ds-btn--sm">
      실습 신청
    </OrgApplyButton>
  );
  const posts: BoardPost[] = rows.map((o, i) => ({
    number: num(i),
    title: `<${o.city}> ${o.name} 사회복지현장실습 선정기관`,
    date: o.selectedOn ?? "-",
    href: href(o.no),
    cells: { area: o.area, kind: o.kind, apply: apply(o) },
  }));
  // 휴대폰은 폭이 좁아 기관 이름만 제목으로, 시·군과 선정일은 아래 줄로
  const mobilePosts: BoardPost[] = rows.map((o, i) => ({
    number: num(i),
    title: o.name,
    date: o.selectedOn ?? "",
    href: href(o.no),
    meta: [o.city, o.selectedOn].filter(Boolean).join(" · "),
    action: apply(o),
  }));
  const empty = (
    <p className="cr-empty" role={failed ? "alert" : undefined}>
      {failed ? "지금은 목록을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요." : params.q ? "찾는 기관이 없습니다. 검색어를 바꿔 보세요." : "등록된 기관이 없습니다."}
    </p>
  );
  const search = (
    <SearchBox
      total={failed ? undefined : total}
      scopes={scopes}
      search={{ action: ORG_BASE, q: params.q, scope: params.scope, hidden: params.area ? { area: params.area } : undefined }}
    />
  );
  return (
    <>
      <nav className="po-areas" aria-label="지역 선택">
        {[null, ...ORG_AREAS].map((a) => (
          <Link
            key={a ?? "전체"}
            href={orgListHref({ ...params, area: a, page: 1 })}
            className={`po-area-btn${a === params.area ? " is-active" : ""}`}
            aria-current={a === params.area ? "page" : undefined}
            scroll={false}
          >
            {a ?? "전체"}
          </Link>
        ))}
      </nav>
      {search}
      {rows.length > 0 ? (
        <>
          <MobileBoardList kind="notice" posts={mobilePosts} dateLabel={null} />
          <div className="desktop-only">
            <BoardTable posts={posts} columns={columns} dateLabel="선정일" />
          </div>
          <Pagination pages={Math.ceil(total / ORG_PAGE_SIZE)} current={params.page} hrefFor={(page) => orgListHref({ ...params, page })} />
        </>
      ) : (
        empty
      )}
    </>
  );
}
