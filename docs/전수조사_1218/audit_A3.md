# 옛 관리자 7폴더 ↔ 새 관리자 전수조사 (A3: study · exam · praStd · stdBbs · admWork · board · portal)

옛: `~/Documents/GitHub/hancyber/LMS/newHpsEdu/mng/…` (.asp 269개) · 새: `~/Documents/newhancyber-lms/src`. 색 · 글꼴 · 여백, 일부러 바꾼 것(숨김 삭제 · 기록 · 추출 승인 · 화면 안 안내 · 담당자 · 영업 표기)은 차이로 세지 않음.

합계: 같음 110 · 기능 다름 10 · 레이아웃 다름 34 · 없음 6 · 안 쓰는 화면 109 (모두 269)

| 옛 화면 경로 | 새 화면 경로 | 판정 | 무엇이 다른지 | 크기 | DB 칸 필요? |
|---|---|---|---|---|---|
| mng/study/stdList.asp | /study/stdList | 같음 | 검색·칸·버튼(미수료·수강 중·수료)·이름→회원 상세·진도율→진도 창·점수→채점 창 같음. 담당자 칸·검색은 영업 표기 빼기(일부러) |  |  |
| mng/study/midList.asp | /study/midList | 기능 다름 | ① 응시 안 한 학습자도 「미응시」 줄로 나옴(옛: 응시 기록 있는 사람만) ② 이름→채점 창(옛: 회원 상세), 점수 대신 「채점」 칸 ③ 「추가 시험」이 팝업(640×400) 대신 같은 창 표(?view=retest) ④ 검색에 응시 여부·채점 여부 칸이 더 있음 | 작음 | — |
| mng/study/finalLIst.asp | /study/finalList | 기능 다름 | 중간고사 관리와 같은 차이 ①~④ | 작음 | — |
| mng/study/quizList.asp | /study/quizList | 레이아웃 다름 | 응시 안 한 학습자 줄이 더 나옴, 이름→채점 창(옛: 회원 상세), 「채점」 칸 추가 | 작음 | — |
| mng/study/hwList.asp | /study/hwList | 기능 다름 | 목록 「삭제」(제출 지우고 다시 내게) 없음 + 이름→채점 창, 미제출 줄도 나옴, 상태·채점 칸 추가 | 중간 | — |
| mng/study/disList.asp | /study/disList | 기능 다름 | 목록 「삭제」(토론 글·댓글 지우고 다시 쓰게) 없음 + 이름→채점 창, 미제출 줄 | 중간 | — |
| mng/study/schDisList.asp | /study/schDisList | 기능 다름 | 목록 「삭제」 없음 + 이름→채점 창, 미제출 줄 | 중간 | — |
| mng/study/attendList.asp | /study/attendList | 레이아웃 다름 | 이름→진도·출석 창(옛: 회원 상세), 진도율·출석 차시 칸이 링크 아님(옛: 진도율→진도 창, 출석 차시→출석 창). 출석 점수·1~15주 칸은 12/10 사용자 요청으로 더함 | 작음 | — |
| mng/study/appealList.asp | /study/appealList | 레이아웃 다름 | 이름→이의신청 상세(옛: 회원 상세, 문제를 누르면 상세), 끝에 「처리」 칸 추가 | 작음 | — |
| mng/study/appealEtcList.asp | /study/appealEtcList | 레이아웃 다름 | 이의신청 관리와 같은 차이 | 작음 | — |
| mng/study/stdCertList.asp | /study/stdCertList | 레이아웃 다름 | 이름·진도율이 링크 아님(옛: 회원 상세·진도 창), 성적·저장된 총점·상태 칸 추가, 정렬 첫 기준이 학기(옛: 과목명) | 작음 | — |
| mng/study/popAttendDe.asp | /study/attendList/{수강} | 같음 | 진도·출석 현황 창 + 공결 처리(12/10) |  |  |
| mng/study/popAppealDe.asp | /study/appealList/{번호} | 같음 | 이의신청 상세(문제·정답·학습자 답·내용·상태·의견) |  |  |
| mng/study/popAppealSAns.asp | /study/appealList/{번호}?view=same | 같음 | 같은 답 일괄 정답 처리 |  |  |
| mng/study/popAddExam.asp | /study/midList?view=retest | 레이아웃 다름 | 옛: 작은 팝업에서 회원(승인된 예외) → 연도·학기·기수 → 과목 체크 → 「추가 시험 승인」. 새: 같은 창에 부여할 수 있는 신청 표 + 부여한 표 | 중간 | — |
| mng/study/addExamOk.asp | (실행) 추가 시험 부여(RetestPage) | 같음 |  |  |  |
| mng/study/ajaxExcCls.asp | (실행) 추가 시험 부여 화면이 신청 목록을 바로 보여 줌 | 같음 |  |  |  |
| mng/study/ajaxLectClsNum.asp | (실행) 같은 이유 | 같음 |  |  |  |
| mng/study/appealDel.asp | (실행) 이의신청 삭제 | 같음 |  |  |  |
| mng/study/appealEtcDel.asp | (실행) 기타 이의신청 삭제 | 같음 |  |  |  |
| mng/study/appealEdit.asp | (실행) 이의신청 처리 저장 | 같음 |  |  |  |
| mng/study/appealSAnsOk.asp | (실행) 같은 답 일괄 정답 처리 | 같음 |  |  |  |
| mng/study/attendOk.asp | (실행) 공결 처리 | 같음 |  |  |  |
| mng/study/stdMasStat.asp | (실행) 학습자 상태 바꾸기 | 같음 |  |  |  |
| mng/study/midDel.asp | (실행) 시험 결과 삭제(사유 필수·기록 — 일부러) | 같음 |  |  |  |
| mng/study/finalDel.asp | (실행) 시험 결과 삭제 | 같음 |  |  |  |
| mng/study/quizDel.asp | (실행) 시험 결과 삭제 | 같음 |  |  |  |
| mng/study/hwDel.asp | — | 없음 | 과제 제출 삭제(HW_RS_DE·HW_RS 지움, 점수 0) 기능이 새 사이트에 없음 | 작음~중간 | 제출 지운 기록은 042 submission_deletions 를 같이 쓰면 됨(확인 필요) |
| mng/study/disDel.asp | — | 없음 | 토론 제출 삭제(댓글·글 지움, 점수 0) 기능이 새 사이트에 없음 | 작음~중간 | 제출 지운 기록은 042 submission_deletions 를 같이 쓰면 됨(확인 필요) |
| mng/study/schDisDel.asp | — | 없음 | 학습심화활동 제출 삭제 기능이 새 사이트에 없음 | 작음~중간 | 제출 지운 기록은 042 submission_deletions 를 같이 쓰면 됨(확인 필요) |
| mng/study/stdExDown.asp | 엑셀 받기 신청(개인정보 추출 승인) | 같음 | 바로 받기 → 신청·승인(일부러) |  |  |
| mng/study/midExDown.asp | 엑셀 받기 신청(개인정보 추출 승인) | 같음 | 바로 받기 → 신청·승인(일부러) |  |  |
| mng/study/finalExDown.asp | 엑셀 받기 신청(개인정보 추출 승인) | 같음 | 바로 받기 → 신청·승인(일부러) |  |  |
| mng/study/hwExDown.asp | 엑셀 받기 신청(개인정보 추출 승인) | 같음 | 바로 받기 → 신청·승인(일부러) |  |  |
| mng/study/quizExDown.asp | 엑셀 받기 신청(개인정보 추출 승인) | 같음 | 바로 받기 → 신청·승인(일부러) |  |  |
| mng/study/disExdown.asp | 엑셀 받기 신청(개인정보 추출 승인) | 같음 | 바로 받기 → 신청·승인(일부러) |  |  |
| mng/study/schDisExDown.asp | 엑셀 받기 신청(개인정보 추출 승인) | 같음 | 바로 받기 → 신청·승인(일부러) |  |  |
| mng/study/attendExDown.asp | 엑셀 받기 신청(개인정보 추출 승인) | 같음 | 바로 받기 → 신청·승인(일부러) |  |  |
| mng/study/certExDown.asp | — | 안 쓰는 화면 | 성적 산출 관리에 폼만 있고 버튼 없음(stdCertList.asp:232) |  |  |
| mng/study/noteList.asp | — | 안 쓰는 화면 | 노트(쪽지시험) — 관리자 메뉴에 없음(교강사 머리말 inc/tea_top 에서만) |  |  |
| mng/study/noteDel.asp | — | 안 쓰는 화면 | 노트(쪽지시험) — 관리자 메뉴에 없음(교강사 머리말 inc/tea_top 에서만) |  |  |
| mng/study/noteExDown.asp | — | 안 쓰는 화면 | 노트(쪽지시험) — 관리자 메뉴에 없음(교강사 머리말 inc/tea_top 에서만) |  |  |
| mng/study/absentList.asp | — | 안 쓰는 화면 | 결석 목록 · 예외 수정 옛 화면 — 서로만 부름(회원 관리 예외처리는 management/excEdit 사용) |  |  |
| mng/study/excEdit.asp | — | 안 쓰는 화면 | 결석 목록 · 예외 수정 옛 화면 — 서로만 부름(회원 관리 예외처리는 management/excEdit 사용) |  |  |
| mng/study/popMidRs.asp | — | 안 쓰는 화면 | 실제로는 inc/scoreSub/popMidRs · popProgRs 를 씀 |  |  |
| mng/study/popProg.asp | — | 안 쓰는 화면 | 실제로는 inc/scoreSub/popMidRs · popProgRs 를 씀 |  |  |
| mng/study/popAttendtest.asp | — | 안 쓰는 화면 | 시험용 · 아무도 안 부름 |  |  |
| mng/study/attendPopup.asp | — | 안 쓰는 화면 | 시험용 · 아무도 안 부름 |  |  |
| mng/study/study_log_mng.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/study_log_del_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/study_log_ex_down.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/study_log_stat_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/quiz_mng.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/quiz_ex_down.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/quiz_rs_del_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/hw_mng.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/hw_ex_down.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/hw_rs_del_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/test_ex_down.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/test_re_mng.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/test_re_del_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/test_re_ok_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/test_rs_auto_sub_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/test_rs_del_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/study_certi_mng.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/study_certi_ex_down.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/attend_mng.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/discuss_mng.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/study_encour_in.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/study_encour_in_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/pop_prog.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/pop_hw_rs.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/pop_hw_sc_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/pop_quiz_rs.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/pop_quiz_sc_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/pop_test_rs.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/study/pop_test_sc_run.asp | — | 안 쓰는 화면 | 옛 버전(메뉴·다른 화면에서 부르지 않음 — /studyMng/… 옛 주소에서만) |  |  |
| mng/praStd/socialList.asp | /praStd/socialList | 레이아웃 다름 | ① 「일괄 출석」·「실습유형」이 팝업(popPraAttend·popPraType) 대신 목록 위 고르기 칸 ② 서류별 검색이 서류 상태(미제출·제출·수정요청·검수 중·완료) 대신 예/아니오 ③ 시·도·군·구가 고르기 대신 글자 입력 ④ 이름→실습 기록(옛: 회원 상세), 진도율·1차/2차 사전 칸 링크 없음(옛: 진도 창·실습 기록) ⑤ 정렬이 학기·과목·반·이름(옛: 최근 신청 먼저) ⑥ 학기 안 골라도 목록이 나옴(옛: 학기 필수, 회원 검색 때만 학기 없이) ⑦ 「전국반 현황」 탭은 12/9 회의로 더함 | 중간 | — |
| mng/praStd/allStdList.asp | /praStd/allStdList | 레이아웃 다름 | 사회복지 관리와 같은 차이 ①~⑥(실습유형 빼고) | 중간 | — |
| mng/praStd/allStdHwList.asp | /praStd/allStdHwList | 기능 다름 | 과제 관리처럼 목록 「삭제」 없음, 이름→채점 창, 미제출 줄 | 작음 | — |
| mng/praStd/socialAttendList.asp | /praStd/socialAttendList | 기능 다름 | 이름·진도율·출석 차시 모두 링크 없음 → 실습 반의 진도 창·출석 창(주차별 출석 + 공결 처리, popSocialAttend)이 없음. 새 코드 주석은 「실습 반은 콘텐츠 차시가 없다」지만 옛 화면은 「0 / 24」처럼 차시를 셈 | 중간 | — |
| mng/praStd/allStdAttendList.asp | /praStd/allStdAttendList | 기능 다름 | 사회복지 출석 관리와 같은 차이(popAllStdAttend 없음) | 중간 | — |
| mng/praStd/praCertList.asp | /praStd/praCertList | 레이아웃 다름 | 이름·진도율 링크 없음(옛: 회원 상세·진도 창), 실습·실습일지·총점·저장된 총점 칸 추가, 담당자 뺌(일부러) | 작음 | — |
| mng/praStd/popSocialAttend.asp | — | 없음 | 실습(사회복지) 주차별 출석 창 + 공결 처리(attendOk) | 중간 | — |
| mng/praStd/popAllStdAttend.asp | — | 없음 | 실습(평생교육) 주차별 출석 창 + 공결 처리 | 중간 | — |
| mng/praStd/hwDel.asp | — | 없음 | 평생교육 과제 제출 삭제 | 작음 | — |
| mng/praStd/socialExDown.asp | 엑셀 받기 신청 | 같음 | 신청·승인(일부러) |  |  |
| mng/praStd/allStdExDown.asp | 엑셀 받기 신청 | 같음 | 신청·승인(일부러) |  |  |
| mng/praStd/socialAttendExDown.asp | 엑셀 받기 신청 | 같음 | 신청·승인(일부러) |  |  |
| mng/praStd/allStdAttendExDown.asp | 엑셀 받기 신청 | 같음 | 신청·승인(일부러) |  |  |
| mng/praStd/hwExDown.asp | 엑셀 받기 신청 | 같음 | 신청·승인(일부러) |  |  |
| mng/praStd/pra/popPraMain.asp | /praStd/{목록}/{수강} | 레이아웃 다름 | 옛: 1280×800 창 맨 위 탭 6개(기본정보·성적증명서·개인정보활용동의서·실습생 프로파일·실습일정표·실습기관현황서), 기본정보 탭에 아이디·이름·연락처·구분·담당자·실습 예정 지역 + 서류 표. 새: 실습 기록 폼 + 서류 표 + 평가 표(한 화면) | 작음 | — |
| mng/praStd/pra/praTab.asp | /praStd/…/doc/{서류} 탭 줄 | 레이아웃 다름 | 서류 창 탭 줄에 「기본정보」 탭이 없음(빵부스러기 「실습 기록」 링크로 돌아감) | 작음 | — |
| mng/praStd/pra/popPraComp.asp | /praStd/{목록}/{수강}/doc/transcript | 같음 | 성적증명서·이수 과목 체크(12/16) |  |  |
| mng/praStd/pra/popPraPerInfo.asp | /praStd/{목록}/{수강}/doc/privacy | 같음 | 개인정보활용동의서 |  |  |
| mng/praStd/pra/popPraProfile.asp | /praStd/{목록}/{수강}/doc/profile | 같음 | 실습생 프로파일 |  |  |
| mng/praStd/pra/popPraChart.asp | /praStd/{목록}/{수강}/doc/schedule | 같음 | 실습일정표 |  |  |
| mng/praStd/pra/popPraPlace.asp | /praStd/{목록}/{수강}/doc/agency | 같음 | 실습기관현황서(파일 셋) |  |  |
| mng/praStd/pra/popPraReport.asp | /praStd/{목록}/{수강}/doc/journal | 같음 | 실습일지(점수·피드백) |  |  |
| mng/praStd/pra/popPraVt.asp | /praStd/{목록}/{수강}/eval/site | 같음 | 현장방문평가 |  |  |
| mng/praStd/pra/popPraEv.asp | /praStd/{목록}/{수강}/eval/eval | 같음 | 실습평가 |  |  |
| mng/praStd/pra/popPraAttend.asp | socialList 목록 위 「일괄 출석」 | 레이아웃 다름 | 팝업 → 목록 위 고르기 칸(항목·출석 여부·날짜) | 작음 | — |
| mng/praStd/pra/popPraType.asp | socialList 목록 위 「실습유형」 | 레이아웃 다름 | 팝업 → 목록 위 고르기 칸 | 작음 | — |
| mng/praStd/pra/popPraPrev.asp | — | 안 쓰는 화면 | 아무도 부르지 않음 |  |  |
| mng/praStd/pra/popPrauseper.asp | — | 안 쓰는 화면 | 아무도 부르지 않음 |  |  |
| mng/praStd/pra/praAttendRun.asp | (실행) 일괄 출석 저장 | 같음 |  |  |  |
| mng/praStd/pra/praTypeRun.asp | (실행) 실습유형 저장 | 같음 |  |  |  |
| mng/praStd/pra/praChartIn.asp | (실행) 서류 상태 저장 | 같음 |  |  |  |
| mng/praStd/pra/praCompRun.asp | (실행) 이수 과목 저장 | 같음 |  |  |  |
| mng/praStd/pra/praPerIn.asp | (실행) 서류 상태 저장 | 같음 |  |  |  |
| mng/praStd/pra/praPlaceIn.asp | (실행) 서류 상태 저장 | 같음 |  |  |  |
| mng/praStd/pra/praProfileIn.asp | (실행) 서류 상태 저장 | 같음 |  |  |  |
| mng/praStd/pra/praReportIn.asp | (실행) 실습일지 저장 | 같음 |  |  |  |
| mng/praStd/pra/praVtSc.asp | (실행) 현장방문평가 채점 | 같음 |  |  |  |
| mng/praStd/pra/praEvSc.asp | (실행) 실습평가 채점 | 같음 |  |  |  |
| mng/praStd/pra/praCommIn.asp | (실행) 댓글 달기 | 같음 |  |  |  |
| mng/praStd/pra/praCommEdit.asp | (실행) 댓글 고치기 | 같음 |  |  |  |
| mng/praStd/pra/praCommDel.asp | (실행) 댓글 지우기(숨김 — 일부러) | 같음 |  |  |  |
| mng/praStd/pra/fileDel.asp | (실행) 파일 지우기(숨김) | 같음 |  |  |  |
| mng/stdBbs/study_board_mng.asp | /stdBbs/study_board_mng/{5·6·7·12} | 레이아웃 다름 | ① 검색 칸 순서: 과목이 맨 뒤(옛: 학기 바로 다음) ② 학습 자료실(7)에도 「대상」 칸·검색이 있음(옛: 학습 공지사항만) ③ 학기 「학기 전체」(051)는 일부러 | 작음 | — |
| mng/stdBbs/study_board_view.asp | /stdBbs/study_board_mng/{게시판}/{글} | 레이아웃 다름 | 상세 아래 「삭제」 버튼 없음(목록 체크로 지움), 「답변」 버튼 대신 같은 화면 아래 답변 폼 | 작음 | — |
| mng/stdBbs/study_board_rview.asp | /stdBbs/study_board_mng/{게시판}/{글} | 레이아웃 다름 | 질문 + 답변을 한 화면에(같은 차이) | 작음 | — |
| mng/stdBbs/study_board_reply_in.asp | 글 상세 안 답변 폼 | 레이아웃 다름 | 따로 「답변 등록」 화면 → 상세 아래 폼(제목·내용·첨부) | 작음 | — |
| mng/stdBbs/study_board_in.asp | /stdBbs/study_board_mng/{게시판}/new | 같음 | 과목(학기)·등록자·대상·제목·공지·내용·첨부 |  |  |
| mng/stdBbs/study_board_edit.asp | /stdBbs/study_board_mng/{게시판}/{글}/edit | 같음 |  |  |  |
| mng/stdBbs/ajaxSchCls.asp | (실행) 학기 → 과목 고르기 | 같음 |  |  |  |
| mng/stdBbs/study_board_del_run.asp | (실행) 지우기(숨김) | 같음 |  |  |  |
| mng/stdBbs/study_board_edit_run.asp | (실행) 고치기 저장 | 같음 |  |  |  |
| mng/stdBbs/study_board_file_del.asp | (실행) 첨부 빼기 | 같음 |  |  |  |
| mng/stdBbs/study_board_in_run.asp | (실행) 등록 저장 | 같음 |  |  |  |
| mng/stdBbs/study_board_reply_in_run.asp | (실행) 답변 저장 | 같음 |  |  |  |
| mng/admWork/prevReportList.asp | /admWork/prevReportList | 레이아웃 다름 | 검색에 「분반」 고르기가 없음(옛: 학기·과목·분반), 목록 칸·정렬·파일 3종은 같음 | 작음 | — |
| mng/admWork/confGrList.asp | /admWork/confGrList | 레이아웃 다름 | 검색에 「분반」 없음, 버튼이 「1. 가채점」·「2. 확정」 구역과 내려받기 구역으로 나뉨(옛: 한 줄에 통합·과목·과목별 다운·가채점·확정) | 작음 | — |
| mng/admWork/praConfList.asp | /admWork/praConfList | 레이아웃 다름 | 성적 보고와 같은 차이 | 작음 | — |
| mng/admWork/popConfComp.asp | 확정 확인 상자(화면 안) | 레이아웃 다름 | 확정 구분(상대/절대) 고르는 팝업 600×300 → 화면 안 확인 상자 | 작음 | — |
| mng/admWork/ajaxClsDiv.asp | — | 레이아웃 다름 | 분반 고르기 — 새 화면엔 분반 검색이 없음(위 줄) | 작음 | — |
| mng/admWork/ajaxLectCls.asp | (실행) 학기 → 과목 고르기 | 같음 |  |  |  |
| mng/admWork/confAllCsv.asp | (실행) 통합 CSV | 같음 |  |  |  |
| mng/admWork/confClsCsv.asp | (실행) 과목 CSV | 같음 |  |  |  |
| mng/admWork/confZip.asp | (실행) 과목별 ZIP | 같음 |  |  |  |
| mng/admWork/confDownZip.asp | (실행) ZIP 내려받기 | 같음 |  |  |  |
| mng/admWork/confGrComp.asp | (실행) 확정 실행 | 같음 |  |  |  |
| mng/admWork/confVirtuGr.asp | (실행) 가채점 실행 | 같음 |  |  |  |
| mng/admWork/confPraVirtuGr.asp | (실행) 실습 가채점 실행 | 같음 |  |  |  |
| mng/admWork/praConfAllCsv.asp | (실행) 실습 통합 CSV | 같음 |  |  |  |
| mng/admWork/praConfClsCsv.asp | (실행) 실습 과목 CSV | 같음 |  |  |  |
| mng/admWork/praConfZip.asp | (실행) 실습 과목별 ZIP | 같음 |  |  |  |
| mng/admWork/praConfDownZip.asp | (실행) ZIP 내려받기 | 같음 |  |  |  |
| mng/admWork/prevReportAllCsv.asp | (실행) 사전 보고 통합 | 같음 |  |  |  |
| mng/admWork/prevReportClsCsv.asp | (실행) 사전 보고 과목 | 같음 |  |  |  |
| mng/admWork/prevZip.asp | (실행) 사전 보고 과목별 | 같음 |  |  |  |
| mng/admWork/prevDownZip.asp | (실행) ZIP 내려받기 | 같음 |  |  |  |
| mng/admWork/scFunc.asp | (실행) 점수 계산 함수(gradeReport.ts) | 같음 |  |  |  |
| mng/admWork/ajaxLectClsNum.asp | — | 안 쓰는 화면 | 아무도 안 부름(같은 이름 파일은 study 폴더 것) |  |  |
| mng/admWork/confGrList_.asp | — | 안 쓰는 화면 | 옛 성적 보고 사본 |  |  |
| mng/admWork/popVirtuGr.asp | — | 안 쓰는 화면 | confGrList_ 에서만 부름 |  |  |
| mng/admWork/confReport.asp | — | 안 쓰는 화면 | 아무도 안 부름 |  |  |
| mng/admWork/confGrExcel.asp | — | 안 쓰는 화면 | 아무도 안 부름 |  |  |
| mng/admWork/degree_apply_mng.asp | — | 안 쓰는 화면 | 학위 신청(미완성, 메뉴 없음) |  |  |
| mng/admWork/grade_agree_mng.asp | — | 안 쓰는 화면 | 학점 인정 동의(미완성, 메뉴 없음) |  |  |
| mng/board/board_mng.asp | /board/board_mng/{1·3·4·8·13·14·15} | 레이아웃 다름 | ① 목록에 체크 칸 + 「삭제」 버튼이 더 있음(옛: 등록만, 지우기는 상세에서) ② 1:1 문의에 「첨부파일」 칸이 없고(052 로 학습자 첨부 생김) 「답변」 칸이 더 있음 ③ 장학후기 칸 순서 썸네일→제목(옛: 제목→썸네일) ④ 공지사항 「구분」 칸·수강 후기 「평점」 칸 추가(일부러). 14번 이름 「실습 공지사항」은 사용자 결정 | 작음 | — |
| mng/board/board_faq_mng.asp | /board/board_faq_mng/2 | 레이아웃 다름 | 줄마다 「삭제」·「수정」 버튼 → 체크 + 위 「삭제」, 「수정」은 펼친 답 안. 「분류」 칸·검색 추가(일부러) | 작음 | — |
| mng/board/board_view.asp | /board/board_mng/{게시판}/{글} | 레이아웃 다름 | 상세에 「삭제」 버튼 없음(목록에서), 「답변」 버튼 대신 아래 답변 폼 | 작음 | — |
| mng/board/board_rview.asp | /board/board_mng/{게시판}/{글} | 레이아웃 다름 | 질문·답변 한 화면(같은 차이) | 작음 | — |
| mng/board/board_reply_in.asp | 글 상세 안 답변 폼 | 레이아웃 다름 | 따로 「답변 등록」 화면 → 상세 아래 폼 | 작음 | — |
| mng/board/board_in.asp | /board/board_mng/{게시판}/new | 같음 | 등록자·과목·구분·제목·공지·썸네일·내용·평점·첨부(「메인」은 옛것도 주석) |  |  |
| mng/board/board_edit.asp | /board/board_mng/{게시판}/{글}/edit | 같음 |  |  |  |
| mng/board/board_del_run.asp | (실행) 지우기(숨김) | 같음 |  |  |  |
| mng/board/board_edit_run.asp | (실행) 고치기 저장 | 같음 |  |  |  |
| mng/board/board_file_del.asp | (실행) 첨부 빼기 | 같음 |  |  |  |
| mng/board/board_in_run.asp | (실행) 등록 저장 | 같음 |  |  |  |
| mng/board/board_reply_in_run.asp | (실행) 답변 저장 | 같음 |  |  |  |
| mng/board/thum_file_del.asp | (실행) 썸네일 빼기 | 같음 |  |  |  |
| mng/board/bbs_comm.asp | — | 안 쓰는 화면 | 게시글 댓글 — 서로만 부르고 어느 화면도 안 부름 |  |  |
| mng/board/bbs_comm_del.asp | — | 안 쓰는 화면 | 게시글 댓글 — 서로만 부르고 어느 화면도 안 부름 |  |  |
| mng/board/bbs_comm_in.asp | — | 안 쓰는 화면 | 게시글 댓글 — 서로만 부르고 어느 화면도 안 부름 |  |  |
| mng/board/bbs_comm_in_run.asp | — | 안 쓰는 화면 | 게시글 댓글 — 서로만 부르고 어느 화면도 안 부름 |  |  |
| mng/board/board_reply_view.asp | — | 안 쓰는 화면 | 아무도 안 부름 |  |  |
| mng/portal/banner_mng.asp | /portal/banner_mng | 레이아웃 다름 | 「순서」 칸이 더 있고 정렬이 순서순(옛: 최근 등록 먼저) | 작음 | — |
| mng/portal/banner_in.asp | /portal/banner_mng/new | 기능 다름 | 「순서」 칸 추가, 모바일 이미지가 필수 아님(옛: PC·모바일 둘 다 필수 — 새: 없으면 PC 그림) | 작음 | — |
| mng/portal/banner_edit.asp | /portal/banner_mng/{번호} | 기능 다름 | 등록과 같은 차이 | 작음 | — |
| mng/portal/relate_site_mng.asp | /portal/relate_site_mng | 레이아웃 다름 | 「순서」 칸 추가, 정렬 순서순(옛: 최근 등록 먼저) | 작음 | — |
| mng/portal/relate_site_in.asp | /portal/relate_site_mng/new | 레이아웃 다름 | 「순서」 칸 추가 | 작음 | — |
| mng/portal/relate_site_edit.asp | /portal/relate_site_mng/{번호} | 레이아웃 다름 | 「순서」 칸 추가 | 작음 | — |
| mng/portal/popup_mng.asp | /portal/popup_mng | 같음 |  |  |  |
| mng/portal/popup_in.asp | /portal/popup_mng/new | 레이아웃 다름 | 「순서」 칸 추가 | 작음 | — |
| mng/portal/popup_edit.asp | /portal/popup_mng/{번호} | 레이아웃 다름 | 「순서」 칸 추가, 이미지 「삭제」 버튼 대신 바꿔 올리기 | 작음 | — |
| mng/portal/terms_mng.asp | /portal/terms_mng | 같음 |  |  |  |
| mng/portal/terms_in.asp | /portal/terms_mng/new | 같음 |  |  |  |
| mng/portal/terms_edit.asp | /portal/terms_mng/{번호} | 같음 |  |  |  |
| mng/portal/cs_mng.asp | /portal/cs_mng | 같음 | 칸 같음 + 학습지원 점심 시간(060, 옛것에도 있음) |  |  |
| mng/portal/top_mn_mng.asp | /portal/top_mn_mng | 레이아웃 다름 | 왼쪽 나무 + 오른쪽 폼은 같음, 「순서」·「배지」 칸이 더 있음 | 작음 | — |
| mng/portal/banner_del_run.asp | (실행) 배너 삭제 | 같음 |  |  |  |
| mng/portal/banner_edit_run.asp | (실행) 배너 수정 | 같음 |  |  |  |
| mng/portal/banner_filedel_run.asp | (실행) 모바일 이미지 지우기 | 같음 |  |  |  |
| mng/portal/banner_in_run.asp | (실행) 배너 등록 | 같음 |  |  |  |
| mng/portal/banner_use_run.asp | (실행) 사용/미사용 | 같음 |  |  |  |
| mng/portal/cs_in_run.asp | (실행) 기본정보 저장 | 같음 |  |  |  |
| mng/portal/popup_del_run.asp | (실행) 팝업 삭제 | 같음 |  |  |  |
| mng/portal/popup_edit_run.asp | (실행) 팝업 수정 | 같음 |  |  |  |
| mng/portal/popup_filedel_run.asp | (실행) 팝업 이미지 지우기 | 같음 |  |  |  |
| mng/portal/popup_in_run.asp | (실행) 팝업 등록 | 같음 |  |  |  |
| mng/portal/popup_use_run.asp | (실행) 사용/미사용 | 같음 |  |  |  |
| mng/portal/relate_site_del.asp | (실행) 관련 사이트 삭제 | 같음 |  |  |  |
| mng/portal/relate_site_edit_run.asp | (실행) 수정 | 같음 |  |  |  |
| mng/portal/relate_site_in_run.asp | (실행) 등록 | 같음 |  |  |  |
| mng/portal/relate_site_use.asp | (실행) 사용/미사용 | 같음 |  |  |  |
| mng/portal/terms_del.asp | (실행) 약관 삭제 | 같음 |  |  |  |
| mng/portal/terms_edit_run.asp | (실행) 수정 | 같음 |  |  |  |
| mng/portal/terms_in_run.asp | (실행) 등록 | 같음 |  |  |  |
| mng/portal/terms_use.asp | (실행) 사용/미사용 | 같음 |  |  |  |
| mng/portal/top_mn_edit_run.asp | (실행) 메뉴 이름 저장 | 같음 |  |  |  |
| mng/portal/top_mn_use_run.asp | (실행) 메뉴 사용/미사용 | 같음 |  |  |  |
| mng/exam/ajax_lect_sch_order.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_bank_mng.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_edit.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_edit_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_ex_ok.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_excel.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_file_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_in.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_in_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_stat.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/dis_use.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_bank_mng.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_edit.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_edit_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_ex_ok.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_excel.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_file_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_in.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_in_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_stat.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/exam_use.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_bank_mng.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_edit.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_edit_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_ex_ok.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_excel.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_file_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_in.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_in_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_stat.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/hw_use.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_bank_mng.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_edit.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_edit_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_ex_ok.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_excel.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_file_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_in.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_in_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_stat.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/note_use.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_bank_mng.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_edit.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_edit_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_ex_ok.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_excel.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_file_del.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_in.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_in_run.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_stat.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |
| mng/exam/quiz_use.asp | — | 안 쓰는 화면 | 옛 문제 은행 사본 — 메뉴·과목 관리에서 부르는 것은 mng/lect/exam/… (이 폴더는 안 불림) |  |  |

## 덧붙임

- 옛 폴더의 .html 31개(study 10 · stdBbs 7 · board 11 · portal 13 — 예: hw_mng.html, board_qna_mng.html, faq_input.html)는 디자인 시안이라 세지 않음(안 쓰는 화면).
- 옛 목록이 부르던 `inc/scoreSub` 팝업(popMidRs · popFinalRs · pophwRs · popQuizRs · popDisRs · popSchDisRs · popProgRs)은 새 채점 창 `/study/{목록}/{제출}` · 진도 창 `/study/stdList/{수강}` 으로 있음 — 12/9~12/15 에 옛것대로 맞춘 것이라 이번엔 칸 단위로 다시 보지 않음.
- 확인 필요(범위 밖): 실제 문제 은행 `mng/lect/exam/`(과목 관리 탭 3~8)에는 중간·기말·퀴즈 말고도 과제 은행(hw_bank_mng) · 토론 은행(dis_bank_mng) · 학습심화활동 은행(schDisBank) · 노트 은행(note_bank_mng) 탭이 있음. 새 문제 은행(`/lect/lect_mng/{과목}/bank`)은 중간·기말·퀴즈 탭만(`src/lib/evaluation.ts:412`). LCMS · 과목 관리 조사 때 같이 볼 것.
- 옛 목록의 「쪽지」(noReadyFunc) · 「주관식 일괄채점」(onclick="#")은 옛 사이트에서도 동작하지 않던 버튼이라 차이로 세지 않음.
- 기본 줄 수(20)는 옛 `inc/function.asp:27 all_page_size = 20` 과 같음.
