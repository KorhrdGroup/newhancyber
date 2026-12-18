import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge, ProgressBar } from "@/components/my-classroom/ClassroomUI";
import PopupShell from "@/components/my-classroom/PopupShell";
import LessonPlayer, { type Chapter, type Cue } from "@/components/my-classroom/popups/LessonPlayer";
import LessonFrame from "@/components/my-classroom/popups/LessonFrame";
import { getCourse, getLesson, getLessons } from "@/components/my-classroom/classroomData";
import { isDbConfigured } from "@/lib/db/client";
import { readLessonPlayer, type PlayerLesson, type PlayerPage } from "@/lib/db/lessons";
import { mediaOf } from "@/lib/lessonMedia";
import { getCurrentMember } from "@/lib/memberAuth";
import PcGateNotice from "@/components/my-classroom/PcGateNotice";
import RoomGateNotice from "@/components/my-classroom/RoomGateNotice";
import { roomBlockedFor } from "@/lib/roomGate";
import { checkPcGate, MOBILE_UA } from "@/lib/pcGate";
import { callCentersOf, getLayoutSite } from "@/lib/site";
import { isExamWeek } from "@/lib/weeks";

export const metadata: Metadata = { title: "차시 학습" };

/** CDMS 목차(time_json: [{min, sec, title, level}]) → 목차 */
function parseChapters(json: string | null): Chapter[] {
  try {
    const rows = JSON.parse(json ?? "[]") as { min?: number; sec?: number; title?: string; level?: number }[];
    return Array.isArray(rows)
      ? rows.filter((r) => r && typeof r.title === "string").map((r) => ({ at: (r.min ?? 0) * 60 + (r.sec ?? 0), title: r.title!, level: r.level ?? 0 }))
      : [];
  } catch {
    return [];
  }
}

/** CDMS 자막(smi_json: {rows: [{min, sec, text}]}) → 자막 */
function parseCues(json: string | null): Cue[] {
  try {
    const v = JSON.parse(json ?? "null") as { rows?: { min?: number; sec?: number; text?: string }[] } | null;
    return Array.isArray(v?.rows)
      ? v!.rows.filter((r) => r && typeof r.text === "string").map((r) => ({ at: (r.min ?? 0) * 60 + (r.sec ?? 0), text: r.text! }))
      : [];
  } catch {
    return [];
  }
}

const lessonStatus = (l: PlayerLesson) =>
  !l.isOpen ? "예정" : l.pageCount === 0 ? "준비 중" : l.completedPages === l.pageCount ? "완료" : l.watchedSeconds > 0 ? "학습 중" : "미학습";

/**
 * 차시 학습창. DB: 흐름 CDMS → LMS → 홈페이지 — 그 과목에 연결된 콘텐츠(CDMS)의 차시 영상 쪽을 서명 주소로 재생하고 학습 시간을 남긴다
 * (src/lib/db/lessons.ts). 로그인한 회원 자신의 수강만 (아니면 404). ?page= 로 한 차시의 여러 쪽 가운데 하나. 샘플: 영상 자리.
 * 옛 사이트(stdView.asp goStdPop)처럼 14주차는 강의 평가 먼저, 출석 기간이 지난 차시는 「출석이 인정되지 않아요」 안내를 보고 ?go=1 로 들어간다.
 */
export default async function LessonPopup({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
  searchParams: Promise<{ page?: string | string[]; go?: string | string[] }>;
}) {
  const { courseId, lessonId } = await params;

  if (isDbConfigured()) {
    const classId = Number(courseId);
    const lid = Number(lessonId);
    if (![classId, lid].every((n) => Number.isInteger(n) && n > 0 && n <= 2_147_483_647)) notFound(); // DB INT 칸을 넘는 번호도
    const { page, go } = await searchParams;
    const pageNo = Number(Array.isArray(page) ? page[0] : page);
    const back = `/popup/lesson/${classId}/${lid}${Number.isInteger(pageNo) && pageNo > 0 ? `?page=${pageNo}` : ""}`;
    const member = await getCurrentMember();
    if (!member) redirect(`/member/login?next=${encodeURIComponent(back)}`);
    const data = await readLessonPlayer(member.memberId, classId, lid);
    if (!data) notFound();
    if (member.viewer) data.canRecord = false; // 관리자가 보는 회원 화면 (DB 067)
    const gate = await checkPcGate(member.memberId);
    if (gate !== "ok") {
      return (
        <PopupShell title="차시 학습" sub={data.courseName}>
          <PcGateNotice gate={gate} />
        </PopupShell>
      );
    }
    // 강의실 들어가기와 같은 확인 (src/lib/roomGate.ts) — 수강 기간이 끝났으면 복습 기간으로
    const roomBlocked = await roomBlockedFor(member.memberId, classId, "lesson");
    if (roomBlocked) {
      return (
        <PopupShell title="차시 학습" sub={data.courseName}>
          <RoomGateNotice message={roomBlocked} courseId={String(classId)} inPopup />
        </PopupShell>
      );
    }
    const confirmed = !data.ended || go === "1";
    const phone = MOBILE_UA.test((await headers()).get("user-agent") ?? "");
    // 휴대폰 · 태블릿이면 모바일 주소 (옛 popStd.asp isItMobile — 비었으면 PC 주소)
    const mediaFor = (p: PlayerPage) => mediaOf((phone && p.mobileUrl) || p.pcUrl);
    const isOldFrame = (p: PlayerPage) => {
      const m = mediaFor(p);
      return m?.kind === "iframe" && m.old;
    };
    // 옛 사이트 학습 화면(틀)은 안에서 다음 쪽으로 넘어가므로, 쪽을 고르지 않았으면 덜 들은 첫 쪽부터
    const firstLeft = data.pages.find((p) => !p.completed);
    const current =
      data.pages.find((p) => p.pageId === pageNo) ?? (firstLeft && mediaFor(firstLeft)?.kind === "iframe" ? firstLeft : data.pages[0]);
    const media = current && data.canPlay ? mediaFor(current) : null;
    const src = media?.kind === "video" ? media.src : null;
    const idx = data.lessons.findIndex((l) => l.lessonId === lid);
    const prev = data.lessons[idx - 1];
    const next = data.lessons[idx + 1];
    const href = (id: number) => `/popup/lesson/${classId}/${id}`;

    return (
      <PopupShell
        title={`${data.lesson.weekNo}주차 ${data.lesson.lessonNo}차시 · ${data.lesson.title}`}
        sub={data.courseName}
        footer={
          <>
            {prev && (
              <Link href={href(prev.lessonId)} className="ds-btn ds-btn--secondary">
                ← 이전 차시
              </Link>
            )}
            {next && next.isOpen && (
              <Link href={href(next.lessonId)} className="ds-btn ds-btn--primary">
                다음 차시 →
              </Link>
            )}
          </>
        }
      >
        {!data.canPlay ? (
          <div className="pp-box">
            <p>
              {data.enrollmentStatus === "수강 대기"
                ? "개강한 뒤(수강 중)에 들을 수 있어요."
                : !data.lesson.isOpen
                  ? `이 차시는 ${data.lesson.opensOn}에 열려요.`
                  : "복습 기간이 끝나 들을 수 없어요."}
            </p>
          </div>
        ) : !current ? (
          <div className="pp-box">
            <p>이 차시 영상은 준비 중이에요.</p>
          </div>
        ) : data.needSurvey ? (
          <div className="pp-box">
            <h2 className="pp-box-title">강의 평가를 먼저 해 주세요</h2>
            <p>{data.lesson.weekNo}주차는 강의 평가를 마친 뒤에 학습할 수 있어요.</p>
            <div className="pp-actions pp-actions--sm">
              <Link href={`/popup/survey/${classId}?next=${encodeURIComponent(back)}`} className="ds-btn ds-btn--primary">
                강의 평가하기
              </Link>
            </div>
          </div>
        ) : !confirmed ? (
          <div className="pp-box">
            <h2 className="pp-box-title">출석 기간이 지났어요</h2>
            <p>
              {data.lesson.completedPages === data.lesson.pageCount ? (
                "이미 다 들어 출석으로 인정된 차시예요. 다시 들어도 진도는 그대로예요."
              ) : (
                <>
                  이 차시는 {data.lesson.opensOn}부터 {data.lesson.endsOn}
                  {isExamWeek(data.lesson.weekNo) && " 18:00"}까지 들어야 출석으로 인정돼요. 지금 들어도 출석과 진도에 들어가지 않아요.
                </>
              )}
            </p>
            <div className="pp-actions pp-actions--sm">
              <Link href={`${href(lid)}?page=${current.pageId}&go=1`} className="ds-btn ds-btn--primary">
                {data.lesson.completedPages === data.lesson.pageCount ? "다시 보기" : "그래도 학습하기"}
              </Link>
            </div>
          </div>
        ) : (
          <>
            {data.pages.length > 1 && (
              <div className="pp-row ds-mb-12">
                {data.pages.map((p, i) => (
                  <Link
                    key={p.pageId}
                    href={`${href(lid)}?page=${p.pageId}${data.ended ? "&go=1" : ""}`}
                    className={`ds-btn ds-btn--sm ${p.pageId === current.pageId ? "ds-btn--primary" : "ds-btn--secondary"}`}
                  >
                    {i + 1}. {p.title}
                    {p.completed ? " ✓" : ""}
                  </Link>
                ))}
              </div>
            )}
            {/* 쪽이 바뀌면 학습창을 새로 그린다 (기록 · 위치가 쪽마다 따로) */}
            {media?.kind === "iframe" ? (
              <LessonFrame
                key={current.pageId}
                src={media.src}
                title={`${data.lesson.title} 강의`}
                width={data.windowWidth}
                classId={classId}
                // 옛 화면은 틀 안에서 쪽이 넘어가므로 뒤쪽까지, 유튜브 같은 쪽은 지금 쪽만
                pages={[...data.pages.slice(data.pages.indexOf(current)), ...data.pages.slice(0, data.pages.indexOf(current))]
                  .filter((p) => p === current || (media.old && isOldFrame(p)))
                  .map(({ pageId, playSeconds, watchedSeconds, completed }) => ({ pageId, playSeconds, watchedSeconds, completed }))}
                canRecord={data.canRecord}
              />
            ) : (
              <LessonPlayer
                key={current.pageId}
                src={src}
                classId={classId}
                pageId={current.pageId}
                playSeconds={current.playSeconds}
                startAt={current.lastPosition}
                initialWatched={current.watchedSeconds}
                initialCompleted={current.completed}
                canRecord={data.canRecord}
                chapters={parseChapters(data.timeJson)}
                cues={parseCues(data.smiJson)}
                supportPhone={callCentersOf((await getLayoutSite()).info).support.phone}
              />
            )}
            {media?.kind === "unsigned" && <p className="pp-note ds-mt-8">영상 재생 설정(서명 키)이 아직 없어요. 관리자에게 문의해 주세요.</p>}
          </>
        )}
        <nav className="pp-lessons ds-mt-16" aria-label="차시 목록">
          {data.lessons.map((l) =>
            !l.isOpen ? (
              <span key={l.lessonId} className="pp-lesson ds-text-disabled">
                {l.weekNo}주 {l.lessonNo}차시 · {l.title}
                <small>{l.opensOn} 열림</small>
              </span>
            ) : (
              <Link key={l.lessonId} href={href(l.lessonId)} className={`pp-lesson${l.lessonId === lid ? " is-current" : ""}`}>
                {l.weekNo}주 {l.lessonNo}차시 · {l.title}
                <small>
                  {lessonStatus(l)} · {Math.round(l.totalSeconds / 60)}분
                  {data.enrollmentStatus === "수강 중" && l.isEnded && l.completedPages < l.pageCount && " · 출석 기간 지남"}
                </small>
              </Link>
            ),
          )}
        </nav>
      </PopupShell>
    );
  }

  // 샘플
  const course = getCourse(courseId);
  const lessons = getLessons(course.id);
  const lesson = getLesson(course.id, lessonId);
  const index = lessons.findIndex((l) => l.id === lesson.id);
  const prev = lessons[index - 1];
  const next = lessons[index + 1];
  const href = (id: string) => `/popup/lesson/${course.id}/${id}`;

  return (
    <PopupShell
      title={`${lesson.week}주차 ${lesson.order}차시`}
      sub={course.title}
      footer={
        <>
          {prev && (
            <Link href={href(prev.id)} className="ds-btn ds-btn--secondary">
              ← 이전 차시
            </Link>
          )}
          {next && next.status !== "예정" && (
            <Link href={href(next.id)} className="ds-btn ds-btn--primary">
              다음 차시 →
            </Link>
          )}
        </>
      }
    >
      <div className="pp-player">
        <div>
          <div className="pp-video">
            <div>
              <strong>{lesson.title}</strong>
              강의 영상 자리 (영상 서버 연동 전)
            </div>
          </div>
          <div className="pp-box ds-mt-16">
            <div className="pp-row pp-row--between">
              <span className="ds-body-14-semibold">이 차시 학습 시간</span>
              <Badge>{lesson.status}</Badge>
            </div>
            <div className="ds-mt-8">
              <ProgressBar value={Math.round((lesson.studied / lesson.minutes) * 100)} />
            </div>
            <p className="pp-note ds-mt-8">
              {lesson.studied}분 / {lesson.minutes}분 · 강의 시간만큼 들어야 출석으로 인정됩니다. 빨리 감기는 학습 시간에 들어가지 않습니다.
            </p>
          </div>
        </div>
        <nav className="pp-lessons" aria-label="차시 목록">
          {lessons.map((l) =>
            l.status === "예정" ? (
              <span key={l.id} className="pp-lesson ds-text-disabled">
                {l.week}주 {l.order}차시 · {l.title}
                <small>열리기 전</small>
              </span>
            ) : (
              <Link key={l.id} href={href(l.id)} className={`pp-lesson${l.id === lesson.id ? " is-current" : ""}`}>
                {l.week}주 {l.order}차시 · {l.title}
                <small>
                  {l.status} · {l.minutes}분
                </small>
              </Link>
            ),
          )}
        </nav>
      </div>
    </PopupShell>
  );
}
