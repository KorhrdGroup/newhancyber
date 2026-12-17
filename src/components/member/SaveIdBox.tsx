"use client";

import { useEffect, useRef } from "react";

/**
 * 아이디 저장 — 이 브라우저(localStorage)에만 남긴다 (옛 login.asp 의 save_id). 로그인 버튼을 누를 때 저장하고, 체크를 풀면 바로 지운다.
 * 로그인 폼 안에 둔다. 로그인에 실패하면 폼이 처음 값으로 돌아가므로 체크 표시는 여기서 다시 맞춘다. 세 사이트가 같은 모양(열쇠 이름만 다름).
 */
export default function SaveIdBox({ inputName }: { inputName: string }) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const form = ref.current?.form;
    const input = form?.elements.namedItem(inputName) as HTMLInputElement | null;
    const saved = read();
    if (saved) {
      if (ref.current) ref.current.checked = true;
      if (input && !input.value) input.value = saved;
    }
    if (!form) return;
    const onSubmit = () => {
      const box = ref.current;
      const id = (form.elements.namedItem(inputName) as HTMLInputElement | null)?.value.trim();
      if (box?.checked && id) write(id);
    };
    const onReset = () => setTimeout(() => ref.current && (ref.current.checked = read() !== null));
    form.addEventListener("submit", onSubmit, true);
    form.addEventListener("reset", onReset);
    return () => {
      form.removeEventListener("submit", onSubmit, true);
      form.removeEventListener("reset", onReset);
    };
  }, [inputName]);

  return (
    <label className="save-id">
      <input
        ref={ref}
        type="checkbox"
        onChange={(e) => {
          if (!e.target.checked) write(null);
        }}
      />{" "}
      아이디 저장
    </label>
  );
}

const KEY = "save_user_id";
// 저장소를 막아 둔 브라우저(비공개 창 등)에서는 조용히 저장하지 않는다
const read = (): string | null => {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const write = (id: string | null) => {
  try {
    if (id === null) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, id);
  } catch {
    // 저장하지 못해도 로그인은 된다
  }
};
