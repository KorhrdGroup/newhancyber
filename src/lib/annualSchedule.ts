import "server-only";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { unstable_cache } from "next/cache";
import { annualSchedule as sampleSchedule, type TermSchedule } from "@/components/learning-support/extra/annualScheduleData";
import { isDbConfigured } from "./db/client";
import { readAnnualSchedule, type AnnualExamRow, type AnnualSemesterRow } from "./db/courses";

/**
 * 학습지원 › 연간 학사일정 — LMS 「학사일정 관리」의 학기(semesters)를 화면 모양으로.
 * 1분 캐시. DB 설정이 없으면(개발 · 미리보기) 예시 값(annualScheduleData) — 예시는 날짜가 지난 값이라 「수강신청」 버튼을 끈다.
 * 읽기에 실패하면 예시 대신 「불러오지 못함」 안내 (Opus 리뷰 — DB 가 잠깐 멈출 때 지난 일정이 진짜처럼 보이지 않게).
 * DB 를 읽었으면 학기가 없어도 빈 목록.
 */

export interface AnnualGroup {
  year: string;
  terms: TermSchedule[];
}

const LATER = "추후 안내";

const readCached = unstable_cache(readAnnualSchedule, ["annual-schedule-v2"], { revalidate: 60, tags: ["courses"] });

const range = (a: string | null, b: string | null) => (a && b ? (a === b ? a : `${a} ~ ${b}`) : a || b || LATER);

function examRange(exams: AnnualExamRow[], semesterId: number, kind: AnnualExamRow["kind"]): string {
  const row = exams.find((e) => e.semesterId === semesterId && e.kind === kind);
  return row ? range(row.firstDay, row.lastDay) : LATER;
}

/** 묶음 이름 — 연도 · 학기가 있으면 「2026년 2학기」, 옛 학기처럼 비었으면 「학사일정」 */
const groupName = (s: AnnualSemesterRow) => (s.year && s.term ? `${s.year}년 ${s.term}학기` : "학사일정");

export function toAnnualGroups(semesters: AnnualSemesterRow[], exams: AnnualExamRow[]): AnnualGroup[] {
  const groups: AnnualGroup[] = [];
  for (const s of semesters) {
    const name = groupName(s);
    let g = groups.find((x) => x.year === name);
    if (!g) groups.push((g = { year: name, terms: [] }));
    g.terms.push({
      semesterId: s.semesterId,
      term: s.name,
      open: Boolean(s.isOpen),
      upcoming: Boolean(s.isUpcoming),
      rows: [
        { label: "수강신청", value: range(s.applyStart, s.applyEnd) },
        { label: "학습기간", value: range(s.studyStart, s.studyEnd) },
        { label: "중간고사", value: examRange(exams, s.semesterId, "중간고사") },
        { label: "기말고사", value: examRange(exams, s.semesterId, "기말고사") },
        { label: "학점인정", value: s.creditApplyDate ?? LATER },
        { label: "학위신청", value: s.degreeApplyDate ?? LATER },
      ],
    });
  }
  return groups;
}

const sampleGroups = (): AnnualGroup[] =>
  sampleSchedule.map((g) => ({ ...g, terms: g.terms.map((t) => ({ ...t, open: false, upcoming: false })) }));

export async function getAnnualSchedule(): Promise<{ source: "db" | "sample" | "error"; groups: AnnualGroup[] }> {
  if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD || !isDbConfigured()) return { source: "sample", groups: sampleGroups() };
  try {
    const { semesters, exams } = await readCached();
    return { source: "db", groups: toAnnualGroups(semesters, exams) };
  } catch (err) {
    const e = err as { name?: string; code?: string; number?: number };
    console.error("연간 학사일정 읽기 실패", [e?.name, e?.code, e?.number].filter(Boolean).join(" "));
    return { source: "error", groups: [] };
  }
}
