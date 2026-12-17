import { courseImageUrl } from "@/lib/richText";

/** 시험 문항 그림 한 장 (DB 063) — 열쇠가 없으면 아무것도 그리지 않는다 */
export default function QuestionImage({ imageKey, alt }: { imageKey: string | undefined; alt: string }) {
  if (!imageKey) return null;
  // eslint-disable-next-line @next/next/no-img-element -- DB 그림(크기를 모름)이라 next/image 를 쓰지 않는다
  return <img src={courseImageUrl(imageKey)} alt={alt} className="pp-q-img" />;
}
