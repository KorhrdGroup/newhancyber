import Link from "next/link";
import { getMyCourseRoom } from "@/lib/classroom";
import { isDbConfigured } from "@/lib/db/client";
import { getCurrentMember } from "@/lib/memberAuth";
import { checkPcGate } from "@/lib/pcGate";
import { isExamWeek } from "@/lib/weeks";
import PcGateNotice from "./PcGateNotice";
import RoomGateNotice from "./RoomGateNotice";
import { Badge, ProgressBar } from "./ClassroomUI";
import { TodoButton } from "./PopupActions";
import ReferenceFile from "./ReferenceFile";
import PopupButton from "./PopupButton";
import { assessmentLabels, type Assessment, type PracticeMeeting, type PracticeRoom } from "./classroomData";

/** 바로가기 3D 그림 (학점은행제 · 사회복지사 안내에서 쓰는 그림 묶음) */
const CB_ICON = "/resources/images/credit-bank";
const SW_ICON = "/resources/images/social-worker/steps";

function ShortcutIcon({ src }: { src: string }) {
  return <img className="cr-shortcut-icon" src={src} alt="" aria-hidden />;
}

/** 시험 · 과제 팝업 주소 — DB 는 평가 번호(?a=)를 붙이고 퀴즈도 시험(유의사항 → 시험지)으로 */
function assessmentHref(courseId: string, a: Assessment, isDb: boolean) {
  if (isDb) {
    if (a.type === "midterm" || a.type === "final" || a.type === "quiz") return `/popup/exam/${courseId}/${a.type}/notice?a=${a.id}`;
    return `/popup/assessments/${courseId}/${a.type}?a=${a.id}`;
  }
  if (a.type === "midterm" || a.type === "final") return `/popup/exam/${courseId}/${a.type}/notice`;
  return `/popup/assessments/${courseId}/${a.type}`;
}

/** 실습 카드 한 장 — cr-eval 모양 (제목 · 상태 배지 · 정보 줄 · 버튼) */
function PracticeCardBox({ title, badge, info, action }: { title: string; badge: string; info: string; action?: React.ReactNode }) {
  return (
    <div className="cr-eval">
      <div className="cr-eval-type">
        {title}
        <Badge tone={badge === "출석" || badge === "완료" ? "success" : badge === "해당없음" ? "neutral" : "warning"}>{badge}</Badge>
      </div>
      <div className="cr-eval-period">{info}</div>
      {action}
    </div>
  );
}

/** 점수 칸 — 0 보다 크면 「n점」, 아니면 미채점 (옛 pra_vt_sc · pra_ev_sc > 0) */
const scoreText = (n: number | null) => (n !== null && n > 0 ? `${Math.round(n * 10) / 10}점` : "미채점");

/** 평가회 카드 — 출석이면 출석 날짜, 아니면 관리자가 정한 일시 */
const meetingInfo = (m: PracticeMeeting) => (m.attended && m.date ? `출석일 ${m.date}` : `일시 ${m.at ?? "-"}`);

/**
 * 실습 과목 강의실 카드 (옛 user/stdMng/stdPraView.asp). 사회복지: OT · 중간 평가회 · 최종 평가회 출석, 현장방문평가 · 실습일지 · 실습평가 점수.
 * 평생교육: OT 출석, 현장방문평가 · 실습일지 · 실습평가 점수, 과제(반영 비율이 0 이면 해당없음 — 첫 과제 기간, 다 냈으면 완료).
 * 옛 최종 평가회 카드는 중간 평가회 날짜를 보던 잘못이 있어 최종 평가회 출석으로 고쳐 보인다.
 */
function PracticeCards({ courseId, p, homework }: { courseId: string; p: PracticeRoom; homework: Assessment[] }) {
  const meeting = (title: string, m: PracticeMeeting) => <PracticeCardBox key={title} title={title} badge={m.attended ? "출석" : "미출석"} info={meetingInfo(m)} />;
  const journalBadge = p.journalDone ? "완료" : !p.journalStatus || p.journalStatus === "미제출" ? "미참여" : p.journalStatus;
  const firstHw = homework[0];
  const hwDone = homework.length > 0 && homework.every((a) => a.status === "참여 완료");
  const nextHw = homework.find((a) => a.status !== "참여 완료") ?? firstHw;
  return (
    <section className="cr-section">
      <h3 className="cr-section-title">실습</h3>
      <div className="cr-evals">
        {meeting("OT 출석", p.ot)}
        {p.social && meeting("중간 평가회", p.mid)}
        {p.social && meeting("최종 평가회", p.final)}
        <PracticeCardBox title="현장방문평가" badge={p.siteScore !== null && p.siteScore > 0 ? "완료" : "미채점"} info={`점수 ${scoreText(p.siteScore)}`} />
        <PracticeCardBox
          title="실습일지"
          badge={journalBadge}
          info={`점수 ${p.journalDone && p.journalScore !== null ? `${Math.round(p.journalScore * 10) / 10}점` : "미채점"}`}
          action={
            <PopupButton href={`/popup/practice-documents/${courseId}/journal`} className={`ds-btn ds-btn--sm ${p.journalDone ? "ds-btn--secondary" : "ds-btn--primary"}`}>
              {p.journalDone ? "완료" : "응시하기"}
            </PopupButton>
          }
        />
        <PracticeCardBox title="실습평가" badge={p.evalScore !== null && p.evalScore > 0 ? "완료" : "미채점"} info={`점수 ${scoreText(p.evalScore)}`} />
        {!p.social &&
          (p.homeworkWeight <= 0 || !firstHw ? (
            <PracticeCardBox title="과제" badge="해당없음" info="-" />
          ) : (
            <PracticeCardBox
              title="과제"
              badge={hwDone ? "완료" : "미참여"}
              info={`${firstHw.start} ~ ${firstHw.end}`}
              action={
                <PopupButton href={`/popup/assessments/${courseId}/assignment?a=${nextHw.id}`} className={`ds-btn ds-btn--sm ${hwDone ? "ds-btn--secondary" : "ds-btn--primary"}`}>
                  {hwDone ? "완료" : "응시하기"}
                </PopupButton>
              }
            />
          ))}
      </div>
    </section>
  );
}

/**
 * 과목 강의실. mode="review" 는 종료된 과목 복습 (강의만, 평가 없음).
 * 데이터는 src/lib/classroom.ts (로그인한 회원 자신의 수강 — DB 가 없으면 샘플).
 * DB 화면: 출석은 합계, 차시는 열린 날 기준(학습 가능 / 예정) — 차시별 학습 · 주차별 출석 기록 표가 아직 없다.
 */
export default async function CourseRoom({ courseId, mode }: { courseId: string; mode: "study" | "review" }) {
  const { course, lessons, attendance, attendSummary, assessments, referenceFileId } = await getMyCourseRoom(courseId, mode);
  // 같은 IP 막기 · 등록 기기 확인 (DB 009 · 032) — 내 수강인지 본 뒤에
  const member = isDbConfigured() ? await getCurrentMember() : null;
  const gate = member ? await checkPcGate(member.memberId) : "ok";
  // 강의실 들어가기 (옛 stdList.asp goStd · stdView.asp · stdPraView.asp · stdFinList.asp 복습하기 — src/lib/roomGate.ts): 목록 버튼만이 아니라 여기서도 막는다
  const roomBlocked = attendSummary !== null ? (mode === "review" ? course.reviewBlocked : course.entryBlocked) : undefined;
  if (gate !== "ok" || roomBlocked) {
    return (
      <main className="wrapper">
        <div className="container cr-page">
          <Link href={mode === "review" ? "/my-classroom/finished" : "/my-classroom"} className="cr-back">
            ← 과목 목록
          </Link>
          {gate !== "ok" ? <PcGateNotice gate={gate} /> : <RoomGateNotice message={roomBlocked ?? ""} />}
        </div>
      </main>
    );
  }
  const isReview = mode === "review";
  const weeks = Array.from(new Set(lessons.map((l) => l.week)));
  const isDbRoom = attendSummary !== null;

  const shortcuts = [
    { label: "출석 현황", icon: `${CB_ICON}/cb-icon-receipt-check.png`, href: `/popup/attendance/${course.id}` },
    { label: "강의계획서", icon: `${SW_ICON}/course-book.png`, href: `/popup/syllabus/${course.id}` },
    { label: "성적 보기", icon: `${CB_ICON}/cb-icon-aplus.png`, href: `/popup/grade/${course.id}` },
    { label: "강의 평가", icon: `${SW_ICON}/apply-form.png`, href: `/popup/survey/${course.id}` },
    // 실습 과목은 옛 실습 강의실처럼 「사전서류」 바로가기
    ...(course.isPractice && isDbRoom ? [{ label: "사전 서류", icon: `${SW_ICON}/doc-stack.png`, href: `/popup/practice-documents/${course.id}` }] : []),
  ];

  return (
    <main className="wrapper">
      <div className="container cr-page">
        <Link href={isReview ? "/my-classroom/finished" : "/my-classroom"} className="cr-back">
          ← {isReview ? "종료된 과목" : "진행 중인 과목"} 목록
        </Link>

        <section className="cr-room-head">
          <div className="cr-card-meta">
            <span>{course.term}</span>
            {course.status && <Badge>{course.status}</Badge>}
            <Badge tone="brand">{course.category}</Badge>
            <span>{course.credit}학점</span>
            {isReview && <Badge tone="neutral">{course.reviewEnd ? `복습 중 · ~${course.reviewEnd}` : "복습 중"}</Badge>}
          </div>
          <h2 className="cr-card-title cr-room-title">
            {course.title}
            <span>{course.classNo}</span>
          </h2>
          <dl className="cr-card-info">
            <div>
              <dt>수강 기간</dt>
              <dd>
                {course.studyStart} ~ {course.studyEnd}
              </dd>
            </div>
            <div>
              <dt>교강사</dt>
              <dd>{course.instructor}</dd>
            </div>
            <div>
              <dt>학점 인정</dt>
              <dd>{course.creditRecognition}</dd>
            </div>
            <div>
              <dt>학위 취득</dt>
              <dd>{course.degreeTiming}</dd>
            </div>
          </dl>
          <div className="cr-card-progress">
            <ProgressBar value={course.progress} />
          </div>
        </section>

        <section className="cr-section">
          <h3 className="cr-section-title">바로가기</h3>
          <div className="cr-shortcuts">
            {shortcuts.map((s) => (
              <PopupButton key={s.label} href={s.href} className="cr-shortcut">
                <ShortcutIcon src={s.icon} />
                {s.label}
              </PopupButton>
            ))}
            {isDbRoom ? (
              <>
                {/* 학습 게시판 · 자료실은 마이페이지 화면으로 — 이 과목(차수)으로 거른 목록 (학습 Q&A · 자료실은 게시판 탭에서) */}
                <Link href={`/my-page/study-board?c=${course.id}`} className="cr-shortcut">
                  <ShortcutIcon src={`${CB_ICON}/cb-icon-chat-person.png`} />
                  학습 게시판
                </Link>
                {/* 옛 사이트처럼 과목에 올린 참고 자료 파일을 바로 받는다 */}
                <ReferenceFile fileId={referenceFileId}>
                  <ShortcutIcon src={`${CB_ICON}/cb-icon-books.png`} />
                  참고자료
                </ReferenceFile>
              </>
            ) : (
              <>
                <TodoButton className="cr-shortcut" label="학습 게시판" message="학습 게시판은">
                  <ShortcutIcon src={`${CB_ICON}/cb-icon-chat-person.png`} />
                </TodoButton>
                <TodoButton className="cr-shortcut" label="참고자료" message="참고자료실은">
                  <ShortcutIcon src={`${CB_ICON}/cb-icon-books.png`} />
                </TodoButton>
              </>
            )}
          </div>
        </section>

        {!isReview && course.practice && (
          <PracticeCards courseId={course.id} p={course.practice} homework={assessments.filter((a) => a.type === "assignment")} />
        )}

        {!isReview && (
          <section className="cr-section">
            <h3 className="cr-section-title">
              시험 · 과제
              <small>기간 안에만 참여할 수 있어요</small>
            </h3>
            {assessments.length === 0 && <p className="cr-empty">아직 열린 시험 · 과제가 없어요.</p>}
            <div className="cr-evals">
              {assessments.map((a) => (
                <div key={a.id} className="cr-eval">
                  <div className="cr-eval-type">
                    {assessmentLabels[a.type]}
                    {a.round > 1 || a.type === "quiz" ? ` ${a.round}회` : ""}
                    <Badge>{a.status}</Badge>
                  </div>
                  <div className="cr-eval-title">{a.title}</div>
                  <div className="cr-eval-period">
                    {a.start} ~ {a.end}
                  </div>
                  {a.status === "참여 전" ? (
                    <PopupButton href={assessmentHref(course.id, a, isDbRoom)} className="ds-btn ds-btn--primary ds-btn--sm">
                      참여하기
                    </PopupButton>
                  ) : a.status === "참여 완료" ? (
                    <PopupButton href={assessmentHref(course.id, a, isDbRoom)}>
                      결과 보기{a.score !== undefined ? ` (${a.score}/${a.maxScore})` : ""}
                    </PopupButton>
                  ) : (
                    <button type="button" className="ds-btn ds-btn--sm" disabled>
                      {a.status}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="cr-section">
          {attendSummary ? (
            <>
              {/* DB — 합계만 (옛 사이트 계산 — src/lib/db/attendSql.ts, 교강사 · 관리자 화면과 같은 값) */}
              <h3 className="cr-section-title">출석</h3>
              <div className="ds-stats">
                <div className="ds-stat">
                  <div className="ds-stat-label">출석</div>
                  <div className="ds-stat-value">
                    {attendSummary.attend}
                    <small>회</small>
                  </div>
                </div>
                <div className="ds-stat">
                  <div className="ds-stat-label">결석</div>
                  <div className="ds-stat-value">
                    {attendSummary.absent}
                    <small>회</small>
                  </div>
                </div>
                <div className="ds-stat">
                  <div className="ds-stat-label">전체 차시</div>
                  <div className="ds-stat-value">
                    {attendSummary.total}
                    <small>차시</small>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <h3 className="cr-section-title">
                주차별 출석
                <PopupButton href={`/popup/attendance/${course.id}`} className="ds-btn ds-btn--ghost ds-btn--sm">
                  자세히 보기
                </PopupButton>
              </h3>
              <div className="cr-attend">
                {(attendance ?? []).map((mark, i) => (
                  <div key={i} className="cr-attend-cell">
                    {i + 1}주
                    <span className={`cr-mark cr-mark--${mark}`}>{mark === "미진행" ? "-" : mark}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="cr-section cr-table-wrap">
          <h3 className="cr-section-title">강의 목록</h3>
          <table className="ds-table cr-lessons">
            <thead>
              <tr>
                <th>주차</th>
                <th>차시</th>
                <th>강의 제목</th>
                <th>학습 시간</th>
                <th>상태</th>
                <th>학습</th>
              </tr>
            </thead>
            <tbody>
              {lessons.length === 0 && (
                <tr>
                  <td colSpan={6} className="cr-empty">
                    아직 등록된 강의가 없어요.
                  </td>
                </tr>
              )}
              {weeks.map((week) => {
                const inWeek = lessons.filter((l) => l.week === week);
                return inWeek.map((lesson, i) => (
                    <tr key={lesson.id} className={lesson.status === "학습 중" && !lesson.ended ? "is-current" : undefined}>
                      {i === 0 && (
                        <td rowSpan={inWeek.length}>
                          {week}주차
                          {!isReview && lesson.endDate && (
                            <small className="cr-lesson-until">
                              출석 {lesson.openDate.slice(5)} ~ {lesson.endDate.slice(5)}
                              {isExamWeek(week) && " 18시"}
                            </small>
                          )}
                        </td>
                      )}
                      <td>{lesson.order}차시</td>
                      <td className="is-left">{lesson.title}</td>
                      <td>
                        {isDbRoom && lesson.status === "예정" ? `${lesson.openDate} 열림` : `${lesson.studied}분 / ${lesson.minutes}분`}
                      </td>
                      <td>
                        <Badge>{lesson.status}</Badge>
                        {!isReview && lesson.ended && (lesson.status === "미학습" || lesson.status === "학습 중") && <small className="cr-lesson-until">출석 기간 지남</small>}
                      </td>
                      <td>
                        {lesson.status === "예정" && !isReview ? (
                          <button type="button" className="ds-btn ds-btn--sm" disabled>
                            열리기 전
                          </button>
                        ) : (
                          <PopupButton
                            href={`/popup/lesson/${course.id}/${lesson.id}`}
                            className={`ds-btn ds-btn--sm ${lesson.status === "학습 중" && !lesson.ended ? "ds-btn--primary" : "ds-btn--secondary"}`}
                          >
                            {isReview || lesson.status === "완료"
                              ? "다시 보기"
                              : lesson.ended && lesson.status !== "학습 가능"
                                ? "복습하기"
                                : lesson.status === "학습 중"
                                  ? "이어 보기"
                                  : "학습하기"}
                          </PopupButton>
                        )}
                      </td>
                    </tr>
                  ));
              })}
            </tbody>
          </table>
        </section>
        {/* 태블릿 · 휴대폰: 긴 강의 목록을 내려도 과목 목록으로 (옛 inc/mylect_float_btn.asp) */}
        <Link href="/my-classroom" className="cr-float-list">
          나의강의실
        </Link>
      </div>
    </main>
  );
}
