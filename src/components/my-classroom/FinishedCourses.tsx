import Link from "next/link";
import { FINISHED_STATUSES, getMyFinishedCourses, parseCourseListFilter } from "@/lib/classroom";
import { isDbConfigured } from "@/lib/db/client";
import { Badge } from "./ClassroomUI";
import ClassroomHeader from "./ClassroomHeader";
import CourseListTools from "./CourseListTools";
import PopupButton from "./PopupButton";

/**
 * U38 나의 강의실 — 종료된 과목 (DB 가 없으면 샘플). 옛 user/stdMng/stdFinList.asp 처럼 학기 수강 기간이 끝난 학기를 탭으로,
 * 수강 취소를 뺀 수강(수강 중이면 「학습 종료」) · 검색(과목명 · 수료 여부). 복습하기는 복습 기간(review_start ~ review_end) 안에만 —
 * 밖이면 옛 알림 문구 「복습가능 기간이 아닙니다.」 (강의실 · 학습창도 서버가 다시 막는다 — src/lib/roomGate.ts).
 */
export default async function FinishedCourses({ searchParams = {} }: { searchParams?: Record<string, string | string[] | undefined> }) {
  const isDb = isDbConfigured();
  const filter = parseCourseListFilter(searchParams);
  const { courses, tabs, activeTab, all } = await getMyFinishedCourses(filter);
  const searching = Boolean(filter.q || filter.st);

  return (
    <main className="wrapper">
      <div className="container cr-page">
        <ClassroomHeader
          title="종료된 과목"
          desc="수강을 마친 과목의 성적을 확인하고, 복습 기간 동안 강의를 다시 들을 수 있어요."
          actions={
            isDb ? (
              // 성적증명서는 확정 성적이 있는 과목을 한 장에 (DB)
              <>
                {all.some((c) => c.grade && c.grade.letter !== "-" && c.grade.confirmed !== false) && <PopupButton href="/popup/print/transcript/all">성적증명서 출력</PopupButton>}
                <Link href="/my-page/payments" className="ds-btn ds-btn--secondary">
                  결제 내역
                </Link>
              </>
            ) : (
              <>
                <PopupButton href="/popup/print/transcript/all">성적증명서 출력</PopupButton>
                <PopupButton href="/popup/payment/p2606001">결제 내역</PopupButton>
              </>
            )
          }
        />

        <CourseListTools
          basePath="/my-classroom/finished"
          tabs={tabs}
          activeTab={activeTab}
          filter={filter}
          statusLabel="수료 여부"
          statuses={FINISHED_STATUSES}
        />

        {courses.length === 0 ? (
          <p className="cr-empty">{searching ? "검색 결과가 없습니다." : "종료된 과목이 없습니다."}</p>
        ) : (
          <div className="cr-list">
            {courses.map((course) => (
              <article key={course.id} className="cr-card">
                <div className="cr-card-main">
                  <div className="cr-card-meta">
                    <span>{course.term}</span>
                    {/* 수강 기간이 끝났는데 수강 중이면 「학습 종료」 (옛 stdFinList.asp) */}
                    {course.status && <Badge>{course.status === "수강 중" ? "학습 종료" : course.status}</Badge>}
                    <Badge tone="neutral">{course.category}</Badge>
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
                      <dt>복습 기간</dt>
                      <dd>{course.reviewStart || course.reviewEnd ? `${course.reviewStart ?? ""} ~ ${course.reviewEnd ?? ""}` : "-"}</dd>
                    </div>
                    <div>
                      <dt>성적</dt>
                      <dd>
                        {course.grade ? (
                          <>
                            <span className="cr-grade">{course.grade.letter}</span> {course.grade.total}점
                          </>
                        ) : (
                          "-"
                        )}
                      </dd>
                    </div>
                  </dl>
                  {course.reviewBlocked && (
                    <p className="cr-alert" role="status">
                      {course.reviewBlocked}
                    </p>
                  )}
                </div>
                <div className="cr-card-side cr-card-side--stack">
                  {course.reviewBlocked ? (
                    <button type="button" className="ds-btn ds-btn--primary" disabled>
                      복습하기
                    </button>
                  ) : (
                    <Link href={`/my-classroom/finished/${course.id}`} className="ds-btn ds-btn--primary">
                      복습하기
                    </Link>
                  )}
                  <div className="cr-card-side-row">
                    <PopupButton href={`/popup/grade/${course.id}`} className="ds-btn ds-btn--secondary">
                      성적 보기
                    </PopupButton>
                    {/* 수료증은 수료한 과목만 (미수료면 마이페이지 목록처럼 버튼 없음, 샘플은 status 가 없어 그대로) */}
                    {(course.status === undefined || course.status === "수료") && (
                      <PopupButton href={`/popup/print/certificate/${course.id}`} className="ds-btn ds-btn--secondary">
                        수료증
                      </PopupButton>
                    )}
                  </div>
                  <PopupButton href={`/popup/review-write/${course.id}`} className="ds-btn ds-btn--ghost ds-btn--sm">
                    수강후기 쓰기
                  </PopupButton>
                </div>
              </article>
            ))}
            <p className="pp-note">
              복습 기간에는 강의만 다시 들을 수 있고, 시험·과제에는 참여할 수 없습니다.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
