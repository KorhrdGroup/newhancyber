/** 휴대폰 번호를 010-1234-5678 모양으로. 01 로 시작하는 10~11자리가 아니면 null (학습설계 신청 · 결과 조회가 같이 쓴다) */
export function formatMobile(raw: string): string | null {
  const d = raw.replace(/[\s-]/g, "");
  if (!/^01[016789]\d{7,8}$/.test(d)) return null;
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}
