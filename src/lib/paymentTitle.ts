/**
 * 결제명이 비어 있을 때 학습자 화면에 쓰는 이름 — 「2027년도 1학기 1차 수강료」 (학기가 여럿이면 「… 외 1 수강료」).
 * 과목 이름은 결제 내역의 「결제 과목」 칸 · 결제 상세의 과목 줄에 나온다. LMS 결제명(첫 과목 외 n과목)과는 다르다.
 * semesters 는 과목 줄 순서대로의 학기 이름(겹쳐도 된다).
 */
export function feeTitle(semesters: string[]): string {
  const unique = [...new Set(semesters)];
  return unique.length ? `${unique[0]}${unique.length > 1 ? ` 외 ${unique.length - 1}` : ""} 수강료` : "(과목 없음)";
}
