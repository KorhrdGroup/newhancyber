"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { askSession, SESSION_ENDED_TEXT } from "@/lib/sessionState";

export interface CurrentMember {
  name: string;
  loginId: string;
  /** 관리자가 「회원 화면 보기」로 보는 중이면 그 관리자 이름 (DB 067) */
  viewer?: string;
}

interface MemberState {
  /** 아직 모르면 undefined, 로그아웃 상태면 null */
  member: CurrentMember | null | undefined;
  /** 로그아웃하고 첫 화면으로 */
  signOut: () => Promise<void>;
}

const MemberContext = createContext<MemberState | null>(null);

/**
 * 지금 로그인한 회원 — 머리말(PC · 모바일)이 같이 쓴다. 서버에는 화면을 옮길 때마다 한 번만 묻는다.
 * 홈페이지 화면은 미리 만들어 둔 정적 화면이라 화면 안에서 쿠키를 읽지 않고 여기서 따로 묻는다.
 * 로그인은 화면 이동(로그인 → 첫 화면)으로 끝나서 이동 때 다시 묻고, 로그아웃은 여기서 바로 상태를 바꾼다
 * (첫 화면에서 로그아웃하면 주소가 안 바뀌어 다시 묻지 않기 때문).
 */
export function MemberProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [member, setMember] = useState<CurrentMember | null | undefined>(undefined);
  /** 로그아웃 실패 — n 이 늘 때마다 안내를 새로 붙여 다시 읽힌다. 실패한 화면(path)에서만 보이고, 다른 화면으로 가면 사라진다 */
  const [logoutFail, setLogoutFail] = useState<{ n: number; path: string } | null>(null);

  /** 다른 기기에서 로그인했거나 오래 쓰지 않아 끊겼을 때의 안내 (DB 065) — 닫거나 다시 로그인할 때까지 */
  const [ended, setEnded] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    askSession()
      .then((r) => {
        // 끊긴 까닭은 한 번만 온다(그때 쿠키를 지운다) — 그사이 화면을 옮겼어도 알린다
        const text = SESSION_ENDED_TEXT[r.state];
        if (text) setEnded(text);
        else if (r.state === "ok") setEnded(null);
        if (!stale) setMember(r.member);
      })
      .catch(() => !stale && setMember(null));
    // 화면을 빨리 옮기면 늦게 온 옛 대답이 새 대답을 덮지 않게 한다
    return () => {
      stale = true;
    };
  }, [pathname]);

  const signOut = useCallback(async () => {
    try {
      // 서버 액션이 아니라 화면을 다시 그리지 않는 주소로 (src/app/member/logout/route.ts 설명 참고)
      const res = await fetch("/member/logout", { method: "POST", credentials: "same-origin" });
      if (!res.ok) throw new Error(`logout ${res.status}`);
    } catch {
      // 쿠키가 그대로라 상태를 바꾸면 다음 화면에서 다시 로그인된 것처럼 보인다 — 바꾸지 않고 알린다
      // (알림창 대신 머리말 아래 안내 — 앱 안 브라우저는 알림창을 막기도 한다)
      setLogoutFail((prev) => ({ n: (prev?.n ?? 0) + 1, path: window.location.pathname }));
      return;
    }
    setLogoutFail(null);
    setMember(null);
    router.push("/");
    router.refresh();
  }, [router]);

  const value = useMemo(() => ({ member, signOut }), [member, signOut]);
  return (
    <MemberContext.Provider value={value}>
      {children}
      {member?.viewer && (
        <div className="admin-view-bar" role="status">
          <span>
            <strong>{member.name}</strong> 회원 화면을 보는 중 ({member.viewer}) · 보기 전용
          </span>
          <button type="button" onClick={() => void signOut()}>
            그만 보기
          </button>
        </div>
      )}
      {logoutFail && logoutFail.path === pathname && (
        <div key={logoutFail.n} className="member-toast" role="alert">
          <span>로그아웃하지 못했어요. 잠시 뒤 다시 시도해 주세요.</span>
          <button type="button" onClick={() => setLogoutFail(null)} aria-label="안내 닫기">
            ×
          </button>
        </div>
      )}
      {ended && !(logoutFail && logoutFail.path === pathname) && (
        <div className="member-toast" role="alert">
          <span>{ended}</span>
          <button type="button" onClick={() => setEnded(null)} aria-label="안내 닫기">
            ×
          </button>
        </div>
      )}
    </MemberContext.Provider>
  );
}

export function useMember(): MemberState {
  const context = useContext(MemberContext);
  if (!context) throw new Error("useMember 는 MemberProvider 안에서만 쓸 수 있습니다.");
  return context;
}
