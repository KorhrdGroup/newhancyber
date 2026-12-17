export interface Program {
  name: string;
  description: string;
  icon: string;
  /** 만든 곳의 내려받기 화면 (새 창) */
  href: string;
}

/** 프로그램 표 한 개 — 만든 곳의 내려받기 화면을 새 창으로 연다 */
export default function ProgramTable({ title, programs }: { title: string; programs: Program[] }) {
  return (
    <section className="lx-panel">
      <h2 className="lx-section-title">{title}</h2>
      <div className="lx-table-scroll">
        <table className="ds-table lx-program-table">
          <colgroup>
            <col className="lx-program-col-name" />
            <col />
            <col className="lx-program-col-down" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className="is-left">
                프로그램
              </th>
              <th scope="col" className="is-left">
                설명
              </th>
              <th scope="col">다운로드</th>
            </tr>
          </thead>
          <tbody>
            {programs.map((program) => (
              <tr key={program.name}>
                <td className="is-left">
                  <span className="lx-program-name">
                    <img src={`/resources/images/learning-support/${program.icon}`} alt="" />
                    {program.name}
                  </span>
                </td>
                <td className="is-left lx-program-desc">{program.description}</td>
                <td>
                  <a
                    href={program.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ds-btn ds-btn--secondary ds-btn--sm"
                    aria-label={`${program.name} 다운로드 (새 창)`}
                  >
                    다운로드
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
