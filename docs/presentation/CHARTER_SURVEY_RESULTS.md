# Q4 정관 관련 설문 결과

`/quarter/2026-q4`의 기존 13장 뒤에 다음 3장을 추가한다. 원래 MDX 본문, 기존 7개 설문 요약의 대상·집계·디자인 및 발표 댓글을 유지한다.

| 번호 | 앵커 | 문항 | 고정 poll_id |
|---|---|---|---|
| 14 | charter-contributions | 미납과 지분 처리 Q1~Q4 | 15~18 |
| 15 | charter-withdrawal | 탈퇴와 정산 기준 Q5~Q9 | 19~23 |
| 16 | charter-financing | 토지 구입 후 자금조달 Q10~Q13 | 24~27 |

## 데이터와 공개 조건

- `lib/presentation/charter-survey-data.ts`는 서버 회원 인증 후 기존 관리자 세션을 검사한다. URL/query flag로 미리보기를 허용하지 않는다. 새로운 API·인증 방식·DB 객체를 만들지 않는다.
- 기존 `get_poll_catalog` RPC의 현재 선택 집계와 DB `server_time`을 사용한다. 객관식 원천은 `poll_choice_selections.is_selected=true`다. `(poll_id, participant_id, option_id)` PK가 보기별 중복을 막으며, RPC의 응답자 집계는 `count(distinct participant_id)`다. 과거 `votes` 이벤트를 집계에 섞지 않는다.
- 전체 대상은 `participants.is_active=true`의 정확한 HEAD count다. 기존 7개 요약의 전체 등록 회원 분모는 변경하지 않는다.
- 고정 13건/분기/단일선택/보기 수/보기 ID·순서/비음수 정수/보기 합계=응답자 수=total_votes/응답자≤활성회원/공통 DB시각을 검증한다. 마지막 RPC를 재조회하여 숨김·재개·메타데이터 변경 시 결과를 보류한다. 옵션과 활성회원은 조회 시점 값이며, DB 스키마를 바꾸는 트랜잭션/RPC는 추가하지 않는다.
- `PresentationCharterResults`가 loader를 한 번 호출하여 세 장에 동일한 최종 집계 객체와 KST 시각을 전달한다. 회원 간 공유 캐시는 없다. 이름·UUID·개별 선택·주관식 응답은 새 결과 모델에 포함하지 않는다.
- 일반 회원은 모든 대상의 기존 공개 조건이 충족될 때 결과를 본다. 미충족 시 세 장에 ‘마감 후 공개’ 안내만 표시한다. 관리자도 숨김/누락 설문은 보류하며, 마감 전 결과는 ‘관리자 미리보기’로 표시한다. 실패를 0명으로 표시하지 않는다.
- 질문·보기 원문을 DB 순서대로 전부 표시한다. 0명 보기 유지, 응답자 기준 막대, 모든 공동 최다 강조, 활성회원 분모, 출처·중간 집계·의견 수렴과 정식 의결의 구분을 표시한다. Q2/Q9 합산 해석과 Q12 과반 여부 등 분석도 같은 수치에서 계산한다. 운영 수치는 코드/공개 fixture에 하드코딩하지 않는다.

## 파일과 검증

- 모델/분석: `lib/presentation/charter-survey.ts`; 서버 조회: `charter-survey-data.ts`.
- 화면: `components/presentation/PresentationCharterResults.tsx`; 기존 MDX 등록 후 요약 바로 뒤 삽입. CSS는 `.presentation-theme` 아래 신규 charter 영역으로만 한정한다.
- Node 회귀: `tests/presentation-charter.test.mjs`의 별도 합성 데이터. 기존 설문 테스트를 유지하며 공개 조건·유효성·동률·0명·분석 변경을 검증한다.
- 로컬 HTTP/Chrome: `node --experimental-strip-types tests/integration/member-auth.mjs --production --charter-survey --browser`. 회원/관리자 로그인·로그아웃, 공개 전 차단·공개 후 노출·동시 재개/수정·오류를 검사한다. 기존 발표/표준 브라우저의 장 수는 16으로 갱신하고 원래 13번째 요약의 위치/내용 assertion을 유지한다.
- 실제 운영 집계 검산은 읽기 전용 SELECT로 수행한다. 개인정보 없는 aggregate snapshot을 ignored `.verification/charter-review/actual-snapshot.json`에만 보관하고 `CHARTER_REVIEW_SNAPSHOT`으로 격리 fixture에 주입한다. 이 경우에도 세션/회원 식별자는 합성이며 실제 운영 회원 로그인을 의미하지 않는다. 앱 코드에는 이 환경변수나 fixture 경로가 없다.
- Chrome에서 390/768/1440/1920×1080 읽기·발표 모드, 13질문·42보기 전체 DOM/순서/합계/0·동률/공통시각, 기존 요약의 신규 CSS 적용 전후 PNG 동일성, 목차·이전/다음·키보드·native fullscreen·낮은 높이 스크롤과 예외/hydration을 확인한다. 원문/그림이 포함된 원래12장과 기존 요약/loader/model은 Git 원본과 동일하다.
- 스크린샷·측정·집계·보고서는 `.verification/charter-review/`에만 보관한다. 실제 운영 회원 E2E와 Vercel Preview 회원 로그인이 로컬 검사와 다르다는 점을 구분한다. Production 투표 상태/공개 설정/데이터/DB·Storage·환경변수는 변경하지 않는다.

기존 환경의 Next16.4.2 build는 컴파일 후 보안 업그레이드 안내로 한 번 중단됐다. 동일 명령의 재시도는 성공했고, 경고 억제·검사 우회는 하지 않았다. 의존성 업그레이드는 이 발표자료 변경에 섞지 않았다.

2026-12-12 완료: unit140/관련unit8/typecheck/lint(기존 PostCSS 경고1)/conflict/check:presentations/build PASS. 표준 test:browser의 합성 HTTP24그룹+Chrome 및 기존 발표40검사 PASS. 신규 합성 HTTP11검사/실제 읽기전용 집계 기반 격리 Production-mode HTTP·Chrome88검사 PASS. 읽기모드의 출처 표시도 4개 너비 모두 검사했다. 최초 HOME 순서 실패는 미병합 PR10의 동일한 Suspense 대기 보완만 재사용해 해결했으며 제품 HOME과 assertion은 보존했다.

PR11에서 CI/Preview를 확인한다. 최초 문서HEAD의 CI48940627902 SUCCESS 및 Vercel Preview READY를 확인했다. Preview 필수5변수는 모두production 전용이어서 `/access`·발표경로503/비회원 API401로 차단된다. 환경값을 복사하지 않았으며 Preview 실제회원 E2E는 NOT TESTED다. 실제 화면 검증은 로컬 합성 인증으로 수행했다. Production 배포/DB·정책 변경은 없다.
