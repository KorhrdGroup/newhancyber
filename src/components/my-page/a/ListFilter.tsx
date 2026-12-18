/**
 * 마이페이지 목록 검색 줄 (옛 user/stdMng 의 usr_search — 결제 상태 · 환불 상태 고르기, 제목 · 내용 검색).
 * GET 으로 같은 주소에 보낸다 — 목록이 회원 자기 것이라 서버가 읽은 목록을 화면에서 거른다.
 */
export type ListFilterField =
  | { kind: "select"; name: string; label: string; value: string; options: readonly string[] }
  | { kind: "text"; name: string; label: string; value: string };

export default function ListFilter({ action, fields }: { action: string; fields: ListFilterField[] }) {
  return (
    <form className="cr-filter mp-filter" role="search" action={action} method="get">
      {fields.map((f) =>
        f.kind === "select" ? (
          <select key={f.name} className="ds-select" name={f.name} aria-label={f.label} defaultValue={f.value}>
            <option value="">{f.label} 전체</option>
            {f.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : (
          <input
            key={f.name}
            type="search"
            className="ds-input"
            name={f.name}
            aria-label={f.label}
            placeholder={`${f.label} 검색`}
            defaultValue={f.value}
            maxLength={100}
          />
        ),
      )}
      <button type="submit" className="ds-btn ds-btn--primary">
        검색
      </button>
    </form>
  );
}

/** 주소 값 하나 (배열이면 첫 값, 없으면 "") — 100자까지 */
export function paramOf(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim().slice(0, 100);
}
