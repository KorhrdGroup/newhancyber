# 전수조사 A1 — 관리자 사이트 (결제 · 사용자/회원 · 상담 · 개인정보 · 통계 · 내 정보 · 로그인 · 대시보드 · IP · 메뉴 권한 · 부가 기능 · 왼쪽 메뉴 · 머리줄/바닥글)

옛: `~/Documents/GitHub/hancyber/LMS/newHpsEdu/mng` · 새: `~/Documents/newhancyber-lms/src` (12/17 운영 배포본, 코드만 읽음 · DB 안 붙음)
기준 자료: 옛 소스 + 옛 운영 화면 캡처 목록 `~/Documents/hancyber-분석/관리자화면/pages.tsv · notes.jsonl`(옛 왼쪽 메뉴 73개 · 화면마다 검색 칸 · 목록 칸 · 버튼).
뺀 것: 색 · 글꼴 · 여백, 정할것.md 0장 8개(문자 · 메일 보내기 sms_in/email_input 포함), 일부러 바꾼 것(삭제 대신 숨김/뺌, 개인정보 기록 · 추출 승인, 담당자 = 관리자 계정 · 영업 표기 빼기, alert 대신 화면 안내).
「같음(결정)」 = 옛과 다르지만 이미 정한 대로 바꾼 것 — 숫자는 「같음」에 넣음.

| 옛 화면 경로 | 새 화면 경로 | 판정 | 무엇이 다른지 한 줄 | 크기 | DB 칸 필요? |
|---|---|---|---|---|---|
| **왼쪽 메뉴 · 머리줄 · 바닥글** | | | | | |
| inc/mng_left.asp (메뉴는 DB ADM_MENU_1ST/2ND, 캡처 73개) | lib/adminMenu.ts · components/Sidebar.tsx | 레이아웃 다름 | 대분류 17개 · 순서 · 이름은 같음. 옛에 없던 메뉴 3개가 늘어남: 수강 관리 「모사 검사」(옛은 과제 관리 목록의 「모사 체크」 버튼 → 창, study/hwList.asp:417), 결제 관리 「장바구니 현황」, 홈페이지 관리 「실습기관 · 서식 관리」. (학습설계 관리 뺌 · 관련기관 소식 → 실습 공지사항은 결정) | 작음 | 아니오 |
| inc/mng_left_old.asp | — | 안 쓰는 화면 | 이름에 _old, 하드코딩된 예전 메뉴 | — | — |
| inc/mng_top.asp | app/(admin)/layout.tsx · components/header/HeaderAlerts.tsx · lib/db/headerAlerts.ts | 레이아웃 다름 | 옛: 「이름(아이디) 님」을 누르면 내 정보 창(680×840), 버튼 LOGOUT / 새: 이름은 글자만, 옆에 따로 「내 정보」 링크. 알림 종에 옛에 없던 「교강사 문의」 줄 추가(옛은 신규 회원 · 미결제 · 미답변 1:1 · 학습 Q&A 넷) | 작음 | 아니오 |
| inc/comm_footer.asp | components/SiteFooter.tsx | 같음 | 메뉴 5개 · 회사 정보 9줄 · 이메일 · 관련 사이트 고르기 같음 | — | — |
| inc/mng_head.asp · mng_bread.asp | layout · crumb | 같음 | | — | — |
| **대시보드 · 로그인** | | | | | |
| main/main.asp | app/(admin)/page.tsx · lib/db/adminDashboard.ts | 같음(결정) | 네 구역 · 칸 · 5줄 · 「더 보기」 같음. 학습자 현황 「담당자 아이디」 칸만 뺌(영업 표기) | — | — |
| default.asp | / → 로그인 | 같음 | | — | — |
| login/login.asp · login_chk · login_run · logout_run | app/login | 같음 | 아이디 · 비밀번호 · 아이디 저장 · 로그인 뒤 대시보드 | — | — |
| login/id_f.html · id_r.html · pw_f.html · login.html | — | 안 쓰는 화면 | 아이디/비밀번호 찾기 링크가 옛 login.asp:47·50 에서 주석 | — | — |
| **내 정보** | | | | | |
| mypage/my_profile.asp · my_profile_edit_run | app/(admin)/mypage (팝업) · components/header/MyInfoForm.tsx | 레이아웃 다름 | 칸 순서: 옛 = 기존 비밀번호 · 새 비밀번호 · 확인 → 이름 · 연락처 · 이메일 → 암복호화(고르기 + 비밀번호 + 「수정」 · 「관리」) / 새 = 아이디 · 그룹 · 이름 · 연락처 · 이메일 → 비밀번호 → 「개인정보 가리기」 버튼(다른 창) | 작음 | 아니오 |
| mypage/enc_log_mng.asp · enc_run · enc_edit_run · enc_log_ex_down | app/(admin)/mypage/privacy | 기능 다름 | 옛 기록 목록에 검색(아이디 · 종류 · 등록일) · 쪽 나눔 · 엑셀 받기(enc_log_mng.asp:222) / 새는 검색 · 엑셀 없이 기록 표만 | 작음 | 아니오 |
| mypage/my_profile.html | — | 안 쓰는 화면 | .html 시안 | — | — |
| **사용자 관리** | | | | | |
| management/mng.asp | app/(admin)/management/mng | 레이아웃 다름 | 목록 위 「그룹 관리」 버튼(mng.asp:251 → adm_g_mng 창 1600×800)이 없음 — 그룹 추가 · 이름 바꾸기 · 삭제는 메뉴 권한 관리 화면 안으로 옮김 | 작음 | 아니오 |
| management/adm_g_mng.asp · adm_g_edit · adm_g_in_run · adm_g_edit_run · adm_g_del_run | app/(admin)/menu/adm_mn_mng (그룹 칩 · 이름 바꾸기 · 그룹 삭제) | 레이아웃 다름 | 옛 따로 창(검색 · 목록: 최고 관리자 여부 · 그룹명 · 등록일 · 수정일) / 새 메뉴 권한 화면 안. 최고 관리자 여부는 결정대로 안 만듦 | 작음 | 아니오 |
| management/mng_input.asp · mng_in_ok · id_dup_chk | management/mng/new (팝업) | 같음 | 등록 창 · 중복 확인 | — | — |
| management/mng_edit.asp · mng_edit_run (+ inc/reason.asp → management/reason_ok.asp) | management/mng/[id] (팝업) | 레이아웃 다름 | 옛: 사유 창 → **뒤 큰 창이 수정 화면으로 바뀜**(reason_ok.asp:141-146, 버튼 「목록 · 수정」) / 새: 작은 팝업(lib/popup.ts:39) | 작음 | 아니오 |
| management/teacher_mng.asp · teaUse | management/teacher_mng (components/users/TeacherPages.tsx) | 같음(결정) | 검색 · 칸 같음, 「담당 반 · 마지막 로그인」 칸 추가, 삭제 뺌(결정) | — | — |
| management/teacher_input.asp · teacher_in_ok | teacher_mng/new (팝업) | 같음 | | — | — |
| management/teacher_edit.asp · teacher_edit_run · tea_file_del | teacher_mng/[id] (팝업) | 레이아웃 다름 | 옛은 사유 창 뒤 큰 창 화면(reason_ok.asp:148-153) / 새 팝업(lib/popup.ts:40) | 작음 | 아니오 |
| management/teaExcel.asp · teaExOk · subTeaExOk | teacher_mng/import · subTeaList/import (팝업) | 같음 | | — | — |
| management/subTeaList.asp | management/subTeaList | 같음(결정) | 수정은 교강사와 같은 「큰 창 → 팝업」 차이(위 줄) | — | — |
| management/teaLoginLog.asp · popTeaLogsIn · popTeaLogsInRun | management/teaLoginLog | 기능 다름 | 목록 「등록」 버튼(손으로 접속 기록 한 줄 넣기, popTeaLogsIn 창 470×450)이 없음 | 작음 | 아니오 |
| management/subTeaLoginLog.asp | management/subTeaLoginLog | 기능 다름 | 같은 「등록」 버튼 없음(popIn 창 770×430) | 작음 | 아니오 |
| management/popTeaLogs.asp | teaLoginLog/[id] · subTeaLoginLog/[id] (팝업) | 같음 | | — | — |
| **회원 관리** | | | | | |
| management/usr_mng.asp | app/(admin)/management/usr_mng | 레이아웃 다름 | 옛 isSysAdmin 전용 「로그인」 칸(열쇠, 새 탭 강제 로그인, usr_mng.asp:485-493)이 목록에 있었음 → 새는 회원 상세 「회원 화면 보기」. 담당자 칸 · 「담당자 일괄 변경」 뺌, 최종학력 · 거주지 · 사용 여부 칸 추가(결정) | 작음 | 아니오 |
| management/user_cpn_send.asp · user_cpn_send_run | usr_mng/coupon | 레이아웃 다름 | 옛 「쿠폰발급」 = 작은 창(800×250) / 새 = 화면 이동(팝업 규칙에 없음) | 작음 | 아니오 |
| management/popUserView.asp · popUserEdit · user_edit_tab · usr_edit_run · reason_ok | usr_mng/[id] (팝업) · components/members/MemberTabs.tsx | 레이아웃 다름 | 탭 7개 중 「장바구니 쿠폰 발행」 탭이 없음(목록 「쿠폰 발급」 · 장바구니 쿠폰 발행 관리로 옮김). 「쿠폰」 탭 이름은 「장학」(12/9 결정) | 작음 | 아니오 |
| management/popPayList.asp | 회원 상세 「결제 내역」 탭 | 같음 | | — | — |
| management/popCpnList.asp · ajaxCpnUseList | 회원 상세 「장학」 탭 | 같음 | 쿠폰 사용내역을 줄에 같이 보임 | — | — |
| management/popStdList.asp | 회원 상세 「수강 현황」 탭 | 같음 | 칸 9개 같음 | — | — |
| management/popQuesList.asp | 회원 상세 「문의 내역」 탭 | 레이아웃 다름 | 학습 Q&A 목록에 「첨부파일」 칸이 없음(옛은 두 목록 다 있음 — 052 뒤 학습 Q&A 도 첨부가 있음) | 작음 | 아니오 |
| management/popCoun.asp · counIn | 회원 상세 「상담 내역」 탭 · MemberCounselForm | 같음 | | — | — |
| management/popCpnIssue.asp · ajaxAddCartCpn · ajaxCartCpnLectCls · ajaxCartCpnMas · ajaxChkCartCpn · cartCpnDel | payment/cartCpnUseList/issue · 회원 목록 「쿠폰 발급」 | 레이아웃 다름 | 회원 한 명 창 안에서 장바구니 쿠폰 발행 · 삭제 → 새는 다른 화면에서 | 작음 | 아니오 |
| management/popCompMngChg.asp · popCompMngChgRun · ajaxCompMng | — | 같음(결정) | 담당자 일괄 변경 — 영업 표기 빼기 | — | — |
| management/force_user_login.asp | 회원 상세 「회원 화면 보기」(067) | 같음(결정) | 보기 전용 | — | — |
| management/userExDown.asp | 회원 목록 「엑셀 받기 신청」 | 같음(결정) | 추출 승인 | — | — |
| management/usr_del_run.asp · mng_del_run · teacher_del_run · admUse | 사용/미사용 일괄 | 같음(결정) | 삭제 뺌 | — | — |
| management/usr_input.asp · usr_input_run · usr_ex · usr_ex_ok | — | 안 쓰는 화면 | 옛 usr_mng.asp:376-377 버튼이 주석(회원 직접 등록 · 일괄등록) | — | — |
| management/usr_edit.asp | — | 안 쓰는 화면 | 아무 파일도 부르지 않음(popUserEdit 를 씀) | — | — |
| management/*.html (mng · mng_edit · mng_input · my_profile · teacher_edit · teacher_input · teacher_mng · usr_edit · usr_ex · usr_input · usr_mng) | — | 안 쓰는 화면 | .html 시안 | — | — |
| management/pcRegiList.asp | management/pcRegiList | 같음(결정) | IP 검색 · 마지막 IP 칸 · 숨김 삭제(결정) | — | — |
| management/excList.asp | management/excList | 같음(결정) | 공결 탭 나눔 · 일괄 승인/미승인 추가(결정) | — | — |
| management/excEdit.asp · excEditRun | management/excList/[id] | 같음 | 둘 다 화면 이동 | — | — |
| management/std_plan_mng.asp · std_plan_in · std_plan_edit · stdViewReasonOk · std_plan_del · std_plan_attc_del · ajax_std_plan_user | management/std_plan_mng (메뉴에서 뺌, 최고관리자만) | 기능 다름 | 「등록」(std_plan_in) 없음, 상세가 팝업(옛 큰 창 화면, stdViewReasonOk.asp:145-147), 첨부 지우기 없음. 메뉴에서 뺀 화면 · 옛사이트_맞추기 「물어볼 것 ⑤」로 열려 있음 — 낮은 우선 | 중간 | 확인 필요 |
| **결제 관리** | | | | | |
| payment/pay_mng.asp | app/(admin)/payment/pay_mng | 기능 다름 | ① 회원 칸이 회원 상세 창 링크가 아님(옛 pay_mng.asp:529 data-aid → 1600×860 창) ② 목록 버튼 「과목 변경」 · 「결제 변경」 · 「관리자 결산 정보」 없음(앞 둘은 상세 안으로, 결산 정보는 없음) ③ 「수단(계좌)」 칸의 PC/모바일 표시 · 가상계좌 은행 없음 ④ 장학 대상 칸의 승인 파일 클립 없음 ⑤ 맨 위 요약 계산 기준이 다름(확인 필요) | 중간 | 아니오 |
| payment/popPayDe.asp | payment/pay_mng/[id] (팝업) | 레이아웃 다름 | 옛 = 보기 전용 창(결제 내역 · 금액 수정 내역) + 고치기는 따로 「결제 변경」 창 / 새 = 한 창에서 보기 · 입금 확인 · 금액 수정 · 환불 · 과목 변경 | 중간 | 아니오 |
| payment/popDePayChg.asp · realPriceChg · dePopRefundRun · payStat · ajaxSchPayLogLect | pay_mng/[id] 안 | 레이아웃 다름 | 옛: 목록에서 결제 하나 체크 → 「결제 변경」 창(결제 환불 · 입금 대기 · 결제 완료 · 금액 수정) / 새: 상세 창 안 | 작음 | 아니오 |
| payment/popDePayClsChg.asp · dePayClsChgRun · ajaxAvailStdLectCls | pay_mng/[id] 안 (PayClassChangeForm) | 레이아웃 다름 | 옛: 목록에서 체크 → 「과목 변경」 창 / 새: 상세 안 | 작음 | 아니오 |
| payment/popPayCompInfo.asp · ajaxCompMng | — | 없음 | 「관리자 결산 정보」 창 — 업체 · 담당자를 고르면 전일 · 당일 · 당월 매출 · 취소 금액(신용카드/가상계좌). 업체(제휴) 개념이라 일부러 뺐을 수 있음 → 확인 필요 | 작음 | 아니오 |
| payment/popPayExcel.asp · pay_ex_down | pay_mng/settle (팝업) | 같음 | | — | — |
| payment/popPayLog.asp | 상세 「금액 변경 기록」 | 같음 | | — | — |
| payment/payDel.asp · pay_del_run · pay_stat.asp | — | 같음(결정) | 결제 삭제 뺌 | — | — |
| payment/scholarshipList.asp | payment/scholarshipList | 기능 다름 | ① 회원 칸 링크 없음(scholarshipList.asp:388) ② 일괄 상태 버튼 중 「미승인」 없음 — 옛은 승인(072003)만 빼고 신청 중 · 확인 중 · 미승인 셋(scholarshipList.asp:315-319), 새는 신청 중 · 확인 중 둘. 사유를 받으려고 일부러 뺐을 수 있음 → 확인 필요 | 작음 | 아니오 |
| payment/popDePayChgVerScholarship.asp · scholarshipApv · scholarshipStat · scholarshipFileDel | scholarshipList/[id] (팝업) | 같음 | | — | — |
| payment/scholarshipDel.asp | — | 같음(결정) | 삭제 뺌 | — | — |
| payment/refund_mng.asp | payment/refund_mng (전체 탭) | 기능 다름 | 회원 칸 링크 없음(refund_mng.asp:308). 옛 「학기」 검색 칸은 화면에만 있고 SQL 에 안 쓰여 실제 차이 아님. 새 「신청일 · 요청」 칸 추가 | 작음 | 아니오 |
| payment/refund_com_tab.asp | refund_mng?tab=done | 기능 다름 | ① 처음 열면 옛은 **이번 달**(refund_com_tab.asp:23), 새는 모든 달 ② 「번호」 칸 없음 ③ 회원 칸 링크 없음(refund_com_tab.asp:242) | 작음 | 아니오 |
| payment/refund_edit.asp · refund_edit_run | refund_mng/[id] | 같음 | 둘 다 화면 이동 | — | — |
| payment/refund_ex_down.asp | refund_mng/download | 같음 | | — | — |
| payment/refundDel.asp · refund_stat.asp | — | 같음(결정) | 삭제 뺌 · 일괄 상태 버튼은 옛도 주석 | — | — |
| payment/cpn_mas_mng.asp · cpn_mas_in · cpn_mas_edit · *_run · cpn_mas_use · cpn_mas_del · cpn_mas_file_del | payment/cpn_mas_mng (+new · [id] 팝업) | 같음(결정) | 담당자 칸 · 검색 뺌(영업) | — | — |
| payment/cpn_mng.asp · pop_cpn_use.asp | payment/cpn_mng (components/payment/CouponIssueList.tsx) | 레이아웃 다름 | 사용일을 누르면 옛 = 작은 「쿠폰 사용」 창(1200×550, 과목별 금액 · 쿠폰 할인 · 추가 할인), 새 = 결제 상세 창. 새 「회수」 · 「발급」 버튼 추가 | 작음 | 아니오 |
| payment/cartCpnMasList.asp · popCartCpnMasIn · popCartCpnMasEdit · cartCpnMas*Run · cartCpnMasUse · cartCpnMasDel | payment/cartCpnMasList | 같음 | | — | — |
| payment/cartCpnUseList.asp · popCartCpnUseDe | payment/cartCpnUseList | 레이아웃 다름 | cpn_mng 와 같은 차이(사용 창 → 결제 상세, 발급 · 회수 추가) | 작음 | 아니오 |
| payment/ajaxSchClsLect.asp | 학기 → 과목 고르기(PaySemesterClass) | 같음 | | — | — |
| **상담 관리** | | | | | |
| coun/coun_mng.asp · coun_stat · coun_del | app/(admin)/coun/coun_mng | 레이아웃 다름 | ① 회원 칸 링크 없음(coun_mng.asp:351) ② 줄마다 「메모 보기」 작은 창(pop_coun_memo 850×550) 대신 메모 글을 줄에 바로. 회원 · 담당자 · 등록일 검색 추가 | 작음 | 아니오 |
| coun/coun_edit.asp · coun_edit_run · popViewReason · reasonOk | coun_mng/[id] (팝업) | 레이아웃 다름 | 옛: 사유 창 → 뒤 큰 창이 수정 화면(reasonOk.asp:145-147, 「목록 · 수정」) / 새: 작은 팝업(lib/popup.ts:43) | 작음 | 아니오 |
| coun/pop_coun_memo.asp | — | 레이아웃 다름 | 위 coun_mng 줄에 포함(메모 창 없음) | — | — |
| **개인정보 관리** | | | | | |
| personal/personExDownList.asp · exDownStat | personal/personExDownList | 같음(결정) | 상태 버튼(승인 필요 · 추출 대기 · 파기 필요를 손으로) → 승인 · 반려 · 파기 완료만, 「명단」 칸 → 「줄 수」 + 상세 창(추출 승인 흐름) | — | — |
| personal/popReason.asp · popUser.asp | personExDownList/[id] (팝업) | 같음 | | — | — |
| personal/person_info_mng.asp | personal/person_info_mng | 같음 | 「수행」 검색 추가 | — | — |
| personal/auth_mng.asp | personal/auth_mng | 같음 | 인증 목적 · 수단 칸 추가 | — | — |
| personal/person_info_mng.html | — | 안 쓰는 화면 | .html 시안 | — | — |
| **통계 관리** | | | | | |
| statistics/userStaList.asp | statistics/userStaList | 같음 | 숫자 5개 · 막대 같음 | — | — |
| statistics/payStaList.asp · payStaExDown | statistics/payStaList | 같음(결정) | 바우처 칸 · 금액 기준 · 과목 검색 추가(12/17 결정) | — | — |
| statistics/stdStaList.asp | statistics/stdStaList | 같음 | | — | — |
| statistics/adm_sta_log_mng · lect_sta_mng · tea_sta_mng · visit_sta_mng · pay_stat_old · *.html | — | 안 쓰는 화면 | 메뉴에 없음(옛사이트_맞추기에도 「파일만 남은 것」) | — | — |
| statistics/statistics_function.asp | — | 같음 | include 파일 | — | — |
| **접속 아이피 · 메뉴 권한** | | | | | |
| ip/ipList.asp · ipUse · ipDel | ip/ipList | 같음 | | — | — |
| ip/ipIn.asp · ipEdit · ipInRun · ipEditRun | ipList/new · [id] (팝업) | 같음 | | — | — |
| menu/adm_mn_mng.asp · adm_mn_edit_run | menu/adm_mn_mng | 같음 | 그룹 고르기 · 대분류 카드 · 읽기/등록/수정/삭제 · 저장 | — | — |
| menu/adm_g_in.asp | adm_mn_mng 「+ 그룹 추가」 | 레이아웃 다름 | 옛 「그룹 등록」 작은 창 / 새 같은 화면 안 펼침 | 작음 | 아니오 |
| menu/adm_mn_mng.html | — | 안 쓰는 화면 | .html 시안 | — | — |
| **부가 기능 관리** | | | | | |
| additional/sms_mng.asp | additional/sms_mng (components/additional/MessagePages.tsx) | 레이아웃 다름 | 목록에 「내용」 칸이 더 있음(옛 9칸) | 작음 | 아니오 |
| additional/sms_view.asp | sms_mng/[id] (팝업) | 같음 | | — | — |
| additional/emailList.asp | additional/emailList | 레이아웃 다름 | 목록에 「발신 여부」 칸이 더 있음(옛 8칸) | 작음 | 아니오 |
| additional/emailView.asp | emailList/[id] (팝업) | 같음 | | — | — |
| additional/sms_in.asp · sms_in_run · email_input · emailRun | sms_mng/send · emailList/send (미리보기 화면) | (세지 않음) | 정할것.md 0장 「문자 · 메일 보내기」 — 이미 알고 있음 | — | — |
| additional/*.html (email_input · email_mng · email_view · sms_in · sms_mng · sms_view · survey* · surv_de_edit) | — | 안 쓰는 화면 | .html 시안 | — | — |

## 숫자 (위 표 기준, 「세지 않음」 1줄 빼고)

- 같음 46 (옛과 똑같음 31 + 「같음(결정)」 정한 대로 바꾼 것 15)
- 기능 다름 8
- 레이아웃 다름 23
- 없음 1
- 안 쓰는 화면 10
