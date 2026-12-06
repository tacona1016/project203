# 기능 보존 리팩터링 결과

2026-12-07 재개 후 최종 로컬 회귀 15단계가 모두 통과했다. PR/CI/Preview의 원격 확인은 아래 Git 절에 별도로 기록한다.

기준: `64af90bcf99063e18eeca76aa66da2dcc72c1eab`. 제품 코드 최종 커밋: `7f10565`.

## 1. 요약

| 항목 | 실제 결과 |
| --- | --- |
| 조사 대상 | 기준선 382파일 전수 inventory/지문/참조 조사 |
| 변경 파일 | 총31: 기존19 수정, 신규12 추가 |
| 제품 코드 | 기존13 수정, 신규4 추가 |
| 파일 이동 / 삭제 | 0 / 0. 선언 이동과 파일 전체 이동을 구분함 |
| 중복 제거 | 투표 feedback 렌더2→1, Feedback 타입2→1 |
| 구조 개선 | 날짜만 쓰는6곳의 Poll 도메인 의존 제거, 타입 순환1→0, 이미지→좋아요 모듈 의존 제거 |

코드량 감소를 목표로 하지 않았다. 제품 LOC는21행 늘었고, 검증 도구/테스트는353행 늘었다. 대신 책임이 분명한 모듈4개와 전후 비교 근거를 얻었다. 인증/조회/상태 머신을 통합하거나 대형 파일을 억지로 나누지 않았다.

## 2. Before / After

| 항목 | Before | After | 변화 |
| --- | ---: | ---: | ---: |
| 전체 비ignored 파일 | 382 | 394 | +12 |
| 총 소스 파일 | 284 | 292 | +8 |
| 소스 LOC | 14,040 | 14,414 | +374 |
| 제품 소스 파일 | 202 | 206 | +4 |
| 제품 LOC | 8,654 | 8,675 | +21 |
| 평균 소스 모듈 행수 | 49.44 | 49.36 | -0.08 |
| 평균 제품 모듈 행수 | 42.84 | 42.11 | -0.73 |
| 6행 중복 window | 42 | 42 | 0 |
| feedback 렌더 / 타입 정의 | 2 / 2 | 1 / 1 | 각각 -1 |
| 200행 이상 소스 파일 | 7 | 7 | 0 |
| 타입 포함 순환 SCC | 1 | 0 | -1 |
| 런타임 순환 SCC | 0 | 0 | 0 |
| 외부 정적 참조 없는 export 후보 | 140 | 140 | 0 |
| 단위 테스트 | 136 PASS | 138 PASS | +2, fail/skip0 |
| Build | PASS | PASS | 유지 |
| Next 경로 / API 경로 | 55 / 36 | 55 / 36 | Manifest 동일 |
| 전체 client JS 파일 | 23 | 23 | 0 |
| 전체 client JS bytes | 1,040,044 | 1,030,487 | -9,557 |
| client JS gzip 환산 합계 | 340,827B | 337,706B | -3,121B (약0.92%) |
| 65화면의 API 요청 합계 | 175 | 175 | 0 |

LOC는 공백/주석을 포함한 물리적 행수다. `.ts/.tsx/.mjs/.cjs/.js/.jsx/.mdx/.css`를 세며 문서/SQL/SVG/JSON은 제외한다. 제품 범위는 `app/components/lib/data`와 실행 설정4개다. 평균 감소는 작은 책임 모듈 추가의 영향도 포함한다. 중복 window는 6행/220자 이상 trim 일치, 겹침 포함이며 독립 clone 수나 중복률이 아니다. export 후보는 Next 진입점/내부 타입/동적 참조를 포함하므로 실제 미사용 수가 아니다. 삭제 근거로 사용하지 않았다.

JS 크기는 한 번의 로컬 Production build 전체 산출물과 파일별 gzip 합이다. 한 페이지의 실제 전송량이나 로딩 속도를 측정한 값은 아니다. 요청 수는 native lifecycle을 통제한 동일 합성 화면 시나리오이며 각 화면의 method/URL/횟수까지 동일했다. 실제 Supabase 요청 수/실측 페이지 속도/실측 API 응답 bytes는 별도 미측정이다.

상위10파일(After): globals.css1327, member-auth.mjs372, Q4 MDX325, PollEditor245, PollForm220, member-browser219, supabase/types202, polls-server192, refactoring-golden176, presentation-polls-browser173행. 기존 상위7개 파일은 유지했다.

## 3. 실제 변경과 Git 이력

| 커밋 | 변경 | 파일 |
| --- | --- | --- |
| bd3a472 | 날짜3함수 본문 이동, 기존 export 유지 | `lib/date-time.ts`(신규), `lib/polls.ts`; `components/admin/ProjectAdmin.tsx`, `components/board/BoardComments.tsx`, `BoardDraftTools.tsx`, `components/home/LatestNotices.tsx`, `UpcomingEvents.tsx`, `components/interactive/TextResponses.tsx` |
| a301edf | DatabaseId 선언 이동, 타입 순환 제거, 기존 export 유지 | `lib/database-id.ts`(신규), `lib/board/types.ts`, `lib/supabase/types.ts` |
| adf463d | BOARD mapper 소유권 분리, 기존 export 유지 | `lib/board/result.ts`(신규), `lib/board/engagement.ts`, `lib/board/image-data.ts` |
| 7f10565 | 순수 feedback p/타입만 공유 | `components/interactive/BallotFeedback.tsx`(신규), `PollForm.tsx`, `TextBallot.tsx` |
| 9f3ad28 / 403d940 | 기존 browser 대기를 실제 조건/요청 latch로 보완, assertion 유지 | `tests/integration/compact-browser.mjs`, `notifications-browser.mjs` |
| 11384e2 / 20f1b77 | 기준선/분석/Golden 도구와 회귀 추가 | `scripts/audit-refactoring.mjs`, `tests/date-time.test.mjs`, `tests/fixtures/golden-clock.mjs`, `tests/integration/refactoring-golden.mjs`, `member-auth.mjs` |
| 문서 | 현재 구조/기준/결과/운영 상태, 기존 역사 보존 | `README.md`, `docs/NOTIFICATION_SYSTEM.md`, `SESSION_HANDOFF.md`, `REFACTORING_AUDIT.md`, `REFACTORING_PLAN.md`, `REFACTORING_INVENTORY.md`, `REFACTORING_RESULT.md` |

실제 Git 파일 이동/삭제는 없다. 기존 파일의 내용을 수정하고 새 파일을 추가했다. 이동한 함수4개와 타입1개는 원본 AST 본문/타입이 모두 동일하다. feedback은 idle/success/error/uncertain 4상태의 SSR 마크업과 escaping도 원본 JSX와 동일했다. 두 폼의 state/hooks/refs/이벤트/메시지는 각각 유지했다.

## 4. 검증 결과

PASS는 아래 명시한 합성 HTTP·로컬 Chrome·읽기 전용 metadata 범위의 결과다. 실제 운영 쓰기를 실행한 결과와 구분한다.

| 검사 | 상태 | 근거 |
| --- | --- | --- |
| npm ci | PASS | 기준선 locked install, package/lock 불변 |
| conflict / publication | PASS | 최종 표준 검사 |
| npm test | PASS | 138/138, fail/skip0 |
| typecheck / lint / build | PASS | 오류0, 기존 postcss 경고1 |
| Golden API | PASS | 계약57건: 회원10명/UUID 격리·로그인/로그아웃·쿠키 flags/기간·권한·응답/cache/error |
| Golden UI | PASS | 13경로×320/390/768/1440/1920px=65화면 DOM/PNG/너비/요청 동일, 오류0 |
| test:integration | PASS | 최신 UI 적용 후 기존 전체 합성 HTTP |
| test:browser | PASS | 기존 전체 HTTP+Chrome UI·상태·입력·권한·초안·댓글·발표 회귀 |
| test:production | PASS | Production-mode 합성 HTTP, 브라우저 bundle secret canary 검사 |
| 알림 API/Playwright | PASS | 최종6그룹/48검사, 회원 격리·읽음/anchor·동기화·300초·6너비 |
| 투표 이미지 focused | PASS | 실제 Chrome, 합성 Private Storage·상태/권한/복구 |
| 투표 생성 / 선택 제한 focused | PASS | 실제 Chrome·합성 HTTP, 부분 실패/ACK 유실 복구·최대개수·권한·기록 보존 |
| 발표자료 모드/13장 focused | PASS | 390/768/1440/1920px, 집계/공개/장애·13장·TOC·키보드·전체화면/읽기모드 |
| feedback 상태 렌더 | PASS | idle/success/error/uncertain 4상태의 원본 JSX 대비 SSR markup/escaping 동일 |
| 보호 파일/Route Manifest | PASS | 184파일 byte 동일, 55Route/36API Manifest 동일 |
| 서버/클라이언트 경계 | PASS | 정적 reachable server-only 위반0, runtime SCC0 |
| 운영 접근 제어 metadata | PASS | public15테이블 RLS, anon/authenticated 테이블·컬럼 직접권한0, 읽기 전용 SELECT |
| 운영 보존 지문 | PASS | 테이블 RLS/ACL·함수/권한·Trigger·Storage 설정 MD5가 기준과 모두 동일 |

초기 기준선의 HOME/Suspense 및 알림 in-flight 대기 실패는 제품 수정 전 재현되어 테스트 대기만 보완했다. Golden 초기 시도는 시각 mask 가장자리/집계 시각/React transport·자동 ID/native pageshow 및 고정 시각의 UUID 동점이 원인이었다. 최초 자료를 보존하고 PLAN에 한정한 비결정성만 제어했다. 원본 SHA 제품 파일을 격리 복사본에서 재생하며 실제 checkout을 reset하지 않는다. 정적 공개일/실제 댓글 anchor/고유 ID와 ARIA 연결/회원별 응답/정렬/오류/수치는 유지한다. 실패를 skip하거나 새로운 기준으로 제품 차이를 덮지 않았다.

재실행: `node scripts/audit-refactoring.mjs`; 기존 npm 검사; `PLAYWRIGHT_MODULE`에 설치된 core 경로를 지정한 뒤 `REFACTOR_GOLDEN_MODE=compare`와 `node --experimental-strip-types tests/integration/member-auth.mjs --production --refactoring-golden`. 원본 record는 같은 명령에 mode=record와 `--baseline-ref=64af90bcf99063e18eeca76aa66da2dcc72c1eab`을 사용한다. 합성 서버의 시각/UUID만 고정하며 Next·토큰·브라우저 타이머는 바꾸지 않는다. 실제 focus/visibility/300초/읽음/로그아웃은 제어하지 않는 별도 browser suite로 검사한다.

산출물: ignored `.verification/refactoring/`의 baseline/after-metrics, final-checks, final-preservation, move-equivalence, feedback-equivalence, final-*-report 및 Golden before/after DOM·PNG. 실제 개인정보·비밀번호·쿠키 값·인증 토큰은 수집하지 않았다.

| 기능 영역 | 상태 | 검증 범위 |
| --- | --- | --- |
| 인증 | PASS | 10 합성 UUID·개인 로그인/로그아웃·30일/8시간·cookie flags·권한·장애 구별 |
| HOME | PASS | 기존 콘텐츠 순서·현황·공지/결정·로드맵·일정/후보·링크·빈 상태/장애 |
| BOARD | PASS | 작성/수정/삭제·관리자 공지/고정·검색/페이지·좋아요·댓글·초안·사진/압축/권한 |
| POLLS | PASS | 단일/복수/주관식·변경·최대개수·기간/마감/재개·숨김·결과 공개·집계·사진 |
| ADMIN | PASS | 추가 인증·회원 분리·투표 생성/편집/설정·프로젝트 변경 이력/경합/복구 |
| NOTIFICATIONS | PASS | 생성/자기 제외·조회·읽음/영속성·직접 방문·댓글 위치·300초/탭/기기 context |
| PRESENTATION | PASS | MDX 13장·분석/성향·보호·목차·읽기/발표·키보드/전체화면·댓글 |
| ARCHIVE | PASS | 목록·공개 분기 링크·미공개 직접 접근 제한·필터 |
| Private Storage | PASS | 합성 Storage·실제 인코더·private HTTP·권한·3장/500KB·기존 큰 사진·ACK 복구 |
| API | PASS | 계약57·전체 기존 HTTP 시나리오·55Route/36API Manifest·안전한 오류/캐싱 |
| SECURITY | PASS | 비회원/타인 차단·실제 RLS/ACL metadata·server-only 경계·client secret canary |
| 실제 운영/독립 DB·Storage E2E | NOT TESTED | 실제 콘텐츠/회원·운영 쓰기·독립 PostgreSQL 동시성은 실행하지 않음 |

## 5. 운영 보호와 미변경 영역

| 항목 | 확인 결과 |
| --- | --- |
| 기존 DB 변경 / 운영 데이터 삭제 | 0 / 0, 실행 SQL은 metadata SELECT만 |
| DB migration / Trigger·RPC·RLS·Storage 설정 변경 | 0 |
| API URL/method/body/response/status/auth/cache 변경 | 0 |
| 서버 환경변수/Secret/회원 비밀번호 변경 | 0 |
| Production 배포 / main 병합 | 없음 |
| 기존 작업/다른 PR/QA 삭제 | 없음, 원래 worktree HEAD029c901/dirty7 보존 |

auth/notifications/DB SQL/MDX 13장/프레젠테이션 분석과 테마/CSS/공개 자산/정적 데이터/Next 경로·설정/Actions/패키지를 유지했다. `queries.ts`는 이미124행의 응집된 조회 모듈이라 분리하지 않았다. 인증 시점·재시도·RPC/쿼리 순서·횟수·트랜잭션·is_selected 집계와 알림 활성화 시각도 바꾸지 않았다.

남은 한계: 실제 운영 회원 로그인·신규 이벤트·실제 Storage/독립 PostgreSQL E2E/동시성/Safari/OS 브라우저 쿠키 디스크 복구는 이번에 검증하지 않았다. 기존 브라우저 보고서가 합성 쿠키를 메모리에서 복원한 경우 이를 OS 영속성 PASS로 표시하지 않는다. 운영 쓰기와 DB SQL fixture는 실행하지 않았다. 기존 postcss 경고와 Node typeless-module 경고는 package 설정 변경 범위가 아니므로 유지한다. 실제 미사용 export/성능 시간을 단정하지 않았다.

## 6. Git / Preview

- 브랜치: `refactor/codebase-structure-cleanup`.
- 제품 최종 커밋: `7f10565`; 문서/검증 최종 HEAD는 제출 PR을 기준으로 확인한다.
- PR: [#10](https://github.com/tacona1016/project203/pull/10), OPEN·리뷰 가능, 미병합.
- 최초 원격 검증 HEAD `233c6b48ff87e4349ee9b2ff8e41ced9bbce84a7`: [GitHub CI 47711770560](https://github.com/tacona1016/project203/actions/runs/47711770560) SUCCESS. 후속 문서 커밋은 제품 소스가 동일하며 최종 HEAD의 검증은 [PR Checks](https://github.com/tacona1016/project203/pull/10/checks)를 따른다.
- [Vercel Preview](https://project203-git-refactor-codebase-structure-cleanup-project203.vercel.app) READY. 최초 배포 `dpl_6RvFaw5auoV2FdgGxkmHf1FCfsGw`/SHA233c6b4 일치. 필수 환경변수5개는 모두 production 전용(이름/적용범위 metadata만 조회)이라 `/access`는 `503/service_configuration`을 반환한다. 비회원 API3개는401, 실제 Production 로그인 화면은200이다. 기존 인증코드와 환경설정을 유지했으며 **Preview 회원 화면 E2E는 NOT TESTED**다. 환경값/적용범위를 바꿔 통과시키지 않았다.
- Production: 원래 `64af90bc`/`dpl_3CsjSMoQDkWMKVYe9kc9npvt4nw9` READY를 유지한다. 병합·운영 적용은 사용자 검토 후 별도 결정한다.
