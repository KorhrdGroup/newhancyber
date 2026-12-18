# 학습자 화면 전수조사 C1 — 옛 솔비스(user/stdMng · progress · test · lect) ↔ 새 홈페이지(12/17 운영본)

- 옛: `~/Documents/GitHub/hancyber/LMS/newHpsEdu/user/...` / 새: `~/Documents/newhancyber/src/...`
- 코드만 읽음(DB 접속 없음, 소스 안 고침). 정할것.md 0장 8개 · 이미 정한 것 · 일부러 바꾼 것(보안 · alert → 화면 안내 · 휴대폰 같은 IP 건너뜀 · 과제 4MB · MAC 검사 → PC 등록/같은 IP)은 빼고 판정
- 실행만 하는 파일(…Run · …Ok · ajax…)은 「그 기능이 새 사이트에 있는지」만 봄
- 판정: 같음 / 기능 다름 / 레이아웃 다름(새 디자인) / 없음 / 안 쓰는 화면 · 크기: 작음 · 중간 · 큼

| 옛 화면 경로 | 새 화면 경로 | 판정 | 무엇이 다른지 한 줄 | 크기 | DB 칸 필요? |
|---|---|---|---|---|---|
| stdMng/stdList.asp (나의 강의실 목록) | my-classroom/page.tsx · components/my-classroom/OngoingCourses.tsx | 기능 다름 | 옛은 수강 대기(goStd 345줄)·학습 기간 밖·반 미배정(242줄)·실습 사전서류 미완료(215·248줄)면 입장을 막는데 새는 늘 「강의실 입장」, 미배정이면 차수 교강사 이름을 보임(옛 「반 미배정」 192줄) | 중간 | 아니오 |
| stdMng/stdList.asp 검색 · 학기 탭 | OngoingCourses.tsx | 기능 다름 | 옛 과목명 · 수강 상태 · 수강 기간 검색, 진행 학기 탭이 새에 없음 | 작음 | 아니오 |
| stdMng/stdList_add.asp | - | 안 쓰는 화면 | 부르는 곳 없음 | - | - |
| stdMng/stdView.asp (과목 강의실) | my-classroom/[courseId]/page.tsx · CourseRoom.tsx | 레이아웃 다름(새 디자인) | 평가 카드 6개 → 평가 목록, 왼쪽 학기/과목 바꾸기 메뉴 없음, 「마이페이지」 바로가기 없음 | 중간 | 아니오 |
| stdMng/stdView.asp 653~720줄 (강의실 안 주차 출석 표) | /popup/attendance/[courseId] | 레이아웃 다름(새 디자인) | 옛은 강의실 본문에 1~15주 수강/미수강/시험 표, 새는 「출석 현황」 팝업에만 | 작음 | 아니오 |
| stdMng/stdView.asp 287·354·410·447·486·523줄 「해당없음」 | CourseRoom.tsx 평가 목록 | 기능 다름 | 반영 비율 0 인 평가를 「해당없음」으로 보이던 것이 새에 없음(평가가 없으면 줄 자체가 안 보임 — 확인 필요) | 작음 | 아니오 |
| stdMng/stdView.asp 주차 펼침(749줄~) | CourseRoom.tsx 강의 목록 | 레이아웃 다름(새 디자인) | 옛은 주차마다 그 주 평가 꼬리표 · 「중간/기말고사 진행 주차」 · 차시별 학습 시간/진도율%, 새는 주차/차시/제목/학습 시간/상태 표 | 작음 | 아니오 |
| stdMng/stdView-test.asp · stdView_renew.asp | - | 안 쓰는 화면 | 이름(test · renew), 부르는 곳 없음 | - | - |
| stdMng/stdPraView.asp (실습 강의실) | my-classroom/[courseId] (일반 강의실과 같은 화면) | 기능 다름 | 옛은 사전 서류 완료(080004) 전엔 입장 거절(69~71줄), 카드에 OT · 중간 · 최종 평가회 출석 · 현장방문평가 점수 · 실습일지(점수) · 실습평가 점수 · 과제. 새 CourseRoom.tsx 에는 실습 전용 카드가 없음(일정은 목록 카드 practiceSchedule 에만, 점수는 성적 보기 팝업에만) | 중간~큼 | 아니오 |
| stdMng/stdFinList.asp (종료 과목) | my-classroom/finished · FinishedCourses.tsx | 기능 다름 | 옛은 「학기 학습 기간이 끝난」 수강(24줄 std_edate < 오늘)을 종료로, 새는 수료/미수료 상태만 → 성적 확정 전 학기 끝난 「수강 중」은 진행 중 목록에 남음. 옛 학기 탭 · 과목명 · 수료여부 · 복습 기간 검색 없음 | 중간 | 아니오 |
| stdMng/stdFinView.asp · stdFinPraView.asp (복습) | my-classroom/[courseId] + lib/db/lessons.ts:124 | 기능 다름 | 옛 복습은 re_sdate~re_edate 안, 새는 review_end 만 봄(review_start 무시) | 작음 | 아니오 |
| stdMng/gradeResult.asp (성적 보기) | popup/grade/[courseId]/page.tsx | 기능 다름 | 옛 「학습자 평균 진도」(14·164줄) · 응시일 · 채점일 칸이 새에 없음. 새는 강의 평가가 남으면 성적을 막음(lib/db/surveys.ts:107) — 옛 gradeResult 는 설문 확인이 주석(283~284줄) | 작음 | 아니오 |
| inc/scoreSub/ajaxAppealModal.asp · appealIn.asp (결과 창 안 이의신청) | my-page/appeals/new (새 탭) | 레이아웃 다름(새 디자인) | 옛은 결과 팝업 문항 옆 모달, 새는 마이페이지 신청서 | 작음 | 아니오 |
| stdMng/popStd.asp · popReview.asp (학습창) | popup/lesson/[courseId]/[lessonId] · LessonPlayer.tsx | 레이아웃 다름(새 디자인) | 옛 학습창 옆 칸의 학습 공지 · 자료실 · Q&A(목록/보기/쓰기/고치기/지우기) 가 새 학습창엔 없음 — 같은 기능은 마이페이지 학습 게시판에 | 중간 | 아니오 |
| stdMng/ajaxQnaIn/Edit/Del · ajaxStdBbsView · ajaxStdBbsAttcDel · ajaxViewCnt | lib/db/studyQna.ts · myQuestions.ts | 같음 | 쓰기 · 고치기 · 지우기 · 첨부 · 조회수 모두 있음(위치만 마이페이지) | - | 아니오 |
| stdMng/ajaxStdBbsList.asp | - | 안 쓰는 화면 | 부르는 곳 없음(확인 필요 — popStd 가 문자열을 조립해 부를 수도) | - | - |
| progress/ajax_start · set · end · close_pro.asp | popup/lesson/progress (sendBeacon) · lib/db/lessons.ts | 같음 | 12/16 출석 인정 기간 · 끊김 복구까지 맞춤 | - | 아니오 |
| stdMng/myProgress.asp | - | 안 쓰는 화면 | 부르는 곳 없음 | - | - |
| stdMng/warningInfo.asp (시험 전 다시 로그인 — 아이디/비번 · 공동 인증서 · 간편인증) | popup/exam/.../notice (유의사항만) | 없음 | 옛 중간고사는 Arena 앱(inc/jangwon) → warningInfo, 기말은 바로 warningInfo. 정할것 0장 「본인 인증 · 간편 로그인 · 시험 보안 프로그램」에 걸려 있어 보고 대상 아님 | 큼 | - |
| stdMng/warningInfo_bak · warningInfo-test · warningInfoNew.asp | - | 안 쓰는 화면 | 이름 · 부르는 곳 없음 | - | - |
| stdMng/secure-exam-issue/entry/heartbeat · client-download | - | 없음 | 시험 보안 프로그램(정할것 0장) — 보고 대상 아님 | 큼 | - |
| stdMng/secure-exam-complete · secure-exam-client-event | - | 안 쓰는 화면 | 부르는 곳 없음 | - | - |
| stdMng/midParser.asp · finalParser.asp (시험지) | popup/exam/[courseId]/[examType] · ExamSheet.tsx | 기능 다름 | 옛은 빈 문항이 하나라도 있으면 제출 막음(midParser 717~730줄 「n번 정답을 선택해 주세요」), 새는 「아직 n문항을 풀지 않았어요」 안내 뒤 그대로 제출(ExamSheet.tsx:298) | 작음 | 아니오 |
| stdMng/ajaxMidIn · ajaxFinalin · midSub · finalSub | lib/db/assessments.ts (saveExamDraft · submitExam) | 같음 | 고를 때마다 저장 · 시간 끝 자동 제출 · 늦은 제출 「비정상 종료」 | - | 아니오 |
| stdMng/quizParser.asp | popup/exam/[courseId]/quiz | 기능 다름 | 빈 문항 제출 막기 차이(quizParser 402줄) — 시험지와 같음 | 작음 | 아니오 |
| stdMng/popQuizList.asp (퀴즈 회차 목록) | CourseRoom.tsx 평가 목록 | 기능 다름 | 옛은 비정상 종료 퀴즈에 「초기화」(1회 다시 응시, ajaxQuizRe — QUIZ_RS is_del · QUIZ_RS_LOGS) · 「이어보기」, 2번째부터 「비정상종료」 막힘(97~105줄). 새는 학습자 초기화 없음 — lib/db/assessments.ts:249 「관리자가 재응시 · 추가 시험(정할것 1)」. 정할것에 이미 있으면 빼도 됨(확인 필요) | 중간 | 예(초기화 기록 — 1회 제한용) |
| stdMng/ajaxQuizRe · ajaxExamRe · ajaxQuizAns | - | 없음 | 위 「초기화」 실행 파일 | 작음 | 예 |
| stdMng/testParser.asp · midParser_bak · finalParser_bak · midSub_bak · finalSub_bak | - | 안 쓰는 화면 | 이름 · 부르는 곳 없음 | - | - |
| stdMng/notePop → popNoteList · noteParser · noteSub · ajaxNoteAns (쪽지시험) | - | 안 쓰는 화면 | stdView.asp 1127줄에 함수만, note_ev_el 이 화면에 안 찍히고 관리자 쪽 쪽지시험 코드도 주석(mng/lect/lect_cls_mng.asp 429줄) — 확인 필요 | - | - |
| stdMng/popHwList.asp · hwParser.asp · hwSub.asp (과제) | popup/assessments/[courseId]/assignment | 레이아웃 다름(새 디자인) | 옛 회차 목록 팝업 → 새는 평가 하나씩. 파일 제출 · 다시 내기 · 안내 파일 같음 | 작음 | 아니오 |
| stdMng/popHwDetail.asp · debatepopup.asp | - | 안 쓰는 화면 | 디자인 견본(「과목명」 · 「JAVA 프로그래밍」 고정 글), 부르는 곳 없음 | - | - |
| stdMng/popDisList · disRsList · disRsView · disRsIn/Edit/Del · comm* (토론) | popup/assessments/.../discussion · post/[id] | 같음 | 12/14 맞춤(제목 · 조회수 · 댓글) | - | 아니오 |
| stdMng/popSchDisList · schDisRsIn · schDisRsInRun · schDisRsEditRun (탐구활동) | popup/assessments/.../activity · WriteForm.tsx | 기능 다름 | 옛 탐구활동은 「제목 + 내용」(schDisRsIn 71·80줄), 새 WriteForm 은 내용만(59~62줄) | 작음 | 아니오(submissions.title 있음, 049) |
| stdMng/survList.asp (수요 조사) | my-page/surveys/demand | 기능 다름 | 옛은 참여한 설문을 눌러 「내 응답 보기」(survRs.asp), 새는 참여 완료면 버튼이 꺼짐(demand/page.tsx 56~63줄) | 작음 | 아니오 |
| stdMng/lectSurvList.asp (과정 만족도) | my-page/surveys/page.tsx | 기능 다름 | 위와 같음 — 내 응답 보기 없음(surveys/page.tsx 65~72줄) | 작음 | 아니오 |
| stdMng/survParser · survSub (설문 응답) | popup/survey/[courseId] · my-page/surveys/demand/[id] | 같음 | 12/16 기말 · 14주차 막기까지 | - | 아니오 |
| stdMng/survRs.asp (내 응답 보기) | - | 없음 | 위 두 줄의 원인 | 작음 | 아니오 |
| stdMng/payList.asp (결제 현황) | my-page/payments/page.tsx | 기능 다름 | 옛 「결제 상태」 검색(130줄) 없음 | 작음 | 아니오 |
| stdMng/payView.asp (결제 상세) | popup/payment/[paymentId] | 레이아웃 다름(새 디자인) | 옛 마이페이지 화면 → 새 팝업. 총 금액 · 할인 · 결제 금액 · 환불 · 신청일/결제일 · 과목별 칸은 있음 | 작음 | 아니오 |
| stdMng/payView_new.asp · payCancel.asp · payDel.asp | - | 안 쓰는 화면 | payView_new 를 부르는 곳 없음, payCancel/payDel 은 그 화면만 부름 | - | - |
| stdMng/popPayRefund.asp → popPayRefundApl(Run) (환불 신청) | popup/refund/[paymentId] · RefundForm.tsx | 레이아웃 다름(새 디자인) | 옛 「안내 + 동의 → 신청서」 2단계, 새는 한 화면(동의 체크 포함). 과목 · 금액 · 사유 · 계좌 같음 | 작음 | 아니오 |
| stdMng/payRefundList.asp · payRefundDe.asp (환불 내역) | my-page/payments/refund/page.tsx | 기능 다름 | 옛은 환불 접수(003004)일 때 학습자가 「환불 취소」(payRefundDe 146~151줄 → refundDel.asp), 새는 취소 없음(결제 상세 버튼만, refund/page.tsx:84). 환불 상태 검색도 없음 | 중간 | 아니오 |
| stdMng/refundDel.asp | - | 없음 | 위 「환불 취소」 실행 — REFUND is_del · 줄/결제 상태 결제 완료로 되돌림 | 중간 | 아니오(refunds 상태로 가능 — 확인 필요) |
| stdMng/refundIn.asp | lib/db/refunds (createRefund) | 같음 | | - | 아니오 |
| stdMng/scholarshipList · scholarshipIn(Run) (장학 신청) | popup/scholarship/[paymentId] · my-page/payments/scholarship | 같음 | 신청 · 목록 있음 | - | 아니오 |
| stdMng/scholarshipView · scholarshipEdit(Run) · scholarshipDel | my-page/payments/scholarship/page.tsx | 기능 다름 | 옛은 신청 중 · 확인 중(072001/072002)일 때 학습자가 「수정」 · 「삭제하기」(scholarshipView 257~260줄), 새는 없음(scholarship/page.tsx:124 결제 상세만) | 중간 | 아니오 |
| stdMng/couponList.asp (쿠폰) | my-page/coupons · CouponHistory.tsx | 레이아웃 다름(새 디자인) | 옛 「보유한 쿠폰」 · 「사용한 쿠폰」 표 2개 → 새는 표 1개 + 상태 칸 | 작음 | 아니오 |
| lect/ajaxCpnIn · ajaxCpnView (쿠폰 등록 · 보기) | CouponHistory.tsx · cart 쿠폰 | 같음 | | - | 아니오 |
| stdMng/pcList.asp · pcListIn · pcListDel (학습자 PC 등록) | my-page/pc · PcList.tsx | 기능 다름 | 옛은 등록 전 「개인정보 수집·이용 동의서」(수집 항목 · 목적 · 보유 기간) 체크 필수(120~151줄), 새 PcList.tsx 에 동의 칸 없음. MAC 「접속 주소 확인」은 일부러 바꾼 것 | 작음 | 아니오 |
| stdMng/ajaxMacChk.asp | - | 같음(일부러 바꿈) | MAC → 쿠키 기기 등록 | - | - |
| stdMng/exception.asp (공인인증서 예외) · absentApply.asp (공결 · 추가시험) | my-page/exceptions · my-page/absence | 같음 | 학기 · 과목 · 사유 · 기간 · 주차 · 증빙(11/30 · 12/10) | - | 아니오 |
| stdMng/dupPcApply.asp (중복 PC) | my-page/exceptions/duplicate-pc | 같음(일부러 바꿈) | 옛은 공인인증서 예외와 같은 폼, 새는 009 규칙(경우 · 함께 쓰는 사람 · IP) | - | - |
| stdMng/excList.asp · excView.asp (신청 결과) | my-page/exceptions/results · absence/results | 기능 다름 | 옛은 상태 「신청」(058001)일 때 학습자가 「수정」 · 「삭제」(excView 241~244줄 → excEdit · excDel · excFileDel), 새는 보기만(exceptions/actions.ts 에 applyException 하나) | 중간 | 아니오 |
| stdMng/excEdit · excEditRun · excDel · excFileDel | - | 없음 | 위 실행 파일 | 중간 | 아니오 |
| stdMng/ajaxExcCls · ajaxLectClsNum | my-page/exceptions 폼 | 같음 | | - | - |
| stdMng/ajaxSchLectCls.asp | - | 안 쓰는 화면 | 부르는 곳 없음 | - | - |
| stdMng/stdConfirmList · stdScProvList · stdCertList · stdPayProv · popStdProv · popStdScProv · popStdPayProv | my-page/certificates/* · popup/print/* | 같음 | 12/16 맞춤 | - | 아니오 |
| stdMng/certTab · certDocTab | MyPageShell 탭 | 레이아웃 다름(새 디자인) | 탭 묶음만 | - | - |
| stdMng/certGradepopup · certCoursepopup · certPaymentpopup | - | 안 쓰는 화면 | 부르는 곳 없음 | - | - |
| stdMng/questionList · questionView · questionIn/Edit/Del (1:1 문의) | my-page/inquiries | 기능 다름 | 옛 제목 · 내용 검색 없음. 목록 → 보기 화면이 펼침 목록으로(레이아웃) | 작음 | 아니오 |
| stdMng/stdQuestionList · stdQuestionVIew (학습 Q&A) | my-page/study-board/qna | 기능 다름 | 검색 없음(위와 같음) | 작음 | 아니오 |
| stdMng/stdBbs/bbsList · bbsView · bbsIn/Edit/Del · bbsFileDel · ajaxSchCls (학습 게시판) | my-page/study-board · StudyBoardList.tsx | 같음 | 학기 · 과목 · 제목/내용 검색(StudyBoardList.tsx 24·68·76줄) | - | 아니오 |
| stdMng/stdBbs/bbsRview.asp | study-board/post/[id] | 같음 | 답변 보기(옛 이름 bbsRView 로 부름) | - | - |
| stdMng/bbsAppealList · appealView · appealDel (성적 이의신청) | my-page/appeals | 기능 다름 | 옛은 「신청」(083001)일 때 학습자가 「삭제하기」(appealView 202~204줄 → appealDel), 새는 신청만(appeals/actions.ts applyAppeal 하나) | 작음 | 아니오 |
| stdMng/appeal/appealEtcList · View · In(Run) · Edit(Run) · Del (기타 이의신청) | my-page/appeals/etc | 기능 다름 | 옛은 신청 상태일 때 수정 · 삭제, 새는 없음 | 작음 | 아니오 |
| stdMng/bbsAppealIn · bbsAppealView · bbsAppealEdit(Run) · bbsAppealDel · bbsAppealFileDel · bbsAppealInRun | - | 안 쓰는 화면 | bbsAppealIn/View 를 부르는 곳 없음(성적 이의신청은 결과 창 모달로 만듦) | - | - |
| stdMng/pra/popPraMain.asp (실습 사전 서류 목록) | popup/practice-documents/[courseId] | 같음 | 12/11 · 12/16 맞춤(서류 상태 · 댓글 · 마지막 댓글일) | - | 아니오 |
| stdMng/pra/popPraComp · popPraPerInfo · popPraProfile · popPraChart · popPraPlace · popPraReport + praCompRun · praPerIn · praProfileIn · praChartIn · praPlaceIn · praReportIn · praCityIn · praComm* | popup/practice-documents/[courseId]/[doc] | 같음 | 서류마다 파일 · 내용 · 댓글 · 양식 받기 · 이수 과목 · 지역 | - | 아니오 |
| stdMng/pra/popPraPrev.asp · popPrauseper.asp | - | 안 쓰는 화면 | 부르는 곳 없음(popPrauseper 는 과목명 고정 견본) | - | - |
| test/fullcal · zoom_api_test 등 6개 | - | 안 쓰는 화면 | 시험용 | - | - |
| lect/lectClsList.asp (수강신청) | course-registration/register · RegisterContent.tsx | 기능 다름 | 옛 과목명 검색(131줄 schClsByLectNm) 없음. 학기 탭 · 카테고리 탭 · 맛보기 · 강의계획서 · 장바구니는 있음 | 작음 | 아니오 |
| lect/ajaxChkCart.asp (담기 전 검사) | lib/db/cart.ts · app/course-registration/cart/actions.ts | 기능 다름 | 옛은 「한 학기 8과목(24학점) · 1년 14과목(42학점) 넘으면 확인 받고 담기」(lectClsList 1186~1196줄, ajaxChkCart 28~29줄)와 「같은 과목(다른 학기 포함)을 수강한 내역이 있으면 막기」(1198~1200줄, 24줄 lect_idx 기준). 새는 같은 「차수」만 막음(lib/db/payments.ts:88~91), 학점 한도 안내 없음 | 중간 | 아니오 |
| lect/cart.asp · cart_m.asp (장바구니) | course-registration/cart | 기능 다름 | 옛은 「모든 과목의 강의계획서를 확인해 주세요」 — 장바구니 과목마다 강의계획서를 열어 봐야 결제로 넘어감(cart.asp 790~805줄, CART.read_std_plan · /inc/study_plan.asp mode CART). 새는 이 조건 없음 | 중간 | 예(cart_items 에 「강의계획서 봄」 칸) |
| lect/ajax_cart_in · ajax_cart_del · cart_del | lib/db/cart.ts | 같음 | | - | 아니오 |
| lect/pay.asp · pay_m.asp · pay_run.asp (결제하기) | course-registration/payment · PaymentForm.tsx | 같음 | 실명인증 → 주민번호 입력(12/8)으로, 카드는 정할것 0장 | - | - |
| lect/nicePayCard · mobNicePayCard | - | 없음 | 카드 결제(정할것 0장) — 보고 대상 아님 | 큼 | - |
| lect/choice_m.asp | course-registration/register (휴대폰 폭) | 레이아웃 다름(새 디자인) | 휴대폰 전용 고르기 화면 → 반응형 한 화면 | 작음 | 아니오 |
| lect/choice_old.asp · payLogs/log_20260825.txt | - | 안 쓰는 화면 | 이름(old) · 로그 파일 | - | - |
| lect/ajax_lect_cls_info · ajaxLectCate2Sch | lib/courses.ts getRegisterData | 같음 | | - | - |
| lect/render/social · health · childcare.asp + ajaxCoun.asp (랜딩 페이지 · 랜딩상담) | - (consultations source 「랜딩상담」 값만 있음 — lib/db/consultations.ts:11) | 없음 | 사회복지 · 건강가정 · 보육 랜딩 3장 + 상담 신청. 옛 메뉴에서 실제로 닿는지는 확인 필요(부르는 곳은 안 쓰는 payView_new.asp 116~118줄뿐 — 광고 링크로만 쓸 수도) | 중간 | 아니오 |
