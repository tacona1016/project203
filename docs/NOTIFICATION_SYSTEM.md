# 회원별 읽지 않은 콘텐츠 알림

## 2026-12-06 현재 상태 재확인

코드 구조 리팩터링의 기준선으로 운영 metadata를 **읽기 전용** 확인했다. main/Production은 `64af90bcf99063e18eeca76aa66da2dcc72c1eab`, Production `dpl_3CsjSMoQDkWMKVYe9kc9npvt4nw9` READY 및 운영 alias 일치다. 알림 테이블3개 존재, `enabled=true`, 최초 `activated_at=2026-12-01 09:33:24.992748+00`, 공개 분기 `2026-q4`를 확인했다. 설정/Trigger/RPC/읽음/회원 데이터/Storage는 변경하지 않았다. 아래 11월 검증·승인 대기 문구는 당시 역사 기록이며 현재 미배포를 뜻하지 않는다.

이번 리팩터링은 알림 제품 코드를 변경하지 않는다. 기존 합성 API6그룹/실제 Chrome Playwright48검사가 다시 통과했다. 실제 운영 신규 이벤트 생성·실회원 브라우저 E2E를 이번에 실행한 것은 아니다. Production 재배포/재활성화/과거 migration 재실행은 하지 않는다. 현재 구조 변경과 검증 상태는 [리팩터링 감사](REFACTORING_AUDIT.md), [세션 인계](SESSION_HANDOFF.md)를 따른다.

상태: 기능 코드·additive SQL 구현. 운영 Migration/활성화/Production 배포는 별도 승인 대상이다. 이메일·Push·문자·시스템 알림·Realtime은 사용하지 않는다.

## 구조와 생성 조건

기존 자체 회원 세션 → Next.js 서버 API → 서버 전용 Supabase RPC를 사용한다. `auth.uid()`에 의존하지 않는다. 브라우저에 Secret을 전달하지 않는다.

신규 SQL: `supabase/migrations/20261130074541_member_notifications.sql`.

CLI가 설치되지 않았고 오프라인 캐시에도 없어, 확인한 UTC 시각을 사용해 새 파일을 만들었다. 기존 migration은 수정하거나 재실행하지 않았다.

|원천 이벤트|생성 조건|수신자|
|---|---|---|
|board_post|일반 글/공지 INSERT, 미삭제|활성 회원, 작성자 제외|
|board_comment|댓글 INSERT, 부모·댓글 미삭제|활성 회원, 댓글 작성자 제외|
|presentation_comment|댓글 INSERT, 활성화 설정에 등록된 공개 분기|활성 회원, 댓글 작성자 제외|
|poll|활성화 이후 생성된 투표의 최초 공개|모든 활성 회원|

수정·고정 변경은 새 이벤트가 아니다. 투표는 숨김 INSERT 때 이벤트를 예약하고 최초 공개 때 발행한다. 이미지 생성 흐름의 임시 숨김과 호환된다. 숨김/공개를 반복해도 같은 이벤트를 재발행하지 않는다. 투표 작성자 UUID를 추정하지 않는다. 기존 투표에는 예약 이벤트 자체가 없으므로 재공개해도 소급 알림이 없다.

원본 저장과 이벤트/수신 알림 INSERT는 같은 PostgreSQL 트랜잭션이다. 실패하면 원본도 롤백된다. 활성 회원10명 수준에서 외부 호출 없는 짧은 Trigger를 선택했다. Outbox는 실패 시 원본 등록을 독립시킬 수 있지만 Worker·재처리·감시가 추가되므로 이번 규모에서는 도입하지 않았다. 알림 장애 시 긴급 설정 비활성화는 별도 운영 승인 후 수행하며 원본을 삭제하지 않는다.

## 테이블과 권한

- `member_notification_settings`: 설치 시각, 최초 활성화 시각, enabled, 공개 발표자료 분기 목록. 기본 disabled, 활성화 시각 NULL.
- `member_notification_events`: `(event_type,source_id)` PK, 기록/최초 공개 시각. 수신자가0명이더라도 최초 발행 사실을 보존한다.
- `member_notifications`: UUID PK, recipient FK, 이벤트 복합 FK, 생성/read_at. `(recipient_id,event_type,source_id)` UNIQUE. 원본 제목·본문·이미지·응답·결과는 복사하지 않는다.
- 미읽음 부분 인덱스 `(recipient_id,created_at DESC,id DESC) WHERE read_at IS NULL`. UNIQUE 인덱스가 회원+원천 읽음 조회도 지원한다.
- 3개 테이블 RLS 활성화. PUBLIC/anon/authenticated 직접 접근·함수 실행 철회. service_role에는 필요한 SELECT/INSERT/UPDATE와 RPC 실행만 부여한다. 설정 UPDATE/DELETE를 앱에 허용하지 않는다.
- 모든 신규 함수 SECURITY INVOKER, 빈 search_path, 명시적 스키마. 기존 RLS/GRANT/회원 인증은 변경하지 않는다.

기본 권한 상속으로 과한 권한이 남지 않도록 새 테이블의 service_role 권한도 먼저 철회한 뒤 필요한 권한만 다시 부여한다. 설정은 SELECT만 허용하며 Trigger에서 UPDATE 권한이 필요한 행 잠금을 사용하지 않는다. 활성화 기준은 생성 문장에서 관찰한 committed enabled 설정이다. 실제 PostgreSQL 테스트에서 제한된 service_role로 원본 INSERT→Trigger→읽음 RPC까지 실행한다.

데이터는 read_at을 기록하여 보존한다. 원본 삭제·숨김은 조회에서 실시간 제외하며 기존 읽음/이벤트 정체성은 지우지 않는다. 자동 알림 삭제나 기존 콘텐츠 backfill은 없다. 보존 기간·수동 아카이브는 실제 규모를 확인한 뒤 별도로 결정한다.

## API

모든 응답 `Cache-Control: private, no-store, max-age=0`. 회원 UUID는 서버 세션에서만 결정한다.

|경로|기능|
|---|---|
|GET /api/notifications|회원별 현재 유효한 미읽음 전체 개수 + 최신20개|
|POST /api/notifications/read|알림 UUID 소유권·원본 접근 검증 후 읽음 ACK와 내부 링크|
|POST /api/notifications/read-content|종류 + 실제 표시된 원천ID 최대50개 일괄 읽음|
|GET /api/notifications/comment-target|인증된 접근 가능한 댓글의 정확한 게시글 page/발표자료 offset|

변경 API는 Same-Origin/본문 크기/허용 키/UUID/bigint/개수를 검증한다. 타인 알림은404, 잘못된 입력400, cross-origin403, 비회원401, 일시 장애503이다. 알림 DB가 아직 없거나 비활성 상태면 `available:false`로 제한 기능만 준비 중으로 표시한다. 실제 조회 장애를 0개로 위장하지 않는다. 임의 URL을 받아 이동하지 않으며 서버가 검증된 원천에서 `/board/…`, `/quarter/…#comment-…`, `/polls/…`를 생성하고 클라이언트에서도 허용 경로를 검사한다.

조회/읽음 시 삭제된 글·댓글·부모, 숨김 투표, 현재 앱에서 비공개/미등록인 발표자료를 제외한다. API의 공개 분기 목록은 `data/quarters.ts`에서 파생한다. 투표 알림에는 결과 수치/타인 응답이 없다. 읽음은 투표 참여나 votes/선택 집합을 변경하지 않는다.

## UI와 읽음

ParticipantProvider 안에 회원 키를 갖는 NotificationProvider를 둔다. 헤더 재마운트와 무관하게 요청/읽음 큐를 공유한다. 종·숫자(99+)·최신20개 패널, 로딩/없음/오류/처리 중, 재시도, ESC/바깥 클릭/Tab/방향키/포커스 복원을 제공한다. 모바일 메뉴·회원명·로그아웃은 유지한다.

클릭은 서버 ACK 후에만 읽음 상태를 반영하고 내부 주소로 이동한다. 실패하면 목록/개수/위치를 유지한다. 댓글은 `#comment-ID` 앵커와 강조를 사용한다. 대상이 첫 목록에 없으면 RPC로 위치를 구한 뒤 기존 댓글 API에서 **그 페이지만** 읽는다. BOARD는 오름차순30개, 발표자료는 내림차순20개 규칙과 `(created_at,id)` 순서를 따른다. 대상 삭제·오류 안내도 제공한다.

직접 방문은 성공적으로 렌더된 게시글 메타·투표와 실제 화면에 나온 댓글만 IntersectionObserver로 모아 500ms 지연, 유형별 최대50개 배치로 읽는다. 목록 화면이나 발표자료 커버 방문으로 댓글 전체를 읽지 않는다. 확인되지 않은 실패 배치는 보존하고 활성화/온라인/30초 후 안전하게 재시도한다. ACK 성공 원천은 세션 내 중복 전송을 억제한다.

## 동기화와 네트워크

초기 로그인 후, 패널 열기, focus/visible/online, 읽음 후 및 활성 탭에서300초마다 조회한다. hidden 상태에서는 interval을 멈추고 복귀 시 재개한다. 단일 진행 GET을 공유하며 읽음 완료 후 오래된 GET 응답은 취소한다. 계정별 Provider 재생성과 로그아웃 정리로 이전 계정 데이터를 유지하지 않는다. BroadcastChannel은 같은 계정의 다른 탭에 재조회를 알릴 뿐, 서버 DB가 최종 진실이다.

빈 응답은 수십 bytes, 가득 찬20개 응답은 제목 길이 등에 따라 약10~20KB 예상이다. 10명이 하루8시간 활성 상태면 기본 주기 약960회/일이며, 최댓값20KB를 매번 반환한다고 가정하면 약19MB/일·0.6GB/월이다. 실제 읽음/빈 목록에서는 더 작고 focus/클릭 갱신은 추가된다. 헤더·프로토콜·다른 사이트 트래픽은 별도다. 이미지와 본문은 다운로드하지 않는다. 별도 유료 서비스를 만들지 않았으며 현재 플랜 청구액/실제 Egress는 미측정이다.

## 검증 구분

|검사|실행 결과|
|---|---|
|check:conflicts / check:presentations|완료·PASS|
|npm test|완료·136/136 PASS|
|typecheck / lint / Production Build|완료·PASS, lint 기존 postcss 경고1|
|알림 API 통합|완료·합성 프로토콜6그룹 PASS|
|실제 PostgreSQL17.11|완료·pg_temp+ROLLBACK, 최소권한 service_role 실행 포함 PASS|
|알림 Playwright|완료·실제 Chrome48검사, 320/390/430/768/1440/1920px PASS|
|test:integration|완료·기존 전체 합성HTTP 회귀 PASS|
|test:browser|완료·기존 전체 합성HTTP+Chrome 회귀 PASS|
|독립 TEST 프로젝트 REST/실제2연결 동시성|미검증·별도 TEST 환경 없음|
|Preview 실제 회원/Production 알림 E2E|미검증·운영 Migration/활성화 미적용|
|Safari/실기기 백그라운드|미검증|

- 단위: 링크 허용 범위/타입/배지/300초 정책, 기존 테스트 보존.
- 실제 PostgreSQL: `scripts/notification-test-sql.mjs`가 신규 SQL을 pg_temp에만 구성하고 `supabase/tests/member_notifications.sql`을 실행한 뒤 전체 ROLLBACK. 실제 Trigger·제약·원자성·회원별 읽음·공개 필터·페이지 위치·권한 검증 PASS. 운영 행/시퀀스/영구 객체 변경 없음. 독립 TEST 프로젝트에 실제 Migration을 설치한 REST E2E 및 2연결 동시성은 별도 미검증이다.
- 합성 HTTP: 실제 Next.js 세션/API와 로컬 Supabase 프로토콜 fixture로 생성/격리/읽음/숨김/삭제/실패/페이지네이션 검사. 실제 PostgreSQL과 구분한다.
- Playwright: 캐시의 playwright-core를 ignored 도구 경로에 추출하고 실제 Chrome 사용. 새 앱 패키지/Secret/유료 환경을 추가하지 않는다. 환경에 따라 `PLAYWRIGHT_MODULE`로 설치된 core의 index.mjs를 지정한다. `.verification/notifications/`에 스크린샷/보고서를 저장한다. 이 산출물은 Git에 넣지 않는다.

실행:

```powershell
npm.cmd run check:conflicts
npm.cmd run check:presentations
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
node --experimental-strip-types tests/integration/member-auth.mjs --notifications
node --experimental-strip-types tests/integration/member-auth.mjs --notifications-ui --browser
npm.cmd run test:integration
npm.cmd run test:browser
node scripts/notification-test-sql.mjs
```

마지막 스크립트는 SQL 파일을 만들 뿐 운영 DB로 보내지 않는다. 실행 전 pg_temp만 사용하고 끝이ROLLBACK인지 확인한다. Playwright의 visibility/시계 검사는 제어된 document visibility와 가상 시계를 사용한다. 실제 기기 백그라운드·Safari 검증과 구분한다.

## Production 적용 순서 — 승인 대기

1. PR/CI/Preview 검토. 별도 TEST 프로젝트가 준비되면 Migration과 공개되지 않은 Storage/회원 환경에서 실제 REST E2E/동시성을 검증한다. Production Secret을 Preview로 복사하지 않는다.
2. 운영 DB 백업 및 원본 테이블/설정/권한 확인. 별도 승인 후 **신규 Migration 하나만** 적용한다. 기본 disabled이므로 이때는 알림을 생성하지 않는다.
3. 별도 승인 후 앱을 Production에 반영하고 회원 인증/기능과 비활성 UI를 확인한다.
4. 별도 승인 후 operator가 공개 발표자료 목록을 현재 `getPublishedQuarters()`와 대조하여 활성화한다. 현재 공개 Q4를 사용하는 예시는 아래와 같다.

```sql
update public.member_notification_settings
set enabled=true,
    activated_at=coalesce(activated_at,clock_timestamp()),
    presentation_quarters=array['2026-q4']
where singleton;
```

5. 활성화 시각을 기록한다. 기존 콘텐츠를 INSERT/재발행하지 않는다. 이후 발생하는 실제 이벤트부터 생성한다. 향후 새 공개 분기를 도입할 때 설정 목록도 승인된 운영 절차로 갱신한다.
6. 운영 테스트 글·투표·사진을 만들지 않고 실제 정상 이용 이벤트의 개수/읽음·에러를 관찰한다. 장애 시 앱 롤백 또는 알림만 disabled하는 방안을 승인 후 사용한다. 원본 데이터나 기존 읽음 기록은 삭제하지 않는다.

현재 운영 DB 적용·기능 활성화·Production 배포는 수행하지 않았다. PR/Preview와 최종 실행 결과는 최신 `SESSION_HANDOFF.md`와 PR 검증 기록을 따른다.

## 변경 파일

- 공통 연결: `app/layout.tsx`, `app/globals.css`, `components/SiteHeader.tsx`, `lib/supabase/types.ts`.
- 알림 UI: `components/notifications/NotificationProvider.tsx`, `NotificationCenter.tsx`, `ReadOnView.tsx`, `useCommentTarget.ts`, `notifications.css`.
- 서버 모델/조회: `lib/notifications/model.ts`, `lib/notifications/data.ts`.
- API: `app/api/notifications/route.ts`, `read/route.ts`, `read-content/route.ts`, `comment-target/route.ts`.
- 콘텐츠 연결: `app/board/[id]/page.tsx`, `components/board/BoardComments.tsx`, `components/interactive/Comments.tsx`, `CommentList.tsx`, `Poll.tsx`.
- SQL/테스트: 신규 migration, `supabase/tests/member_notifications.sql`, `scripts/notification-test-sql.mjs`, `tests/notifications.test.mjs`, `tests/fixtures/notifications.mjs`, `board-server.mjs`, `tests/integration/notifications.mjs`, `notifications-browser.mjs`, `member-auth.mjs`.
- 운영 문서: 이 문서와 `docs/SESSION_HANDOFF.md`. 기존 인증·투표 저장·사진 codec·MDX 원본·패키지/lock 파일은 수정하지 않았다.

공식 근거: [PostgreSQL Trigger](https://supabase.com/docs/guides/database/postgres/triggers), [RLS와 역할별 권한](https://supabase.com/docs/guides/database/postgres/row-level-security). 자체 회원 세션은 Supabase Auth와 연결하지 않는다.
