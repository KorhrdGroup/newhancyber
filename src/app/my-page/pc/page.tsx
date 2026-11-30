import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import PageTabs from "@/components/common/PageTabs";
import MyPageShell from "@/components/my-page/MyPageShell";
import PcList, { type PcItem } from "@/components/my-page/a/PcList";
import { registeredPcs } from "@/components/my-page/myPageDataA";
import { isDbConfigured } from "@/lib/db/client";
import { listMemberPcs, type MemberPcRow } from "@/lib/db/pcRegistrations";
import { DEVICE_COOKIE } from "@/lib/memberDevice";
import { myPageAccountTabs } from "@/lib/navigation";
import { MAX_MEMBER_PCS, deviceName } from "@/lib/pcRules";
import { errorSummary, loadCurrentMember } from "@/lib/publicBoards";
import { safeSamePath } from "@/lib/safePath";

export const metadata: Metadata = { title: "학습자 PC 등록 - 마이페이지" };

/** 등록한 기기 목록 — DB(로그인 회원의 pc_registrations), DB 설정이 없으면 샘플(버튼 없음) */
async function PcSection({ fullNext }: { fullNext: string | null }) {
  if (!isDbConfigured()) {
    const sample: PcItem[] = registeredPcs.map((p) => ({ pcId: 0, name: p.name, registeredAt: p.registeredAt, lastUsedAt: p.lastUsedAt, current: false }));
    return <PcList pcs={sample} max={MAX_MEMBER_PCS} readOnly />;
  }
  const member = await loadCurrentMember();
  if (member === null) {
    return (
      <div className="cr-empty">
        <p>등록한 기기는 로그인한 뒤 볼 수 있어요.</p>
        <p className="ds-mt-16">
          <Link href={`/member/login?next=${encodeURIComponent("/my-page/pc")}`} className="ds-btn ds-btn--primary">
            로그인
          </Link>
        </p>
      </div>
    );
  }
  const unavailable = <p className="cr-empty">지금은 등록한 기기를 불러올 수 없어요. 잠시 뒤 다시 시도해 주세요.</p>;
  if (member === "failed") return unavailable;
  let rows: MemberPcRow[];
  try {
    rows = await listMemberPcs(member.memberId);
  } catch (err) {
    console.error("등록 기기 읽기 실패", errorSummary(err));
    return unavailable;
  }
  const device = (await cookies()).get(DEVICE_COOKIE)?.value ?? "";
  // 이름 앞 번호는 목록 순서(1 · 2 · 3) — reg_order 는 지운 번호를 다시 쓰지 않아 계속 커지므로 관리자 화면에만 둔다
  const pcs: PcItem[] = rows.map((r, i) => ({
    pcId: r.pcId,
    name: `${i + 1}번 · ${deviceName(r.userAgent)}`,
    registeredAt: r.createdAt,
    lastUsedAt: r.lastSeenAt ?? "-",
    current: device !== "" && r.accessUrl === device,
  }));
  // 다 차서 못 넣었다는 안내는 지금 기기가 아직 목록에 없을 때만 (지우고 등록한 뒤에는 숨김)
  return (
    <>
      {fullNext !== null && !pcs.some((p) => p.current) && <FullNotice next={fullNext} />}
      <PcList pcs={pcs} max={MAX_MEMBER_PCS} />
    </>
  );
}

/** 로그인했는데 기기가 이미 다 차서 이 기기를 등록하지 못했을 때 (로그인이 ?full=1&next= 로 보낸다) */
function FullNotice({ next }: { next: string }) {
  return (
    <div className="pp-box" role="status">
      <h3 className="pp-box-title">이 기기는 등록되지 않았어요</h3>
      <p className="pp-text">
        기기는 {MAX_MEMBER_PCS}대까지 등록할 수 있어요. 이 기기에서 수강하려면 아래 목록에서 쓰지 않는 기기를 삭제한 뒤 「지금 쓰는 기기 등록하기」를 눌러 주세요.
      </p>
      {next !== "/" && next !== "/my-page/pc" && (
        <p className="ds-mt-12">
          <Link href={next} className="ds-btn ds-btn--secondary">
            가려던 화면으로 가기
          </Link>
        </p>
      )}
    </div>
  );
}

/** U33 학습자 PC 등록 */
export default async function PcPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // 회원마다 다른 화면 — 요청마다 그린다
  await connection();
  const sp = await searchParams;
  return (
    <MyPageShell title="학습자 PC 등록" desc="수강할 PC를 미리 등록해 두면, 등록한 PC에서만 강의를 듣고 시험을 볼 수 있습니다.">
      <PageTabs items={myPageAccountTabs} />
      <div className="pp-box">
        <h3 className="pp-box-title">왜 PC를 등록하나요?</h3>
        <ul className="pp-list">
          <li>다른 사람이 대신 수강하는 부정 수강을 막기 위해, 학습자 본인이 쓰는 PC에서만 수강할 수 있게 합니다.</li>
          <li>등록하지 않은 PC에서는 강의를 듣거나 시험·과제에 참여할 수 없습니다.</li>
          <li>
            로그인하면 그 PC(브라우저)가 자동으로 등록되고, 최대 {MAX_MEMBER_PCS}대까지 등록할 수 있습니다. 휴대폰 · 태블릿의 브라우저도 한 대로
            셉니다. 바꾼 PC가 있으면 예전 PC를 삭제한 뒤 새로 등록해 주세요.
          </li>
          <li>브라우저의 쿠키를 지우거나 다른 브라우저로 들어오면 새 기기로 봅니다.</li>
          <li>
            가족과 같은 PC를 쓰는 등 다른 학습자와 PC를 함께 써야 하면{" "}
            <Link href="/my-page/exceptions/duplicate-pc" className="mp-title-link ds-text-brand">
              중복 PC 등록 신청
            </Link>
            을 해 주세요.
          </li>
        </ul>
      </div>
      <PcSection fullNext={sp.full === "1" ? safeSamePath(sp.next) : null} />
    </MyPageShell>
  );
}
