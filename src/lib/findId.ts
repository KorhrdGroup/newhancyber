/** 아이디 찾기 결과 한 줄 — 같은 이름 · 이메일로 가입한 계정이 여럿이면 모두 보여 준다 */
export interface FoundLoginId {
  loginId: string;
  /** 가입일 2026.12.17 (한국 날짜) */
  joinedAt: string;
}

/** 한 번에 보여 주는 계정 수 */
export const FOUND_ID_MAX = 5;

export interface FindIdResult {
  ok: boolean;
  /** 안내 문구 (못 찾았을 때 · 막혔을 때) */
  message?: string;
  /** 고칠 칸 */
  field?: "findIdName" | "findIdEmail";
  ids?: FoundLoginId[];
  /** 보여 준 것보다 계정이 더 있음 */
  more?: boolean;
  /** DB 없이 띄운 화면의 예시 값 */
  isSample?: boolean;
}
