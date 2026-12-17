import "server-only";
import { isDbConfigured } from "./db/client";
import { listPracticeForms, type PracticeForm } from "./db/practiceOrgs";
import { errorSummary } from "./publicBoards";

/** 실습 서류 서식 — 못 읽어도 서류 제출 화면은 떠야 하므로 빈 목록(「서식 준비 중」)으로 */
export async function loadPracticeForms(): Promise<PracticeForm[]> {
  if (!isDbConfigured()) return [];
  try {
    return await listPracticeForms();
  } catch (err) {
    console.error("실습 서식 읽기 실패", errorSummary(err));
    return [];
  }
}

export const practiceFormHref = (formId: number) => `/practice-support/forms/${formId}`;
