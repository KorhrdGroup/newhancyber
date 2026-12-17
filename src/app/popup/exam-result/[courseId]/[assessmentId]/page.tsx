import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PopupShell from "@/components/my-classroom/PopupShell";
import QuestionImage from "@/components/my-classroom/QuestionImage";
import { getMyExamResult } from "@/lib/classroom";
import type { ExamResultQuestion } from "@/lib/db/examResult";

export const metadata: Metadata = { title: "답안 보기" };
// 내 답 · 정답이 담긴 화면 — 캐시하지 않는다
export const dynamic = "force-dynamic";

const scoreText = (n: number | null) => (n === null ? "-" : Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, ""));

function Mark({ q }: { q: ExamResultQuestion }) {
  // 정답 처리(이의신청)는 빈 답에도 점수를 줄 수 있어 맞음을 먼저 본다
  if (q.isCorrect === true) return <span className="ds-badge ds-badge--success">맞음</span>;
  if (q.myAnswer === null || q.myAnswer === "") return <span className="ds-badge ds-badge--neutral">안 씀</span>;
  if (q.myScore === null) return <span className="ds-badge ds-badge--neutral">채점 전</span>;
  if (q.myScore > 0 && q.myScore >= q.points) return <span className="ds-badge ds-badge--success">맞음</span>;
  if (q.myScore > 0) return <span className="ds-badge ds-badge--warning">부분 점수</span>;
  return <span className="ds-badge ds-badge--danger">틀림</span>;
}

function Question({ q }: { q: ExamResultQuestion }) {
  // 응시 화면(lib/db/assessments.ts)과 같은 나누기 — 보기 번호가 같게
  const choices = q.type === "객관식" ? (q.choices ?? "").replace(/\r\n?/g, "\n").split("\n").map((c) => c.trim()).filter(Boolean) : [];
  const mine = Number(q.myAnswer);
  const right = Number(q.answer);
  return (
    <li className="pp-question pp-result">
      <div className="pp-result-head">
        <span className="pp-result-no">{q.no}</span>
        <Mark q={q} />
        <span className="pp-note">
          {scoreText(q.myScore)} / {scoreText(q.points)}점
        </span>
      </div>
      <p className="pp-result-text">{q.content}</p>
      <QuestionImage imageKey={q.images.q} alt={`${q.no}번 문제 그림`} />
      {q.type === "객관식" ? (
        <ol className="pp-result-choices">
          {choices.map((c, i) => {
            const n = i + 1;
            // 이의신청으로 내 답이 정답 처리되면(점수 있음) 빨강으로 두지 않는다
            const wrong = n === mine && n !== right && (q.isCorrect === false || q.myScore === 0);
            const cls = n === right ? " is-answer" : wrong ? " is-wrong" : "";
            return (
              <li key={n} className={`pp-result-choice${cls}`}>
                <span className="pp-result-cno">{n}</span>
                <span className="pp-result-ctext">
                  {c}
                  <QuestionImage imageKey={q.images[`c${n}`]} alt={`보기 ${n} 그림`} />
                </span>
                {n === mine && <span className="ds-badge ds-badge--brand">내 답</span>}
                {n === right && <span className="ds-badge ds-badge--success">정답</span>}
              </li>
            );
          })}
        </ol>
      ) : (
        <dl className="pp-result-dl">
          <dt>내 답</dt>
          <dd>{q.myAnswer ? q.myAnswer : <span className="pp-note">안 씀</span>}</dd>
          {q.type === "단답형" && (
            <>
              <dt>정답</dt>
              <dd>
                {q.answer}
                <QuestionImage imageKey={q.images.a} alt="정답 그림" />
              </dd>
            </>
          )}
        </dl>
      )}
      {q.feedback && (
        <p className="pp-result-tip">
          <span className="pp-result-tip-label">첨삭</span>
          <span className="pp-result-tip-text">{q.feedback}</span>
        </p>
      )}
      {(q.explanation || q.images.e) && (
        <div className="pp-result-tip">
          <span className="pp-result-tip-label">해설</span>
          <span className="pp-result-tip-text">
            {q.explanation}
            <QuestionImage imageKey={q.images.e} alt="해설 그림" />
          </span>
        </div>
      )}
    </li>
  );
}

/**
 * 시험 · 퀴즈 내 답안 보기 — 옛 솔비스 결과 창(문항마다 내 답 · 정답 · 「TIP」 해설).
 * 채점이 끝났고 오늘이 학기 이의신청 기간 안일 때만 정답 · 해설을 보인다(lib/classroom getMyExamResult).
 */
export default async function ExamResultPopup({ params }: { params: Promise<{ courseId: string; assessmentId: string }> }) {
  const { courseId, assessmentId } = await params;
  const r = await getMyExamResult(courseId, assessmentId);
  if (!r) notFound();
  const { course, head } = r;
  const footer = (
    <>
      <Link href={`/popup/grade/${course.id}`} className="ds-btn ds-btn--secondary">
        성적 보기로
      </Link>
      {r.needSurvey && (
        <Link href={`/popup/survey/${course.id}`} className="ds-btn ds-btn--primary">
          강의 평가 하기
        </Link>
      )}
      {r.blocked === null && !r.confirmed && (
        <a href="/my-page/appeals/new" target="_blank" rel="noopener" className="ds-btn ds-btn--primary">
          성적 이의신청
        </a>
      )}
    </>
  );
  return (
    <PopupShell title={`${head.title} 답안 보기`} sub={course.title} footer={footer}>
      {r.blocked !== null ? (
        <div className="pp-box">
          <p className="pp-text">{r.blocked}</p>
        </div>
      ) : (
        <>
          <div className="pp-box">
            <p className="pp-text">
              받은 점수 <strong>{scoreText(head.score)}</strong> / {scoreText(head.maxScore)}점{head.isRetest && " (추가 시험)"}
            </p>
            <p className="pp-note ds-mt-8">
              이의신청 기간 {head.appealStart?.replaceAll("-", ".")} ~ {head.appealEnd?.replaceAll("-", ".")} 에만 볼 수 있어요. 서술형은 모범 답안 대신 받은 점수 · 첨삭 · 해설만 보여요.
            </p>
          </div>
          {r.questions.length === 0 ? (
            <div className="pp-box ds-mt-16">
              <p className="pp-text">문항이 없어요.</p>
            </div>
          ) : (
            <ol className="pp-result-list ds-mt-16">
              {r.questions.map((q) => (
                <Question key={q.no} q={q} />
              ))}
            </ol>
          )}
        </>
      )}
    </PopupShell>
  );
}
