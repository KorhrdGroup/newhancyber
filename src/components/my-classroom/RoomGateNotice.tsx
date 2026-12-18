import Link from "next/link";
import { ROOM_MESSAGE } from "@/lib/roomGate";
import PopupButton from "./PopupButton";

/**
 * 강의실 들어가기에 막혔을 때 강의실 · 학습창 · 시험 · 과제 자리에 보이는 안내 (src/lib/roomGate.ts — 옛 문구 그대로, 알림 창 대신 화면 안).
 * 실습 사전 서류가 남았으면 「사전 서류」 화면으로 가는 버튼을 함께 (옛 실습 강의실 목록의 「사전서류」 버튼) —
 * 강의실(큰 창)에서는 서류 창을 새로 열고, 팝업 안에서는 그 창에서 옮겨 간다.
 */
export default function RoomGateNotice({ message, courseId, inPopup = false }: { message: string; courseId: string; inPopup?: boolean }) {
  const docsHref = `/popup/practice-documents/${courseId}`;
  return (
    <div className="pp-box" role="alert">
      <p className="pp-box-title">강의실에 들어갈 수 없어요</p>
      <p className="pp-text">{message}</p>
      {message === ROOM_MESSAGE.preDocs && (
        <div className="ds-mt-16">
          {inPopup ? (
            <Link href={docsHref} className="ds-btn ds-btn--primary">
              사전 서류
            </Link>
          ) : (
            <PopupButton href={docsHref} className="ds-btn ds-btn--primary">
              사전 서류
            </PopupButton>
          )}
        </div>
      )}
    </div>
  );
}
