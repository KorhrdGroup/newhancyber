import "@/styles/learning-extra.css";

type Tone = "brand" | "success" | "warning" | "danger" | "neutral";

/** 펼침 목록 한 줄 — DB(신청 · 승인 · 반려)와 샘플을 같은 모양으로 */
export interface AppealView {
  id: string;
  status: string;
  tone: Tone;
  /** 줄 위 작은 글자 — 「과목 · 구분」 */
  category: string;
  /** 줄 큰 글자 — 제목(성적) 또는 과목 */
  heading: string;
  appliedAt: string;
  /** 신청 내용 — 글자 그대로 (HTML 아님) */
  body: string;
  /** 처리 결과 — 처리 전이면 없음 */
  result?: { at: string; label: string; body: string };
  /** 「신청」(처리 전) — 학습자가 지울 수 있다 (옛 appealView.asp). DB 신청만 */
  deletable?: boolean;
  /** 기타 이의신청이고 「신청」 — 내용을 고칠 수 있다 (옛 bbsAppealView.asp 수정) */
  editable?: boolean;
}

export const AppealBadge = ({ appeal }: { appeal: AppealView }) => <span className={`ds-badge ds-badge--${appeal.tone}`}>{appeal.status}</span>;

/** 신청 내용 — 목록의 펼침 칸 (1:1 문의 글과 같은 모양) */
export function AppealBody({ appeal }: { appeal: AppealView }) {
  return (
    <div className="lx-post-body">
      {appeal.body.split("\n").map((line, i) => (
        <p key={i}>{line}</p>
      ))}
    </div>
  );
}

/** 처리 결과 (또는 처리 대기 안내) — 1:1 문의 답변과 같은 상자 */
export function AppealResult({ appeal }: { appeal: AppealView }) {
  return appeal.result ? (
    <section className="lx-answer">
      <div className="lx-answer-head">
        <strong>처리 결과</strong>
        {appeal.result.at && <span className="lx-post-meta">처리일 {appeal.result.at}</span>}
      </div>
      <div className="lx-post-body">
        <p className="lx-answer-result">{appeal.result.label}</p>
        {appeal.result.body.split("\n").map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
    </section>
  ) : (
    <section className="lx-answer lx-answer--waiting">
      <p>접수되었습니다.</p>
      <p>담당자가 확인한 뒤 처리 결과를 알려 드립니다.</p>
    </section>
  );
}
