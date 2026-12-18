import Link from "next/link";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import type { AppealGroup } from "@/lib/appealRules";
import { isDbConfigured } from "@/lib/db/client";
import { listMyAppeals, type MyAppealRow } from "@/lib/db/appeals";
import { myPageAppealTabs } from "@/lib/navigation";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";
import { appealStatusTone, getAppeals, type AppealKind } from "../myPageDataB";
import AppealAccordion from "./AppealAccordion";
import type { AppealView } from "./AppealDetail";
import Guide from "./Guide";

const base = { exam: "/my-page/appeals", etc: "/my-page/appeals/etc" } as const;
const tone = { 신청: "warning", 승인: "success", 반려: "danger" } as const;

/** DB 줄 → 목록 한 줄. 성적 이의신청은 내용 첫 줄 「제목: …」을 제목으로 */
function fromDb(row: MyAppealRow, group: AppealGroup): AppealView {
  let body = row.content;
  // 기타 이의신청은 제목 칸이 없어 내용 앞부분을 제목 자리에 (과목 이름은 윗줄에 이미 있다)
  let heading = body.replace(/\s+/g, " ").trim().slice(0, 30) + (body.trim().length > 30 ? "…" : "") || row.courseName;
  if (group === "exam" && body.startsWith("제목: ")) {
    const nl = body.indexOf("\n");
    heading = (nl < 0 ? body.slice(4) : body.slice(4, nl)).trim() || row.courseName;
    body = nl < 0 ? "" : body.slice(nl + 1);
  }
  const what = row.questionLabel ?? row.kind;
  const open = row.status === "신청" && !row.answerFixed;
  return {
    deletable: open,
    editable: open && group === "etc",
    id: String(row.appealId),
    status: row.status,
    tone: tone[row.status] ?? "neutral",
    category: `${row.courseName} ${row.classNo}반 · ${what}`,
    heading,
    appliedAt: row.createdAt,
    body,
    result:
      row.status === "신청"
        ? undefined
        : {
            at: row.processedAt ?? "",
            label: row.status === "승인" ? (row.answerFixed ? "승인 — 정답으로 처리했어요." : "승인") : "반려",
            body: row.reply ?? "",
          },
  };
}

/** 샘플(DB 설정이 없을 때) → 목록 한 줄 */
const fromSample = (kind: AppealKind): AppealView[] =>
  getAppeals(kind).map((a) => ({
    id: a.id,
    status: a.status,
    tone: appealStatusTone[a.status],
    category: a.title ? `${a.courseTitle} · ${a.item}` : a.item,
    heading: a.title ?? a.courseTitle,
    appliedAt: a.appliedAt,
    body: a.reason,
    result: a.answer ? { at: a.answer.answeredAt, label: a.answer.result, body: a.answer.body } : undefined,
  }));

/** 건수 + 신청하기 줄 (건수를 모를 때는 버튼만) */
function Bar({ group, count }: { group: AppealGroup; count: number | null }) {
  return (
    <div className="lx-board-bar lx-inquiry-bar">
      {count === null ? (
        <span />
      ) : (
        <p className="lx-board-count">
          총 <strong>{count}</strong>건
        </p>
      )}
      <Link href={`${base[group]}/new`} className="ds-btn ds-btn--primary">
        신청하기
      </Link>
    </div>
  );
}

async function Items({ group }: { group: AppealGroup }) {
  if (!isDbConfigured()) {
    const items = fromSample(group === "exam" ? "grade" : "etc");
    return (
      <>
        <Bar group={group} count={items.length} />
        <AppealAccordion items={items} />
      </>
    );
  }
  const member = await loadCurrentMember();
  if (member === null) {
    return (
      <>
        <Bar group={group} count={null} />
        <div className="cr-empty">
          <p>이의신청은 로그인한 뒤 볼 수 있어요.</p>
          <p className="ds-mt-16">
            <Link href={`/member/login?next=${encodeURIComponent(base[group])}`} className="ds-btn ds-btn--primary">
              로그인
            </Link>
          </p>
        </div>
      </>
    );
  }
  const unavailable = <p className="cr-empty">지금은 이의신청을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>;
  if (member === "failed") return unavailable;
  let rows: MyAppealRow[];
  try {
    rows = await listMyAppeals(member.memberId, group);
  } catch (err) {
    console.error("이의신청 목록 읽기 실패", errorSummary(err));
    return unavailable;
  }
  return (
    <>
      <Bar group={group} count={rows.length} />
      <AppealAccordion items={rows.map((r) => fromDb(r, group))} />
    </>
  );
}

/** U34 성적 이의신청 — 목록 (성적 = 시험 문항 / 기타). 1:1 문의와 같은 펼침 목록 */
export default async function AppealList({ group }: { group: AppealGroup }) {
  // 회원마다 다른 화면 — 요청마다 그린다
  await connection();
  const isExam = group === "exam";
  return (
    <>
      <PageTabs items={myPageAppealTabs} />
      <Guide
        title="이의신청 안내"
        items={
          isExam
            ? [
                "응시 기간이 끝난 중간고사 · 기말고사 · 퀴즈의 채점에 이의가 있으면 그 문항을 골라 신청해요.",
                "이의가 있는 까닭을 구체적으로 적어 주세요. 한 문항은 한 번만 신청할 수 있고, 성적이 확정된 과목은 신청할 수 없어요.",
                "담당 교수님이 검토한 뒤 이 화면에서 처리 결과를 알려 드려요.",
              ]
            : ["과제 · 토론 · 학습심화활동 · 진도 · 출석처럼 항목별 처리에 이의가 있을 때 신청해요.", "담당자가 확인한 뒤 이 화면에서 처리 결과를 알려 드려요. 성적이 확정된 과목은 신청할 수 없어요."]
        }
      />
      <Items group={group} />
    </>
  );
}
