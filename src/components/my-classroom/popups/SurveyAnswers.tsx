import type { CourseSurveyQuestion, MySurveyAnswer } from "@/lib/db/surveys";

/**
 * 내 응답 보기 — 옛 user/stdMng/survRs.asp: 문항마다 보기를 그대로 보이고 내가 고른 보기만 표시(고칠 수 없음), 글 문항은 쓴 글.
 * 참여 일시는 위에서 따로 보인다.
 */
export default function SurveyAnswers({ questions, answers }: { questions: CourseSurveyQuestion[]; answers: MySurveyAnswer[] }) {
  const byQuestion = new Map(answers.map((a) => [a.questionId, a]));
  if (questions.length === 0) return <p className="pp-note">설문 문항이 없어요.</p>;
  return (
    <div>
      {questions.map((q, i) => {
        const mine = byQuestion.get(q.questionId);
        return (
          <fieldset key={q.questionId} className="pp-question pp-box" disabled>
            <legend className="pp-question-text">
              {i + 1}. {q.title}
            </legend>
            {q.questionType === "글" ? (
              <p className="pp-post-body">{mine?.text?.trim() ? mine.text : <span className="pp-note">답하지 않았어요.</span>}</p>
            ) : (
              <div className="pp-options">
                {q.options.map((opt, oi) => (
                  <label key={oi} className="ds-check">
                    <input type={q.questionType === "하나" ? "radio" : "checkbox"} checked={mine?.choices.includes(oi + 1) ?? false} readOnly />
                    {opt}
                  </label>
                ))}
                {!mine && <p className="pp-note">답하지 않았어요.</p>}
              </div>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
