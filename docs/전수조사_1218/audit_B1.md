# 교강사 사이트 전수조사 (B1) — 옛 솔비스 vs 새 사이트

기준: 옛 `~/Documents/GitHub/hancyber/LMS/newHpsEdu/teacher/{lect,studyMng,main}` · `inc/tea_*` / 새 `~/Documents/newhancyber-tor/src`. 코드만 읽음(DB 안 붙음).

합계: 같음 9 · 기능 다름 19 · 레이아웃 다름 13 · 없음 7 · 안 쓰는 화면 265 (전체 313줄)

| 옛 화면 경로 | 새 화면 경로 | 판정 | 무엇이 다른지 | 크기 | DB 칸 필요? |
|---|---|---|---|---|---|
| teacher/default.asp | / (로그인 화면으로) | 같음 | 로그인 화면으로 보냄 — 같음 | - | - |
| inc/tea_left.asp (왼쪽 메뉴) | src/lib/menu.ts | 기능 다름 | 메뉴 27개 이름 · 순서 · 묶음은 같음. 새 쪽에 「수강 관리 › 모사 검사」가 하나 더 있음(옛것은 과제 관리 안 「모사 체크」 버튼 · 모사율 링크) — 확인 필요 | 작음 | - |
| inc/tea_top.asp (머리줄) | app/(teacher)/layout.tsx · components/header/HeaderAlerts.tsx | 레이아웃 다름 | 옛것은 「이름(아이디) 님」을 누르면 내 정보 팝업, 새것은 이름은 글자만 + 따로 「내 정보」 버튼. 「LOGOUT」→「로그아웃」. 알림 종 숫자(= 알림 종류 수) · 목록 · 로그인 직후 펼침은 같음 | 작음 | - |
| inc/tea_bread.asp (화면 위 경로) | 각 화면 <p className="crumb"> | 레이아웃 다름 | 옛것은 집 아이콘 › 대분류 › 소분류(제목 옆), 새것은 제목 위 작은 글자 경로. 내용은 같음 | 작음 | - |
| inc/tea_footer.asp · comm_footer.asp (바닥글) | components/SiteFooter.tsx | 레이아웃 다름 | 링크 5개 · 회사 정보 9줄 · 관련 사이트 같음. 바닥글 로고 없음, 관련 사이트 순서가 옛것은 최근 등록순(rel_site_idx DESC) / 새것은 관리자가 정한 순서 | 작음 | - |
| teacher/main/main.asp (대시보드) | app/(teacher)/page.tsx | 레이아웃 다름 | 차수 현황 · 문의 현황 · 수강 현황(5줄) · 수료 현황(5줄), 칸 이름 같음. 다른 점: 맨 위 「교강사 출석」 상자 추가(12/10 사용자 요청), 문의 현황에 「더 보기」가 새로 붙음(옛것은 없음) | 작음 | - |
| teacher/main/main.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) | - | - |
| teacher/lect/ajaxAddClsDivUser.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/ajaxAddClsDivUsersRun.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/ajaxAddClsTea.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/ajaxAddClsTeaRun.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/ajaxClsDivCnt.asp | /lect/lect_cls_mng/[id]/div | 같음 | 반 카드 숫자 — 새 화면이 같은 내용을 서버에서 그림 | - | - |
| teacher/lect/ajaxClsDivUsersDel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/ajaxNoClsDivCnt.asp | /lect/lect_cls_mng/[id]/div | 같음 | 미배정 수 — 같음 | - | - |
| teacher/lect/ajaxSchClsDivInfo.asp | /lect/lect_cls_mng/[id]/div | 같음 | 반 학습자 목록 — 같음 | - | - |
| teacher/lect/ajaxSchClsLect.asp | 게시판 · 수강 관리 검색의 학기 → 과목 | 같음 | 학기를 고르면 그 학기 내 과목 — 새것도 같음 | - | - |
| teacher/lect/ajax_cont_sch.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/certificates_view.asp | - | 없음 | 과목 보기의 수료증 이름을 누르면 수료증 미리보기 팝업(700×950) — 새것은 이름 글자만 | 작음 | - |
| teacher/lect/certificates_view.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/ck_upload.asp | - | 기능 다름 | 옛 게시판 · 내 정보 편집기(CKEditor) 그림 올리기. 새 교강사 게시판은 글자로 저장(11/16 정함) — 범위 밖 화면에서 씀, 확인 필요 | 작음 | - |
| teacher/lect/clsDivAdd.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/clsDivDel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/clsDivTeaDel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/clsTeaAdd.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/clsUsersAdd.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/clsUsersDel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_cateSch_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_del_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_edit.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/cont_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_ex_ok.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_excel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_excel.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/cont_in.asp | /lect/cont_mng/[id] | 레이아웃 다름 | 옛것은 차시를 누르면 옆에 페이지 목록이 펼쳐지고 페이지마다 콘텐츠 크기 팝업 미리보기, 새것은 한 표(주차 · 차시 · 페이지 · PC/모바일 보기 새 탭) + 「이 콘텐츠를 쓰는 내 과목」 | 작음 | - |
| teacher/lect/cont_in.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/cont_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_lect_del_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_lect_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_lect_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_mng.asp | /lect/cont_mng (LcmsPages.tsx) | 같음 | 검색 5칸 · 목록 8칸 · 정렬 같음, 버튼 없음도 같음 | - | - |
| teacher/lect/cont_mng.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/cont_pageMax_ajax.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_page_del_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_page_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_page_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/cont_use_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/hw_ex_ok.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/hw_excel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/hw_excel.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/hw_filedel_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_clsMax_sch_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_cls_del_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_cls_edit.asp | /lect/lect_cls_mng/[id] | 같음 | 차수 보기(일정 · 과목 · 실습 일정 · 정원 · 금액 · 상태 · 복습 기간 · 사용 여부) 같음, 교강사 · 조교 · 주차 줄이 더 있음 | - | - |
| teacher/lect/lect_cls_edit.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_cls_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_cls_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_cls_in.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_cls_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_cls_mng.asp | /lect/lect_cls_mng (CoursePages.tsx ClassList) | 기능 다름 | 옛것은 학기를 고르기 전엔 목록이 비어 있음(학기 먼저) → 새것은 바로 전부 보임. 「미배정」 칸이 따로 → 새것은 정원 칸에 합침. 「교강사」 칸 추가. 평가 버튼 이름 생각나눔 · 탐구활동 → 토론 · 심화활동. 정렬 다름(옛 연도 · 학기 · 차수 내림 + 과목명) | 작음 | - |
| teacher/lect/lect_cls_mng.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_cls_use_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_contSch_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_copy.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_del_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_edit.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_edit.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_edit_de.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_filedel_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_hw_del_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_hw_edit.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_hw_edit.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_hw_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_hw_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_hw_in.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_hw_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_in.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_in_old.asp | - | 안 쓰는 화면 | _old 옛 판 | - | - |
| teacher/lect/lect_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_in_run_old.asp | - | 안 쓰는 화면 | _old 옛 판 | - | - |
| teacher/lect/lect_mng.asp | /lect/lect_mng (CoursePages.tsx CourseList) | 기능 다름 | 「구분」 칸: 옛것은 중간고사 · 기말고사 · 과제 · 퀴즈 · 생각나눔 · 탐구활동 6개 색 버튼(준비 됨 초록/안 됨 빨강, 새 탭 과목 문제 은행) → 새것은 「차수 n개 보기 · 문제 은행」 링크 2개. 검색에 「교강사」 없음. 「성적 기준」 칸 추가. 정렬이 옛것 최근 등록순 → 새것 과목 번호순 | 중간 | - |
| teacher/lect/lect_mng.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_quiz_del_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_quiz_edit.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_quiz_edit.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_quiz_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_quiz_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_quiz_in.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_quiz_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_sc_edit.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_sc_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_sc_view.asp | /lect/lect_mng/[id] 「성적 기준」 | 기능 다름 | 수료 출석률 · 수료 점수 · 반영 비율은 있음. 시험 시간 · 퀴즈 시간 · 중간/기말 구성(난이도 5 × 객관식/주관식 개수 · 점수) · 퀴즈 문항 수 · 평가 구성(주차별 일정) 없음(새것은 차수 평가 관리에 차수마다 있음) | 중간 | - |
| teacher/lect/lect_sch_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_test_del_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_test_edit.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_test_edit.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_test_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_test_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_test_in.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_test_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_use_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/lect_view.asp | /lect/lect_mng/[id] (CourseView) | 기능 다름 | 옛것은 탭 9개(마스터 · 기본 · 성적 · 시험 · 과제 · 퀴즈 · 생각나눔 · 탐구활동 · 쪽지시험) → 새것은 한 쪽. 마스터 칸 중 맛보기(링크) · 이수 구분 · 주차 · 설문 · 수료증 미리보기(누르면 팝업) 없음. 「목록」 버튼 없음 | 중간 | - |
| teacher/lect/lect_view.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/lect_view_de.asp | /lect/lect_mng/[id] 「상세」 | 레이아웃 다름 | 과목 · 금액 · 할인 후 금액 · 개요 · 목표 · 관련 전공 · 보조 교재 · 참고 자료 있음. 등록일 · 수정일 줄 없음 | 작음 | - |
| teacher/lect/lect_view_tab.asp | -(탭 없음) | 레이아웃 다름 | 과목 보기 탭 줄 — 새것은 탭 없이 한 쪽 + 문제 은행은 따로 화면 | 작음 | - |
| teacher/lect/popClsDiv.asp | /lect/lect_cls_mng/[id]/div | 레이아웃 다름 | 반 배정 보기: 옛것은 반 카드(n반 · 교강사/조교/학습자 수)를 누르면 아래 목록, 새것은 반마다 표. 내용은 같음 | 작음 | - |
| teacher/lect/popClsTea.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/popClsUsers.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/quiz_ex_ok.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/quiz_excel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/quiz_excel.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/quiz_filedel_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/test_ex_ok.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/test_excel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/test_excel.html | - | 안 쓰는 화면 | 쓰지 않는 디자인 시안(.html) — 어디서도 안 부름 | - | - |
| teacher/lect/test_filedel_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/clsExam/ajaxClsDisLoad.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/ajaxSchClsDisLoad.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/clsDisLoad.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/clsExamLoad.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/clsExamTab.asp | eval 탭(EvalHeader.tsx) | 레이아웃 다름 | 옛 탭 5개(시험 · 과제 · 퀴즈 · 생각나눔 · 탐구활동, 쪽지시험 숨김) → 새 탭 7개(중간고사 · 기말고사 · 과제 · 퀴즈 · 토론 · 심화활동 · 성적 기준) | 작음 | - |
| teacher/lect/clsExam/clsHwLoad.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/clsNoteLoad.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/clsQuizLoad.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/dis_bank_mng.asp | /lect/lect_cls_mng/[id]/eval?kind=… | 기능 다름 | 옛 교강사는 차수 문항 목록을 「보기만」(버튼은 미리보기뿐), 새 교강사는 평가 항목 등록 · 수정 · 삭제 · 문항 등록 · 일괄 등록 · 은행에서 가져오기까지 함. 목록도 옛것 = 문항 목록(시험 구분 · 구분 · 난이도 · 문제 · 승인 · 사용 · 정답률 · 등록일) / 새것 = 평가 항목 목록(회차 · 제목 · 기간 · 만점 …) | 큼 | - |
| teacher/lect/clsExam/dis_del.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/dis_edit.asp | /lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] | 기능 다름 | 옛것은 문항을 「보기 + 목록」만(수정 버튼 주석), 새것은 교강사가 고침 | 중간 | - |
| teacher/lect/clsExam/dis_edit_run.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/dis_ex_ok.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/dis_excel.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/dis_file_del.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/dis_in.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/dis_in_run.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/dis_stat.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/dis_use.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/examCsv.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/exam_bank_mng.asp | /lect/lect_cls_mng/[id]/eval?kind=… | 기능 다름 | 옛 교강사는 차수 문항 목록을 「보기만」(버튼은 미리보기뿐), 새 교강사는 평가 항목 등록 · 수정 · 삭제 · 문항 등록 · 일괄 등록 · 은행에서 가져오기까지 함. 목록도 옛것 = 문항 목록(시험 구분 · 구분 · 난이도 · 문제 · 승인 · 사용 · 정답률 · 등록일) / 새것 = 평가 항목 목록(회차 · 제목 · 기간 · 만점 …) | 큼 | - |
| teacher/lect/clsExam/exam_del.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/exam_edit.asp | /lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] | 기능 다름 | 옛것은 문항을 「보기 + 목록」만(수정 버튼 주석), 새것은 교강사가 고침 | 중간 | - |
| teacher/lect/clsExam/exam_edit_run.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/exam_ex_ok.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/exam_excel.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/exam_file_del.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/exam_in.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/exam_in_run.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/exam_stat.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/exam_use.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hwCsv.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hw_bank_mng.asp | /lect/lect_cls_mng/[id]/eval?kind=… | 기능 다름 | 옛 교강사는 차수 문항 목록을 「보기만」(버튼은 미리보기뿐), 새 교강사는 평가 항목 등록 · 수정 · 삭제 · 문항 등록 · 일괄 등록 · 은행에서 가져오기까지 함. 목록도 옛것 = 문항 목록(시험 구분 · 구분 · 난이도 · 문제 · 승인 · 사용 · 정답률 · 등록일) / 새것 = 평가 항목 목록(회차 · 제목 · 기간 · 만점 …) | 큼 | - |
| teacher/lect/clsExam/hw_del.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hw_edit.asp | /lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] | 기능 다름 | 옛것은 문항을 「보기 + 목록」만(수정 버튼 주석), 새것은 교강사가 고침 | 중간 | - |
| teacher/lect/clsExam/hw_edit_run.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hw_ex_ok.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hw_excel.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hw_file_del.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hw_in.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hw_in_run.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hw_stat.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/hw_use.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/noteCsv.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_bank_mng.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_del.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_edit.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_edit_run.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_ex_ok.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_excel.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_file_del.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_in.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_in_run.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_stat.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/note_use.asp | - | 안 쓰는 화면 | 쪽지시험 — 옛 탭에서 숨김(주석) | - | - |
| teacher/lect/clsExam/popDisLoad.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/popSchDisLoad.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/pop_preview.asp | /lect/lect_cls_mng/[id]/eval/[aid]/preview | 같음 | 응시 화면 미리보기 팝업 785×800 — 같음 | - | - |
| teacher/lect/clsExam/quizCsv.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/quiz_bank_mng.asp | /lect/lect_cls_mng/[id]/eval?kind=… | 기능 다름 | 옛 교강사는 차수 문항 목록을 「보기만」(버튼은 미리보기뿐), 새 교강사는 평가 항목 등록 · 수정 · 삭제 · 문항 등록 · 일괄 등록 · 은행에서 가져오기까지 함. 목록도 옛것 = 문항 목록(시험 구분 · 구분 · 난이도 · 문제 · 승인 · 사용 · 정답률 · 등록일) / 새것 = 평가 항목 목록(회차 · 제목 · 기간 · 만점 …) | 큼 | - |
| teacher/lect/clsExam/quiz_del.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/quiz_edit.asp | /lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] | 기능 다름 | 옛것은 문항을 「보기 + 목록」만(수정 버튼 주석), 새것은 교강사가 고침 | 중간 | - |
| teacher/lect/clsExam/quiz_edit_run.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/quiz_ex_ok.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/quiz_excel.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/quiz_file_del.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/quiz_in.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/quiz_in_run.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/quiz_stat.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/quiz_use.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/schClsDisLoad.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/schDisBank.asp | /lect/lect_cls_mng/[id]/eval?kind=… | 기능 다름 | 옛 교강사는 차수 문항 목록을 「보기만」(버튼은 미리보기뿐), 새 교강사는 평가 항목 등록 · 수정 · 삭제 · 문항 등록 · 일괄 등록 · 은행에서 가져오기까지 함. 목록도 옛것 = 문항 목록(시험 구분 · 구분 · 난이도 · 문제 · 승인 · 사용 · 정답률 · 등록일) / 새것 = 평가 항목 목록(회차 · 제목 · 기간 · 만점 …) | 큼 | - |
| teacher/lect/clsExam/schDisDel.asp | (새것은 교강사도 있음 — 위 줄) | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀. 새 교강사 사이트엔 이 기능이 있음(차수 평가 줄 참고) | - | - |
| teacher/lect/clsExam/schDisEdit.asp | /lect/lect_cls_mng/[id]/eval/[aid]/q/[qid] | 기능 다름 | 옛것은 문항을 「보기 + 목록」만(수정 버튼 주석), 새것은 교강사가 고침 | 중간 | - |
| teacher/lect/exam/dis_bank_mng.asp | - | 없음 | 과목 단위 토론(생각나눔) · 학습심화활동(탐구활동) 문제 은행 보기 — 새것은 은행이 중간 · 기말 · 퀴즈만 | 중간 | 새 표 필요(question_bank 종류 넓히기) |
| teacher/lect/exam/dis_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/dis_edit.asp | - | 안 쓰는 화면 | 은행 자체가 새것에 없음(위 줄) | 작음 | - |
| teacher/lect/exam/dis_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/dis_ex_ok.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/dis_excel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/dis_file_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/dis_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/dis_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/dis_stat.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/dis_use.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/exam_bank_mng.asp | /lect/lect_mng/[id]/bank?kind=중간고사/기말고사/퀴즈 | 레이아웃 다름 | 보기 전용은 같음. 옛 칸 「시험 구분 · 정답률」 없음, 새 칸 「배점」. 문제를 눌러 문항 보기(exam_edit) 안 됨 — 미리보기로만. 옛것은 「시험」 한 탭에 중간 · 기말을 함께, 새것은 탭을 나눔 | 작음 | - |
| teacher/lect/exam/exam_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/exam_edit.asp | - | 없음 | 은행 문항 한 개 보기(목록 버튼만) — 새것은 행을 눌러 열 수 없음(미리보기 창은 있음) | 작음 | - |
| teacher/lect/exam/exam_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/exam_ex_ok.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/exam_excel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/exam_file_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/exam_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/exam_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/exam_stat.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/exam_use.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/excel/ (샘플 xlsx 20여 개) | - | 안 쓰는 화면 | 관리자 일괄 등록용 샘플 파일 — 교강사 화면에서 안 씀 | - | - |
| teacher/lect/exam/hw_bank_mng.asp | - | 없음 | 과목 단위 과제 은행 보기 — 정할것.md 에 이미 있음(재보고 아님) | 중간 | question_bank 종류 |
| teacher/lect/exam/hw_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/hw_edit.asp | - | 안 쓰는 화면 | 은행 자체가 새것에 없음(위 줄) | 작음 | - |
| teacher/lect/exam/hw_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/hw_ex_ok.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/hw_excel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/hw_file_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/hw_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/hw_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/hw_stat.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/hw_use.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/note_bank_mng.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_del.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_edit.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_edit_run.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_ex_ok.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_excel.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_file_del.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_in.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_in_run.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_stat.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/note_use.asp | - | 안 쓰는 화면 | 쪽지시험 — 과목 보기 탭에서만, 정할것(쪽지시험 빼기) 대상 | - | - |
| teacher/lect/exam/pop_preview.asp | /lect/lect_mng/[id]/bank/preview | 같음 | 미리보기 팝업 — 같음 | - | - |
| teacher/lect/exam/quiz_bank_mng.asp | /lect/lect_mng/[id]/bank?kind=중간고사/기말고사/퀴즈 | 레이아웃 다름 | 보기 전용은 같음. 옛 칸 「시험 구분 · 정답률」 없음, 새 칸 「배점」. 문제를 눌러 문항 보기(exam_edit) 안 됨 — 미리보기로만. 옛것은 「시험」 한 탭에 중간 · 기말을 함께, 새것은 탭을 나눔 | 작음 | - |
| teacher/lect/exam/quiz_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/quiz_edit.asp | - | 없음 | 은행 문항 한 개 보기(목록 버튼만) — 새것은 행을 눌러 열 수 없음(미리보기 창은 있음) | 작음 | - |
| teacher/lect/exam/quiz_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/quiz_ex_ok.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/quiz_excel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/quiz_file_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/quiz_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/quiz_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/quiz_stat.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/quiz_use.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/exam/schDisBank.asp | - | 없음 | 과목 단위 토론(생각나눔) · 학습심화활동(탐구활동) 문제 은행 보기 — 새것은 은행이 중간 · 기말 · 퀴즈만 | 중간 | 새 표 필요(question_bank 종류 넓히기) |
| teacher/lect/exam/schDisEdit.asp | - | 안 쓰는 화면 | 은행 자체가 새것에 없음(위 줄) | 작음 | - |
| teacher/lect/pra/fileDel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectCpy.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectDel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectEdit.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectEditDe.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectEditRun.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectIn.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectInRun.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectList.asp | /lect/pra/praLectList | 기능 다름 | 검색에 「교강사」 없음, 「실습 구분 · 성적 기준」 칸 추가, 정렬 최근 등록순 → 과목 번호순. 행을 눌러 보기는 같음 | 작음 | - |
| teacher/lect/pra/praLectSc.asp | /lect/pra/praLectList/[id] 「성적 기준」 | 기능 다름 | 반영 비율 6칸 · 출석미달 · 수료 점수는 있음, 평가 구성 · 평가 상세 구성(주차 일정) 없음 | 작음 | - |
| teacher/lect/pra/praLectScEdit.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectScEditRun.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectUse.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/praLectView.asp | /lect/pra/praLectList/[id] | 기능 다름 | 옛 탭 4개(마스터 · 기본 · 성적 · 과제) → 한 쪽. 맛보기 · 이수 구분 · 주차 · 설문 · 수료증 미리보기 없음 | 중간 | - |
| teacher/lect/pra/praLectViewDe.asp | /lect/pra/praLectList/[id] | 레이아웃 다름 | 기본 칸은 있음, 등록일 · 수정일 없음 | 작음 | - |
| teacher/lect/pra/praViewTab.asp | - | 레이아웃 다름 | 탭 없음 | 작음 | - |
| teacher/lect/pra/exam/hwCsv.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/exam/hw_bank_mng.asp | - | 없음 | 실습과목 「과제」 탭(실습 과제 은행 보기) — 새것 없음. 과제 은행은 정할것에 이미 있음 | 작음 | - |
| teacher/lect/pra/exam/hw_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/exam/hw_edit.asp | - | 안 쓰는 화면 | 은행이 새것에 없음(위 줄) | - | - |
| teacher/lect/pra/exam/hw_edit_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/exam/hw_ex_ok.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/exam/hw_excel.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/exam/hw_file_del.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/exam/hw_in.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/exam/hw_in_run.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/exam/hw_stat.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/lect/pra/exam/hw_use.asp | - | 안 쓰는 화면 | 교강사 화면에 이 기능을 여는 버튼이 없음(주석 처리 · 관리자 기능) — 옛것도 교강사는 못 씀 | - | - |
| teacher/studyMng/hw_ex_down.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/hw_mng.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/hw_mng.html | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/hw_rs_del_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_hw_rs.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_hw_rs.html | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_hw_sc_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_prog.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_prog.html | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_quiz_rs.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_quiz_rs.html | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_quiz_sc_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_test_rs.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_test_rs.html | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/pop_test_sc_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/quiz_ex_down.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/quiz_mng.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/quiz_mng.html | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/quiz_rs_del_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/study_certi_ex_down.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/study_certi_mng.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/study_certi_mng.html | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/study_log_del_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/study_log_ex_down.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/study_log_mng.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/study_log_mng.html | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/study_log_stat_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/test_ex_down.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/test_mng.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/test_mng.html | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/test_re_del_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/test_re_mng.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/test_re_ok_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/test_rs_auto_sub_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
| teacher/studyMng/test_rs_del_run.asp | - | 안 쓰는 화면 | 구판 수강 관리 — 메뉴는 /study/ 를 씀, 어디서도 안 부름 | - | - |
