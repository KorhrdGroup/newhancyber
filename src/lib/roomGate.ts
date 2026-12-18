import "server-only";
import { readRoomGate, type RoomGateRow } from "./db/classroom";

/**
 * 강의실 들어가기 막기 — 옛 사이트 user/stdMng/stdList.asp(목록 버튼 · goStd) · stdView.asp · stdPraView.asp(서버) · stdFinList.asp(복습하기).
 * 옛 사이트는 목록 버튼에서 알림 창으로 막고 실습 강의실만 서버에서도 막았다. 새 사이트는 목록 · 강의실 · 학습창 · 시험 · 과제(같은 IP 막기가
 * 걸린 곳)에서 모두 서버가 같은 순서로 본다. 안내 문구는 옛 문구 그대로(알림 창 대신 화면 안에).
 *   1. 실습 과목인데 사전 서류(1 · 2차)가 모두 「완료」가 아님 → 사전보고 완료 후 (stdPraView.asp)
 *   2. 반이 배정되지 않음 → 배정된 반이 없습니다 (stdList.asp · stdView.asp)
 *   3. 수강 대기 → 학습 가능 상태가 아닙니다 (goStd)
 *   4. 오늘이 학기 수강 기간 밖 → 수강가능 기간이 아닙니다 (goStd)
 * 복습(종료된 과목)은 오늘이 복습 기간(review_start ~ review_end) 안일 때만 (stdFinList.asp goReview).
 */

export const ROOM_MESSAGE = {
  preDocs: "사전보고 완료 후 학습이 가능합니다.",
  division: "배정된 반이 없습니다. 반 배정 후 학습이 가능합니다.",
  waiting: "학습 가능 상태가 아닙니다. 관리자에게 문의해 주세요.",
  period: "수강가능 기간이 아닙니다.",
  review: "복습가능 기간이 아닙니다.",
} as const;

export type RoomGate = Pick<RoomGateRow, "status" | "isPractice" | "hasDivision" | "preDocsComplete" | "inStudyPeriod" | "studyEnded" | "inReview" | "retestOpen">;

/**
 * 공부(강의실 · 학습창 기록 · 시험 · 과제)를 막는 까닭 — 들어갈 수 있으면 null.
 * skipPeriod: 추가 시험처럼 평가에 따로 정한 응시 기간이 있으면 학기 수강 기간은 보지 않는다 (그 평가 기간은 SQL 이 본다).
 */
export function studyBlocked(g: RoomGate, opts: { skipPeriod?: boolean; allowRetest?: boolean } = {}): string | null {
  if (g.isPractice && !g.preDocsComplete) return ROOM_MESSAGE.preDocs;
  if (!g.hasDivision) return ROOM_MESSAGE.division;
  if (g.status === "수강 대기") return ROOM_MESSAGE.waiting;
  // allowRetest: 강의실(목록 · 들어가기)만 — 마감 전 추가 시험이 있으면 수강 기간이 끝나도 연다. 그 시험 자체는 skipPeriod 로, 다른 평가 · 댓글은 기간대로
  if (!opts.skipPeriod && !(opts.allowRetest && g.retestOpen) && !g.inStudyPeriod) return ROOM_MESSAGE.period;
  return null;
}

/** 복습(종료된 과목 강의실)을 막는 까닭 — 수강 기간이 끝났고 복습 기간 안이면 null (진행 중 과목은 복습 주소로 열지 않음) */
export function reviewBlocked(g: RoomGate): string | null {
  return g.studyEnded && g.inReview ? null : ROOM_MESSAGE.review;
}

/**
 * 학습창 — 수강 기간이 끝난 수강은 복습으로 본다(종료된 과목 목록 「복습하기」와 같음), 그 밖은 공부 규칙.
 * (수강 기간 전 · 수강 대기는 공부 규칙이 막는다)
 */
export function lessonBlocked(g: RoomGate): string | null {
  return g.studyEnded ? reviewBlocked(g) : studyBlocked(g);
}

/**
 * 그 회원 · 그 차수 수강을 읽어 막는 까닭을 돌려준다 (수강이 없으면 null — 그 화면이 404 등으로 따로 다룬다).
 * DB 를 읽지 못하면 막지 않는다 (같은 IP 막기 pcGate.ts 와 같음 — 그 화면이 DB 를 읽다 안내를 보인다).
 */
export async function roomBlockedFor(
  memberId: number,
  classId: number,
  mode: "study" | "review" | "lesson",
  opts: { skipPeriod?: boolean } = {},
): Promise<string | null> {
  try {
    const g = await readRoomGate(memberId, classId);
    if (!g) return null;
    return mode === "review" ? reviewBlocked(g) : mode === "lesson" ? lessonBlocked(g) : studyBlocked(g, opts);
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("강의실 확인 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return null;
  }
}
