# 전수조사 A2 — 관리자 mng/lect (307) · mng/zoomLect (23)

옛 경로는 `~/Documents/GitHub/hancyber/LMS/newHpsEdu/mng/` 기준, 새 경로는 `~/Documents/newhancyber-lms/src/` 기준. 「실행」 = 화면 없이 처리만 하는 파일(기능이 새 사이트에 있는지만 봄). mng/lect 의 .html 25개는 ASP 코드 없는 디자인 시안이라 표에서 뺌.

집계: 같음 117 · 안 쓰는 화면 109 · 레이아웃 다름 26 · 없음 62 · 기능 다름 16 (합 330)

| 옛 화면 경로 | 새 화면 경로 | 판정 | 무엇이 다른지 | 크기 | DB 칸 필요? |
|---|---|---|---|---|---|
| lect/ajaxAddClsDivUser.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/ajaxAddClsDivUsersRun.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/ajaxAddClsTea.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/ajaxAddClsTeaRun.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/ajaxClsDivCnt.asp | - | 안 쓰는 화면 | 부르는 곳 없음 | - | - |
| lect/ajaxClsDivUsersDel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/ajaxNoClsDivCnt.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/ajaxSchClsDivInfo.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/ajaxSchClsLect.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/classActions.ts | 같음 | 실행 — 등록·수정·삭제·사용·상태 바꾸기·반 번호 | - | - |
| lect/ajax_cont_lectMax.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/ajax_cont_pageMax.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/ajax_cont_sch.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/ajax_lect_cate_sch.asp | components/course/CategoryPicker.tsx | 같음 | 실행 — 1차→2차→3차 고르기 | - | - |
| lect/ajax_lect_sch.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/classActions.ts | 같음 | 실행 — 등록·수정·삭제·사용·상태 바꾸기·반 번호 | - | - |
| lect/ajax_lect_seme_dup.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/semesterActions.ts | 같음 | 실행 — 등록·수정·삭제·사용, 중복 확인, 수강생 있는 학기 잠금 | - | - |
| lect/ajax_lect_seme_std_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/semesterActions.ts | 같음 | 실행 — 등록·수정·삭제·사용, 중복 확인, 수강생 있는 학기 잠금 | - | - |
| lect/ajax_lectnm_sch.asp | - | 안 쓰는 화면 | 부르는 곳 없음 | - | - |
| lect/cate_del_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/categoryActions.ts | 같음 | 실행 — 등록·수정·삭제·사용 있음 | - | - |
| lect/cate_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/categoryActions.ts | 같음 | 실행 — 등록·수정·삭제·사용 있음 | - | - |
| lect/cate_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/categoryActions.ts | 같음 | 실행 — 등록·수정·삭제·사용 있음 | - | - |
| lect/cate_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/cate_mng/page.tsx | 레이아웃 다름 | 검색이 「1차/2차 고르기 + 결과로 이동」→ 트리 거르기, 사용·미사용·삭제가 오른쪽 한 개 → 트리 체크 여러 개, 「정렬 순서」 칸 추가 | 작음 | - |
| lect/cate_sch_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/cate_mng/page.tsx | 레이아웃 다름 | 검색 실행 — 신규는 트리를 거름(옛은 찾은 줄로 이동) | 작음 | - |
| lect/cate_use_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/categoryActions.ts | 같음 | 실행 — 등록·수정·삭제·사용 있음 | - | - |
| lect/certi_del_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/certificateActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/certi_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/certi_mng/new · [id] (CertificateForm.tsx) | 같음 | 수료증명·기관명·배경·직인·증서번호 앞글자·내용·사용 | - | - |
| lect/certi_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/certificateActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/certi_filedel_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/certificateActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/certi_in.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/certi_mng/new · [id] (CertificateForm.tsx) | 같음 | 수료증명·기관명·배경·직인·증서번호 앞글자·내용·사용 | - | - |
| lect/certi_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/certificateActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/certi_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/certi_mng/page.tsx | 레이아웃 다름 | 칸 순서 「등록일 · 사용 여부」→「사용 여부 · 등록일」, 「쓰는 과목 · 발급」 칸 추가 | 작음 | - |
| lect/certi_use_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/certificateActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/certificates_view.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/certi_mng/[id]/preview (팝업) | 같음 | 미리보기 창 | - | - |
| lect/ck_upload.asp | components/course/RichEditor.tsx + editor_images(062) | 같음 | 실행 — 편집기 그림 올리기 | - | - |
| lect/clsDivAdd.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/clsDivDel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/clsDivTeaDel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/divisionActions.ts | 같음 | 실행 — 반 배정 | - | - |
| lect/clsExam/ajaxClsDisLoad.asp | - | 없음 | 과제·생각나눔·탐구활동 「문제 가져오기」(과목 은행 → 차수) 없음 | 큼 | 과목 은행 표 |
| lect/clsExam/ajaxSchClsDisLoad.asp | - | 없음 | 과제·생각나눔·탐구활동 「문제 가져오기」(과목 은행 → 차수) 없음 | 큼 | 과목 은행 표 |
| lect/clsExam/clsDisLoad.asp | - | 없음 | 과제·생각나눔·탐구활동 「문제 가져오기」(과목 은행 → 차수) 없음 | 큼 | 과목 은행 표 |
| lect/clsExam/clsExamLoad.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval/[aid]/bank (BankPickForm.tsx) | 기능 다름 | 실행 — 옛은 한 번에 전부 복사(앞 문항 지움), 신규는 골라서 더함 | 중간 | - |
| lect/clsExam/clsExamTab.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval/EvalHeader.tsx | 레이아웃 다름 | 탭 시험·과제·퀴즈·생각나눔·탐구활동 → 중간고사·기말고사·과제·퀴즈·토론·심화활동(+성적 기준) | 작음 | - |
| lect/clsExam/clsHwLoad.asp | - | 없음 | 과제·생각나눔·탐구활동 「문제 가져오기」(과목 은행 → 차수) 없음 | 큼 | 과목 은행 표 |
| lect/clsExam/clsNoteLoad.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/clsQuizLoad.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval/[aid]/bank (BankPickForm.tsx) | 기능 다름 | 실행 — 옛은 한 번에 전부 복사(앞 문항 지움), 신규는 골라서 더함 | 중간 | - |
| lect/clsExam/dis_bank_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval?kind=과제/토론/학습심화활동 | 기능 다름 | 옛은 과목 과제/생각나눔/탐구활동 은행에서 「문제 가져오기」만 → 신규는 차수에서 주제를 직접 씀(가져올 과목 은행 자체가 없음) | 큼 | 과목 은행 표 |
| lect/clsExam/dis_del.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/dis_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] · eval/[aid] | 같음 | 목록에서 문항 눌러 고치기 — 신규도 있음 | - | - |
| lect/clsExam/dis_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/assessmentActions.ts | 같음 | 실행 — 문항 고치기·그림/파일 지우기 | - | - |
| lect/clsExam/dis_ex_ok.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/dis_excel.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/dis_file_del.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/assessmentActions.ts | 같음 | 실행 — 문항 고치기·그림/파일 지우기 | - | - |
| lect/clsExam/dis_in.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/dis_in_run.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/dis_stat.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/dis_use.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/examCsv.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/exam_bank_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval · [aid] | 기능 다름 | 옛 차수 화면 = 「문제 가져오기」(과목 은행의 승인·사용 문항을 통째로 복사, 앞 것은 지움) · 미리보기 · 문항 고치기뿐(등록·삭제·승인 버튼은 주석). 신규는 평가 항목·문항을 차수에서 직접 등록·삭제 + 은행에서 골라 가져오기 | 큼 | - |
| lect/clsExam/exam_del.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/exam_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] · eval/[aid] | 같음 | 목록에서 문항 눌러 고치기 — 신규도 있음 | - | - |
| lect/clsExam/exam_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/assessmentActions.ts | 같음 | 실행 — 문항 고치기·그림/파일 지우기 | - | - |
| lect/clsExam/exam_ex_ok.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/exam_excel.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/exam_file_del.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/assessmentActions.ts | 같음 | 실행 — 문항 고치기·그림/파일 지우기 | - | - |
| lect/clsExam/exam_in.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/exam_in_run.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/exam_stat.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/exam_use.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/hwCsv.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/hw_bank_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval?kind=과제/토론/학습심화활동 | 기능 다름 | 옛은 과목 과제/생각나눔/탐구활동 은행에서 「문제 가져오기」만 → 신규는 차수에서 주제를 직접 씀(가져올 과목 은행 자체가 없음) | 큼 | 과목 은행 표 |
| lect/clsExam/hw_del.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/hw_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] · eval/[aid] | 같음 | 목록에서 문항 눌러 고치기 — 신규도 있음 | - | - |
| lect/clsExam/hw_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/assessmentActions.ts | 같음 | 실행 — 문항 고치기·그림/파일 지우기 | - | - |
| lect/clsExam/hw_ex_ok.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/hw_excel.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/hw_file_del.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/assessmentActions.ts | 같음 | 실행 — 문항 고치기·그림/파일 지우기 | - | - |
| lect/clsExam/hw_in.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/hw_in_run.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/hw_stat.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/hw_use.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/noteCsv.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_bank_mng.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_del.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_edit.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_edit_run.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_ex_ok.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_excel.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_file_del.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_in.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_in_run.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_stat.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/note_use.asp | - | 안 쓰는 화면 | 차수 쪽지시험 — 탭·버튼이 주석 처리됨(쪽지는 정할것 214 에서 없앰) | - | - |
| lect/clsExam/popDisLoad.asp | - | 없음 | 과제·생각나눔·탐구활동 「문제 가져오기」(과목 은행 → 차수) 없음 | 큼 | 과목 은행 표 |
| lect/clsExam/popSchDisLoad.asp | - | 없음 | 과제·생각나눔·탐구활동 「문제 가져오기」(과목 은행 → 차수) 없음 | 큼 | 과목 은행 표 |
| lect/clsExam/pop_preview.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval/[aid]/preview (팝업 785×800) | 같음 | 응시 화면 미리보기 | - | - |
| lect/clsExam/quizCsv.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/quiz_bank_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval · [aid] | 기능 다름 | 옛 차수 화면 = 「문제 가져오기」(과목 은행의 승인·사용 문항을 통째로 복사, 앞 것은 지움) · 미리보기 · 문항 고치기뿐(등록·삭제·승인 버튼은 주석). 신규는 평가 항목·문항을 차수에서 직접 등록·삭제 + 은행에서 골라 가져오기 | 큼 | - |
| lect/clsExam/quiz_del.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/quiz_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] · eval/[aid] | 같음 | 목록에서 문항 눌러 고치기 — 신규도 있음 | - | - |
| lect/clsExam/quiz_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/assessmentActions.ts | 같음 | 실행 — 문항 고치기·그림/파일 지우기 | - | - |
| lect/clsExam/quiz_ex_ok.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/quiz_excel.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/quiz_file_del.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/assessmentActions.ts | 같음 | 실행 — 문항 고치기·그림/파일 지우기 | - | - |
| lect/clsExam/quiz_in.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/quiz_in_run.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/quiz_stat.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/quiz_use.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/schClsDisLoad.asp | - | 없음 | 과제·생각나눔·탐구활동 「문제 가져오기」(과목 은행 → 차수) 없음 | 큼 | 과목 은행 표 |
| lect/clsExam/schDisBank.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval?kind=과제/토론/학습심화활동 | 기능 다름 | 옛은 과목 과제/생각나눔/탐구활동 은행에서 「문제 가져오기」만 → 신규는 차수에서 주제를 직접 씀(가져올 과목 은행 자체가 없음) | 큼 | 과목 은행 표 |
| lect/clsExam/schDisDel.asp | - | 안 쓰는 화면 | 차수 화면의 등록·삭제·승인·사용·일괄등록 버튼이 주석 처리돼 닿지 않음(신규는 이 기능을 차수에 둠 — 위 「기능 다름」 참고) | - | - |
| lect/clsExam/schDisEdit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] · eval/[aid] | 같음 | 목록에서 문항 눌러 고치기 — 신규도 있음 | - | - |
| lect/clsTeaAdd.asp | - | 안 쓰는 화면 | popClsDiv_old(주석 처리된 호출)에서만 닿음 | - | - |
| lect/clsUsersAdd.asp | - | 안 쓰는 화면 | popClsDiv_old(주석 처리된 호출)에서만 닿음 | - | - |
| lect/clsUsersDel.asp | - | 안 쓰는 화면 | popClsDiv_old(주석 처리된 호출)에서만 닿음 | - | - |
| lect/cls_div_edit.asp | - | 안 쓰는 화면 | 차수 수정의 「분반」 탭이 주석 처리됨 | - | - |
| lect/cls_div_edit_run.asp | - | 안 쓰는 화면 | 차수 수정의 「분반」 탭이 주석 처리됨 | - | - |
| lect/cont_del_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/cont_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/cont_ex_ok.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/cont_mng/[id]/import (팝업) | 같음 | 차시 일괄등록 | - | - |
| lect/cont_excel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/cont_mng/[id]/import (팝업) | 같음 | 차시 일괄등록 | - | - |
| lect/cont_in.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/cont_mng/new · [id] (components/lcms/*) | 같음 | 콘텐츠 정보 + 차시·페이지 편집. 페이지 미리보기가 콘텐츠 창 크기 팝업 → 새 탭(아주 작음) | - | - |
| lect/cont_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/cont_lect_del_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/cont_lect_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/cont_lect_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/cont_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/cont_mng/page.tsx | 같음 | 검색·칸·버튼 같음 | - | - |
| lect/cont_page_del_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/cont_page_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/cont_page_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/cont_use_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/contentActions.ts | 같음 | 실행 — 차시 번호는 주차 안 다음 번호(옛과 같음) | - | - |
| lect/content_edit.asp | - | 안 쓰는 화면 | 부르는 곳 없음(cont_in 이 등록·수정 겸함) | - | - |
| lect/exam/dis_bank_mng.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_del.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_edit.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_edit_run.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_ex_ok.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_excel.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_file_del.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_in.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_in_run.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_stat.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/dis_use.asp | - | 없음 | 과목 「생각나눔」 탭 — 토론 주제 은행(회차·문제·순서·승인·사용) 없음 | 큼 | 과목 토론 은행 표 |
| lect/exam/examCsv.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/import (팝업) | 같음 | 실행 — 있음 | - | - |
| lect/exam/exam_bank_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank?kind=중간고사/기말고사 | 레이아웃 다름 | 중간·기말이 한 목록(「시험 구분」 검색·칸) → 탭 두 개 + 난이도×유형 표. 「정답률」 칸 없음. 유형 객관식/주관식 → 객관식/단답형/서술형 | 작음 | - |
| lect/exam/exam_del.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/exam_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/new · [bid] (BankForm.tsx) | 같음 | 문제·보기 5·정답·해설·유사답안·그림·사용 | - | - |
| lect/exam/exam_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/exam_ex_ok.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/import (팝업) | 같음 | 실행 — 있음 | - | - |
| lect/exam/exam_excel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/import (팝업) | 레이아웃 다름 | 일괄등록 — 옛은 시험 구분·객관/주관 따로 샘플, 신규는 CSV 하나(유형 칸) | 작음 | - |
| lect/exam/exam_file_del.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/exam_in.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/new · [bid] (BankForm.tsx) | 같음 | 문제·보기 5·정답·해설·유사답안·그림·사용 | - | - |
| lect/exam/exam_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/exam_stat.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/exam_use.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/hwCsv.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_bank_mng.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_del.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_edit.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_edit_run.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_ex_ok.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_excel.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_file_del.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_in.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_in_run.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_stat.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/hw_use.asp | - | 없음 | 과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/exam/noteCsv.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_bank_mng.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_del.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_edit.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_edit_run.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_ex_ok.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_excel.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_file_del.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_in.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_in_run.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_stat.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/note_use.asp | - | 없음 | 과목 「쪽지시험」 탭 — 정할것 214 에서 쪽지 평가를 없앰(결정됨) | - | - |
| lect/exam/pop_preview.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/preview (팝업) | 같음 | 미리보기 | - | - |
| lect/exam/quizCsv.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/import (팝업) | 같음 | 실행 — 있음 | - | - |
| lect/exam/quiz_bank_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank?kind=퀴즈 | 레이아웃 다름 | 옛 칸 회차·문제·승인·사용·등록일(난이도·유형 없음) → 신규는 난이도·유형·배점 칸이 더 있음 | 작음 | - |
| lect/exam/quiz_del.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/quiz_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/new · [bid] (BankForm.tsx) | 같음 | 문제·보기 5·정답·해설·유사답안·그림·사용 | - | - |
| lect/exam/quiz_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/quiz_ex_ok.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/import (팝업) | 같음 | 실행 — 있음 | - | - |
| lect/exam/quiz_excel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/import (팝업) | 레이아웃 다름 | 일괄등록 — 옛은 시험 구분·객관/주관 따로 샘플, 신규는 CSV 하나(유형 칸) | 작음 | - |
| lect/exam/quiz_file_del.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/quiz_in.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/bank/new · [bid] (BankForm.tsx) | 같음 | 문제·보기 5·정답·해설·유사답안·그림·사용 | - | - |
| lect/exam/quiz_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/quiz_stat.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/quiz_use.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/bankActions.ts | 같음 | 실행 — 승인·사용·삭제·그림 지우기 | - | - |
| lect/exam/schDisBank.asp | - | 없음 | 과목 「탐구활동」 탭 — 학습심화활동 주제 은행 없음 | 큼 | 과목 심화활동 은행 표 |
| lect/exam/schDisDel.asp | - | 없음 | 과목 「탐구활동」 탭 — 학습심화활동 주제 은행 없음 | 큼 | 과목 심화활동 은행 표 |
| lect/exam/schDisEdit.asp | - | 없음 | 과목 「탐구활동」 탭 — 학습심화활동 주제 은행 없음 | 큼 | 과목 심화활동 은행 표 |
| lect/exam/schDisEditRun.asp | - | 없음 | 과목 「탐구활동」 탭 — 학습심화활동 주제 은행 없음 | 큼 | 과목 심화활동 은행 표 |
| lect/exam/schDisIn.asp | - | 없음 | 과목 「탐구활동」 탭 — 학습심화활동 주제 은행 없음 | 큼 | 과목 심화활동 은행 표 |
| lect/exam/schDisInRun.asp | - | 없음 | 과목 「탐구활동」 탭 — 학습심화활동 주제 은행 없음 | 큼 | 과목 심화활동 은행 표 |
| lect/exam/schDisStat.asp | - | 없음 | 과목 「탐구활동」 탭 — 학습심화활동 주제 은행 없음 | 큼 | 과목 심화활동 은행 표 |
| lect/exam/schDisUse.asp | - | 없음 | 과목 「탐구활동」 탭 — 학습심화활동 주제 은행 없음 | 큼 | 과목 심화활동 은행 표 |
| lect/hw_ex_ok.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/hw_excel.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/hw_filedel_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_clsMax_sch_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/classActions.ts | 같음 | 실행 — 등록·수정·삭제·사용·상태 바꾸기·반 번호 | - | - |
| lect/lect_cls_del_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/classActions.ts | 같음 | 실행 — 등록·수정·삭제·사용·상태 바꾸기·반 번호 | - | - |
| lect/lect_cls_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/new · [id] (ClassForm.tsx) | 같음 | 학사일정·과목·정원(총/반)·금액·할인·반 수·상태·복습·사용·실습 기간 같음 | - | - |
| lect/lect_cls_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/classActions.ts | 같음 | 실행 — 등록·수정·삭제·사용·상태 바꾸기·반 번호 | - | - |
| lect/lect_cls_in.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/new · [id] (ClassForm.tsx) | 같음 | 학사일정·과목·정원(총/반)·금액·할인·반 수·상태·복습·사용·실습 기간 같음 | - | - |
| lect/lect_cls_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/classActions.ts | 같음 | 실행 — 등록·수정·삭제·사용·상태 바꾸기·반 번호 | - | - |
| lect/lect_cls_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/page.tsx | 기능 다름 | 옛 목록은 「사용」 학사일정의 차수만 보임(학기 join is_expo=Y) → 신규는 미사용 학기 차수도 보임. 그 밖 레이아웃: 「담당 교강사」 칸·검색, 「교강사 배정」 검색 추가, 「미배정」 칸이 정원 칸 안으로, 「미리보기」 칸 → 과목 칸 안 「강의계획서」, 평가 버튼 이름 생각나눔→토론 · 탐구활동→심화활동 | 작음 | - |
| lect/lect_cls_stat.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/classActions.ts | 같음 | 실행 — 등록·수정·삭제·사용·상태 바꾸기·반 번호 | - | - |
| lect/lect_cls_use_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/classActions.ts | 같음 | 실행 — 등록·수정·삭제·사용·상태 바꾸기·반 번호 | - | - |
| lect/lect_copy.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts (op=copy) | 같음 | 실행 — 마스터·기본·성적 복사, 첨부 제외 같음 | - | - |
| lect/lect_del_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/lect_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/new · [id] (components/course/CourseForm.tsx) | 레이아웃 다름 | 마스터(lect_edit)·기본(lect_edit_de) 두 화면 → 한 폼. 맛보기 옆 「콘텐츠 보기」 버튼 없음 | 작음 | - |
| lect/lect_edit_de.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id] (CourseForm.tsx) | 레이아웃 다름 | 「기본」 탭 수정 화면 → 한 폼에 합침 | 작음 | - |
| lect/lect_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/lect_filedel_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/lect_hw_del_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_hw_edit.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_hw_edit_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_hw_in.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_hw_in_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_in.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/new · [id] (components/course/CourseForm.tsx) | 레이아웃 다름 | 마스터(lect_edit)·기본(lect_edit_de) 두 화면 → 한 폼. 맛보기 옆 「콘텐츠 보기」 버튼 없음 | 작음 | - |
| lect/lect_in_old.asp | - | 안 쓰는 화면 | 이름에 _old, 부르는 곳 없음 | - | - |
| lect/lect_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/lect_in_run_old.asp | - | 안 쓰는 화면 | 이름에 _old, 부르는 곳 없음 | - | - |
| lect/lect_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/page.tsx (components/course/CourseList.tsx) | 기능 다름 | 「구분」 칸의 평가 버튼 6개(중간·기말·과제·퀴즈·생각나눔·탐구활동, 준비 색) → 「문항 보기」 링크 하나. 칸 추가(카테고리·콘텐츠·차수), 「교강사」→「개발 교수」, 버튼 순서 과목 복사↔등록 | 중간 | - |
| lect/lect_quiz_del_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_quiz_edit.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_quiz_edit_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_quiz_in.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_quiz_in_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_sc_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id] 성적 기준 (CourseGradingForm.tsx) + 차수 평가 출제 기준(draw) | 기능 다름 | 성적 탭의 난이도별 배점·객관/주관 출제 수·퀴즈 시간·평가 구성·회차별 주차 → 차수 평가마다 날짜·출제 기준(정할것 285·303에 있음) | 큼(결정됨) | - |
| lect/lect_sc_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 기능 다름 | 실행 — 위와 같음 | - | - |
| lect/lect_sc_view.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id] 성적 기준 (CourseGradingForm.tsx) + 차수 평가 출제 기준(draw) | 기능 다름 | 성적 탭의 난이도별 배점·객관/주관 출제 수·퀴즈 시간·평가 구성·회차별 주차 → 차수 평가마다 날짜·출제 기준(정할것 285·303에 있음) | 큼(결정됨) | - |
| lect/lect_sch_edit_.asp | - | 안 쓰는 화면 | 이름 끝 「_」, 부르는 곳 없음 | - | - |
| lect/lect_sch_edit_run.asp | - | 안 쓰는 화면 | 이름 끝 「_」, 부르는 곳 없음 | - | - |
| lect/lect_sch_view.asp | - | 안 쓰는 화면 | 이름 끝 「_」, 부르는 곳 없음 | - | - |
| lect/lect_seme_del.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/semesterActions.ts | 같음 | 실행 — 등록·수정·삭제·사용, 중복 확인, 수강생 있는 학기 잠금 | - | - |
| lect/lect_seme_edit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_seme_mng/[id] (SemesterForm.tsx) | 기능 다름 | 「중간고사 이의신청 기간」·「최종 이의신청 기간」 두 칸 → 「이의신청 기간」 하나(정할것 346에 있음) | 작음(결정됨) | 이의신청 칸 하나 더 |
| lect/lect_seme_edit_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/semesterActions.ts | 같음 | 실행 — 등록·수정·삭제·사용, 중복 확인, 수강생 있는 학기 잠금 | - | - |
| lect/lect_seme_ex_ok.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_seme_mng/import | 같음 | 일괄등록 팝업 · 샘플 · 일정 정리표 | - | - |
| lect/lect_seme_excel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_seme_mng/import | 같음 | 일괄등록 팝업 · 샘플 · 일정 정리표 | - | - |
| lect/lect_seme_in.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_seme_mng/new (SemesterForm.tsx) | 같음 | 칸 같음(주차 15주 고정) | - | - |
| lect/lect_seme_in_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/semesterActions.ts | 같음 | 실행 — 등록·수정·삭제·사용, 중복 확인, 수강생 있는 학기 잠금 | - | - |
| lect/lect_seme_mng.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_seme_mng/page.tsx | 레이아웃 다름 | 「미리보기」가 팝업 창(705×955) → 수정 화면 아래(#preview) 같은 창. 「차수(반)」 칸 추가, 「주차(15/16주)」 검색 없음(옛도 15주뿐) | 작음 | - |
| lect/lect_seme_use.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/semesterActions.ts | 같음 | 실행 — 등록·수정·삭제·사용, 중복 확인, 수강생 있는 학기 잠금 | - | - |
| lect/lect_test_del_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_test_edit.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_test_edit_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_test_in.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_test_in_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/lect_use_run.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/lect_view.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/view (CourseEditor.tsx CourseView) | 레이아웃 다름 | 탭(마스터·기본·성적·시험·과제·퀴즈·생각나눔·탐구활동·쪽지) → 한 화면 + 「문제 은행」 버튼. 「이수 구분」 표시 없음(확인 필요) | 중간 | - |
| lect/lect_view_de.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_mng/[id]/view (CourseEditor.tsx CourseView) | 레이아웃 다름 | 탭(마스터·기본·성적·시험·과제·퀴즈·생각나눔·탐구활동·쪽지) → 한 화면 + 「문제 은행」 버튼. 「이수 구분」 표시 없음(확인 필요) | 중간 | - |
| lect/lect_view_tab.asp | (없음 — CourseView 한 화면) | 레이아웃 다름 | 과목 9탭 머리(포함 파일) | 중간 | - |
| lect/popClsDiv.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_cls_mng/[id]/div (팝업 800×920) | 같음 | 반 배정 창(반 추가·삭제·반 교강사·조교·미배정 배정) | - | - |
| lect/popClsDiv_old.asp | - | 안 쓰는 화면 | popClsDiv_old(주석 처리된 호출)에서만 닿음 | - | - |
| lect/popClsTea.asp | - | 안 쓰는 화면 | popClsDiv_old(주석 처리된 호출)에서만 닿음 | - | - |
| lect/popClsUsers.asp | - | 안 쓰는 화면 | popClsDiv_old(주석 처리된 호출)에서만 닿음 | - | - |
| lect/popDiv.asp | - | 안 쓰는 화면 | 차수 수정의 반 표가 화면에 없어(죽은 JS) 닿지 않음 — 확인 필요 | - | - |
| lect/pop_lect_cls_seme.asp | 강의계획서 팝업(홈페이지 /popup/syllabus) — components/SyllabusLink.tsx | 기능 다름 | 옛 미리보기 = 학사일정 10가지 날짜 + 실습 기간 + 과제·퀴즈·토론 회차 기간 + 주차별 시작·종료일 → 신규는 강의계획서(평가 기간·주차 주제). 학점 인정·학위 신청일, 성적 확정·보고 마감, 주차별 날짜가 안 보임(확인 필요) | 작음~중간 | - |
| lect/pop_lect_seme_view.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/lect_seme_mng/[id]#preview | 레이아웃 다름 | 팝업 → 수정 화면 아래 구역(주차별 시작·종료일은 같음) | 작음 | - |
| lect/pra/exam/hwCsv.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_bank_mng.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_del.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_edit.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_edit_run.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_ex_ok.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_excel.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_file_del.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_in.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_in_run.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_stat.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/exam/hw_use.asp | - | 없음 | 실습과목 「과제」 탭 — 과목 과제 은행(회차·주제·승인·사용·일괄등록) 없음 | 큼 | 과목 과제 은행 표 |
| lect/pra/fileDel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 등록·수정·복사·삭제·사용·파일 지우기·성적 저장 | - | - |
| lect/pra/praLectCpy.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 등록·수정·복사·삭제·사용·파일 지우기·성적 저장 | - | - |
| lect/pra/praLectDel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 등록·수정·복사·삭제·사용·파일 지우기·성적 저장 | - | - |
| lect/pra/praLectEdit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/pra/praLectList/[id] | 레이아웃 다름 | 마스터·기본 두 수정 화면 → 한 폼 | 작음 | - |
| lect/pra/praLectEditDe.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/pra/praLectList/[id] | 레이아웃 다름 | 「기본」 수정 → 한 폼에 합침 | 작음 | - |
| lect/pra/praLectEditRun.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 등록·수정·복사·삭제·사용·파일 지우기·성적 저장 | - | - |
| lect/pra/praLectIn.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/pra/praLectList/new (CourseForm.tsx) | 같음 | 칸 같음(실습 구분·시·도·군·구 포함) | - | - |
| lect/pra/praLectInRun.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 등록·수정·복사·삭제·사용·파일 지우기·성적 저장 | - | - |
| lect/pra/praLectList.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/pra/praLectList/page.tsx (CourseList.tsx) | 레이아웃 다름 | 칸 「실습 시·도 / 군·구」 따로 → 「실습 구분 · 실습 지역」, 카테고리·차수 칸과 카테고리·실습 구분 검색 추가 | 작음 | - |
| lect/pra/praLectSc.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/pra/praLectList/[id] 성적 기준 | 기능 다름 | 출석·오프라인 출석·과제·현장방문·실습일지·실습평가 비율 + 수료 기준 같음, 「평가 구성 · 과제 회차 주차」는 차수 평가(날짜)로(정할것 285) | 작음(결정됨) | - |
| lect/pra/praLectScEdit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/pra/praLectList/[id] 성적 기준 | 기능 다름 | 위와 같음 | 작음(결정됨) | - |
| lect/pra/praLectScEditRun.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 등록·수정·복사·삭제·사용·파일 지우기·성적 저장 | - | - |
| lect/pra/praLectUse.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/courseActions.ts | 같음 | 실행 — 등록·수정·복사·삭제·사용·파일 지우기·성적 저장 | - | - |
| lect/pra/praLectView.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/pra/praLectList/[id]/view | 레이아웃 다름 | 탭 마스터·기본·성적·과제 → 한 화면(과제 탭 없음) | 중간 | - |
| lect/pra/praLectViewDe.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/pra/praLectList/[id]/view | 레이아웃 다름 | 「기본」 탭 → 한 화면 | 작음 | - |
| lect/pra/praViewTab.asp | (없음) | 레이아웃 다름 | 실습과목 4탭 머리(포함 파일) | 작음 | - |
| lect/quiz_ex_ok.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/quiz_excel.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/quiz_filedel_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/survDeDel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/surveyActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/survDeEdit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/survList/[id] | 레이아웃 다름 | 설문 정보 수정(650×400) · 항목 수정(800×500)이 팝업 → 화면 안에서 고침 | 작음 | - |
| lect/survDeEditRun.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/surveyActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/survDeInRun.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/surveyActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/survDel.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/surveyActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/survEdit.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/survList/[id] | 레이아웃 다름 | 설문 정보 수정(650×400) · 항목 수정(800×500)이 팝업 → 화면 안에서 고침 | 작음 | - |
| lect/survEditRun.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/surveyActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/survIn.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/survList/new (팝업) | 같음 | 등록 팝업 | - | - |
| lect/survInRun.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/surveyActions.ts | 같음 | 실행 — 있음 | - | - |
| lect/survList.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/survList/page.tsx | 레이아웃 다름 | 「사용 여부」 검색·칸·사용/미사용 버튼, 「문항·응답·적용 과목」 칸 추가 | 작음 | - |
| lect/survView.asp | ~/Documents/newhancyber-lms/src/app/(admin)/lect/survList/[id] + [id]/result | 레이아웃 다름 | 항목 등록 · 결과(학기·과목 거르기)를 한 화면 → 수정 화면과 결과 화면 둘로. 항목은 보기 5개 고정 → 하나/여럿/글(신규가 넓음) | 작음 | - |
| lect/test_ex_ok.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/test_excel.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| lect/test_filedel_run.asp | - | 안 쓰는 화면 | 옛 과목 평가 화면(lect_hw/quiz/test) — 어떤 화면에서도 링크 없음(서로만 부름). hw_ex_ok·quiz_ex_ok 는 같은 이름이 하위 폴더에도 있어 확인 필요 | - | - |
| zoomLect/ajax_zoom_attend_list.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/ajax_zoom_lect_list.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/attend_edit_run.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/attend_mng_ex_down.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/attend_reapply.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_api_view.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_apply_ex_down.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_attend_de.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_attend_mng.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_apply_del_run.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_apply_mng.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_del_run.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_edit.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_edit_run.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_file_del_run.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_in.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_in_run.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_mng.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_study_log_mng.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_use_run.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_lect_view.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_study_ex_down.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
| zoomLect/zoom_study_log_stat_run.asp | - | 안 쓰는 화면 | 화상 강의(Zoom) — 옛 관리자 메뉴에 없고 다른 화면이 부르지 않음(옛사이트_맞추기.md 117 에 이미 적힘) | - | - |
