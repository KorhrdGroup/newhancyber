"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import {
  DEGREE_PURPOSES,
  EDUCATION_STATUSES,
  ETC,
  EXTRA_TEXT_MAX,
  HOPE_MAJORS,
  type MemberExtra,
} from "@/lib/memberExtra";

/** 회원가입 · 내 정보 수정이 각자 쓰는 한 칸 모양 (항목 이름 + 입력 칸) */
export type ExtraField = ComponentType<{ label: string; htmlFor?: string; errorFor?: string[]; children: ReactNode }>;

/** 최종학력 옆 상태 — 졸업 · 중퇴 · 휴학 · 재학 (옛 usr_join02.asp 처럼 라디오) */
export function EducationStatusRadios({ value }: { value: string | null }) {
  return (
    <div className="mq-checks ds-mt-8" role="radiogroup" aria-label="최종학력 상태">
      {EDUCATION_STATUSES.map((s, i) => (
        <label key={s} className="ds-check">
          <input type="radio" id={i === 0 ? "educationStatus" : undefined} name="educationStatus" value={s} className="ds-radio" defaultChecked={value === s} />
          {s}
        </label>
      ))}
    </div>
  );
}

/** 졸업 일자 */
export function GraduatedOnField({ Field, value }: { Field: ExtraField; value: string | null }) {
  return (
    <Field label="졸업일" htmlFor="graduatedOn">
      <input type="date" id="graduatedOn" name="graduatedOn" className="ds-input" min="1900-01-01" max="9999-12-31" defaultValue={value ?? ""} />
    </Field>
  );
}

/** 학위 취득 목적 · 희망 전공(「기타」면 직접 쓰는 칸) · 보유 자격증 — 모두 선택 칸 (DB 058) */
export default function MemberExtraFields({ Field, initial }: { Field: ExtraField; initial?: MemberExtra }) {
  const [purpose, setPurpose] = useState(initial?.degreePurpose ?? "");
  const [major, setMajor] = useState(initial?.hopeMajor ?? "");
  return (
    <>
      <Field label="학위 취득 목적" htmlFor="degreePurpose" errorFor={["degreePurpose", "degreePurposeEtc"]}>
        <div className="mq-inline">
          <select id="degreePurpose" name="degreePurpose" className="ds-select" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
            <option value="">선택해 주세요.</option>
            {DEGREE_PURPOSES.map((v) => (
              <option key={v} value={v}>
                {v === ETC ? "기타(직접입력)" : v}
              </option>
            ))}
          </select>
          {purpose === ETC && (
            <input
              type="text"
              id="degreePurposeEtc"
              name="degreePurposeEtc"
              className="ds-input"
              placeholder="직접 입력해 주세요."
              aria-label="학위 취득 목적 직접 입력"
              maxLength={EXTRA_TEXT_MAX}
              defaultValue={initial?.degreePurposeEtc ?? ""}
            />
          )}
        </div>
      </Field>
      <Field label="희망 전공" htmlFor="hopeMajor" errorFor={["hopeMajor", "hopeMajorEtc"]}>
        <div className="mq-inline">
          <select id="hopeMajor" name="hopeMajor" className="ds-select" value={major} onChange={(e) => setMajor(e.target.value)}>
            <option value="">선택해 주세요.</option>
            {HOPE_MAJORS.map((v) => (
              <option key={v} value={v}>
                {v === ETC ? "기타(직접입력)" : v}
              </option>
            ))}
          </select>
          {major === ETC && (
            <input
              type="text"
              id="hopeMajorEtc"
              name="hopeMajorEtc"
              className="ds-input"
              placeholder="직접 입력해 주세요."
              aria-label="희망 전공 직접 입력"
              maxLength={EXTRA_TEXT_MAX}
              defaultValue={initial?.hopeMajorEtc ?? ""}
            />
          )}
        </div>
      </Field>
      <Field label="보유 자격증" htmlFor="qualifications">
        <input
          type="text"
          id="qualifications"
          name="qualifications"
          className="ds-input"
          placeholder="예) 보육교사 2급, 요양보호사"
          maxLength={EXTRA_TEXT_MAX}
          defaultValue={initial?.qualifications ?? ""}
        />
      </Field>
    </>
  );
}
