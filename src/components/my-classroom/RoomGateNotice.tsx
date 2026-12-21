/**
 * 강의실 들어가기에 막혔을 때 강의실 · 학습창 · 시험 · 과제 자리에 보이는 안내 (src/lib/roomGate.ts — 옛 문구 그대로, 알림 창 대신 화면 안).
 */
export default function RoomGateNotice({ message }: { message: string }) {
  return (
    <div className="pp-box" role="alert">
      <p className="pp-box-title">강의실에 들어갈 수 없어요</p>
      <p className="pp-text">{message}</p>
    </div>
  );
}
