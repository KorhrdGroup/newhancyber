import type { Metadata } from "next";
import Link from "next/link";
import PopupShell from "@/components/my-classroom/PopupShell";
import { ProgressBar } from "@/components/my-classroom/ClassroomUI";
import { TodoButton } from "@/components/my-classroom/PopupActions";
import { assessmentLabels, getAssessments, getCourse, getSyllabus, type Assessment, type Course } from "@/components/my-classroom/classroomData";
import { getMyGrade } from "@/lib/classroom";

export const metadata: Metadata = { title: "성적 보기" };

type Grade = NonNullable<Course["grade"]>;

function GradeStats({ grade }: { grade: Grade }) {
  return (
    <div className="ds-stats">
      <div className="ds-stat">
        <div className="ds-stat-label">총점</div>
        <div className="ds-stat-value">
          {grade.total}
          <small>/ 100</small>
        </div>
      </div>
      <div className="ds-stat">
        <div className="ds-stat-label">등급</div>
        <div className="ds-stat-value ds-text-brand">{grade.letter}</div>
      </div>
      <div className="ds-stat">
        <div className="ds-stat-label">이수</div>
        <div className={`ds-stat-value ${grade.passed ? "ds-text-success" : "ds-text-danger"}`}>{grade.passed ? "이수" : "미이수"}</div>
      </div>
    </div>
  );
}

/** 진도율 — 내 진도 · 학습자 평균 진도 (옛 gradeResult.asp 「진도율」: prog_rate · avg_prog) */
function ProgressBox({ mine, avg }: { mine: number; avg: number | null }) {
  return (
    <div className="pp-box">
      <h2 className="pp-box-title">진도율</h2>
      <table className="ds-table ds-table--info">
        <tbody>
          <tr>
            <th>내 진도</th>
            <td>
              <ProgressBar value={mine} />
            </td>
          </tr>
          <tr>
            <th>학습자 평균 진도</th>
            <td>{avg === null ? "-" : <ProgressBar value={avg} />}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** 평가 이름 — 회차가 여럿이면 회차를 붙인다 */
const rowLabel = (a: Assessment) => `${assessmentLabels[a.type]}${a.round > 1 || a.type === "quiz" || a.type === "assignment" ? ` ${a.round}` : ""}`;

/** 받은 점수 칸 — 채점 끝 「n / 만점」, 냈는데 채점 전 「미채점」, 안 냈으면 「-」 (옛 gradeResult.asp) */
const rowScore = (a: Assessment) => (a.score !== undefined ? `${a.score} / ${a.maxScore}` : a.takenOn ? "미채점" : "-");

/**
 * 성적 보기. DB: 최종 성적은 LMS 성적 확정(수료 · 미수료) 뒤 수강의 점수 칸 · 성적 기준(class_grading) 비율로,
 * 그 전에는 채점이 끝난 평가만. 강의 평가(과목 만족도)를 지금 할 수 있는데 안 했으면 성적 대신 평가로 안내한다.
 * 샘플: classroomData.
 */
export default async function GradePopup({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const db = await getMyGrade(courseId);

  if (db) {
    const { course, needSurvey, attend, items, scored, appeal, resultIds } = db;
    // 채점 끝난 시험 · 퀴즈는 이의신청 기간에 「답안 보기」(정답 · 해설) — 옛 gradeResult.asp 와 같게
    const resultOpen = Boolean(appeal?.appealOpen);
    const resultKind = (t: string) => t === "midterm" || t === "final" || t === "quiz";
    const grade = course.grade;
    // 옛 gradeResult.asp 「성적」 표 — 구분 · 응시일 · 채점일 · 점수 (미응시 「-」, 채점 전 「미채점」), 채점 끝난 시험 · 퀴즈는 이의신청 기간에 「답안 보기」
    const rowsTable = (
      <table className="ds-table">
        <thead>
          <tr>
            <th>구분</th>
            <th>응시일</th>
            <th>채점일</th>
            <th>점수</th>
          </tr>
        </thead>
        <tbody>
          {db.rows.length === 0 ? (
            <tr>
              <td colSpan={4}>등록된 평가가 없어요.</td>
            </tr>
          ) : (
            db.rows.map((a) => (
              <tr key={a.id}>
                <td>
                  {rowLabel(a)}
                  {a.title !== rowLabel(a) && <span className="pp-note"> {a.title}</span>}
                </td>
                <td>{a.takenOn ?? "-"}</td>
                <td>{a.gradedOn ?? "-"}</td>
                <td>
                  {rowScore(a)}
                  {resultIds.includes(a.id) && (
                    <>
                      {" "}
                      <Link href={`/popup/exam-result/${course.id}/${a.id}`} className="ds-btn ds-btn--ghost ds-btn--sm">
                        답안 보기
                      </Link>
                    </>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    );
    if (needSurvey) {
      return (
        <PopupShell title="성적 보기" sub={course.title} footer={null}>
          <div className="pp-box">
            <p className="pp-text">강의 평가를 마쳐야 성적을 볼 수 있어요. 강의 평가는 이름 없이 모아서 강의를 고치는 데만 씁니다.</p>
            <div className="pp-actions">
              <Link href={`/popup/survey/${course.id}`} className="ds-btn ds-btn--primary">
                강의 평가 하기
              </Link>
            </div>
          </div>
        </PopupShell>
      );
    }
    return (
      <PopupShell
        title="성적 보기"
        sub={course.title}
        footer={
          grade ? (
            <>
              {/* 이의신청은 마이페이지 화면 — 팝업 밖 새 탭으로 (과목 · 문항은 거기서 고른다). 확정된 성적은 받지 않는다(lib/db/appeals.ts) */}
              {grade.confirmed ? (
                <span className="pp-note">성적이 확정되어 이의신청은 받지 않아요.</span>
              ) : (
                <a href="/my-page/appeals/new" target="_blank" rel="noopener" className="ds-btn ds-btn--secondary">
                  성적 이의신청
                </a>
              )}
              {/* 성적증명서는 관리자 성적 보고에서 확정된 성적만 (증명서 목록 · 출력 창과 같은 기준) */}
              {grade.confirmed && (
                <a href={`/popup/print/transcript/${course.id}`} className="ds-btn ds-btn--primary">
                  성적증명서 출력
                </a>
              )}
            </>
          ) : null
        }
      >
        <ProgressBox mine={course.progress} avg={db.avgProgress} />
        {grade ? (
          <>
            <GradeStats grade={grade} />
            <div className="pp-box ds-mt-16">
              <h2 className="pp-box-title">항목별 점수</h2>
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>항목</th>
                    <th>반영 비율</th>
                    <th>받은 점수</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.label}>
                      <td>{item.label}</td>
                      <td>{item.weight === null ? "-" : `${item.weight}%`}</td>
                      <td>{item.weight === null ? item.score : `${item.score} / ${item.weight}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="pp-note ds-mt-12">
                받은 점수는 반영 비율로 환산한 점수예요 (출석은 진도율 기준 · 출석 {attend.attend}회, 결석 {attend.absent}회). 상대평가가 적용되면 총점이 항목 합과 다를 수 있어요.
              </p>
            </div>
            <div className="pp-box ds-mt-16">
              <h2 className="pp-box-title">평가별 점수</h2>
              {rowsTable}
            </div>
          </>
        ) : (
          <div className="pp-box">
            <p className="pp-text">최종 성적은 수강 기간이 끝나고 성적이 확정되면 공개돼요. 평가마다 응시일 · 채점일과 채점이 끝난 점수를 보여 드려요.</p>
            <div className="ds-mt-16">{rowsTable}</div>
            {appeal && scored.some((a) => resultKind(a.type)) && (
              <p className="pp-note ds-mt-12">
                {resultOpen
                  ? "시험 기간이 끝난 시험 · 퀴즈는 「답안 보기」에서 정답과 해설을 볼 수 있어요 (이의신청 기간에만)."
                  : `시험 · 퀴즈의 정답과 해설은 이의신청 기간${appeal.appealStart && appeal.appealEnd ? `(${appeal.appealStart.replaceAll("-", ".")} ~ ${appeal.appealEnd.replaceAll("-", ".")})` : ""}에 볼 수 있어요.`}
              </p>
            )}
          </div>
        )}
      </PopupShell>
    );
  }

  const course = getCourse(courseId);
  const grade = course.grade;
  const period = getSyllabus(course.id).periods.find((p) => p.label === "성적 이의신청");
  const scored = getAssessments(course.id).filter((a) => a.score !== undefined);

  return (
    <PopupShell
      title="성적 보기"
      sub={course.title}
      footer={
        <>
          {grade && <TodoButton className="ds-btn ds-btn--secondary" label="성적 이의신청" message="성적 이의신청은" />}
          <a href={`/popup/print/transcript/${course.id}`} className="ds-btn ds-btn--primary">
            성적증명서 출력
          </a>
        </>
      }
    >
      {grade ? (
        <>
          <div className="ds-stats">
            <div className="ds-stat">
              <div className="ds-stat-label">총점</div>
              <div className="ds-stat-value">
                {grade.total}
                <small>/ 100</small>
              </div>
            </div>
            <div className="ds-stat">
              <div className="ds-stat-label">등급</div>
              <div className="ds-stat-value ds-text-brand">
                {grade.letter}
              </div>
            </div>
            <div className="ds-stat">
              <div className="ds-stat-label">이수</div>
              <div className={`ds-stat-value ${grade.passed ? "ds-text-success" : "ds-text-danger"}`}>
                {grade.passed ? "이수" : "미이수"}
              </div>
            </div>
          </div>
          <div className="pp-box ds-mt-16">
            <h2 className="pp-box-title">항목별 점수</h2>
            <table className="ds-table">
              <thead>
                <tr>
                  <th>항목</th>
                  <th>반영 비율</th>
                  <th>받은 점수</th>
                </tr>
              </thead>
              <tbody>
                {grade.items.map((item) => (
                  <tr key={item.label}>
                    <td>{item.label}</td>
                    <td>{item.weight}%</td>
                    <td>
                      {item.score} / {item.weight}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {period && <p className="pp-note ds-mt-12">성적 이의신청 기간: {period.value}</p>}
          </div>
        </>
      ) : (
        <div className="pp-box">
          <p className="pp-text">최종 성적은 기말고사가 끝나고 성적 이의신청 기간({period?.value})에 공개됩니다. 지금까지 나온 점수만 보여 드려요.</p>
          <table className="ds-table ds-mt-16">
            <thead>
              <tr>
                <th>항목</th>
                <th>점수</th>
              </tr>
            </thead>
            <tbody>
              {scored.length === 0 ? (
                <tr>
                  <td colSpan={2}>아직 나온 점수가 없습니다.</td>
                </tr>
              ) : (
                scored.map((a) => (
                  <tr key={a.id}>
                    <td>{a.title}</td>
                    <td>
                      {a.score} / {a.maxScore}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </PopupShell>
  );
}
