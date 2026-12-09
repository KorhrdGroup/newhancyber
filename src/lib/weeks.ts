/**
 * 주차별 학습 기간 — 옛 사이트 주차표(CalculateWeeks)와 같은 공식 (15주 학기).
 * 서버 SQL(src/lib/db/lessons.ts WEEK_START · WEEK_END, src/lib/db/attendSql.ts)과 관리자 courseAdmin.ts weekRanges 와 같은 값.
 *   1~7주차 · 9~14주차: 7일 간격으로 열리고 열린 날부터 14일 동안(+13일 23:59까지)
 *   8주차(중간고사 주): 시작 +50 ~ +53일 18:00, 15주차(기말고사 주): +99 ~ +102일 18:00
 * 화면(브라우저)에서도 쓰도록 서버 전용 코드를 넣지 않는다.
 */

export const TOTAL_WEEKS = 15;

/** 그 주차가 시험 주인지 (8 · 마지막 주) */
export const isExamWeek = (week: number) => week === 8 || week >= TOTAL_WEEKS;

/** 학기 시작일부터 그 주차가 열리는 날까지의 날 수 */
export function weekStartOffset(week: number): number {
  if (week < 8) return 7 * (week - 1);
  if (isExamWeek(week)) return 7 * week - 6;
  return 7 * week - 9;
}

/** 그 주차 학습 기간의 마지막 날까지의 날 수 (시험 주는 그날 18:00, 보통 주는 그날 23:59까지) */
export function weekEndOffset(week: number): number {
  return isExamWeek(week) ? 7 * week - 3 : weekStartOffset(week) + 13;
}

/**
 * 그 주차 학습 기간이 끝났는지 — opensOn(「YYYY.MM.DD」 또는 「YYYY-MM-DD」, 그 주차가 열린 날)과 지금(한국 시각)으로.
 * 보통 주는 열린 날 + 14일 0시, 시험 주는 열린 날 + 3일 18:00 이 지나면 끝.
 */
export function weekEnded(week: number, opensOn: string, now: Date = new Date()): boolean {
  const [y, m, d] = opensOn.split(/[.-]/).map(Number);
  if (!y || !m || !d) return false;
  // 한국 시각 기준 끝나는 때를 UTC 밀리초로 (한국 = UTC+9)
  const endKst = isExamWeek(week) ? Date.UTC(y, m - 1, d + 3, 18) : Date.UTC(y, m - 1, d + 14, 0);
  return now.getTime() >= endKst - 9 * 3600 * 1000;
}
