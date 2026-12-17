import type { Metadata } from "next";
import ProgramTable, { type Program } from "@/components/learning-support/ProgramTable";
import SectionTabs, { programTabs } from "@/components/learning-support/extra/SectionTabs";

export const metadata: Metadata = { title: "수강지원프로그램" };

/** 권장 PC 사양 (원본 /sub/program/required.asp 표 — 운영체제 · 브라우저는 지금 홈페이지가 실제로 도는 것으로) */
const specs: { group: string; rows: [item: string, min: string, good: string, note: string][] }[] = [
  {
    group: "하드웨어",
    rows: [
      ["CPU", "Celeron 2.0GHz 이상", "Core2 Duo 이상", ""],
      ["RAM", "2GB 이상", "4GB 이상", "메모리가 부족하면 정상적으로 작동하지 않을 수 있습니다."],
      ["소리", "스피커 또는 헤드셋", "스피커 또는 헤드셋", ""],
    ],
  },
  {
    group: "소프트웨어",
    rows: [
      ["운영체제", "Windows 10 이상", "Windows 11", ""],
      ["브라우저", "Chrome, MS Edge, 네이버 웨일, Firefox", "최신 버전", "Internet Explorer에서는 학습할 수 없습니다."],
      ["해상도", "1024 × 768 이상", "1280 × 1024 이상", "세로 해상도가 낮으면 일부 콘텐츠가 가려질 수 있습니다."],
    ],
  },
  {
    group: "인터넷",
    rows: [["속도", "10Mbps 이상", "유선 인터넷(LAN)", "와이파이나 휴대폰 테더링은 주변 환경에 따라 학습이 불안정할 수 있습니다."]],
  },
];

/** 내려받는 곳 (원본 required.asp 의 주소 그대로 — 광고 추적 글자만 뺐다) */
const viewers: Program[] = [
  { name: "Adobe Acrobat Reader", description: "PDF로 된 학습 자료를 볼 때 필요합니다.", icon: "program-05.png", href: "https://get.adobe.com/kr/reader" },
  { name: "한컴오피스 뷰어", description: "한글(hwp) · 워드 · 엑셀 · 파워포인트로 된 자료를 볼 때 필요합니다.", icon: "program-01.png", href: "https://www.hancom.com/support/downloadCenter/download" },
];
const required: Program[] = [
  {
    name: "한국전자인증 인증서 관리프로그램",
    description: "공동인증서를 쓰기 위해 필요한 프로그램입니다.",
    icon: "program-07.png",
    href: "https://www.crosscert.com/glca/install/setup.jsp?returnPage=01_3_044",
  },
];

/** 수강지원프로그램 (원본 /sub/program/required.asp) */
export default function LearningProgramPage() {
  return (
    <main className="wrapper">
      <SectionTabs items={programTabs} underHeader />
      <div className="container lx-page lx-page--plain">
        <h1 className="page-title">수강지원프로그램</h1>
        <p className="lx-desc">강의를 듣기 전에 PC 사양을 확인하고, 필요한 프로그램을 내려받으세요.</p>
        <section className="lx-panel">
          <h2 className="lx-section-title">권장 PC 사양</h2>
          <div className="lx-table-scroll">
            <table className="ds-table lx-spec-table">
              <thead>
                <tr>
                  <th scope="col">구분</th>
                  <th scope="col">항목</th>
                  <th scope="col">최소 사양</th>
                  <th scope="col">권장 사양</th>
                  <th scope="col">비고</th>
                </tr>
              </thead>
              {specs.map((s) => (
                <tbody key={s.group}>
                  {s.rows.map(([item, min, good, note], i) => (
                    <tr key={item}>
                      {i === 0 && (
                        <th scope="rowgroup" rowSpan={s.rows.length}>
                          {s.group}
                        </th>
                      )}
                      <td>{item}</td>
                      <td>{min}</td>
                      <td>{good}</td>
                      <td className="is-left">{note || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </section>
        <ProgramTable title="뷰어 프로그램" programs={viewers} />
        <ProgramTable title="필수 프로그램" programs={required} />
      </div>
    </main>
  );
}
