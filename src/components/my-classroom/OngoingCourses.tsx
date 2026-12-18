import Link from "next/link";
import { getMyOngoingCourses, ONGOING_STATUSES, parseCourseListFilter } from "@/lib/classroom";
import { isDbConfigured } from "@/lib/db/client";
import { ROOM_MESSAGE } from "@/lib/roomGate";
import { Badge, ProgressBar } from "./ClassroomUI";
import ClassroomHeader from "./ClassroomHeader";
import CourseListTools from "./CourseListTools";
import PopupButton from "./PopupButton";
import { getLessons } from "./classroomData";

/**
 * U37 나의 강의실 — 진행 중인 과목 (로그인한 회원의 수강 대기 · 수강 중, DB 가 없으면 샘플).
 * 옛 user/stdMng/stdList.asp 처럼 수강 기간이 안 끝난 학기를 탭으로 · 검색, 강의실 입장 버튼은 들어갈 수 없으면 까닭을 보인다
 * (옛 알림 창 문구 그대로 — src/lib/roomGate.ts, 강의실 · 학습창 · 시험은 서버가 같은 규칙으로 다시 막는다).
 * 실습 과목은 사전 서류가 모두 「완료」되기 전까지 「강의실 입장」 대신 「사전 서류」 (옛 popPraMain).
 */
export default async function OngoingCourses({ searchParams = {} }: { searchParams?: Record<string, string | string[] | undefined> }) {
  const isDb = isDbConfigured();
  const filter = parseCourseListFilter(searchParams);
  const { courses, tabs, activeTab, all } = await getMyOngoingCourses(filter);
  const searching = Boolean(filter.q || filter.st || filter.sd || filter.ed);
  // 위 요약은 탭 · 검색과 상관없이 진행 중인 모든 과목으로
  const avgProgress = all.length ? Math.round(all.reduce((sum, c) => sum + c.progress, 0) / all.length) : 0;
  // DB 는 차시별 학습 기록이 없어 이 칸 대신 「개강 전」 과목 수를 보인다
  const todo = isDb
    ? all.filter((c) => c.status === "수강 대기").length
    : all.reduce((sum, c) => sum + getLessons(c.id).filter((l) => l.status === "학습 중" || l.status === "미학습").length, 0);
  const credits = all.reduce((sum, c) => sum + c.credit, 0);

  return (
    <main className="wrapper">
      <div className="container cr-page">
        <ClassroomHeader
          title="진행 중인 과목"
          desc="수강 중인 과목의 강의를 듣고, 시험·과제에 참여하세요."
          actions={
            isDb ? (
              // 결제 내역은 마이페이지 목록으로 (DB 결제), 수강확인서는 수강 중인 과목을 한 장에 (DB)
              <>
                <Link href="/my-page/payments" className="ds-btn ds-btn--secondary">
                  결제 내역
                </Link>
                {all.some((c) => c.status === "수강 중") && <PopupButton href="/popup/print/enrollment/all">수강확인서 출력</PopupButton>}
              </>
            ) : (
              <>
                <PopupButton href="/popup/payment/p2611001">결제 내역</PopupButton>
                <PopupButton href="/popup/print/enrollment/all">수강확인서 출력</PopupButton>
              </>
            )
          }
        />

        <div className="ds-stats">
          <div className="ds-stat">
            <div className="ds-stat-label">수강 중인 과목</div>
            <div className="ds-stat-value">
              {all.length}
              <small>과목</small>
            </div>
          </div>
          <div className="ds-stat">
            <div className="ds-stat-label">신청 학점</div>
            <div className="ds-stat-value">
              {credits}
              <small>학점</small>
            </div>
          </div>
          <div className="ds-stat">
            <div className="ds-stat-label">평균 진도율</div>
            <div className="ds-stat-value">
              {avgProgress}
              <small>%</small>
            </div>
          </div>
          <div className="ds-stat">
            <div className="ds-stat-label">{isDb ? "개강 전 과목" : "지금 들을 수 있는 차시"}</div>
            <div className="ds-stat-value">
              {todo}
              <small>{isDb ? "과목" : "개"}</small>
            </div>
          </div>
        </div>

        <CourseListTools
          basePath="/my-classroom"
          tabs={tabs}
          activeTab={activeTab}
          filter={filter}
          statusLabel="수강 상태"
          statuses={ONGOING_STATUSES}
          withPeriod
        />

        {courses.length === 0 ? (
          <p className="cr-empty">{searching ? "검색 결과가 없습니다." : "수강 중인 과목이 없습니다."}</p>
        ) : (
          <div className="cr-list">
            {courses.map((course) => (
              <article key={course.id} className="cr-card">
                <div className="cr-card-main">
                  <div className="cr-card-meta">
                    <span>{course.term}</span>
                    {course.status && <Badge>{course.status}</Badge>}
                    <Badge tone={course.isPractice ? "warning" : "brand"}>{course.category}</Badge>
                    <span>{course.credit}학점</span>
                  </div>
                  <h3 className="cr-card-title">
                    {course.title}
                    <span>{course.classNo}</span>
                  </h3>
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
                  {course.isPractice && course.practiceSchedule && course.practiceSchedule.length > 0 && (
                    <dl className="cr-card-info">
                      {course.practiceSchedule.map((x) => (
                        <div key={x.label}>
                          <dt>{x.label}</dt>
                          <dd>{x.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {course.isPractice && !course.practiceDocsDone && (
                    <p className="cr-alert">실습 과목은 사전 서류를 모두 내야 실습기관이 배정됩니다.</p>
                  )}
                  {/* 들어갈 수 없는 까닭 — 옛 목록은 누르면 알림 창, 여기서는 미리 보인다 (사전 서류를 아직 다 안 낸 실습은 위 안내로 충분) */}
                  {course.entryBlocked && !(course.entryBlocked === ROOM_MESSAGE.preDocs && !course.practiceDocsDone) && (
                    <p className="cr-alert" role="status">
                      {course.entryBlocked}
                    </p>
                  )}
                </div>
                <div className="cr-card-side">
                  {course.isPractice && course.preDocsComplete === false ? (
                    // 옛 stdList.asp: 실습 사전 서류가 모두 완료되기 전에는 「사전서류」 버튼(popPraMain)
                    <PopupButton href={`/popup/practice-documents/${course.id}`} className="ds-btn ds-btn--primary">
                      사전 서류
                    </PopupButton>
                  ) : course.entryBlocked ? (
                    <button type="button" className="ds-btn ds-btn--primary" disabled>
                      강의실 입장
                    </button>
                  ) : (
                    <Link href={`/my-classroom/${course.id}`} className="ds-btn ds-btn--primary">
                      강의실 입장
                    </Link>
                  )}
                  {course.isPractice && course.preDocsComplete !== false ? (
                    <PopupButton href={`/popup/practice-documents/${course.id}`} className="ds-btn ds-btn--secondary">
                      실습 서류 제출
                    </PopupButton>
                  ) : (
                    <PopupButton href={`/popup/syllabus/${course.id}`} className="ds-btn ds-btn--secondary">
                      강의계획서
                    </PopupButton>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
