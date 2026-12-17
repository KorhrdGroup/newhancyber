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
 * 12/10(회의 7 「기수 설정 날짜를 끌어와 자동으로」): 중간 · 기말 · 이의신청 · 성적 확정은 관리자 학사일정의 세부 일정(DB 036)을 먼저,
 * 시험이 비면 예전처럼 그 학기 차수들의 시험 기간, 그것도 없으면 옛 사이트 계산(학습 시작일 기준 — 관리자 학기 화면의 「(자동)」과 같은 날짜).
 * 이의신청 · 성적 확정도 비면 같은 계산. 학습 시작일이 없으면 「추후 안내」.
 */

export interface AnnualGroup {
  year: string;
  terms: TermSchedule[];
}

const LATER = "추후 안내";

const readCached = unstable_cache(readAnnualSchedule, ["annual-schedule-v3"], { revalidate: 60, tags: ["courses"] });

const range = (a: string | null, b: string | null) => (a && b ? (a === b ? a : `${a} ~ ${b}`) : a || b || LATER);

/**
 * 옛 사이트 공식(학습 시작일 + n일) — 관리자 src/lib/courseAdmin.ts autoSemesterDetail 과 같은 날수.
 * 중간 +49~53 · 기말 +98~102 · 이의신청 +109~111 · 성적 확정 +118
 */
function plusDays(ymd: string | null, n: number): string | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const d = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const autoRange = (studyStart: string | null, from: number, to: number) => {
  const a = plusDays(studyStart, from);
  return a ? range(a, plusDays(studyStart, to)) : LATER;
};

/** 성적 이의신청 기간 — 학기에 정한 날짜, 없으면 학습 시작 + 109~111일. 강의계획서도 같이 쓴다 */
export const appealRange = (start: string | null, end: string | null, studyStart: string | null) =>
  start && end ? range(start, end) : autoRange(studyStart, 109, 111);

function examRange(exams: AnnualExamRow[], semesterId: number, kind: AnnualExamRow["kind"], start: string | null, end: string | null, studyStart: string | null): string {
  if (start && end) return range(start, end);
  const row = exams.find((e) => e.semesterId === semesterId && e.kind === kind);
  if (row) return range(row.firstDay, row.lastDay);
  return kind === "중간고사" ? autoRange(studyStart, 49, 53) : autoRange(studyStart, 98, 102);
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
        { label: "중간고사", value: examRange(exams, s.semesterId, "중간고사", s.midExamStart, s.midExamEnd, s.studyStart) },
        { label: "기말고사", value: examRange(exams, s.semesterId, "기말고사", s.finalExamStart, s.finalExamEnd, s.studyStart) },
        { label: "이의신청", value: appealRange(s.appealStart, s.appealEnd, s.studyStart) },
        { label: "성적확정", value: s.gradeConfirmDate ?? plusDays(s.studyStart, 118) ?? LATER },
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
