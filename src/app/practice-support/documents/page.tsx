import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import type { PracticeForm } from "@/lib/db/practiceOrgs";
import { loadPracticeForms, practiceFormHref } from "@/lib/practiceForms";
import { callCentersOf, getLayoutSite } from "@/lib/site";
import DraftNote from "@/components/common/DraftNote";
import { Badge } from "@/components/my-classroom/ClassroomUI";
import PopupButton from "@/components/my-classroom/PopupButton";
import type { PracticeDocRowView } from "@/components/my-classroom/popups/PracticeDocsTable";
import { isDbConfigured } from "@/lib/db/client";
import { listMyPracticeEnrollments, type PracticeEnrollment } from "@/lib/db/practicumFiles";
import { loadCurrentMember } from "@/lib/publicBoards";
import { PRACTICE_DOCS, PRACTICE_FILE_NOTE, PRACTICE_OPEN_STATUSES } from "@/lib/practiceDocs";
import { practiceDocRows, practiceDoneCount } from "@/lib/practiceDocView";
import "@/styles/classroom.css";
import "@/styles/learning-extra.css";
import "@/styles/extra-pages.css";
import StepTiles from "@/components/common/StepTiles";

export const metadata: Metadata = { title: "서류제출" };

/*
 * 원본은 제목만 있는 빈 페이지 (README: "자체개발").
 * 서류는 원본 나의 강의실 실습 과목의 사전 서류를 따랐다 — 교강사 사이트 실습 수강 관리와 같은 5가지
 * (성적증명서 · 개인정보활용동의서 · 실습생 프로파일 · 실습일정표 · 실습기관현황서, src/lib/practiceDocs.ts).
 * 원본의 「기본정보」는 DB 에 둘 곳이 없어 뺐다. 파일 올리기는 나의 강의실 「실습 서류 제출」 팝업(DB 031)에서 한다.
 * 로그인한 학습자의 실습 수강이 있으면 「내 제출 현황」 · 표의 「내 상태」를 DB 에서 읽는다.
 */

/** 제출 순서 — 바우처 「이용 방법」 · 무료학습설계 「진행 순서」와 같은 그림 판 */
const ICON = "/resources/images/credit-bank";
const steps = [
  { title: "서식 내려받기", text: "아래 표에서 필요한 서식을 내려받습니다.", icon: `${ICON}/cb-icon-doc-download.png` },
  {
    title: "작성·서명",
    text: "서식을 작성하고, 서명이나 직인이 필요한 서류는 빠짐없이 받습니다.",
    icon: `${ICON}/cb-icon-scroll-pen.png`,
  },
  {
    title: "올리기",
    text: "「실습 서류 제출하기」 창에서 서류마다 파일을 올립니다.",
    icon: `${ICON}/cb-icon-doc-upload.png`,
  },
];

const SELF = "/practice-support/documents";

type MyState =
  | { kind: "no-db" }
  | { kind: "guest" }
  | { kind: "failed" }
  | { kind: "none" }
  | { kind: "ok"; current: PracticeEnrollment; rows: PracticeDocRowView[]; others: PracticeEnrollment[] };

async function readMyState(): Promise<MyState> {
  if (!isDbConfigured()) return { kind: "no-db" };
  const member = await loadCurrentMember();
  if (member === "failed") return { kind: "failed" };
  if (!member) return { kind: "guest" };
  try {
    const list = await listMyPracticeEnrollments(member.memberId);
    if (list.length === 0) return { kind: "none" };
    // 서류를 낼 수 있는 수강을 먼저 — 없으면 가장 최근 것
    const current = list.find((e) => (PRACTICE_OPEN_STATUSES as readonly string[]).includes(e.status) && !e.gradeConfirmed) ?? list[0];
    return { kind: "ok", current, rows: practiceDocRows(current), others: list.filter((e) => e !== current) };
  } catch (err) {
    const e = err as { name?: string; number?: number };
    console.error("실습 서류 현황 읽기 실패", [e?.name, e?.number].filter(Boolean).join(" "));
    return { kind: "failed" };
  }
}

export default async function PracticeDocumentsPage() {
  const { support } = callCentersOf((await getLayoutSite()).info);
  await connection(); // 로그인한 사람마다 다른 화면 — 빌드 때 굳히지 않는다
  const [my, forms] = await Promise.all([readMyState(), loadPracticeForms()]);
  const rows = my.kind === "ok" ? my.rows : null;
  const popupHref = my.kind === "ok" ? `/popup/practice-documents/${my.current.classId}` : null;

  return (
    <main className="wrapper">
      {/* .content-section 은 안의 h2 를 32px 로 키워서(style.css) 학습자 OT 화면과 같은 틀을 쓴다 */}
      <div className="container lx-page lx-page--plain lx-docs">
        <h1 className="page-title">서류제출</h1>
        <p className="lx-desc">
          실습 과목을 신청했다면 실습을 시작하기 전에 아래 서류 {PRACTICE_DOCS.length}가지를 모두 내야 합니다. 서류가 모두 확인되면 실습기관이
          배정되고 실습 과목이 열립니다.
        </p>
        <DraftNote>
          원본에 내용이 없던 페이지라 서류 이름 외의 안내(제출 순서, 서류 설명·준비 방법, 실습 2주 전 기한, 실습기관 배정 순서)는 임시로
          작성했습니다. 실제 규정을 확인한 뒤 바꿔야 합니다.
        </DraftNote>

        <section className="lx-panel">
          <h2 className="lx-section-title">내 제출 현황</h2>
          <MyStatus my={my} />
        </section>

        <section className="lx-panel">
          <h2 className="lx-section-title">제출 순서</h2>
          <StepTiles items={steps.map((step) => ({ icon: step.icon, title: step.title, desc: step.text }))} />
        </section>

        <section className="lx-panel">
          <h2 className="lx-section-title">제출 서류</h2>
          <div className="lx-table-wrap">
            <table className="ds-table lx-table lx-practice-grid lx-doc-table">
              <thead>
                <tr>
                  <th>서류</th>
                  <th>내용</th>
                  <th>준비 방법</th>
                  <th>내 상태</th>
                  <th>서식</th>
                  <th>제출</th>
                </tr>
              </thead>
              <tbody>
                {PRACTICE_DOCS.map((doc) => {
                  const row = rows?.find((r) => r.id === doc.id);
                  return (
                    <tr key={doc.id}>
                      <td className="is-left lx-doc-name">
                        <strong>{doc.label}</strong>
                      </td>
                      <td className="is-left lx-doc-desc">{doc.description}</td>
                      <td className="is-left lx-doc-how">{doc.how}</td>
                      <td className="lx-doc-state">{row ? <Badge>{row.state}</Badge> : "-"}</td>
                      <td className={`lx-doc-form${doc.hasForm ? "" : " is-empty"}`}>
                        {doc.hasForm ? (
                          <FormLinks forms={forms.filter((f) => f.docType === doc.dbName)} />
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="lx-doc-submit">
                        {row && popupHref && row.canUpload ? (
                          <PopupButton href={popupHref} className="ds-btn ds-btn--secondary ds-btn--sm">
                            {row.file ? "다시 올리기" : "파일 올리기"}
                          </PopupButton>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="lx-notes">
            <li className="page-list-item">{PRACTICE_FILE_NOTE}</li>
            <li className="page-list-item">서명·직인이 빠지거나 글자가 흐리면 담당 교강사 · 운영팀이 「수정 요청」으로 바꾸고 댓글로 알려 드립니다. 댓글을 확인하고 다시 올려 주세요.</li>
            <li className="page-list-item">서류는 실습 시작일 2주 전까지 내 주세요.</li>
          </ul>
        </section>

        <p className="lx-callout">
          실습 기준과 기관 찾기는 <Link href="/practice-support/social-worker-practice">사회복지현장실습</Link> 안내를 참고해 주세요. 서류 제출이
          어려우면 학습지원센터({support.phone})로 문의해 주세요.
        </p>
      </div>
    </main>
  );
}

/** 양식 · 샘플 받기 (관리자가 올린 파일, DB 066). 아직 없으면 「서식 준비 중」 */
function FormLinks({ forms }: { forms: PracticeForm[] }) {
  if (forms.length === 0) return <span className="lx-doc-wait">서식 준비 중</span>;
  return (
    <span className="lx-doc-links">
      {forms.map((f) => (
        <a key={f.formId} href={practiceFormHref(f.formId)} className="ds-btn ds-btn--secondary ds-btn--sm" download aria-label={`${f.kind} 받기 — ${f.fileName}`}>
          {f.kind}
        </a>
      ))}
    </span>
  );
}

/** 「내 제출 현황」 카드 — 로그인 · 실습 수강 여부에 따라 */
function MyStatus({ my }: { my: MyState }) {
  if (my.kind === "no-db" || my.kind === "failed") {
    return <p className="lx-empty" role={my.kind === "failed" ? "alert" : undefined}>지금은 제출 현황을 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>;
  }
  if (my.kind === "guest") {
    return (
      <div className="lx-doc-status">
        <div className="lx-doc-status-info">
          <p className="lx-doc-status-course">로그인하면 내 실습 과목의 서류 제출 현황이 보여요.</p>
        </div>
        <div className="lx-doc-status-actions">
          <Link href={`/member/login?next=${encodeURIComponent(SELF)}`} className="ds-btn ds-btn--primary">
            로그인
          </Link>
        </div>
      </div>
    );
  }
  if (my.kind === "none") {
    return (
      <div className="lx-doc-status">
        <div className="lx-doc-status-info">
          <p className="lx-doc-status-course">신청한 실습 과목이 없어요. 실습 과목을 수강신청하면 여기에서 서류를 낼 수 있어요.</p>
        </div>
        <div className="lx-doc-status-actions">
          <Link href="/course-registration/register" className="ds-btn ds-btn--secondary">
            수강신청 가기
          </Link>
        </div>
      </div>
    );
  }

  const { current, rows, others } = my;
  const done = practiceDoneCount(rows);
  const redo = rows.filter((r) => r.state === "수정 요청");
  return (
    <>
      {/* 과목·숫자·버튼을 한 카드에 — 왼쪽 현황, 오른쪽 할 일 */}
      <div className="lx-doc-status">
        <div className="lx-doc-status-info">
          <p className="lx-doc-status-course">
            {current.courseName} · {current.semester} {current.classNo}반
          </p>
          <dl className="lx-doc-status-stats">
            <div>
              <dt className="ds-stat-label">낸 서류</dt>
              <dd className="ds-stat-value">
                {done}
                <small> / {rows.length}</small>
              </dd>
            </div>
            <div>
              <dt className="ds-stat-label">다시 내야 할 서류</dt>
              <dd className={`ds-stat-value${redo.length > 0 ? " ds-text-danger" : ""}`}>{redo.length}</dd>
            </div>
          </dl>
          {/* 진행 막대: 낸 서류 비율 */}
          <div className="lx-doc-progress" role="progressbar" aria-label="낸 서류" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={done}>
            <span style={{ width: `${(done / rows.length) * 100}%` }} />
          </div>
          {redo.length > 0 && (
            <ul className="lx-doc-rejected">
              {redo.map((doc) => (
                <li key={doc.id}>
                  <strong>{doc.label}</strong>
                  <span>담당 교강사 · 운영팀이 고쳐 내도록 요청했어요. 댓글을 확인하고 다시 올려 주세요.</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="lx-doc-status-actions">
          <PopupButton href={`/popup/practice-documents/${current.classId}`} className="ds-btn ds-btn--primary">
            실습 서류 제출하기
          </PopupButton>
          <Link href="/my-classroom" className="ds-btn ds-btn--secondary">
            나의 강의실로 가기
          </Link>
        </div>
      </div>
      {others.length > 0 && (
        <p className="pp-note ds-mt-8">
          다른 실습 과목 {others.length}개({others.map((e) => e.courseName).join(" · ")})의 서류는 나의 강의실에서 과목마다 낼 수 있어요.
        </p>
      )}
    </>
  );
}
