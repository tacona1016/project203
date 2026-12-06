# Behavior-preserving refactoring plan

기준 main `64af90bc`, 브랜치 `refactor/codebase-structure-cleanup`, 독립 worktree `.verification/refactor-codebase`.

## 순서와 커밋 경계

1. 기존 전체 테스트 기준선 → Golden Master(API/DOM/화면/요청 수) record → audit/plan/측정 도구와 비교 harness 커밋. 제품 코드는 아직 바꾸지 않는다.
2. Phase 1: 도메인 무관 날짜 함수 3개를 `lib/date-time.ts`로 옮기고 `lib/polls.ts`의 기존 export를 보존한다. 별도 커밋으로 검증한다. 함수 본문·예외·타임존은 그대로 둔다.
3. Phase 2a: `DatabaseId`를 `lib/database-id.ts`로 옮겨 BOARD↔Supabase 타입 순환만 끊는다. 기존 `lib/supabase/types.ts`의 export는 재수출한다. 별도 커밋.
4. Phase 2b: `boardFeatureResult`를 `lib/board/result.ts`로 옮기고 engagement의 기존 export를 재수출한다. image-data는 결과 모듈을 직접 참조한다. 함수 본문·호출 위치·인증·RPC는 그대로 둔다. 별도 커밋.
5. Phase 3: `components/interactive/BallotFeedback.tsx`에 완전히 동일한 feedback 타입/렌더만 모은다. 두 폼의 state/refs/이벤트/문구/CSS는 그대로 둔다. DOM·화면 비교를 통과해야 커밋한다.
6. Phase 4: 실제 변경 경로/구조·최신 운영 metadata를 문서화하고, 측정·전체 회귀·Golden Master compare·Route Manifest를 대조한다. 기존 fixture는 이미 공유되고 있어 추가 계층을 만들지 않는다. 검증된 브랜치를 push하고 PR/CI/Preview를 확인한다.

위 항목은 새 기능이 아니다. 파일 전체 이동/삭제는 없고 위 선언들만 이동한다. Git 로그에서 타입/함수 배치 변경과 JSX 공통화, 검증 도구, 문서 커밋을 분리한다. 불필요한 미사용 후보 삭제와 대형 파일 분해는 하지 않는다.

## 변경하지 않는 영역

- `app/**` Next route 파일, 모든 기존 URL/method/request/response/status/cache 정책 및 proxy.
- `lib/auth/**` 인증/쿠키/권한 검사와 30일/8시간 세션.
- DB 쿼리/RPC/재시도/왕복 횟수·순서·트랜잭션, `is_selected=true` 집계, 알림 Trigger/RPC/설정/활성화 시각.
- `supabase/**` 전체, 실제 회원 UUID/데이터/사진/운영 Storage·RLS/환경변수.
- MDX 원문·슬라이드 13장·분석 계산·프레젠테이션 컴포넌트/디자인·모든 CSS/자산.
- 투표/게시판/알림/프로젝트의 서로 다른 오류/복구 정책, 기존 상태 머신과 loading/Suspense.
- GitHub Actions, 패키지/lockfile, Vercel 설정 및 Production 배포/병합.

## 검증

각 제품 변경마다 관련 Node tests → typecheck/lint → 관련 합성 API/browser → 기준선 비교를 수행한다. 타입만 바꾸는 변경은 타입 검사와 전체 단위 검사가 중심이며, runtime mapper·UI 변경은 기존 BOARD/투표·브라우저 검사를 추가한다. 원인 불명 실패가 있으면 다음 단계로 넘어가지 않는다.

최종: conflict/publication, npm test/typecheck/lint/build, test:integration/browser/production, 알림 합성 API·Playwright, 투표 사진/생성/선택 제한 focused 검사를 실행한다. 기존 assertion/테스트는 삭제·skip하지 않는다.

Golden Master는 기존 member-auth의 localhost 합성 setup만 사용한다. `--production --refactoring-golden`과 `REFACTOR_GOLDEN_MODE=record|compare`로 실행한다. record에 `--baseline-ref=64af90bcf99063e18eeca76aa66da2dcc72c1eab`을 추가하면 Git의 정확한 기준 제품 파일을 합성 복사본에만 덮어써 재생한다. 실제 checkout/환경 파일/사용자 데이터는 바꾸지 않는다. 설치된 Playwright core 경로는 테스트 프로세스의 `PLAYWRIGHT_MODULE`에 지정할 수 있다. 320/390/768/1440/1920px와 13경로의 DOM/PNG/너비/API 요청을 대조한다.

비결정성 조사에서 같은 DOM의 시각 mask 경계 10픽셀, 발표 집계 시각, Suspense transport 주석, React 자동 ID, hydration 전후 native pageshow의 차이를 확인했다. 두 합성 protocol 서버에만 `golden-clock.mjs`를 preload하여 생성/수정 시각과 유효한 합성 UUID를 고정한다. 같은 시각의 UUID 동점도 제어하되 원본 정렬을 그대로 실행한다. Next·회원 토큰·브라우저 타이머에는 적용하지 않는다. 비교는 합성 wall-time 라벨만 고정하고(정적 공개일은 보존), UUID 알림 ID/정상 전송용 React 주석/자동 ID만 정규화한다. 오류·대기 상태 주석은 제거하지 않는다. 자동 ID의 고유성과 label/ARIA 연결 관계는 일관된 ID mapping으로 보존한다. 정적 캡처에서 native focus/pageshow만 제어한 뒤 hydration 후 명시적 pageshow 1회를 보내 요청 수를 비교한다. 실제 focus/가시성/300초/읽음/로그아웃은 제어하지 않는 별도 browser/알림48검사로 검증한다. 실제 댓글 anchor/회원 식별·순서/권한/수치는 보존한다. 쿠키 값/토큰/실제 데이터/브라우저 저장소는 저장하지 않는다. 최초 캡처/실패 산출물도 ignored 경로에 보존한다.

측정 도구는 모든 비ignored tracked/untracked 파일을 읽으므로 기준/최종의 측정 시점을 명시한다. 제품과 검증 도구 LOC를 분리하고, 6행 중복 window는 겹침 포함 기준을 유지한다. Route Manifest는 경로/매핑을 비교한다. 서버 전용 경계는 타입 import 소거와 build의 secret canary 검사로 보강한다.

## 중단·복구

새 테스트 실패/API·권한·집계·DOM·화면·네트워크 차이/빌드·hydration 오류가 있으면 해당 변경만 수정하거나 그 커밋을 revert한다. 기존 정상 Golden Master를 새로운 실패 출력으로 덮어쓰지 않는다. 테스트 완화/Skip/강제 reset/clean/force push는 사용하지 않는다. 기존 worktree·dirty 파일은 그대로 둔다.

운영 DB나 Production을 변경하지 않으므로 데이터 restore/migration/운영 rollback은 이 계획의 복구 수단이 아니다. Preview의 실제 회원 검증이 접근 제한으로 불가능하면 CI·빌드·합성 검증과 구별해 NOT TESTED로 보고하고 보호 설정을 완화하지 않는다. PR 병합과 Production은 사용자 검토 후 결정한다.
