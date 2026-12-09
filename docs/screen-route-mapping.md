# Relay — Screen-to-Route Mapping (Module 0)

**Primary source of truth:** [`docs/PRD.md`](PRD.md) (Sections 5, 6, 8, 10, 11, and Appendix A)  
**Verified UI reference:** [`docs/ui-reference-analysis.md`](ui-reference-analysis.md) (`reference/stitch_ui/stitch_relay_classroom_interaction_platform/`) — all 8 `code.html` screens and `relay_design_system.md` have now been inspected and reconciled below.

---

## 1. Screen Inventory & Route Map

Express will serve static frontend assets and clean multi-page routes (without a heavy SPA framework) so every Host and Participant screen reloads cleanly and deep-links (such as QR join URLs) work in both LAN and Internet deployments.

| # | Screen Name (PRD §5.1) | Stitch Reference Folder | Proposed Route | Static Entry File (`client/`) | Primary Role |
|---|---|---|---|---|---|
| 1 | Landing Page | `relay_landing_page/` | `/` | `client/index.html` | Public (Host / Participant entry) |
| 2 | Host Dashboard | `relay_host_dashboard/` | `/host` | `client/host/index.html` | Host |
| 3 | Create Session & Poll Builder | `relay_create_session_poll_builder/` | `/host/sessions/new` (and `/host/sessions/:id/edit`) | `client/host/builder.html` | Host |
| 4 | Live Host Dashboard | `relay_live_host_dashboard/` | `/host/sessions/:id/live` | `client/host/live.html` | Host |
| 5 | Student Join | `relay_student_join/` | `/join` (and `/join/:code` or `/join?code=...` for QR) | `client/participant/join.html` | Participant |
| 6 | Student Live Participation | `relay_student_live_participation/` | `/session/:code` | `client/participant/live.html` | Participant |
| 7 | Live Student Q&A | `relay_live_student_q_a/` | `/session/:code/qa` (or tab/sub-view on `/session/:code`) | `client/participant/qa.html` | Participant |
| 8 | Session Results & Analytics | `relay_session_results_analytics/` | `/host/sessions/:id/results` | `client/host/results.html` | Host |

> **Verified routing note from Stitch inspection:** Screen 6 (`relay_student_live_participation/code.html`) and Screen 7 (`relay_live_student_q_a/code.html`) share an identical sticky mobile header with a 2-column `Polls` / `Q&A (4)` tab bar (`<nav aria-label="Student Session Tabs">`). Keeping them on dedicated routes (`/session/:code` and `/session/:code/qa`) or conditionally switching tabs within one page (with URL hash/route sync) are both straightforward; single-page tab switching avoids tearing down the WebSocket connection when students switch between Polls and Q&A. Also note that Screen 4 (`relay_live_host_dashboard`) intentionally drops the `256px` Host sidebar in favor of a full-width classroom control header with a back arrow to `/host`.

---

## 2. Detailed Per-Screen Mapping

### 2.1 Landing Page (`/`)
- **Stitch folder:** `relay_landing_page/code.html`
- **Role:** Public (unauthenticated visitor, prospective Host or Participant)
- **Layout:** Marketing / product entry layout, `max-w-7xl` (`1280px`) (PRD §5.2).
- **Verified Stitch UI components + PRD gaps:**
  - Sticky `h-16` top navigation with Relay SVG mark, anchor links (`#features`, `#how-it-works`, `#about`), and `Log In` / `Get Started` buttons *(PRD §4.3/FR-LP-05 gap: replace `Log In` with `Join Session` → `/join`, route `Get Started` → `/host`)*.
  - Hero 12-col split: badge (`Connect. Ask. Interact.`), H1 (`Make Every Classroom Interactive.`), CTAs (`Get Started Free`, `See How It Works`), checklist badges (`No student app download`, `Instant WebSocket sync`), and dual Host Poll + Student Phone product mockup.
  - **Missing in Stitch UI:** Inline Session code join input (`FR-LP-05`) — needs to be added cleanly in the hero/header redirecting to `/join?code=<CODE>`.
  - 6-card `Platform Capabilities` grid (`Live Polls`, `Interactive Q&A`, `Real-Time Results`, `Anonymous Participation`, `QR Code Joining`, `Session Management`), 5-step `How It Works` grid, `#4059AD` CTA banner, and footer.
- **REST API interactions:** None required on initial render; submitting the quick join code can navigate directly to `/join?code=<CODE>`.
- **WebSocket interactions:** None.

### 2.2 Host Dashboard (`/host`)
- **Stitch folder:** `relay_host_dashboard/code.html`
- **Role:** Host
- **Layout:** Desktop-first layout with persistent `w-64` (`256px`) Host sidebar (`hidden lg:flex`), mobile `h-14` top header (`lg:hidden`), and fluid main workspace (`max-w-7xl`).
- **Verified Stitch UI components:**
  - Persistent Host sidebar: Relay `Host Studio` header, nav (`Dashboard`, `My Sessions`, `Create Session`, `Analytics`, `Settings`), and footer profile (`Dr. Elena Vance` + `Logout` placeholder — needs adaptation to PRD's token-based Host flow).
  - Welcome header with `Create New Session` button (`data-component-id="button-with-icon"`).
  - 4 KPI cards (`Total Sessions`, `Total Participants`, `Total Polls`, `Total Questions` — `data-component-id="card-elevated"`).
  - 12-col split: `Launch an Activity` Quick Start card (`Create a Quick Poll`, `Start Q&A Session` — `data-component-id="card-action"`) + `Recent Sessions` table (`Session Title` + monospace `Code`, `Date`, `Participants`, `Status` pills `Live`/`Ended`/`Scheduled`, `Action` buttons `Open Live`/`View Results`/`Edit` — `data-component-id="table-standard"`).
  - **Needs addition in Module 1:** Empty state when no Sessions exist in the Host's stored credentials, and wired mobile drawer for the hamburger button.
- **REST API interactions:**
  - `GET /api/sessions` (or authorized lookup of Host's persisted Sessions using stored Host tokens; exact endpoint design to be finalized in Module 3).
  - `GET /api/sessions/:id` when opening a Session.
- **WebSocket interactions:** None on the overview dashboard (or optional live indicator if viewing an active Session).

### 2.3 Create Session & Poll Builder (`/host/sessions/new`, `/host/sessions/:id/edit`)
- **Stitch folder:** `relay_create_session_poll_builder/code.html`
- **Role:** Host
- **Layout:** Desktop-first with persistent `w-64` Host sidebar (`Create Session` active) and `max-w-6xl` workspace. *(Note: Stitch prototype omits the mobile `h-14` top header on this page — add it in Module 1 via shared Host shell.)*
- **Verified Stitch UI components + PRD gaps:**
  - Top header with `Save Draft` and `Publish Session` buttons (`data-component-id="button-with-icon"`).
  - Left column (`lg:col-span-5`): `Session Details` (`Session Title`, `Description`, `Session Type` select) + `Session Settings` (`Allow Anonymous Joining`, `Show Results Automatically`).
  - Right column (`lg:col-span-7`): Tabbed builder (`Multiple Choice Poll (MCQ)` vs `Open-Ended Question`), `Question 1 of 1` label, MCQ fields (`Poll Question`, `Enable Correct Answer` toggle, radio-selected `A–D` options, `Add Option` button up to 6, `Response Timer` select, `Anonymous Responses` checkbox), Open-Ended panel (`Open-Ended Prompt`, `Allow Anonymous Submissions`, `Enable Student Voting`, `Submission Moderation` select), and bottom `Publish Poll` button.
  - **Missing in Stitch UI:** Remove-option button (`FR-PB-03`) and multi-poll queue management (`Poll 1 of 3` shown on Screen 4).
- **REST API interactions:**
  - `POST /api/sessions` (create Session and receive generated `code`, `id`, and one-time Host credential).
  - `GET /api/sessions/:id` (load existing draft/Session for editing).
  - `PATCH /api/sessions/:id/settings` (update Session settings and publish status).
  - Poll management endpoints (to be defined in Module 6 API spec, e.g., `POST /api/sessions/:id/polls`, `PATCH /api/polls/:pollId`, `DELETE /api/polls/:pollId`).
- **WebSocket interactions:** None in draft builder mode (publishing a Poll from live control uses WebSockets/HTTP in Screen 4).

### 2.4 Live Host Dashboard (`/host/sessions/:id/live`)
- **Stitch folder:** `relay_live_host_dashboard/code.html`
- **Role:** Host
- **Layout:** **Sidebar-free** full-width sticky control header + `max-w-7xl` 12-col live workspace (optimized for classroom projection).
- **Verified Stitch UI components + PRD gaps:**
  - Sticky live header: back arrow to `/host`, brand mark, Session title, `Live Now` pill (`data-component-id="badge-success"`), `WebSocket Active • Real-time sync` indicator, compact Join Code + `36x36` inline SVG QR chip (`CS-4029`), `84 online` counter pill, and `End Session` (`bg-error-dark`) CTA.
  - Left (`lg:col-span-7`): Active Poll card (`Poll 1 of 3`, `Accepting Responses` pill, `82 / 84 responses (97.6%)`), horizontal bar chart rows (`A–D` letter square, label, vote count/percentage, `h-3` progress bar), and Host control bar (`Publish Poll`, `Close Poll`, `Reveal Correct Answer` in `#F4B942`, `Next Question`).
  - Right (`lg:col-span-5`): `Student Q&A` moderation card (`4` count badge, `Sorted by Upvotes`), pinned card (`bg-yellow-tint/40`), `Mark Answered`, `Pin`/`Unpin`, and `Delete` controls.
  - **Missing in Stitch UI:** Clickable/enlarged QR modal for projector scanning (`FR-SS-10`), `Pending Approval` Q&A queue/Approve action (`FR-PB-12`/`FR-QA-04`), and inline/modal input for written Host answer text (`FR-QA-12`).
- **REST API interactions:**
  - `GET /api/sessions/:id` (initial state hydration & QR join URL).
  - `GET /api/sessions/:id/questions` (initial Q&A list).
  - `PATCH /api/sessions/:id/settings` (end/close Session or toggle live settings).
- **WebSocket interactions (Client ↔ Server):**
  - Authenticate/join as Host: `JOIN_SESSION` → `JOIN_SUCCESS` + `SESSION_STATE`.
  - Poll lifecycle commands & broadcasts: publish/close/reveal/next events → `POLL_PUBLISHED`, `POLL_RESULTS_UPDATED`, `POLL_CLOSED`, `POLL_CORRECT_ANSWER_REVEALED`.
  - Q&A moderation commands & broadcasts: `QA_QUESTION_PUBLISHED`, `QA_QUESTION_UPDATED`, `QA_QUESTION_DELETED`, `QA_VOTE_UPDATED`.
  - Presence & health: `PARTICIPANT_COUNT_UPDATED`, `PING` / `PONG`, `ACK`, `ERROR`.

### 2.5 Student Join (`/join`, `/join/:code`)
- **Stitch folder:** `relay_student_join/code.html`
- **Role:** Participant
- **Layout:** Mobile-first single-column centered `max-w-md` `rounded-xl` card on `#EFF2F1`.
- **Verified Stitch UI components + PRD gaps:**
  - Centered Relay logo + `Join a Session` headline.
  - Monospace `Session Code` input (`font-mono text-mono-lg uppercase tracking-widest text-center text-primary-blue` — `data-component-id="input-field-text"`).
  - `Display Name (Optional)` input (`data-component-id="input-field-text-hint"`) with anonymity helper text.
  - Full-width `Join Session` primary CTA (`data-component-id="button-primary"`).
  - `Prefer scanning?` QR guidance box.
  - **Needs addition in Module 1/4:** Dynamic toggling of Display Name required/hidden states based on `allow_anonymous_joining`, plus inline invalid/closed/network error banner (`FR-JN-07`) and loading state.
- **REST API interactions:**
  - `GET /api/sessions/:code` (validate Session exists/is active and fetch join rules such as `allow_anonymous_joining` and `session_mode`).
  - `POST /api/sessions/:code/join` (register Participant or reuse existing reconnect token `FR-JN-08`; returns Participant identity/token stored in browser storage, then redirects to `/session/:code` or `/session/:code/qa` if `qa_only`).
- **WebSocket interactions:** None on the join form; WebSocket connection starts once joined on `/session/:code`.

### 2.6 Student Live Participation (`/session/:code`)
- **Stitch folder:** `relay_student_live_participation/code.html`
- **Role:** Participant
- **Layout:** Mobile-first `max-w-md` full-height column with sticky white Session header (`Polls` / `Q&A (4)` tabs).
- **Verified Stitch UI components + PRD gaps:**
  - Sticky mobile header: brand mark, monospace code pill (`CS-4029`), `Live` badge (`data-component-id="badge-success"`), Session title, `Host: Dr. Elena Vance` subtitle *(see `host_name` clarification)*, and 2-tab switcher (`Polls` active, `Q&A (4)`).
  - `poll-voting-view`: `Poll 1 of 3`, yellow `00:42` countdown pill, question heading, `radiogroup` of full-width MCQ option cards (`A–D` letter square, label, check/radio icon), and `Submit Answer` primary CTA.
  - `poll-submitted-view`: Mint confirmation banner (`Answer Submitted`), question recap, horizontal percentage bars, and `Change Answer` button *(note: PRD §9.5 enforces one response per Poll in v1 unless configurable response changes are enabled)*.
  - **Needs addition in Module 1/5/6:** Waiting/no-active-poll empty state, Poll closed/expired state (`FR-PL-14`), revealed correct-answer state (`FR-PL-11`), and reconnecting/offline connection banner.
- **REST API interactions:**
  - Initial state fallback/check via `GET /api/sessions/:code` or reconnect check if token missing (redirect to `/join?code=:code`).
- **WebSocket interactions:**
  - Connect & authenticate: `JOIN_SESSION` → `JOIN_SUCCESS` + `SESSION_STATE`.
  - Receive Poll lifecycle: `POLL_PUBLISHED`, `POLL_RESULTS_UPDATED`, `POLL_CLOSED`, `POLL_CORRECT_ANSWER_REVEALED`.
  - Submit answer: `POLL_SUBMIT_RESPONSE` (with `requestId`) → `ACK` / `POLL_RESPONSE_RECORDED` or `ERROR`.
  - Heartbeat & reconnect: `PING` / `PONG`, bounded exponential backoff reconnect → fresh `SESSION_STATE`.

### 2.7 Live Student Q&A (`/session/:code/qa`)
- **Stitch folder:** `relay_live_student_q_a/code.html`
- **Role:** Participant
- **Layout:** Mobile-first `max-w-md` full-height column sharing the exact sticky Session header from Screen 6 (`Q&A (4)` tab active).
- **Verified Stitch UI components + PRD gaps:**
  - Question submission card: `Ask the Host a Question` textarea, `Post anonymously` checkbox, and `Send Question` button.
  - Sort bar: `4 Questions` count + `Most Popular` / `Newest` segmented toggle.
  - Feed cards: Pinned card (`border-warm-yellow` + `Pinned` pill), normal cards, answered card (`Answered` pill + muted body text), each with right-aligned vertical upvote button (`min-w-[48px]`, thumb icon + tabular count).
  - **Needs addition in Module 1/7:** Pending moderation confirmation banner (`FR-QA-04`), Host written answer block (`FR-QA-12`), empty state, and confirmation on upvote toggling (unvote vs one-way `FR-QA-07`).
- **REST API interactions:**
  - `GET /api/sessions/:id/questions` (initial hydration if needed alongside `SESSION_STATE`).
- **WebSocket interactions:**
  - `JOIN_SESSION` → `JOIN_SUCCESS` + `SESSION_STATE`.
  - Submit question: `QA_SUBMIT_QUESTION` (with `requestId`) → `ACK` / `ERROR` → `QA_QUESTION_PUBLISHED` (if immediate) or pending confirmation.
  - Upvote question: `QA_VOTE` (with `requestId`) → `ACK` / `ERROR` → `QA_VOTE_UPDATED`.
  - Live moderation updates: `QA_QUESTION_PUBLISHED`, `QA_QUESTION_UPDATED`, `QA_QUESTION_DELETED`.
  - Heartbeat & reconnect: `PING` / `PONG`.

### 2.8 Session Results & Analytics (`/host/sessions/:id/results`)
- **Stitch folder:** `relay_session_results_analytics/code.html`
- **Role:** Host
- **Layout:** Desktop-first with persistent `w-64` Host sidebar (`Analytics` active) and `max-w-7xl` workspace. *(Note: Stitch prototype omits the mobile `h-14` top header — add via shared Host shell.)*
- **Verified Stitch UI components + PRD gaps:**
  - Header row: monospace code pill (`CS-4029`), date, title, subtitle, and `Export CSV` primary button (`download` icon — `data-component-id="button-with-icon"`).
  - 4 KPI cards (`Total Participants`, `Total Responses`, `Poll Participation Rate`, `Questions Submitted` — `data-component-id="card-elevated"`).
  - `Individual Poll Answer Distribution` 2-column grid of Poll cards (`Poll N`, response count/percentage, question, `Correct` mint pill + `#276959` bar for the right answer, `#6B9AC4` bars for other options).
  - **Missing in Stitch UI:** Detailed `Q&A Question & Vote Summary` list (`FR-AN-04`) and zero-response empty state (`FR-AN-07`).
- **REST API interactions:**
  - `GET /api/sessions/:id/results` (authorized Session-level aggregates, Poll distributions, and Q&A summaries).
  - `GET /api/sessions/:id/export` (authorized CSV file download `FR-AN-05`, `FR-AN-06`).
- **WebSocket interactions:** None required (post-session/reporting view).

---

## 3. Shared Reusable Components

Before implementing Module 1, the following shared UI primitives should be extracted into reusable CSS classes and modular JS component helpers (`client/css/` and `client/js/components/`), keeping exact visual parity with the Stitch reference once inspected:

| Shared Component | Used On Screens | Notes / Accessibility Requirements |
|---|---|---|
| **Host Sidebar & Topbar** | 2, 3, 4, 8 | Persistent desktop sidebar; collapses cleanly on tablet |
| **Landing Header / Footer** | 1 | `1280px` max-width container |
| **Participant Session Header & Tabs** | 6, 7 | Shows Session title/code, identity badge, Poll/Q&A tabs, and connection indicator |
| **Connection Status Badge** | 4, 6, 7 | Icon + label + color (`Connected`, `Reconnecting`, `Offline`) — never color-only |
| **Buttons** (Primary, Secondary, Ghost, Danger) | All (1–8) | `8px` radius, visible keyboard focus ring, accessible tap target on mobile |
| **Form Inputs, Toggles & Validation Alerts** | 1, 3, 5, 7 | `8px` radius, semantic `<label>` association, inline error messages |
| **Cards & Stat Tiles** | 1, 2, 3, 4, 5, 6, 7, 8 | `12–16px` radius, `#FFFFFF` surface, `#E3E7EC` border, tabular numbers |
| **Status & Role Badges** | 2, 3, 4, 6, 7, 8 | Live (`#97D8C4`), Pinned/Warning (`#F4B942`), Error/Closed (`#CA4C4C`), Draft/Neutral |
| **Poll Option Selector & Result Bar** | 4, 6, 8 | Supports interactive selection, disabled/submitted state, percentage bar, and correct-answer check |
| **Q&A Question Card** | 4, 7, 8 | Displays question, author/anonymous tag, vote button/count, pinned/answered badges, Host answer block |
| **QR Code & Share Code Modal** | 3, 4 | Displays monospace join code, copyable join URL, and QR code image/canvas |
| **Toast / Notification Banner** | All (2–8) | Non-blocking feedback for `ACK`, `ERROR`, reconnect, and validation errors |
| **Loading, Empty & Error States** | All (2–8) | Explicit UI states per PRD §12 (Module 1) and §16 |
