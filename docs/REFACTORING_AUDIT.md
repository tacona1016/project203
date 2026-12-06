# Behavior-preserving refactoring audit

확인일: 2026-12-06. 기준 SHA: `64af90bcf99063e18eeca76aa66da2dcc72c1eab`.

## 작업 격리와 운영 기준

- 기존 `.verification/board-feature-branch`의 백업 관련 dirty 파일 7개를 보존하고 `.verification/refactor-codebase` worktree를 만들었다. 기존 root/브랜치/QA 파일은 수정하지 않는다.
- 원격 main을 fetch한 결과 요청의 SHA와 동일하다. Vercel 프로젝트 `project203`의 Production `dpl_3CsjSMoQDkWMKVYe9kc9npvt4nw9`는 같은 SHA, READY, 운영 alias 일치다.
- Supabase에는 알림 테이블 3개가 존재한다. 읽기 전용 SELECT로 `enabled=true`, `activated_at=2026-12-01 09:33:24.992748+00`, 공개 분기 `2026-q4`를 확인했다. 이번 작업은 운영 DB에 DML/DDL/RPC/migration을 실행하지 않는다.
- 로컬 Node `v24.20.0`, npm `11.19.0`. 고정 lockfile로 `npm ci` 성공. 패키지/lockfile 변경 없음.

## 조사 방법과 범위

`git ls-files --cached --others --exclude-standard`의 382개 파일을 읽어 경로/크기/행수/SHA256 inventory를 만들었다. `app`, `components`, `lib`, `data`, `supabase`, `tests`, `scripts`, `docs`, `public`, `private-assets`, `.agents`를 모두 포함한다. Git ignored 개인 사진/환경 파일/백업/기존 QA는 조사 산출물에 복사하지 않는다.

TypeScript AST로 정적 import/export, 문자열 dynamic import, 타입 import, alias와 index 재수출을 추적했다. Next route 파일 규칙, `mdx-components.tsx`의 등록, 스크립트의 템플릿 참조도 별도로 확인했다. 동적으로 구성하는 경로와 문자열 참조는 정적 그래프만으로 미사용을 확정할 수 없다. 파일별 목록은 `REFACTORING_INVENTORY.md`, 원시 지문/그래프는 ignored `.verification/refactoring/baseline-metrics.json`이다. 재측정 도구는 `node scripts/audit-refactoring.mjs`다.

소스는 문서를 제외한 `.ts/.tsx/.mjs/.js/.jsx/.mdx/.css`의 물리적 행수(공백/주석 포함)다. 전체 소스 284파일/14,040행, 제품 소스(`app/components/lib/data`와 실행 설정 4개) 202파일/8,654행이다. 전체 평균 49.44행, 제품 평균 42.84행이다. 문서/SQL/SVG는 inventory에 포함하지만 소스 LOC에서는 제외한다. 파일 수 감소를 목표로 하지 않는다.

## 폴더별 책임과 경계

| 경로 | 실제 책임 | 판단 |
| --- | --- | --- |
| app | Next 페이지/레이아웃/API 계약, 보호 진입점 | URL/파일 배치 유지 |
| components/access, lib/auth | 회원 확인·목적별 서명·쿠키·관리자 추가 인증·503 구별 | 변경하지 않음 |
| components/home, lib/project, data | 서버 HOME 구성, 정적 fallback, 관리자 CAS/변경 이력 | 호출 순서/표시 순서 유지 |
| components/board, lib/board | 글/댓글/초안/좋아요/사진·권한·오류 처리 | 오류 mapper의 배치만 개선 후보 |
| components/polls, components/interactive | 투표 카탈로그·폼·결과·발표 댓글 | 동일 feedback 마크업만 후보 |
| lib/supabase | server-only SDK, 조회·투표 RPC·타입 | queries 124행은 분리 필요 없음 |
| lib/poll-images, lib/images | 투표 사진 워크플로·공유 인코더/서명 | 복구·재시도 정책 달라 BOARD 클라이언트와 통합하지 않음 |
| components/notifications, lib/notifications | 회원별 목록·읽음 큐·가시성·300초 갱신·댓글 이동 | 전체 유지 |
| components/presentation, lib/presentation, app/quarter | DeviceBook·13슬라이드·공개 정책·집계 | 디자인/MDX/계산 유지 |
| supabase | 과거 migration·제안 SQL·TEST 회귀 SQL | 모든 파일/위치/내용 유지 |
| tests, scripts | Node 단위·합성 HTTP·Chrome/CDP·Playwright·운영 도구 | assertion 유지, Golden Master 추가 |
| public, private-assets | 공개 SVG와 보호 사진 디렉터리·설명 | 모두 유지 |
| docs, .agents | 운영 기록/검증/프레젠테이션 규칙과 템플릿 | 역사 보존, 현재 상태만 보충 |

## 후보 평가

| 항목 | 기존 상태 | 개선 가능성 | 위험도 | 조치 |
| --- | --- | --- | --- | --- |
| 중복 코드 | 6행/220자 이상 trim 일치 window 42개(서로 겹치는 window 포함) | 대다수는 검토 템플릿/운영 컴포넌트의 의도된 복사 | Medium | 수치 자체를 줄이기 위해 수정하지 않음 |
| 투표 feedback | 두 폼의 Feedback 타입과 `<p>`가 동일 | 상태/이벤트는 각각 유지하고 순수 렌더만 공유 | Low | Phase 3 후보 |
| 날짜 함수 배치 | BOARD/HOME/ADMIN도 lib/polls의 날짜 함수를 가져옴 | 도메인 무관한 날짜 모듈, 기존 export 재수출 | Low | 함수 본문 변경 없이 이동 |
| 타입 순환 | lib/board/types ↔ lib/supabase/types 1 SCC, runtime SCC 0 | DatabaseId를 독립 타입 모듈로 이동 | Low | 기존 supabase/types export 호환 유지 |
| BOARD 이미지 의존성 | image-data가 결과 mapper 때문에 engagement를 import | mapper를 board/result로 이동 | Low | engagement 재수출 유지, DB 함수 무변경 |
| 오류 처리 중복 | BOARD 기본/좋아요/사진/알림/프로젝트의 상태 코드·메시지·null 판단 차이 | 공통화하면 API 의미 변경 위험 | High | 통합하지 않음 |
| 투표 데이터 접근 | queries는 124행, 참여 lookup 배치·등록회원 분모·공개 재검증 존재 | 추가 계층의 이익이 작음 | High | 유지, is_selected 집계 및 RPC 불변 |
| 폼 async 코드 | saved/checkState 일부가 비슷하나 refs/ACK/중복제출/복구 분기 상이 | hook 공통화 시 시점 변경 위험 | High | 유지 |
| 공통 UI | 카드/좋아요/알림 패널/관리자 UI의 동작과 DOM 상이 | 억지 통합 이익 없음 | Medium | 완전 동일 feedback 이외 유지 |
| 전역 CSS | globals.css 1,327행 | 전면 분리는 cascade/순서 변경 위험 | High | 무변경 |
| 미사용 후보 | 정적 외부 named 참조 없는 export 후보 140개(Next 진입점/내부 타입 포함) | 확정된 미사용 수가 아님 | High | rg·동적/MDX/테스트 참조 확인, 삭제 0 |
| 테스트 fixture | 단일 member-auth harness가 공통 setup 보유, 도메인 fixture 분리됨 | 이미 공유되어 있음 | Medium | 기존 setup/독립성 유지, 새 golden도 재사용 |
| 문서 불일치 | README 12장/웹업로드 없음/알림 미배포 인계가 main에 남음 | 현재 코드·운영 metadata로 확정 가능 | Low | 역사 삭제 없이 현재 설명 정정 |

6행 window는 중복률/독립된 clone 개수와 다르다. 한 줄 JSX·타입 중복은 window 집계에 잡히지 않으므로 개별 선언 수도 별도로 보고한다. export 후보 140개를 실제 미사용 코드라고 표시하거나 삭제 근거로 사용하지 않는다.

## 상위 10개 대형 파일

| 파일 | 행수 | 판단 |
| --- | ---: | --- |
| app/globals.css | 1327 | cascade 보존 |
| tests/integration/member-auth.mjs | 351 | 단일 fixture lifecycle 유지 |
| app/quarter/2026-q4/page.mdx | 325 | 13슬라이드 원문 보존 |
| components/admin/PollEditor.tsx | 245 | 폼/이미지 생성 상태 보존 |
| components/interactive/PollForm.tsx | 220 | feedback 외 state/refs 불변 |
| tests/integration/member-browser.mjs | 219 | 기존 assertion 보존 |
| lib/supabase/types.ts | 202 | DatabaseId 의존성만 분리 |
| tests/fixtures/polls-server.mjs | 192 | 운영 PostgreSQL 검증과 구별 |
| tests/integration/presentation-polls-browser.mjs | 173 | 보존 |
| tests/integration/ui-ux-browser.mjs | 171 | 보존 |

## 변경 전 검증 상태

- `npm ci`, conflict/publication 검사, 단위 136/136(실패/skip 0), typecheck, lint, build PASS.
- lint: 기존 `postcss.config.mjs` 익명 default export 경고 1, 오류 0. Node의 기존 MODULE_TYPELESS_PACKAGE_JSON 경고도 별도 기록한다. 이를 없애기 위한 package 설정 변경은 하지 않는다.
- `test:integration` PASS: 인증/장애/권한/투표/게시판/이미지/프로젝트/발표 공개 정책 합성 HTTP.
- 표준 browser 첫 실행은 독립 Suspense 영역의 완료 전 HOME 순서를 읽는 기존 대기 조건 때문에 실패했다. 제품 코드는 main 그대로였고, assertion을 보존하면서 현황/공지의 실제 렌더 완료 대기만 추가한 재실행은 PASS다. 최초 실패 로그도 보존했다.
- `test:production` PASS. 알림 API 6그룹/Playwright 48검사 PASS. 알림의 최초 추가 실행은 300ms 지연에 의존한 in-flight 대기에서 실패했다. 이전 요청 종료를 기다리고 실제 요청을 latch로 붙잡아 동일 `gets===1` assertion을 실행하는 테스트 보완 후 PASS다. 알림 제품 코드 무변경, 최초 실패 로그 보존.
- 새 날짜 경계 회귀 2개 포함 unit138/138 PASS, 추가 검증 도구 lint PASS. Golden Master record PASS: API 계약57건, 13경로×5너비=65 DOM/PNG/요청 수 캡처, runtime/hydration 오류0. 쿠키/토큰 값은 저장하지 않았다. 이 기준선 완료 후 제품 리팩터링을 시작한다.
- 실제 운영 로그인·운영 쓰기·독립 PostgreSQL/RLS/Storage E2E는 이번 합성 테스트로 대체할 수 없다. 변경 범위는 타입/함수 배치와 동일 UI 렌더로 제한한다.

## 실행 후 확인

최종 제품 변경은 계획의 날짜/타입/BOARD mapper/동일 feedback4항목으로 한정했다. 선언4함수/1타입의 AST는 원본과 동일하고 기존 export를 유지했다. 기준 main을 격리 fixture에서 재생하여 최신 UI와 계약57/65화면 DOM·PNG·너비·API요청을 비교한 결과 차이0, 오류0이다. 실제 focus/읽음/300초 등은 별도 기존 browser suite로 통과했다. 전체 최종15단계 PASS, 타입 SCC0/runtime SCC0/client→server-only 위반0. 184 보호파일과55Route/36API Manifest도 동일하다. 구체적 수치·변경 목록·한계는 [결과](REFACTORING_RESULT.md)를 따른다.
