import { permanentRedirect } from "next/navigation";

/** 예전 주소 — 공결 및 추가시험 신청은 12/9 회의로 마이페이지 「공결 신청」 메뉴로 옮겼다 */
export default function OldAbsenceExceptionPage(): never {
  permanentRedirect("/my-page/absence");
}
