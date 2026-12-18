# 전수조사 B2 — 교강사 사이트 (옛 솔비스 teacher/ ↔ 새 newhancyber-tor)

- 옛: `~/Documents/GitHub/hancyber/LMS/newHpsEdu/teacher/` (study 74 · praStd 42 · stdBbs 12 · board 11 · additional 10 · mypage 3 · login 7 = .asp 159개)
- 새: `~/Documents/newhancyber-tor/src` (12/17 운영 배포본 작업 트리)
- 「알려짐」 = 정할것.md · 옛사이트_맞추기.md 에 이미 있는 것(다시 보고 안 함). 색 · 글꼴 · 여백은 안 봄.
- 「안 쓰는 화면」 판정 근거: 메뉴(TEA_MENU — 캡처 pages.tsv 27개)에서 닿지 않고, 다른 화면이 부르지 않거나 부르는 함수에 버튼이 없음(주석 처리된 체크 칸 · 버튼 없는 goDel/goAddExam/statUp 등), 또는 옛 세대(studyMng · snake_case) 화면만 서로 부름.
- .html 파일(study 10 · stdBbs 7 · board 14 · additional 6 · mypage 1 · login 4)은 디자인 시안이라 모두 안 쓰는 화면(표에서 뺌).

## study (74)

| 옛 화면 | 새 화면 | 판정 | 무엇이 다른지 | 크기 | DB 칸? |
|---|---|---|---|---|---|
| study/stdList.asp | /study/stdList | 레이아웃 다름 | 검색에 「교강사」 없음, 「과목 / 교강사」 칸의 교강사(없으면 「분반 미배정」)가 없음 · 대신 학기, 「차시」 칸이 총 차시 → 「출석/전체」. (담당자는 12/9 회의로 뺌 — 알려짐) | 작음 | 아니요 |
| study/midList.asp | /study/midList | 레이아웃 다름 | 「교강사」 검색 · 칸 없음, 옛것에 없던 응시 여부 · 채점 여부 검색과 「채점」 버튼 칸이 더 있음 | 작음 | 아니요 |
| study/finalLIst.asp | /study/finalList | 레이아웃 다름 | midList 와 같음 | 작음 | 아니요 |
| study/hwList.asp | /study/hwList | 레이아웃 다름 | 「교강사」 검색 · 칸 없음, 옛것에 없던 「상태」 검색 · 상태 칸 · 채점 칸이 더 있음 | 작음 | 아니요 |
| study/quizList.asp | /study/quizList | 레이아웃 다름 | 「교강사」 검색 · 칸 없음, 응시 여부 · 채점 여부 검색 더함 | 작음 | 아니요 |
| study/disList.asp | /study/disList | 레이아웃 다름 | hwList 와 같음(모사율 빼고) | 작음 | 아니요 |
| study/schDisList.asp | /study/schDisList | 레이아웃 다름 | disList 와 같음 | 작음 | 아니요 |
| study/attendList.asp | /study/attendList | 레이아웃 다름 | 「출석 점수」 칸 · 1~15주 칸 더함(12/10 사용자 요청). 옛것은 진도율 → 진도 창, 출석 차시 → 출석 창 두 링크 · 새것은 이름 하나 → 둘을 합친 창 | 작음 | 아니요 |
| study/appealList.asp | /study/appealList | 레이아웃 다름 | 「교강사」 칸 없음, 상세는 옛 「문제」 글자 링크 → 이름 · 「처리」 버튼, 「정답 처리」 칸의 「수정」 → 「처리」 칸의 「같은 답」 | 작음 | 아니요 |
| study/appealEtcList.asp | /study/appealEtcList | 레이아웃 다름 | 「교강사」 칸 없음, 상세 링크 위치(옛: 구분 글자) · 「처리」 칸 더함 | 작음 | 아니요 |
| study/stdCertList.asp | /study/stdCertList | 기능 다름 | 옛것은 **보기만**(검색 · 초기화 버튼뿐). 새것은 맨 위 「차수별 성적 산출」에서 교강사가 평가 방식을 고르고 총점 · 등급을 **저장**. 진도율 → 진도 창 링크 없음, 교강사 검색 없음 | 중간 | 아니요 |
| study/popAppealDe.asp | /study/appealList/[id] | 같음 | 문제 · 정답 · 학습자 정답 · 내용 · 변경 사유 · 상태 | - | - |
| study/popAppealSAns.asp | /study/appealList/[id]?view=same | 같음 | 같은 답 일괄 정답 처리 | - | - |
| study/appealEdit.asp | (상세 저장) | 같음 | | - | - |
| study/appealEtcDel.asp | appealEtcList 「삭제」 | 같음 | 「신청」만 | - | - |
| study/appealSAnsOk.asp | (같은 답 저장) | 같음 | | - | - |
| study/popAttendDe.asp | /study/attendList/[id] | 같음 | 진도 상세와 한 창. 공결 버튼은 알려짐 | - | - |
| study/attendOk.asp | 없음 | 없음 (알려짐) | 교강사 공결 처리 — 정할것.md 354~367줄 | 중간 | 아니요 |
| study/noteList.asp | 없음 | 없음 (알려짐) | 쪽지시험 — 메뉴엔 없고 알림 종에서만 닿음. 정할것.md 214줄 · 맞추기 ⑬ | - | - |
| study/noteDel.asp | 없음 | 없음 (알려짐) | 쪽지시험 삭제 | - | - |
| study/noteExDown.asp | 없음 | 없음 (알려짐) | 쪽지시험 엑셀 | - | - |
| study/absentList.asp | - | 안 쓰는 화면 | 메뉴 없음, 안 쓰는 excEdit 만 부름(관리자 예외처리 사본) | - | - |
| study/excEdit.asp | - | 안 쓰는 화면 | 안 쓰는 test_re_mng · absentList 만 부름 | - | - |
| study/popAddExam.asp | - | 안 쓰는 화면 | midList · finalLIst 에 goAddExam() 함수만 있고 누르는 버튼 없음 | - | - |
| study/addExamOk.asp | - | 안 쓰는 화면 | 위 창의 실행 파일 | - | - |
| study/ajaxExcCls.asp | - | 안 쓰는 화면 | 위 창 전용 | - | - |
| study/ajaxLectClsNum.asp | - | 안 쓰는 화면 | 위 창 전용 | - | - |
| study/midDel.asp · finalDel.asp · hwDel.asp · quizDel.asp · disDel.asp (5) | - | 안 쓰는 화면 | 목록 체크 칸이 주석, 삭제 버튼 없음(goDel 함수만) | - | - |
| study/midExDown · finalExDown · hwExDown · quizExDown · disExDown · attendExDown · certExDown · stdExDown (8) | - | 안 쓰는 화면 | 엑셀 — 목록에 받기 버튼 없음(일부러 안 만듦과 같음) | - | - |
| study/stdMasStat.asp | - | 안 쓰는 화면 | stdList 의 statUp() 함수만, 버튼 없음 | - | - |
| study/attendPopup.asp · popAttendtest.asp · popProg.asp (3) | - | 안 쓰는 화면 | 아무도 안 부름(popProg 대신 /inc/scoreSub/popProgRs 를 씀) | - | - |
| study/popMidRs.asp | - | 안 쓰는 화면 | 목록은 /inc/scoreSub/popMidRs.asp 를 부름 — 이 사본은 안 씀 | - | - |
| study/attend_mng · discuss_mng · hw_mng · quiz_mng · study_certi_mng · study_log_mng · test_re_mng (7) | - | 안 쓰는 화면 | 옛 세대(studyMng · mng_left_old) 화면 | - | - |
| study/hw_ex_down · quiz_ex_down · test_ex_down · study_certi_ex_down · study_log_ex_down (5) | - | 안 쓰는 화면 | 옛 세대 엑셀 | - | - |
| study/pop_hw_rs · pop_quiz_rs · pop_test_rs · pop_prog (4) | - | 안 쓰는 화면 | 옛 세대 채점 창(stdList 의 goQuizPop 등 함수만, 부르는 곳 없음) | - | - |
| study/pop_hw_sc_run · pop_quiz_sc_run · pop_test_sc_run · hw_rs_del_run · quiz_rs_del_run · test_rs_del_run · test_rs_auto_sub_run · test_re_del_run · test_re_ok_run · study_log_del_run · study_log_stat_run · study_encour_in · study_encour_in_run (13) | - | 안 쓰는 화면 | 옛 세대 실행 파일 · 학습 독려 | - | - |

## inc/scoreSub (교강사 목록이 여는 공용 창 — 159개 수에는 안 넣음)

| 옛 화면 | 새 화면 | 판정 | 무엇이 다른지 | 크기 | DB 칸? |
|---|---|---|---|---|---|
| inc/scoreSub/popMidRs.asp · popFinalRs.asp | /study/midList/[id] · finalList/[id] | 기능 다름 (알려짐) | 채점 한 번만 · 객관식 점수 못 고침 — 정할것.md 138줄 | - | - |
| inc/scoreSub/popQuizRs.asp | /study/quizList/[id] | 기능 다름 | 옛 퀴즈 창은 **보기만**(「채점하기」 버튼 없음 · 창 닫기뿐). 새것은 문항마다 점수 칸 + 「채점 저장」 | 작음 | 아니요 |
| inc/scoreSub/popHwRs · popDisRs · popSchDisRs | 채점 화면 | 같음 | 성적 확정 전까지 다시 채점(옛 gr_comp_cnt 와 같음) | - | - |
| inc/scoreSub/popProgRs.asp | /study/stdList/[id] | 같음 | 쪽마다 학습 시간 · 총 시간 · 진도율 · 접속 IP · 기기, 출석 현황과 한 창 | - | - |
| inc/scoreSub/popNoteRs.asp | 없음 | 없음 (알려짐) | 쪽지시험 | - | - |
| inc/tea_left.asp · tea_top.asp | Sidebar · 머리줄 | 같음 | 메뉴 27개 같은 순서(모사 검사 더함), 이름(아이디) → 내 정보 창, 알림 종, LOGOUT | - | - |

## praStd (42)

| 옛 화면 | 새 화면 | 판정 | 무엇이 다른지 | 크기 | DB 칸? |
|---|---|---|---|---|---|
| praStd/socialList.asp | /praStd/socialList | 레이아웃 다름 | 「일괄 출석」 · 「실습유형」이 작은 창 → 목록 위 고르기 칸. 진도율(→ 진도 창) · 1차/2차 사전 상태(→ 실습 기록 창) 링크 없음. 검색 순서(옛: 1차 → 1차 서류 3개 → 2차 → 2차 서류 2개 → 출석, 새: 1차 · 2차 → 서류 5개 → 출석) | 작음 | 아니요 |
| praStd/allStdList.asp | /praStd/allStdList | 레이아웃 다름 | socialList 와 같음(실습유형 빼고) | 작음 | 아니요 |
| praStd/allStdHwList.asp | /praStd/allStdHwList | 레이아웃 다름 | hwList 와 같음(교강사 칸 · 검색 없음) | 작음 | 아니요 |
| praStd/socialAttendList.asp | /praStd/socialAttendList | 기능 다름 | 옛것: 진도율 → 진도 창, 출석 차시 → 주차 출석 창(popSocialAttend). 새것: 링크가 하나도 없음(이름도 안 이어짐). 「출석 점수」 칸 더함 | 중간 | 아니요 |
| praStd/allStdAttendList.asp | /praStd/allStdAttendList | 기능 다름 | 위와 같음(popAllStdAttend) | 중간 | 아니요 |
| praStd/popSocialAttend.asp | 없음 | 없음 | 실습 주차 출석 창 — 주차 · 차시 O/X, 「OT · 중간 · 최종평가회 진행주차」 표시(공결 버튼은 알려짐) | 중간 | 아니요 |
| praStd/popAllStdAttend.asp | 없음 | 없음 | 위와 같음(평생교육) | 중간 | 아니요 |
| praStd/praCertList.asp | /praStd/praCertList | 기능 다름 | 옛것은 보기만(절대평가). 새것은 「차수별 실습 성적 산출」 저장. 진도율 → 진도 창 없음, 교강사 검색 없음 | 중간 | 아니요 |
| praStd/pra/popPraMain.asp | /praStd/[menu]/[id] (새 탭) | 기능 다름 | 옛 창은 기본정보(보기만) + 1 · 2차 서류 표 + 서류 탭 6개. 새 화면은 「실습 기록」 폼으로 구분 · **실습 기관 · 시도/군구 · 평가회 출석과 날짜 · 교강사 메모**를 교강사가 고침(옛 창에는 없음 — 시도/군구는 학습자 값 보기만, 출석은 목록 일괄 출석으로만). 새 탭은 12/9 결정 | 중간 | 아니요 (확인 필요: 실습 기관 · 메모 칸은 옛 DB 에 없던 것) |
| praStd/pra/popPraAttend.asp | socialList · allStdList 목록 위 칸 | 레이아웃 다름 | 작은 창(고른 회원 목록 · 구분 · 출석 일자) → 목록 위 칸. 「결석」 · 「미정으로」를 더 고를 수 있음(옛: 출석만) | 작음 | 아니요 |
| praStd/pra/popPraType.asp | socialList 목록 위 칸 | 레이아웃 다름 | 작은 창(고른 회원 · 구분) → 목록 위 칸 | 작음 | 아니요 |
| praStd/pra/popPraChart.asp | …/doc/schedule | 레이아웃 다름 | 옛 서류 창 맨 위 「양식 다운로드 — 양식 · 작성 샘플」 링크가 없음 | 작음 | 아니요 (066 practicum_forms 있음) |
| praStd/pra/popPraProfile.asp | …/doc/profile | 레이아웃 다름 | 같은 「양식 · 작성 샘플」 링크 없음 | 작음 | 아니요 |
| praStd/pra/popPraPerInfo.asp | …/doc/privacy | 레이아웃 다름 | 같은 「양식 · 작성 샘플」 링크 없음 | 작음 | 아니요 |
| praStd/pra/popPraPlace.asp | …/doc/agency | 레이아웃 다름 | 같은 「양식 · 작성 샘플」 링크 없음 (파일 3개는 같음) | 작음 | 아니요 |
| praStd/pra/popPraReport.asp | …/doc/journal | 레이아웃 다름 | 같은 「양식 · 작성 샘플」 링크 없음 (점수 · 피드백은 같음) | 작음 | 아니요 |
| praStd/pra/popPraComp.asp | …/doc/transcript | 같음 | 이수 과목 체크 · 구분 · 상태 · 댓글 | - | - |
| praStd/pra/popPraVt.asp · popPraEv.asp | …/eval/site · eval/eval | 같음 | 평가표 파일 · 점수 | - | - |
| praStd/pra/praTab.asp | 서류 창 위 탭 | 같음 | 서류 5개 탭(「기본정보」 탭 대신 위 「실습 기록」 링크) | - | - |
| praStd/pra/fileDel · praAttendRun · praChartIn · praCommDel · praCommEdit · praCommIn · praCompRun · praEvSc · praPerIn · praPlaceIn · praProfileIn · praReportIn · praTypeRun · praVtSc (14) | 각 창 저장 | 같음 | 실행 파일 — 기능 있음 | - | - |
| praStd/pra/popPraPrev.asp · popPrauseper.asp (2) | - | 안 쓰는 화면 | 아무도 안 부름(popPrauseper 는 과목명이 박힌 시안) | - | - |
| praStd/socialExDown · allStdExDown · socialAttendExDown · allStdAttendExDown · hwExDown (5) | - | 안 쓰는 화면 | 엑셀 — 버튼 없음 | - | - |
| praStd/hwDel.asp | - | 안 쓰는 화면 | allStdHwList 에 삭제 버튼 없음 | - | - |

## stdBbs (12)

| 옛 화면 | 새 화면 | 판정 | 무엇이 다른지 | 크기 | DB 칸? |
|---|---|---|---|---|---|
| stdBbs/study_board_mng.asp | /stdBbs/study_board_mng/[5·6·7·12] | 레이아웃 다름 | 학습 Q&A 목록: 옛것은 답변을 질문 아래 「RE:」 줄로(ORDER BY group_idx, bbs_lvl) · 새것은 「답변」 칸. 학습 자료실에 「대상」 검색 더함(옛: 공지만) | 작음 | 아니요 |
| stdBbs/study_board_in.asp | …/new | 기능 다름 | 「대상」(모두/교강사) 고르기 칸이 더 있음 — 옛 교강사 글쓰기엔 대상 칸이 없고 늘 「모두」(noti_type 085001)로 저장 | 작음 | 아니요 |
| stdBbs/study_board_reply_in.asp | 상세 안 답변 칸 | 레이아웃 다름 | 옛: 「답변」 버튼 → 따로 쓰기 화면 / 새: 상세 화면 안 폼 | 작음 | 아니요 |
| stdBbs/study_board_rview.asp | 상세 안 답변 | 레이아웃 다름 | 옛: 답변 글 따로 보기 화면(수정 · 삭제) / 새: 상세 안 | 작음 | 아니요 |
| stdBbs/study_board_view.asp | …/[postId] | 같음 | 목록 · 삭제 · 수정 · 답변 | - | - |
| stdBbs/study_board_edit.asp | …/[postId]/edit | 같음 | 편집기 → 글자 저장은 일부러(안내판 3장) | - | - |
| stdBbs/ajaxSchCls · study_board_in_run · study_board_edit_run · study_board_del_run · study_board_file_del · study_board_reply_in_run (6) | 저장 · 학기→과목 | 같음 | | - | - |

## board (11)

| 옛 화면 | 새 화면 | 판정 | 무엇이 다른지 | 크기 | DB 칸? |
|---|---|---|---|---|---|
| board/study_board_* (11개 모두) | - | 안 쓰는 화면 | stdBbs 의 옛 사본(줄 수 더 적음). 교강사 메뉴는 /stdBbs 만 씀, 이 폴더는 자기들끼리만 부름 | - | - |

## additional (10)

| 옛 화면 | 새 화면 | 판정 | 무엇이 다른지 | 크기 | DB 칸? |
|---|---|---|---|---|---|
| additional/emailList.asp | /additional/emailList | 레이아웃 다름 | 「발신자」 검색 없음(12/16 「내가 보낸 것만」이라 의미 없음), 「발신 여부」 칸 더함 | 작음 | 아니요 |
| additional/emailView.asp | /additional/emailList/[id] (작은 창) | 같음 | | - | - |
| additional/sms_mng.asp | /additional/sms_mng | 기능 다름 | 옛것은 고정 예시 줄 + 검색 · 쪽 넘김이 모두 noReadyFunc(준비 중) — 빈 껍데기. 새것은 실제 기록. 고칠 것 없음 | - | - |
| additional/sms_view.asp | /additional/sms_mng/[id] | 같음 | (옛 sms_mng 에선 실제로 안 열림) | - | - |
| additional/email_input · email_mng · email_view · sms_in · surv_parser · surv_sub (6) | - | 안 쓰는 화면 | email_input 부르는 줄은 주석, email_mng 는 mng_left_old, surv_parser(교강사 만족도 설문)는 옛 세대 studyMng 채점 창에서만 부름 — 지금 채점 창(inc/scoreSub)은 안 부름. sms_in 은 교강사 화면에서 부르는 곳 없음(확인 필요) | - | - |

## mypage (3)

| 옛 화면 | 새 화면 | 판정 | 무엇이 다른지 | 크기 | DB 칸? |
|---|---|---|---|---|---|
| mypage/my_profile.asp | /mypage (작은 창) | 레이아웃 다름 | 칸 순서: 옛 기존 비밀번호 · 새 비밀번호 · 확인이 **맨 위** → 새것은 맨 아래 「비밀번호」 구역. 「소개」가 옛 웹 편집기(CKEditor) → 글자 칸. 사진 올리기 없음(알려짐) | 작음 | 아니요 |
| mypage/my_profile_edit_run.asp | 저장 | 같음 | 기존 비밀번호 확인 | - | - |
| mypage/teaFileDel.asp | 없음 | 없음 (알려짐) | 사진 지우기 — 정할것.md 348줄 | - | - |

## login (7)

| 옛 화면 | 새 화면 | 판정 | 무엇이 다른지 | 크기 | DB 칸? |
|---|---|---|---|---|---|
| login/login.asp | /login | 기능 다름 | 「회원가입」 버튼 없음(옛: 로그인 아래 → 교강사 등록 창). 비밀번호 찾기는 옛것도 주석 | 작음 | 아니요 |
| login/teacher_input.asp | 없음 | 없음 | 교강사 스스로 가입 창(아이디 중복 확인 · 비밀번호 · 이름 · 연락처 · 이메일 · 개인정보 동의, tea_type=025001) | 중간 | 아니요 |
| login/teacher_in_ok.asp | 없음 | 없음 | 가입 저장 — **승인 없이 바로 쓰는 계정 + 바로 로그인** | - | - |
| login/id_dup_chk.asp | 없음 | 없음 | 가입 창 아이디 중복 확인 | - | - |
| login/login_run.asp | 로그인 | 같음 | 중복 로그인 · 60분 · 아이디 저장 ✅ | - | - |
| login/login_chk.asp | 세션 확인 | 같음 | | - | - |
| login/logout_run.asp | 로그아웃 | 같음 | | - | - |

## 수 (.asp 159개)

같음 38 · 기능 다름 8 · 레이아웃 다름 25 · 없음 10(그중 알려짐 5) · 안 쓰는 화면 78
(inc/scoreSub 공용 창은 따로: 같음 3 · 기능 다름 2(그중 알려짐 1) · 없음 1(알려짐) · 머리줄/메뉴 같음)
