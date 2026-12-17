import { isCourseImageKey } from "./richText";

/**
 * 시험 문항 그림 (DB 063 images_json — 옛 EXAM_BANK nm_up_img · q1~q5_up_img · ans_up_img · comm_up_img).
 * 자리: q = 문제, c1~c10 = 보기, a = 정답 · 모범 답안, e = 해설. 값은 그림 열쇠(/course-images/{열쇠}).
 * **세 사이트가 같은 파일** — 고치면 세 곳 다 (newhancyber · newhancyber-lms · newhancyber-tor src/lib/questionImages.ts).
 */
export type QuestionImages = Record<string, string>;

const SLOT = /^(?:q|a|e|c(?:[1-9]|10))$/;

/** 저장된 JSON → 자리별 열쇠. 모르는 자리 · 이상한 값은 버린다 */
export function parseQuestionImages(json: string | null | undefined): QuestionImages {
  if (!json) return {};
  let v: unknown;
  try {
    v = JSON.parse(json);
  } catch {
    return {};
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return {};
  const out: QuestionImages = {};
  for (const [slot, key] of Object.entries(v)) if (SLOT.test(slot) && typeof key === "string" && isCourseImageKey(key)) out[slot] = key.toLowerCase();
  return out;
}

/** 저장할 JSON — 그 문항에 있는 자리만(객관식: 문제 · 보기 수만큼 · 해설 / 주관식: 문제 · 정답 · 해설). 하나도 없으면 null */
export function questionImagesJson(raw: string | null | undefined, type: string, choiceCount: number): string | null {
  const all = parseQuestionImages(raw);
  const slots = type === "객관식" ? ["q", ...Array.from({ length: choiceCount }, (_, i) => `c${i + 1}`), "e"] : ["q", "a", "e"];
  const kept: QuestionImages = {};
  for (const s of slots) if (all[s]) kept[s] = all[s];
  return Object.keys(kept).length > 0 ? JSON.stringify(kept) : null;
}

/** 시험을 보는 학습자에게 줄 그림 — 문제 · 보기만 (정답 · 해설 그림은 열쇠도 내보내지 않는다) */
export function paperImages(json: string | null | undefined): QuestionImages {
  return Object.fromEntries(Object.entries(parseQuestionImages(json)).filter(([slot]) => slot !== "a" && slot !== "e"));
}
