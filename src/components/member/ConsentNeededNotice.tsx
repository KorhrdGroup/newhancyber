"use client";

import { useEffect, useState } from "react";

/**
 * 약관 동의 없이 2단계(정보 입력)로 들어왔다가 1단계로 돌아온 경우의 안내 — 주소의 ?need=consent 를 본다.
 * (1단계 화면은 미리 만들어 두는 정적 화면이라 서버에서 주소를 읽지 않고 브라우저에서 읽는다)
 */
export default function ConsentNeededNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    // 브라우저 주소에서 한 번 읽어 화면 상태로 옮긴다 (서버 렌더에서는 읽을 수 없다)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShow(new URLSearchParams(window.location.search).get("need") === "consent");
  }, []);
  if (!show) return null;
  return (
    // 약관 상자와 같은 폭 · 가운데(signup-panel)
    <div className="signup-panel">
      <p className="form-id-check fail" role="status">
        약관에 동의한 뒤 회원 정보를 입력할 수 있어요. 아래 필수 약관에 동의해 주세요.
      </p>
    </div>
  );
}
