# Refactoring baseline file inventory

기준 `64af90bc`, 비ignored 파일 382개. 행수는 물리적 행이며 binary/빈 파일도 지문 조사에 포함했다. 기능과 동작의 상세 판정은 REFACTORING_AUDIT.md를 따른다. exports는 AST로 식별한 공개 선언이며 Next default export·MDX 등록은 별도 진입점이다. 삭제 근거 목록이 아니다.

| 파일 | 행 | 책임/공개 선언 |
| --- | ---: | --- |
| .agents/skills/203-presentation/SKILL.md | 36 | 발표 규칙/참조/템플릿 |
| .agents/skills/203-presentation/assets/quarter-template.mdx | 22 | 발표 규칙/참조/템플릿 · metadata |
| .agents/skills/203-presentation/references/chart-guidelines.md | 9 | 발표 규칙/참조/템플릿 |
| .agents/skills/203-presentation/references/design-tokens.md | 19 | 발표 규칙/참조/템플릿 |
| .env.example | 15 | 실행/개발 설정 |
| .github/workflows/backup-manual.yml | 52 | 실행/개발 설정 |
| .github/workflows/validate.yml | 32 | 실행/개발 설정 |
| .gitignore | 21 | 실행/개발 설정 |
| .npmrc | 1 | 실행/개발 설정 |
| AGENTS.md | 62 | 실행/개발 설정 |
| README.md | 118 | 실행/개발 설정 |
| app/access/page.tsx | 31 | Next 진입점 · 경로/레이아웃 |
| app/admin/page.tsx | 14 | Next 진입점 · 경로/레이아웃 |
| app/admin/polls/[slug]/edit/page.tsx | 18 | Next 진입점 · 경로/레이아웃 |
| app/admin/polls/[slug]/page.tsx | 30 | Next 진입점 · 경로/레이아웃 |
| app/admin/polls/loading.tsx | 1 | Next 진입점 · 경로/레이아웃 |
| app/admin/polls/new/page.tsx | 10 | Next 진입점 · 경로/레이아웃 |
| app/admin/polls/page.tsx | 8 | Next 진입점 · 경로/레이아웃 |
| app/admin/project/page.tsx | 13 | Next 진입점 · 경로/레이아웃 |
| app/api/access/lock/route.ts | 10 | HTTP POST |
| app/api/access/participants/route.ts | 5 | HTTP GET |
| app/api/access/route.ts | 14 | HTTP POST |
| app/api/access/session/route.ts | 4 | HTTP GET |
| app/api/admin/access/lock/route.ts | 6 | HTTP POST |
| app/api/admin/access/route.ts | 17 | HTTP POST |
| app/api/admin/polls/[slug]/images/[imageId]/route.ts | 8 | HTTP runtime, DELETE |
| app/api/admin/polls/[slug]/images/cleanup/route.ts | 7 | HTTP maxDuration, POST |
| app/api/admin/polls/[slug]/images/route.ts | 29 | HTTP runtime, maxDuration, GET, POST, PATCH |
| app/api/admin/polls/[slug]/route.ts | 39 | HTTP GET, PATCH |
| app/api/admin/polls/[slug]/state/route.ts | 15 | HTTP POST |
| app/api/admin/polls/route.ts | 14 | HTTP GET, POST |
| app/api/admin/project/route.ts | 12 | HTTP GET, POST |
| app/api/board/posts/[id]/comments/[commentId]/like/route.ts | 12 | HTTP GET, PUT, DELETE |
| app/api/board/posts/[id]/comments/[commentId]/route.ts | 18 | HTTP PATCH, DELETE |
| app/api/board/posts/[id]/comments/route.ts | 17 | HTTP GET, POST |
| app/api/board/posts/[id]/images/[imageId]/route.ts | 21 | HTTP runtime, maxDuration, GET, HEAD, DELETE |
| app/api/board/posts/[id]/images/route.ts | 20 | HTTP runtime, maxDuration, GET, POST |
| app/api/board/posts/[id]/like/route.ts | 12 | HTTP GET, PUT, DELETE |
| app/api/board/posts/[id]/route.ts | 18 | HTTP GET, PATCH, DELETE |
| app/api/board/posts/route.ts | 14 | HTTP GET, POST |
| app/api/board/session/route.ts | 7 | HTTP GET, POST |
| app/api/comments/route.ts | 25 | HTTP GET, POST |
| app/api/notifications/comment-target/route.ts | 10 | HTTP GET |
| app/api/notifications/read-content/route.ts | 12 | HTTP POST |
| app/api/notifications/read/route.ts | 10 | HTTP POST |
| app/api/notifications/route.ts | 9 | HTTP GET |
| app/api/participants/route.ts | 11 | HTTP GET |
| app/api/participants/selection/route.ts | 4 | HTTP POST |
| app/api/polls/[slug]/images/[imageId]/route.ts | 14 | HTTP runtime, GET, HEAD |
| app/api/polls/[slug]/participation/route.ts | 15 | HTTP GET |
| app/api/polls/[slug]/results/route.ts | 11 | HTTP GET |
| app/api/polls/[slug]/route.ts | 10 | HTTP GET |
| app/api/polls/[slug]/votes/route.ts | 39 | HTTP POST |
| app/api/polls/route.ts | 7 | HTTP GET |
| app/api/site-images/[key]/route.ts | 23 | HTTP runtime, GET, HEAD |
| app/archive/page.tsx | 41 | Next 진입점 · 경로/레이아웃 |
| app/board/[id]/edit/page.tsx | 24 | Next 진입점 · 경로/레이아웃 |
| app/board/[id]/page.tsx | 35 | Next 진입점 · 경로/레이아웃 |
| app/board/layout.tsx | 8 | Next 진입점 · 경로/레이아웃 |
| app/board/loading.tsx | 1 | Next 진입점 · 경로/레이아웃 |
| app/board/new/page.tsx | 11 | Next 진입점 · 경로/레이아웃 |
| app/board/page.tsx | 39 | Next 진입점 · 경로/레이아웃 |
| app/globals.css | 1327 | Next 진입점 |
| app/icon.svg | 5 | Next 진입점 |
| app/layout.tsx | 30 | Next 진입점 · 경로/레이아웃 |
| app/not-found.tsx | 25 | Next 진입점 · 경로/레이아웃 |
| app/page.tsx | 72 | Next 진입점 · 경로/레이아웃 |
| app/polls/[slug]/page.tsx | 29 | Next 진입점 · 경로/레이아웃 |
| app/polls/loading.tsx | 1 | Next 진입점 · 경로/레이아웃 |
| app/polls/page.tsx | 20 | Next 진입점 · 경로/레이아웃 |
| app/quarter/2026-q4/page.mdx | 325 | Next 진입점 · 경로/레이아웃 |
| components/Arrow.tsx | 25 | UI · Arrow |
| components/CopyLink.tsx | 29 | UI · CopyLink |
| components/PrivateSiteImage.tsx | 10 | UI · PrivateSiteImage |
| components/PrivateSitePhoto.tsx | 14 | UI · PrivateSitePhoto |
| components/QuarterCover.tsx | 26 | UI · QuarterCover |
| components/RelatedContent.tsx | 32 | UI · RelatedContent |
| components/SiteFooter.tsx | 17 | UI · SiteFooter |
| components/SiteHeader.tsx | 76 | UI · SiteHeader |
| components/SiteNav.tsx | 13 | UI · SiteNav |
| components/SitePage.tsx | 13 | UI · SitePage |
| components/access/AccessForm.tsx | 53 | UI · AccessForm |
| components/access/LockSiteButton.tsx | 25 | UI · LockSiteButton |
| components/access/MemberLoginForm.tsx | 43 | UI · MemberLoginForm |
| components/access/ServiceUnavailable.tsx | 14 | UI · ServiceUnavailable |
| components/admin/AdminPollList.tsx | 53 | UI · AdminPollList |
| components/admin/AdminWorkspace.tsx | 55 | UI · AdminWorkspace |
| components/admin/PollDraftImages.tsx | 31 | UI · PollDraftImages |
| components/admin/PollEditor.tsx | 245 | UI · PollEditor |
| components/admin/PollImageManager.tsx | 71 | UI · PollImageManager |
| components/admin/ProjectAdmin.tsx | 119 | UI · ProjectAdmin |
| components/board/BoardBody.tsx | 7 | UI · BoardBody |
| components/board/BoardComments.tsx | 90 | UI · BoardComments |
| components/board/BoardDraftTools.tsx | 62 | UI · BoardDraftTools |
| components/board/BoardEditor.tsx | 112 | UI · BoardEditor |
| components/board/BoardIdentity.tsx | 11 | UI · BoardIdentity |
| components/board/BoardImageGallery.tsx | 27 | UI · BoardImageGallery |
| components/board/BoardImagePicker.tsx | 31 | UI · PendingBoardImage, BoardImagePicker |
| components/board/BoardLikeButton.tsx | 49 | UI · BoardLikeButton |
| components/board/BoardPostActions.tsx | 25 | UI · BoardPostActions |
| components/board/BoardProvider.tsx | 30 | UI · useBoard, BoardProvider |
| components/board/BoardWriteLinks.tsx | 12 | UI · BoardWriteLinks |
| components/home/LatestNotices.tsx | 45 | UI · HomeBoardUpdates |
| components/home/ManagedProject.tsx | 15 | UI · ProjectStatusSection, ProjectEventsSection |
| components/home/ProjectRoadmap.tsx | 20 | UI · ProjectRoadmap |
| components/home/ProjectTasks.tsx | 25 | UI · ProjectTasks |
| components/home/UpcomingEvents.tsx | 22 | UI · UpcomingEvents |
| components/interactive/CommentForm.tsx | 48 | UI · CommentForm |
| components/interactive/CommentList.tsx | 29 | UI · CommentList |
| components/interactive/CommentSection.tsx | 19 | UI · CommentSection |
| components/interactive/Comments.tsx | 92 | UI · Comments |
| components/interactive/NameSelector.tsx | 6 | UI · NameSelector |
| components/interactive/ParticipantProvider.tsx | 32 | UI · useParticipant, ParticipantProvider |
| components/interactive/Poll.tsx | 26 | UI · Poll |
| components/interactive/PollForm.tsx | 220 | UI · PollForm |
| components/interactive/PollResults.tsx | 52 | UI · PollResults |
| components/interactive/TextBallot.tsx | 118 | UI · TextBallot |
| components/interactive/TextResponses.tsx | 18 | UI · TextResponses |
| components/notifications/NotificationCenter.tsx | 56 | UI · NotificationCenter |
| components/notifications/NotificationProvider.tsx | 102 | UI · useNotifications, NotificationProvider |
| components/notifications/ReadOnView.tsx | 20 | UI · ReadOnView |
| components/notifications/notifications.css | 33 | UI |
| components/notifications/useCommentTarget.ts | 37 | UI · useCommentTarget |
| components/polls/ParticipationRate.tsx | 13 | UI · ParticipationRate |
| components/polls/PollCard.tsx | 37 | UI · PollCard |
| components/polls/PollCatalog.tsx | 38 | UI · ActivePollSummary |
| components/polls/PollDeadline.tsx | 18 | UI · PollDeadline |
| components/polls/PollImageGallery.tsx | 31 | UI · PollImageGallery |
| components/polls/PollMeta.tsx | 21 | UI · PollMeta |
| components/polls/QuarterPolls.tsx | 51 | UI · QuarterPolls, PollQuarterArchive |
| components/presentation/Checklist.tsx | 22 | UI · Checklist |
| components/presentation/FactorGrid.tsx | 27 | UI · FactorGrid |
| components/presentation/Hero.tsx | 29 | UI · Hero |
| components/presentation/ImageBlock.tsx | 27 | UI · ImageBlock |
| components/presentation/MetricGrid.tsx | 21 | UI · MetricGrid |
| components/presentation/PhaseRoadmap.tsx | 31 | UI · PhaseRoadmap |
| components/presentation/Presentation.tsx | 35 | UI · Presentation |
| components/presentation/PresentationNavigator.tsx | 133 | UI · PresentationNavigator |
| components/presentation/PresentationSurveyResults.tsx | 92 | UI · PresentationSurveyResults, SurveyResultsOverview |
| components/presentation/ScoreGuide.tsx | 27 | UI · ScoreGuide |
| components/presentation/SectionTitle.tsx | 14 | UI · SectionTitle |
| components/presentation/Slide.tsx | 26 | UI · Slide |
| components/presentation/Timeline.tsx | 24 | UI · Timeline |
| components/presentation/TwoColumn.tsx | 9 | UI · TwoColumn |
| components/presentation/theme/PresentationCallout.tsx | 10 | UI · PresentationCallout, PresentationSummary, PresentationSource |
| components/presentation/theme/PresentationChart.tsx | 9 | UI · PresentationChart |
| components/presentation/theme/PresentationHero.tsx | 4 | UI · PresentationHero |
| components/presentation/theme/PresentationTheme.tsx | 15 | UI · PresentationTheme |
| components/presentation/theme/index.ts | 5 | UI |
| components/presentation/theme/presentation-theme.css | 145 | UI |
| components/project/LandComparison.tsx | 21 | UI · LandComparison |
| data/content-links.ts | 15 | 정적 정보 · ContentLinkGroup, contentLinks, validContentLinks |
| data/land-candidates.ts | 17 | 정적 정보 · LandCandidate, landCandidates, candidateAmount, candidateSource |
| data/project-plan.ts | 48 | 정적 정보 · ProjectEvent, projectRoadmap, projectEvents, projectEventHref, validProjectEvent, getUpcomingProjectEvents |
| data/project-status.ts | 14 | 정적 정보 · ProjectStatus, projectStatus |
| data/quarters.ts | 85 | 정적 정보 · Quarter, quarters, getSortedQuarters, getCurrentQuarter, getArchivedQuarters, getPublishedQuarters, getLatestPresentation, isPresentationPublished, findQuarter, getQuarterLabel, getQuarterChoices, getQuarter, getQuarterMetadata |
| docs/2026-q4-presentation-notes.md | 30 | 문서/역사 기록 |
| docs/BACKUP_RESTORE.md | 212 | 문서/역사 기록 |
| docs/BOARD_IMAGE_COMPRESSION.md | 87 | 문서/역사 기록 |
| docs/BOARD_LIKES_IMAGES_IMPLEMENTATION.md | 156 | 문서/역사 기록 |
| docs/BOARD_LIST_LIKE_COUNTS.md | 53 | 문서/역사 기록 |
| docs/DECISION_RECORD_TEMPLATE.md | 69 | 문서/역사 기록 |
| docs/DEPLOYMENT_RECOVERY.md | 79 | 문서/역사 기록 |
| docs/DEVELOPMENT_AUTHORIZATION.md | 12 | 문서/역사 기록 |
| docs/ISOLATED_TEST_ENVIRONMENT.md | 44 | 문서/역사 기록 |
| docs/LOGIN_PROTECTION_PLAN.md | 50 | 문서/역사 기록 |
| docs/NOTIFICATION_SYSTEM.md | 135 | 문서/역사 기록 |
| docs/OPERATIONS_IMPROVEMENTS.md | 66 | 문서/역사 기록 |
| docs/POLL_CHOICE_BALLOTS.md | 108 | 문서/역사 기록 |
| docs/POLL_IMAGES_CREATE_FLOW.md | 83 | 문서/역사 기록 |
| docs/POLL_IMAGES_IMPLEMENTATION.md | 100 | 문서/역사 기록 |
| docs/POLL_MULTIPLE_SELECTION_LIMIT.md | 102 | 문서/역사 기록 |
| docs/PROJECT203_PHASE2_IMPROVEMENTS.md | 110 | 문서/역사 기록 |
| docs/PROJECT203_STABILIZATION_AND_UX.md | 137 | 문서/역사 기록 |
| docs/SESSION_HANDOFF.md | 461 | 문서/역사 기록 |
| docs/UI_COMPACT_REDESIGN.md | 170 | 문서/역사 기록 |
| docs/UI_UX_IMPROVEMENT_REPORT.md | 115 | 문서/역사 기록 |
| docs/WEBSITE_UX_FEATURE_IMPROVEMENTS.md | 178 | 문서/역사 기록 |
| docs/board.md | 69 | 문서/역사 기록 |
| docs/member-auth.md | 65 | 문서/역사 기록 |
| docs/presentation/ALLOCATION_PARSER_CORRECTION.md | 29 | 문서/역사 기록 |
| docs/presentation/DEVICEBOOK_REFERENCE.md | 51 | 문서/역사 기록 |
| docs/presentation/PRESENTATION_REVIEW.md | 61 | 문서/역사 기록 |
| docs/presentation/PRODUCTION_RELEASE.md | 36 | 문서/역사 기록 |
| eslint.config.mjs | 9 | 실행/개발 설정 |
| lib/auth/admin-session.ts | 37 | 도메인/데이터 함수 · ADMIN_COOKIE, isAdminConfigured, getAdminSession, requireAdminSession, requireAdminApiSession, createAdminSession, clearAdminSession |
| lib/auth/board-session.ts | 13 | 도메인/데이터 함수 · getBoardViewer, requireBoardActor |
| lib/auth/credentials.ts | 18 | 도메인/데이터 함수 · CredentialIssue, credentialIssue, configuredMemberPassword |
| lib/auth/http.ts | 72 | 도메인/데이터 함수 · HttpError, privateJson, requireApiSession, requireSameOrigin, readJson, handleApi, uuid, databaseId |
| lib/auth/login-feedback.ts | 20 | 도메인/데이터 함수 · loginFailureMessage |
| lib/auth/member-token.ts | 30 | 도메인/데이터 함수 · createMemberToken, verifyMemberToken, adminSessionKey |
| lib/auth/members.ts | 33 | 도메인/데이터 함수 · LoginMember, getLoginMembers, authenticateMember |
| lib/auth/service-error.ts | 55 | 도메인/데이터 함수 · AuthServiceFailure, AUTH_SERVICE_MESSAGE, AUTH_RETRY_AFTER_SECONDS, authServiceHeaders, AuthServiceError, toAuthServiceError, runAuthLookup, serviceUnavailableHtml |
| lib/auth/session.ts | 61 | 도메인/데이터 함수 · ACCESS_COOKIE, verifyAccessSession, getAccessSession, requireAccessSession, createAccessSession, clearAccessSession, safeReturnTo |
| lib/auth/token.ts | 37 | 도메인/데이터 함수 · SESSION_DURATION, signSession, verifySession, passwordsMatch |
| lib/board/client.ts | 13 | 도메인/데이터 함수 · boardRequest |
| lib/board/data.ts | 69 | 도메인/데이터 함수 · getBoardPage, getBoardPost, getBoardComments, writeBoardPost, deleteBoardPost, createBoardComment, deleteBoardComment, editBoardComment |
| lib/board/decision-template.ts | 32 | 도메인/데이터 함수 · DECISION_RECORD_TEMPLATE |
| lib/board/draft.ts | 24 | 도메인/데이터 함수 · BOARD_DRAFT_TTL, BoardDraft, boardDraftKey, createBoardDraft, readBoardDraft |
| lib/board/engagement.ts | 23 | 도메인/데이터 함수 · boardFeatureResult, getBoardEngagement, setBoardLike |
| lib/board/feature-http.ts | 26 | 도메인/데이터 함수 · noBoardQuery, readBoardBytes, emptyBoardMutation |
| lib/board/image-client.ts | 18 | 도메인/데이터 함수 · sendBoardImage |
| lib/board/image-codec.ts | 4 | 도메인/데이터 함수 · encodeBoardImage |
| lib/board/image-data.ts | 86 | 도메인/데이터 함수 · publicBoardImage, requireImageOwner, uploadBoardImage, deleteBoardImage, readBoardImage |
| lib/board/image-policy.ts | 8 | 도메인/데이터 함수 · BOARD_IMAGES, boardImageUrl |
| lib/board/list-likes.ts | 17 | 도메인/데이터 함수 · boardPagePostIds, withBoardLikeCounts |
| lib/board/notices.ts | 39 | 도메인/데이터 함수 · LatestNotice, getLatestBoardNotices, getHomeDecisionNotices |
| lib/board/text.ts | 18 | 도메인/데이터 함수 · boardTextParts |
| lib/board/types.ts | 22 | 도메인/데이터 함수 · BoardPostType, LikeState, BoardImage, BoardImageRecord, BoardEngagement, BoardPost, BoardListItem, BoardPage, BoardComment, BoardInput, BoardViewer |
| lib/board/validation.ts | 41 | 도메인/데이터 함수 · BOARD_PAGE_SIZE, BOARD_COMMENT_PAGE_SIZE, BOARD_LIMITS, boardTextLength, boardPage, boardSearch, boardInput, boardCommentInput, canManageBoardPost |
| lib/board/view.ts | 24 | 도메인/데이터 함수 · boardReturnTo, boardPostHref, isRecentBoardPost |
| lib/home-decisions.ts | 17 | 도메인/데이터 함수 · homeDecisionIds, selectHomeDecisions |
| lib/home-view.ts | 14 | 도메인/데이터 함수 · selectHomePolls |
| lib/images/codec.ts | 72 | 도메인/데이터 함수 · ImagePolicy, ImageInputError, encodePrivateImage |
| lib/images/signature.ts | 9 | 도메인/데이터 함수 · IMAGE_TYPES, ImageType, imageSignature |
| lib/notifications/data.ts | 33 | 도메인/데이터 함수 · getNotifications, readNotification, locateComment |
| lib/notifications/model.ts | 15 | 도메인/데이터 함수 · NOTIFICATION_TYPES, NotificationType, MemberNotification, NotificationPage, NotificationRead, NOTIFICATION_INTERVAL, notificationType, safeNotificationHref, notificationBadge |
| lib/poll-choice-limit.ts | 10 | 도메인/데이터 함수 · ChoiceLimit, parseChoiceLimit, effectiveChoiceLimit, choiceLimitMessage |
| lib/poll-images/client.ts | 35 | 도메인/데이터 함수 · PollRequestError, pollImageRequest, validatePollImageFile, listPollImages, sendPollImage |
| lib/poll-images/create-flow.ts | 125 | 도메인/데이터 함수 · DraftImage, DraftOption, CreatePlan, CreateUpload, CreateProgress, mapCreatedOptions, PollCreateFlow |
| lib/poll-images/data.ts | 125 | 도메인/데이터 함수 · getPollImages, pollImageTarget, uploadPollImage, deletePollImage, reorderPollImages, readPollImage, cleanupPollImages |
| lib/poll-images/model.ts | 18 | 도메인/데이터 함수 · POLL_IMAGES, PollImage, PollImageRecord, PollImageSet, publicPollImage, pollImageUrl, optionImage, missingPollImageSchema |
| lib/poll-view.ts | 58 | 도메인/데이터 함수 · PollStatusFilter, PollParticipationFilter, PollView, parsePollView, matchesPollView, pollViewHref, choiceResultRows, participationRate, pollDeadline |
| lib/polls.ts | 87 | 도메인/데이터 함수 · POLL_STATUS_LABELS, formatPollQuarter, formatKoreanDate, votingPeriod, toSeoulInput, fromSeoulInput, parsePollInput, canShowPollResults, validateTextResponse, getQuarterPolls, getPollCounts |
| lib/presentation/poll-analysis.ts | 78 | 도메인/데이터 함수 · REVIEW_POLL_IDS, ResultOption, ScoreItem, ReviewPoll, PollSnapshot, analyzeSnapshot, parseAllocation |
| lib/presentation/survey-data.ts | 31 | 도메인/데이터 함수 · SurveyState, getSurveyOverview |
| lib/presentation/survey-overview.ts | 71 | 도메인/데이터 함수 · SurveyOverview, publicSurveyTargets, summarizeAllocation, buildSurveyOverview |
| lib/private-assets.ts | 56 | 도메인/데이터 함수 · hasSiteImage, readSiteImage |
| lib/project/data.ts | 53 | 도메인/데이터 함수 · getProjectHome, getProjectAdmin, changeProjectEntry |
| lib/project/model.ts | 81 | 도메인/데이터 함수 · ProjectKind, ProjectEntry, ProjectRevision, ProjectAdminState, HomeNotice, HomeDecision, ProjectHome, ProjectInputError, projectDate, projectId, projectData, parseProjectCommand, missingProjectSchema |
| lib/site-api.ts | 59 | 도메인/데이터 함수 · COMMENTS_PAGE_SIZE, SiteApiError, getPoll, getPollResults, getParticipation, submitVote, submitTextResponse, getComments, insertComment |
| lib/site-data.ts | 21 | 도메인/데이터 함수 · protectedClient, pollSlug, quarterSlug |
| lib/site-images-config.ts | 21 | 도메인/데이터 함수 · SITE_IMAGES, SiteImageKey, siteImagePath, siteImageContentType |
| lib/supabase/admin.ts | 15 | 도메인/데이터 함수 · getSupabaseAdminClient |
| lib/supabase/poll-admin.ts | 40 | 도메인/데이터 함수 · adminClient, adminPollInput, requireChoiceLimitSchema, checkAdminResult |
| lib/supabase/poll-errors.ts | 27 | 도메인/데이터 함수 · getPollLoadErrorMessage, reportPollLoadError |
| lib/supabase/queries.ts | 124 | 도메인/데이터 함수 · COMMENTS_PAGE_SIZE, getParticipants, getActiveParticipant, getParticipation, getPollCatalog, getMemberPollCatalog, getPoll, submitTextResponse, submitVote, getComments, insertComment |
| lib/supabase/server.ts | 8 | 도메인/데이터 함수 · getSupabaseServerClient |
| lib/supabase/types.ts | 202 | 도메인/데이터 함수 · DatabaseId, Participant, PollRecord, PollOption, Vote, ChoiceSelection, CommentRecord, Comment, PollResultsData, VoteStatus, PollStatus, PollSummary, PollParticipation, TextResponse, PollOutcome, PollInput, Database, PollData |
| mdx-components.tsx | 38 | 실행/개발 설정 · useMDXComponents |
| next.config.mjs | 18 | 실행/개발 설정 |
| package-lock.json | 8720 | 실행/개발 설정 |
| package.json | 44 | 실행/개발 설정 |
| postcss.config.mjs | 5 | 실행/개발 설정 |
| private-assets/README.md | 41 | 보호 자산 설명/빈 디렉터리 |
| private-assets/site/board/.gitkeep | 1 | 보호 자산 설명/빈 디렉터리 |
| private-assets/site/home/.gitkeep | 1 | 보호 자산 설명/빈 디렉터리 |
| private-assets/site/shared/.gitkeep | 1 | 보호 자산 설명/빈 디렉터리 |
| proxy.ts | 47 | 실행/개발 설정 · proxy, config |
| public/images/2026-q4/accessibility.svg | 1 | 공개 자산 |
| public/images/2026-q4/apartment.svg | 1 | 공개 자산 |
| public/images/2026-q4/buildability.svg | 1 | 공개 자산 |
| public/images/2026-q4/content-flow.svg | 26 | 공개 자산 |
| public/images/2026-q4/cost-layers.svg | 1 | 공개 자산 |
| public/images/2026-q4/existing-house.svg | 1 | 공개 자산 |
| public/images/2026-q4/house.svg | 1 | 공개 자산 |
| public/images/2026-q4/infrastructure.svg | 1 | 공개 자산 |
| public/images/2026-q4/land-area.svg | 1 | 공개 자산 |
| public/images/2026-q4/land.svg | 1 | 공개 자산 |
| public/images/2026-q4/scope.svg | 1 | 공개 자산 |
| public/images/2026-q4/services.svg | 1 | 공개 자산 |
| public/images/2026-q4/surroundings.svg | 1 | 공개 자산 |
| public/images/2026-q4/terrain.svg | 1 | 공개 자산 |
| scripts/audit-public-source.mjs | 37 | 검증/운영 도구 · inspectPublicSource, auditRepository |
| scripts/backup/core.mjs | 62 | 검증/운영 도구 · PRODUCTION_REF, keyBytes, privateFile, sha256, encryptFile, decryptStream, decryptBuffer, verifyBackup, retentionPlan, requireTestTarget, jsonInput, readReceipt |
| scripts/check-conflicts.mjs | 48 | 검증/운영 도구 · findConflictMarkers, checkConflicts |
| scripts/check-poll-choice-limit-sql.mjs | 50 | 검증/운영 도구 |
| scripts/check-poll-images-sql.mjs | 47 | 검증/운영 도구 |
| scripts/check-presentations.mjs | 40 | 검증/운영 도구 · findPresentationIssues, checkPresentations |
| scripts/check-supabase.mjs | 50 | 검증/운영 도구 |
| scripts/cleanup-board-images.mjs | 35 | 검증/운영 도구 |
| scripts/notification-test-sql.mjs | 20 | 검증/운영 도구 |
| scripts/prepare-presentation-review.mjs | 75 | 검증/운영 도구 |
| scripts/presentation-poll-snapshot.sql | 79 | 검증/운영 도구 |
| scripts/presentation-review-routes.mjs | 24 | 검증/운영 도구 · installReviewRoutes |
| scripts/presentation-review.mjs | 61 | 검증/운영 도구 |
| scripts/project-backup.mjs | 145 | 검증/운영 도구 |
| scripts/templates/poll-results-compact.mdx | 66 | 검증/운영 도구 |
| scripts/test-poll-choice-limit.mjs | 68 | 검증/운영 도구 |
| scripts/test-project-database.mjs | 12 | 검증/운영 도구 |
| supabase/inspect_choice_ballots.sql | 28 | SQL 정의/이력/TEST |
| supabase/migrations/20261019_interaction_policies.sql | 36 | SQL 정의/이력/TEST |
| supabase/migrations/20261019_poll_slug.sql | 18 | SQL 정의/이력/TEST |
| supabase/migrations/20261021_participants_and_vote_modes.sql | 152 | SQL 정의/이력/TEST |
| supabase/migrations/20261023000000_private_site_access.sql | 71 | SQL 정의/이력/TEST |
| supabase/migrations/20261023010000_poll_management.sql | 210 | SQL 정의/이력/TEST |
| supabase/migrations/20261023020000_poll_quarters.sql | 137 | SQL 정의/이력/TEST |
| supabase/migrations/20261023030000_poll_types_and_results.sql | 291 | SQL 정의/이력/TEST |
| supabase/migrations/20261023040000_board.sql | 172 | SQL 정의/이력/TEST |
| supabase/migrations/20261101000000_choice_ballots.sql | 288 | SQL 정의/이력/TEST |
| supabase/migrations/20261102000000_board_comment_edit.sql | 37 | SQL 정의/이력/TEST |
| supabase/migrations/20261103143211_board_likes_images.sql | 224 | SQL 정의/이력/TEST |
| supabase/migrations/20261103143219_board_attachments_bucket.sql | 17 | SQL 정의/이력/TEST |
| supabase/migrations/20261117101400_poll_images.sql | 126 | SQL 정의/이력/TEST |
| supabase/migrations/20261120092941_poll_multiple_selection_limit.sql | 336 | SQL 정의/이력/TEST |
| supabase/migrations/20261130074541_member_notifications.sql | 166 | SQL 정의/이력/TEST |
| supabase/proposals/board_attachments_bucket.sql | 17 | SQL 정의/이력/TEST |
| supabase/proposals/board_likes_images.sql | 224 | SQL 정의/이력/TEST |
| supabase/proposals/poll_images.sql | 126 | SQL 정의/이력/TEST |
| supabase/proposals/poll_multiple_selection_limit.sql | 287 | SQL 정의/이력/TEST |
| supabase/proposals/project_admin_content.sql | 197 | SQL 정의/이력/TEST |
| supabase/schema.sql | 89 | SQL 정의/이력/TEST |
| supabase/seed.sql | 57 | SQL 정의/이력/TEST |
| supabase/seed_participants.sql | 7 | SQL 정의/이력/TEST |
| supabase/tests/board.sql | 44 | SQL 정의/이력/TEST |
| supabase/tests/board_comment_edit.sql | 129 | SQL 정의/이력/TEST |
| supabase/tests/board_likes_images.sql | 74 | SQL 정의/이력/TEST |
| supabase/tests/choice_ballots.sql | 211 | SQL 정의/이력/TEST |
| supabase/tests/member_notifications.sql | 111 | SQL 정의/이력/TEST |
| supabase/tests/participants_and_vote_modes.sql | 87 | SQL 정의/이력/TEST |
| supabase/tests/poll_choice_limit_preservation.sql | 10 | SQL 정의/이력/TEST |
| supabase/tests/poll_images.sql | 49 | SQL 정의/이력/TEST |
| supabase/tests/poll_management.sql | 83 | SQL 정의/이력/TEST |
| supabase/tests/poll_multiple_selection_limit.sql | 151 | SQL 정의/이력/TEST |
| supabase/tests/poll_types_and_results.sql | 77 | SQL 정의/이력/TEST |
| supabase/tests/private_site_access.sql | 32 | SQL 정의/이력/TEST |
| supabase/tests/project_admin_content.sql | 36 | SQL 정의/이력/TEST |
| tests/access-session.test.mjs | 46 | 합성 회귀/fixture |
| tests/auth-reliability.test.mjs | 74 | 합성 회귀/fixture |
| tests/backup.test.mjs | 40 | 합성 회귀/fixture |
| tests/board-draft.test.mjs | 53 | 합성 회귀/fixture |
| tests/board-image-codec.test.mjs | 98 | 합성 회귀/fixture |
| tests/board-image-maintenance.test.mjs | 16 | 합성 회귀/fixture |
| tests/board-list-likes.test.mjs | 22 | 합성 회귀/fixture |
| tests/board.test.mjs | 63 | 합성 회귀/fixture |
| tests/conflict-check.test.mjs | 59 | 합성 회귀/fixture |
| tests/fixtures/board-extras.mjs | 121 | 합성 회귀/fixture · boardExtras |
| tests/fixtures/board-photo-samples.mjs | 59 | 합성 회귀/fixture · noisePixels, detailedJpeg, landscapeJpeg, textPng, transparentPng |
| tests/fixtures/board-server.mjs | 78 | 합성 회귀/fixture |
| tests/fixtures/notifications.mjs | 61 | 합성 회귀/fixture · notificationFixture |
| tests/fixtures/poll-images.mjs | 58 | 합성 회귀/fixture · pollImageFixture |
| tests/fixtures/polls-server.mjs | 192 | 합성 회귀/fixture |
| tests/fixtures/project-server.mjs | 44 | 합성 회귀/fixture · projectFixture |
| tests/home-decisions.test.mjs | 22 | 합성 회귀/fixture |
| tests/home-view.test.mjs | 23 | 합성 회귀/fixture |
| tests/integration/board-engagement-browser.mjs | 68 | 합성 회귀/fixture · runBoardEngagementBrowser |
| tests/integration/board-engagement.mjs | 102 | 합성 회귀/fixture · runBoardEngagementChecks |
| tests/integration/board-list-likes-browser.mjs | 51 | 합성 회귀/fixture · runBoardListLikeBrowser |
| tests/integration/board-list-likes.mjs | 30 | 합성 회귀/fixture · runBoardListLikeChecks |
| tests/integration/board-workflow-browser.mjs | 149 | 합성 회귀/fixture · runBoardWorkflowBrowser |
| tests/integration/choice-ballots.mjs | 93 | 합성 회귀/fixture · runChoiceBallotChecks |
| tests/integration/choice-browser.mjs | 114 | 합성 회귀/fixture · runChoiceBrowserChecks |
| tests/integration/compact-browser.mjs | 87 | 합성 회귀/fixture · runCompactBrowserChecks |
| tests/integration/home-stabilization.mjs | 31 | 합성 회귀/fixture · runHomeStabilizationChecks |
| tests/integration/member-auth.mjs | 351 | 합성 회귀/fixture |
| tests/integration/member-browser.mjs | 219 | 합성 회귀/fixture · runBrowser |
| tests/integration/notifications-browser.mjs | 95 | 합성 회귀/fixture · runNotificationBrowser |
| tests/integration/notifications.mjs | 55 | 합성 회귀/fixture · runNotificationChecks |
| tests/integration/poll-choice-limit-browser.mjs | 82 | 합성 회귀/fixture · runChoiceLimitBrowser |
| tests/integration/poll-choice-limit.mjs | 76 | 합성 회귀/fixture · runChoiceLimitChecks |
| tests/integration/poll-create-browser.mjs | 83 | 합성 회귀/fixture · runPollCreateBrowser |
| tests/integration/poll-create.mjs | 45 | 합성 회귀/fixture · runPollCreateChecks |
| tests/integration/poll-images-browser.mjs | 51 | 합성 회귀/fixture · runPollImageBrowser |
| tests/integration/poll-images.mjs | 59 | 합성 회귀/fixture · runPollImageChecks |
| tests/integration/poll-participation.mjs | 38 | 합성 회귀/fixture · runPollParticipationChecks |
| tests/integration/presentation-polls-browser.mjs | 173 | 합성 회귀/fixture · runPresentationPollBrowser |
| tests/integration/presentation-release.mjs | 77 | 합성 회귀/fixture · runPresentationRelease |
| tests/integration/presentation-review-browser.mjs | 122 | 합성 회귀/fixture · runPresentationReview |
| tests/integration/project-admin-browser.mjs | 47 | 합성 회귀/fixture · runProjectAdminBrowser |
| tests/integration/project-admin.mjs | 41 | 합성 회귀/fixture · runProjectAdminChecks |
| tests/integration/ui-ux-browser.mjs | 171 | 합성 회귀/fixture · runUiUxBrowserChecks |
| tests/integration/website-features.mjs | 56 | 합성 회귀/fixture · runWebsiteFeatureChecks |
| tests/login-feedback.test.mjs | 24 | 합성 회귀/fixture |
| tests/member-session.test.mjs | 79 | 합성 회귀/fixture |
| tests/notifications.test.mjs | 12 | 합성 회귀/fixture |
| tests/poll-choice-limit.test.mjs | 43 | 합성 회귀/fixture |
| tests/poll-create-flow.test.mjs | 93 | 합성 회귀/fixture |
| tests/poll-images.test.mjs | 51 | 합성 회귀/fixture |
| tests/poll-quarters.test.mjs | 29 | 합성 회귀/fixture |
| tests/poll-settings.test.mjs | 22 | 합성 회귀/fixture |
| tests/poll-types.test.mjs | 36 | 합성 회귀/fixture |
| tests/poll-view.test.mjs | 42 | 합성 회귀/fixture |
| tests/presentation-analysis.test.mjs | 44 | 합성 회귀/fixture |
| tests/presentation-publication.test.mjs | 50 | 합성 회귀/fixture |
| tests/presentation-survey.test.mjs | 29 | 합성 회귀/fixture |
| tests/private-images.test.mjs | 97 | 합성 회귀/fixture |
| tests/project-admin.test.mjs | 41 | 합성 회귀/fixture |
| tests/project-content.test.mjs | 16 | 합성 회귀/fixture |
| tests/project-plan.test.mjs | 30 | 합성 회귀/fixture |
| tests/public-audit.test.mjs | 10 | 합성 회귀/fixture |
| tests/vote-client.test.mjs | 72 | 합성 회귀/fixture |
| tsconfig.json | 43 | 실행/개발 설정 |
