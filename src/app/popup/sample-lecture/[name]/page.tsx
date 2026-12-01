import type { Metadata } from "next";
import PopupShell from "@/components/my-classroom/PopupShell";
import { findCourseByName, formatPrice } from "@/components/course-registration/courseData";
import { feeOf } from "@/lib/courses";
import { isDbConfigured } from "@/lib/db/client";
import { readSamplePreview, type SamplePreviewRow } from "@/lib/db/courses";
import { errorSummary } from "@/lib/publicBoards";
import { signedVideoUrl, videoKeyOf } from "@/lib/video";

export const metadata: Metadata = { title: "맛보기 강의" };

type Media = { kind: "video" | "iframe"; src: string } | { kind: "unsigned" } | null;

/** https 주소만 (관리자도 https 만 받지만 한 번 더) */
function httpsUrl(raw: string | null): URL | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

/** 유튜브 주소면 쿠키 없는 넣기 주소로 */
function youtubeEmbed(u: URL): string | null {
  const host = u.hostname.replace(/^(www|m)\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = u.pathname === "/watch" ? u.searchParams.get("v") : (u.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] ?? null);
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

/**
 * 재생할 것 — 영상 서버(videokorhrd.com) mp4 는 서명해서, 유튜브는 넣기 주소로, 그 밖의 mp4 · webm 은 그대로 영상으로,
 * 나머지 https 주소(옛 /vod/…/1.html 같은 재생 화면)는 틀(iframe) 안에.
 */
function mediaOf(raw: string | null): Media {
  const u = httpsUrl(raw);
  if (!u) return null;
  const key = videoKeyOf(u.href);
  if (key) {
    const src = signedVideoUrl(key);
    return src ? { kind: "video", src } : { kind: "unsigned" };
  }
  const yt = youtubeEmbed(u);
  if (yt) return { kind: "iframe", src: yt };
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { kind: "video", src: u.href };
  return { kind: "iframe", src: u.href };
}

function Player({ media, title }: { media: Media; title: string }) {
  if (media?.kind === "video") {
    return (
      <div className="pp-video pp-video--live">
        <video src={media.src} controls preload="metadata" controlsList="nodownload" style={{ width: "100%", height: "100%", background: "#000" }} />
      </div>
    );
  }
  if (media?.kind === "iframe") {
    return (
      <div className="pp-video pp-video--live">
        <iframe
          src={media.src}
          title={`${title} 맛보기 강의`}
          style={{ width: "100%", height: "100%", border: 0 }}
          allow="fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation"
        />
      </div>
    );
  }
  return (
    <div className="pp-video">
      <div>
        <strong>맛보기 영상 준비 중</strong>
        {media?.kind === "unsigned" ? "영상 재생 설정이 아직 없어요." : "이 과목은 아직 맛보기 영상이 없어요."}
      </div>
    </div>
  );
}

const Guide = () => (
  <div className="pp-box">
    <h2 className="pp-box-title">맛보기 안내</h2>
    <ul className="pp-list">
      <li>맛보기는 1주차 1차시만 볼 수 있어요. 학습 시간과 출석에는 들어가지 않아요.</li>
      <li>수강신청을 하면 15주 강의 전체와 강의 자료를 볼 수 있어요.</li>
      <li>영상이 나오지 않으면 학습지원센터의 학습 환경 안내를 확인해 주세요.</li>
    </ul>
  </div>
);

function Unavailable({ name }: { name: string }) {
  return (
    <PopupShell title="맛보기 강의" sub={name}>
      <div className="pp-box">
        <p>지금은 볼 수 없는 과목이에요.</p>
      </div>
    </PopupShell>
  );
}

function DbPreview({ row }: { row: SamplePreviewRow }) {
  const own = mediaOf(row.previewUrl);
  const media = own ?? mediaOf(row.firstUrl);
  const fee = feeOf(row);
  const bachelor = row.bachelorMajors?.trim();
  const associate = row.associateMajors?.trim();
  return (
    <PopupShell title="맛보기 강의" sub={row.courseName}>
      {!own && row.firstTitle && media && <p className="pp-note">{row.firstTitle}</p>}
      <Player media={media} title={row.courseName} />
      <div className="pp-box ds-mt-16">
        <h2 className="pp-box-title">과목 정보</h2>
        <table className="ds-table ds-table--info">
          <tbody>
            <tr>
              <th>과목명</th>
              <td>{row.courseName}</td>
            </tr>
            {row.category && (
              <tr>
                <th>과목 구분</th>
                <td>{row.category}</td>
              </tr>
            )}
            {(bachelor || associate) && (
              <tr>
                <th>인정 전공</th>
                <td>
                  {bachelor && <>학사: {bachelor}</>}
                  {bachelor && associate && <br />}
                  {associate && <>전문학사: {associate}</>}
                </td>
              </tr>
            )}
            {row.credit !== null && (
              <tr>
                <th>학점</th>
                <td>{row.credit}학점</td>
              </tr>
            )}
            <tr>
              <th>수강료</th>
              <td>
                {fee < row.price && <del>{formatPrice(row.price)}원</del>} {formatPrice(fee)}원
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <Guide />
    </PopupShell>
  );
}

/**
 * 맛보기 강의 팝업 — 수강신청 · 장바구니의 「샘플강의」. DB: ?c=차수 번호로 과목을 찾아 관리자 「맛보기 주소」(courses.preview_url),
 * 없으면 연결된 콘텐츠의 1주차 1차시 첫 쪽을 보여 준다 (src/lib/db/courses.ts readSamplePreview). 로그인 없이 본다.
 * DB 가 없을 때만 예전 샘플 화면 (DB 가 있는데 차수 번호가 없으면 「볼 수 없는 과목」).
 */
export default async function SampleLecturePopup({
  params,
  searchParams,
}: {
  params: Promise<{ name: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { name } = await params;
  let courseName = name;
  try {
    courseName = decodeURIComponent(name);
  } catch {
    // 잘못 쪼개진 주소 — 그대로 보여 준다
  }

  const c = (await searchParams).c;
  const classId = Number(Array.isArray(c) ? c[0] : c);
  if (isDbConfigured()) {
    // DB 가 있으면 예시 과목 정보를 보여 주지 않는다 — 차수 번호가 없거나 이상하면 「볼 수 없는 과목」
    if (!Number.isSafeInteger(classId) || classId <= 0 || classId > 2147483647) return <Unavailable name={courseName} />;
    let row: SamplePreviewRow | null = null;
    try {
      row = await readSamplePreview(classId);
    } catch (err) {
      console.error("맛보기 강의 읽기 실패", errorSummary(err));
      return (
        <PopupShell title="맛보기 강의" sub={courseName}>
          <div className="pp-box">
            <p>과목 정보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
          </div>
        </PopupShell>
      );
    }
    if (!row) return <Unavailable name={courseName} />;
    return <DbPreview row={row} />;
  }

  const course = findCourseByName(courseName);
  return (
    <PopupShell title="맛보기 강의" sub={courseName}>
      <div className="pp-video">
        <div>
          <strong>1주차 1차시 · 과목 오리엔테이션</strong>
          맛보기 영상 자리 (영상 서버 연동 전)
        </div>
      </div>
      <div className="pp-box ds-mt-16">
        <h2 className="pp-box-title">과목 정보</h2>
        <table className="ds-table ds-table--info">
          <tbody>
            <tr>
              <th>과목명</th>
              <td>{course?.name ?? courseName}</td>
            </tr>
            {course && (
              <tr>
                <th>전공 구분</th>
                <td>{course.majorType.join(" · ")}</td>
              </tr>
            )}
            <tr>
              <th>학점 · 수업</th>
              <td>3학점 · 15주</td>
            </tr>
            {course && (
              <tr>
                <th>수강료</th>
                <td>{formatPrice(course.fee)}원</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Guide />
    </PopupShell>
  );
}
