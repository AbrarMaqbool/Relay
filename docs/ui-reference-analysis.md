# Relay — UI Reference Analysis

**Source directory:** `reference/stitch_ui/stitch_relay_classroom_interaction_platform/`  
**Files inspected:** `relay_design_system.md` (9,589 bytes) and all 8 `code.html` screens (169,978 bytes total across screens)  
**Primary requirements baseline:** [`docs/PRD.md`](PRD.md)

---

## 1. Archive Inventory & Asset Audit

All files in `reference/stitch_ui/stitch_relay_classroom_interaction_platform/` were preserved untouched and inspected completely:

| File | Size | Purpose |
|---|---|---|
| `relay_design_system.md` | 9,589 B | Canonical design system (colors, typography, spacing, elevation, shapes, motion, voice) |
| `relay_landing_page/code.html` | 28,956 B | Screen 1: Marketing landing page |
| `relay_host_dashboard/code.html` | 25,831 B | Screen 2: Host overview dashboard & recent sessions |
| `relay_create_session_poll_builder/code.html` | 26,222 B | Screen 3: Session configuration & MCQ / Open-Ended builder |
| `relay_live_host_dashboard/code.html` | 25,432 B | Screen 4: Live session control, Poll chart & Q&A moderation |
| `relay_student_join/code.html` | 9,889 B | Screen 5: Participant join form |
| `relay_student_live_participation/code.html` | 17,357 B | Screen 6: Participant live MCQ voting & submitted results |
| `relay_live_student_q_a/code.html` | 15,943 B | Screen 7: Participant live Q&A submission, sort & upvoting |
| `relay_session_results_analytics/code.html` | 20,319 B | Screen 8: Post-session KPIs, Poll distributions & CSV export |

### Assets & External Dependencies Observed
1. **CSS Framework in Prototypes:** Every `code.html` file uses Tailwind CSS Play CDN (`https://cdn.tailwindcss.com?plugins=forms,container-queries`) paired with an identical inline `tailwind.config` script defining all Relay design tokens.
   - *Architectural implication:* In Module 1, tokens and component styles must be authored in local CSS files (`client/css/tokens.css`, `base.css`, `components.css`, `pages/*.css`) so the app does not depend on `cdn.tailwindcss.com` (especially critical for **LAN mode** without internet access).
2. **Fonts & Icons:**
   - Google Fonts (`Plus Jakarta Sans` 600/700/800, `Instrument Sans` 400/500/600/700, `Spline Sans Mono` 500/600/700).
   - `Material Symbols Outlined` (`wght,FILL@100..700,0..1`) via Google Fonts CSS, with a small inline `<style>` rule constraining icon box sizing (`1em` x `1em`, `vertical-align: middle`).
   - *LAN implication:* Plan local font/icon fallbacks or self-hosted `@font-face` / SVG icon sprites if LAN testing runs without client internet access.
3. **Images & Inline SVGs:**
   - **Zero external raster image files** (`.png`, `.jpg`, `.svg`, `.webp`) exist in the archive.
   - **Brand mark:** Inline SVG (`32x32` / `30x30` / `26x26` / `24x24` rounded square `#4059AD` with two curved arcs `#FFFFFF` and `#97D8C4`, plus `#F4B942` circle).
   - **QR placeholder:** `relay_live_host_dashboard/code.html` contains a static `36x36` inline SVG placeholder QR icon (`aria-label="Session QR Code"`). Must be replaced with a dynamically generated QR code and expandable projection modal in Module 4.
4. **Missing Sticker-Sheet Files Referenced in `relay_design_system.md`:**
   - `relay_design_system.md` (lines 228–238) lists `@components/badge.html`, `@components/button.html`, `@components/card.html`, `@components/input-field.html`, and `@components/table.html`. None of those `components/` files are included in the package. However, the canonical component markup is directly present across the 8 `code.html` files via `data-component-id` attributes (`button-primary`, `button-secondary`, `button-with-icon`, `card-elevated`, `card-action`, `input-field-text`, `input-field-text-hint`, `table-standard`, `badge-success`).

---

## 2. Design System Specifications

Verified directly from `relay_design_system.md` and the `tailwind-config` block across all 8 HTML files:

### 2.1 Color Palette (Light-Mode Only)

| Category | Token | Hex | Verified Usage |
|---|---|---|---|
| **Primary** | `primary` / `primary-blue` | `#4059AD` | Primary CTAs, active sidebar nav, selected Poll option border/badge, primary bar chart |
| | `primary-hover` | `#254094` | Hover fill for primary buttons |
| | `on-primary-blue` | `#FFFFFF` | Text/icons on primary fill |
| | `primary-tint` | `#EFF0FF` | Active option background, monospace code pill background, upvote active fill |
| | `primary-container` | `#DCE1FF` | Highlighted button/container fill |
| | `on-primary-container` | `#03287C` | Text on primary tint/container |
| **Secondary** | `secondary-blue` | `#6B9AC4` | Non-primary bar chart series, secondary metric accents |
| | `secondary-tint` | `#E7F2FF` | Secondary icon badges & quick-action hover |
| | `secondary-container` | `#CDE5FF` | `Scheduled` status badge background |
| | `on-secondary-container` | `#114A70` | Text on secondary container |
| **Success / Live** | `mint-green` | `#97D8C4` | Student phone status dot, secondary logo arc |
| | `mint-tint` | `#F3FFF9` | Answer submitted card, revealed correct option background |
| | `mint-container` | `#AEF0DB` | `Live` / `Accepting Responses` / `Correct` / `Answered` pill fill |
| | `on-mint-container` | `#035142` | Text inside mint pills |
| | `mint-text` | `#276959` | High-contrast green text, correct option border/bar, status dots |
| **Warning / Pinned** | `warm-yellow` | `#F4B942` | `Reveal Correct Answer` CTA, pinned Q&A card border, hero CTA button |
| | `on-warm-yellow` | `#271900` | Text on warm yellow |
| | `yellow-tint` | `#FFEED8` | Pinned Q&A row tint (`bg-yellow-tint/40`), icon container |
| | `yellow-container` | `#FFDEA7` | `Pinned`, `Quick Start`, countdown timer pill fill |
| | `on-yellow-container` | `#5E4200` | Text inside yellow container |
| **Surfaces & Text** | `light-background` | `#EFF2F1` | App canvas background |
| | `surface` / `white` | `#FFFFFF` | Cards, sidebar, header, form inputs |
| | `surface-subtle` | `#FAFDFC` | Table headers, option result rows, subtle card rows |
| | `surface-muted` | `#EEF1F0` | Bar chart tracks, `Ended` badge, subtle button hovers |
| | `dark-text` / `on-surface` | `#202534` | Headings, primary copy |
| | `muted-text` | `#5B5F5F` | Supporting copy, table dates, inactive nav items |
| | `subtle-text` | `#737B8C` | Input placeholders |
| | `borders` | `#E3E7EC` | 1px card/table/input borders |
| | `border-strong` | `#C4C7C6` | Emphasized dividers |
| **Error** | `error` | `#CA4C4C` | Delete icon button text (WCAG AA compliant on white) |
| | `error-dark` | `#AD3034` | Solid destructive CTA (`End Session`) with `#FFFFFF` text |
| | `error-tint` | `#FFEDEB` | `Poll Closed` badge fill, Logout hover |
| | `error-text` | `#8B171F` | Text inside error-tint surfaces |

### 2.2 Typography Scale

| Token | Font Family | Size / Line Height | Weight / Tracking | Use |
|---|---|---|---|---|
| `display-lg` / `-mobile` | Plus Jakarta Sans | `48px/56px` (`32px/40px` mobile) | `700` / `-0.5px` (`-0.25px`) | Landing Hero H1 |
| `headline-lg` / `-mobile` | Plus Jakarta Sans | `36px/44px` (`28px/36px` mobile) | `700` / `-0.5px` (`-0.25px`) | Page titles, KPI figures |
| `headline-md` | Plus Jakarta Sans | `28px/36px` | `700` / `-0.25px` | Landing CTA band heading |
| `headline-sm` | Plus Jakarta Sans | `22px/30px` | `600` / `-0.15px` | Card section headings, Poll questions |
| `title-lg` | Plus Jakarta Sans | `18px/26px` | `600` / `0px` | Brand label, feature titles, live header title |
| `title-md` | Instrument Sans | `16px/24px` | `600` / `0px` | Card subheadings, table row titles, selected option text |
| `body-lg` | Instrument Sans | `16px/24px` | `400` / `0px` | Lead descriptions, student MCQ option text |
| `body-md` | Instrument Sans | `14px/20px` | `400` / `0px` | Card body copy, Q&A question text, form inputs |
| `label-lg` | Instrument Sans | `14px/20px` | `600` / `0px` | Primary button labels, nav items, form labels |
| `label-md` / `label-sm` | Instrument Sans | `12px/16px` | `600` / `0.25px` | Badges, helper text, metadata |
| `mono-lg` | Spline Sans Mono | `24px/32px` | `700` / `2px` | Join code input on Student Join |
| `mono-md` | Spline Sans Mono | `14px/20px` | `600` / `0.5px` | Timers, join code pills (`tabular-nums`) |

### 2.3 Spacing, Radii, Elevation & Motion
- **Spacing scale:** `gutter-xs` (`4px`), `gutter-sm` (`8px`), `gutter-md` (`16px`), `gutter-lg` (`24px`), `gutter-xl` (`32px`), `section` (`48px`), `page-margin` (`24px`).
- **Radii:** `sm` (`6px` — code pills), `DEFAULT` (`8px` — buttons, inputs, option badges, tabs), `md` (`12px` — MCQ option cards, upvote buttons, inner panels), `lg` (`16px` — main content cards), `xl` (`24px` — Student Join card, Landing CTA banner), `full` (`9999px` — status pills, avatars, progress bars).
- **Elevation:** `#EFF2F1` canvas + `#FFFFFF` cards + `1px solid #E3E7EC` borders + `shadow-sm` (or `shadow-md` on hero mockup). No heavy gradients, blur, or glassmorphism.
- **Motion:** `150ms ease-out` (`state-change`), `250ms cubic-bezier(0.2,0,0,1)` (`surface-enter`), `300ms cubic-bezier(0.2,0,0,1)` (`bar-update`); must respect `prefers-reduced-motion`.

---

## 3. Detailed Screen-by-Screen Analysis

### Screen 1: Landing Page (`relay_landing_page/code.html`)
- **Canvas & Shell:** `bg-surface` body, sticky `h-16` top header (`max-w-7xl` / `1280px`), 4 main bands (Hero on `#EFF2F1`, Features 3-col grid on `#FFFFFF`, How It Works 5-card grid on `#EFF2F1`, CTA banner in `#4059AD` with `#F4B942` button, Footer).
- **Hero Visuals:** 12-col grid (`5` text + CTAs, `7` side-by-side Host live poll mockup + dark-framed Student mobile phone mockup).
- **Prototype Links:** Header has `Features`, `How It Works`, `About`, `Log In`, `Get Started`. All CTAs are `href="#"` placeholders.

### Screen 2: Host Dashboard (`relay_host_dashboard/code.html`)
- **Shell:** Persistent `w-64` (`256px`) desktop sidebar (`hidden lg:flex`) + mobile `h-14` top header with hamburger button (`lg:hidden`).
- **Workspace (`max-w-7xl`):**
  - Header row: *Welcome back!* + `Create New Session` button.
  - 4-column KPI grid (`Total Sessions`, `Total Participants`, `Total Polls`, `Total Questions`).
  - 12-col split: `xl:col-span-4` Quick Start action card (*Create a Quick Poll*, *Start Q&A Session*) + `xl:col-span-8` `Recent Sessions` table (`Session Title` + monospace code, `Date`, `Participants`, `Status`, `Action`).
- **Status Pills Observed:** `Live` (`bg-mint-container` + dot), `Ended` (`bg-surface-muted`), `Scheduled` (`bg-secondary-container`).

### Screen 3: Create Session & Poll Builder (`relay_create_session_poll_builder/code.html`)
- **Shell:** Same `w-64` persistent desktop sidebar (`Create Session` active). **Note:** Lacks the mobile `h-14` top bar present on Screen 2.
- **Workspace (`max-w-6xl`):**
  - Header row with `Save Draft` (secondary outline) and `Publish Session` (primary with `rocket_launch` icon).
  - 12-col split:
    - Left (`lg:col-span-5`): `Session Details` card (`Session Title`, `Description`, `Session Type` select, `Allow Anonymous Joining` checkbox, `Show Results Automatically` checkbox).
    - Right (`lg:col-span-7`): Builder card with segmented tabs (`Multiple Choice Poll (MCQ)` vs `Open-Ended Question`), `Question 1 of 1` indicator, MCQ inputs (`Poll Question`, `Enable Correct Answer` toggle, radio-indexed options `A–D` with `Add Option` up to 6, `Response Timer` select, `Anonymous Responses` toggle), Open-Ended panel (`Open-Ended Prompt`, `Allow Anonymous Submissions`, `Enable Student Voting`, `Submission Moderation` select), and bottom-right `Publish Poll` button.
- **Prototype JS:** Client-side tab switching, correct-answer radio disable toggle, and `addOption()` (max 6, no remove button).

### Screen 4: Live Host Dashboard (`relay_live_host_dashboard/code.html`)
- **Shell:** **No sidebar** — full-width sticky top control bar (`max-w-7xl`) for uncluttered classroom projection: back arrow, brand icon, Session title, `Live Now` pill, `WebSocket Active • Real-time sync` status, compact Join Code + inline SVG QR chip (`CS-4029`), `84 online` counter pill, and `End Session` (`bg-error-dark`) button.
- **Workspace (`max-w-7xl`, 12-col grid):**
  - Left (`lg:col-span-7`): Active Poll card (`Poll 1 of 3`, `Accepting Responses` pill, `82 / 84 responses (97.6%)`), question heading, horizontal bar chart rows (`A–D` letter square, label, vote count + %, `h-3` progress bar), and bottom Host control bar (`Publish Poll`, `Close Poll`, `Reveal Correct Answer`, `Next Question`).
  - Right (`lg:col-span-5`): `Student Q&A` panel with count badge (`4`), `Sorted by Upvotes` label, and stacked question cards (Pinned row highlighted in `bg-yellow-tint/40`, author/timestamp, upvote badge, `Mark Answered`, pin icon button, delete icon button).
- **Prototype JS:** `toggleReveal()`, `togglePollState()`, `markAnswered()`, and inline DOM removal on delete.

### Screen 5: Student Join (`relay_student_join/code.html`)
- **Shell:** Centered single-column mobile-first canvas (`max-w-md`), `rounded-xl` white card.
- **Components:** Centered Relay logo + `Join a Session` title, `Session Code` (`font-mono text-mono-lg uppercase tracking-widest text-center text-primary-blue`), `Display Name (Optional)` with anonymity helper note, full-width `Join Session` primary CTA, and a subtle `Prefer scanning?` QR guidance box.

### Screen 6: Student Live Participation (`relay_student_live_participation/code.html`)
- **Shell:** Centered mobile-first column (`w-full max-w-md bg-light-background`), sticky white header with brand mark, monospace code pill (`CS-4029`), `Live` pill, Session title, `Host: Dr. Elena Vance`, and 2-tab switcher (`Polls` active, `Q&A (4)`).
- **Two Views in Prototype:**
  - `poll-voting-view`: `Poll 1 of 3`, yellow `00:42` countdown pill, question heading, full-width selectable MCQ cards (`radiogroup`, `A–D` letter box, check/radio icon), and full-width `Submit Answer` button.
  - `poll-submitted-view`: Mint confirmation banner (`Answer Submitted`), question recap, horizontal percentage bars, and `Change Answer` outline button.

### Screen 7: Live Student Q&A (`relay_live_student_q_a/code.html`)
- **Shell:** Identical sticky mobile header (`Polls` / `Q&A (4)` active).
- **Main Content:**
  - Question submission card: `Ask the Host a Question` textarea, `Post anonymously` checkbox, `Send Question` button.
  - Header & sort toggle: `4 Questions` + `Most Popular` / `Newest` segmented buttons.
  - Stacked Q&A cards: Pinned card (`border-warm-yellow` + `Pinned` pill), normal cards, answered card (`Answered` pill + muted body text), each with right-aligned vertical upvote button (`min-w-[48px]`, thumb icon + tabular count).
- **Prototype JS:** Client-side upvote toggle (increment/decrement), sort button toggle, and optimistic question prepend with hardcoded fallback name `Alex Rivera`.

### Screen 8: Session Results & Analytics (`relay_session_results_analytics/code.html`)
- **Shell:** Persistent `w-64` desktop sidebar (`Analytics` active). **Note:** Also omits the mobile `h-14` top header.
- **Workspace (`max-w-7xl`):**
  - Header row: monospace code pill + date, title, subtitle, and `Export CSV` primary CTA (`download` icon).
  - 4-col KPI grid (`Total Participants`, `Total Responses`, `Poll Participation Rate`, `Questions Submitted`).
  - `Individual Poll Answer Distribution` 2-column grid of Poll cards showing `Poll N`, response count/rate, question, `Correct` mint pill + `#276959` mint bar for the right answer, and `#6B9AC4` bars for other options.

---

## 4. Reusable Component Extraction Plan

To avoid duplicating markup across 8 HTML pages while preserving exact Stitch styling, Module 1 should organize UI primitives into modular CSS + Vanilla JS factories:

| Component | CSS / JS Module | Screens Used |
|---|---|---|
| Design Tokens & Typography | `client/css/tokens.css`, `base.css` | 1–8 |
| Host Sidebar + Mobile Drawer | `client/js/components/host-shell.js` | 2, 3, 8 |
| Participant Sticky Header & Mode Tabs | `client/js/components/participant-header.js` | 6, 7 |
| Brand Logo SVG Helper | `client/js/components/brand-logo.js` | 1–8 |
| Buttons, Badges & Status Pills | `client/css/components.css` | 1–8 |
| KPI Metric Card | `client/js/components/stat-card.js` | 2, 8 |
| Poll Result Bar Row | `client/js/components/poll-bars.js` | 4, 6, 8 |
| Interactive MCQ Option Card | `client/js/components/mcq-options.js` | 6 |
| Q&A Card (Host Moderation vs Participant Upvote) | `client/js/components/qa-card.js` | 4, 7, 8 |
| QR Projection Modal (Enlarged QR + Copy Link) | `client/js/components/qr-modal.js` | 3, 4 |
| Toast / Inline Alert & Empty/Loading/Error States | `client/js/components/feedback.js` | 1–8 |

---

## 5. Discrepancies Between Stitch UI and `docs/PRD.md`

The following differences were observed directly between the Stitch HTML files and [`docs/PRD.md`](PRD.md). None have been silently resolved; they must be confirmed before or during the relevant modules:

| # | Area | Stitch UI Observation | PRD Requirement | Suggested Resolution / Decision Needed |
|---|---|---|---|---|
| 1 | **Landing Page Entry (`Screen 1`)** | Has `Log In` / `Get Started` buttons; **no** Session join-code input. | `FR-LP-05` requires a Session code join action on the landing page; §4.3 excludes email/password user accounts (`Log In`). | Replace `Log In` with `Join Session` (`/join`), route `Get Started` to `/host`, and add a compact Session code input on the Landing Page. |
| 2 | **Host Profile & Sidebar Links (`Screens 2, 3, 8`)** | Shows hardcoded `Dr. Elena Vance`, `Logout`, `My Sessions`, `Analytics`, `Settings`. Mobile hamburger header only exists on `Screen 2`. | §4.3 has no account system; only 4 Host screens exist in §5.1. | Add the mobile Host top bar + drawer to Screens 3 & 8; map `My Sessions` & `Analytics` to `/host` / latest results, and clarify `Settings` / `Logout` (e.g., clear local Host session tokens). |
| 3 | **Session Status Terminology (`Screen 2`)** | Table uses `Live`, `Ended`, `Scheduled`. | §9.1 `sessions.status` uses `draft`, `active`, `closed`, `completed` (`FR-SS-08` is Draft, not Scheduled). | Map `active` → `Live`, `closed`/`completed` → `Ended`, `draft` → `Draft` (unless date scheduling is added). |
| 4 | **Builder: Remove Option & Multi-Poll Queue (`Screens 3 & 4`)** | `Screen 3` has `Add Option` (max 6) with **no Remove Option button**, and shows `Question 1 of 1` (single form) while `Screen 4` shows `Poll 1 of 3`. | `FR-PB-03` requires removing options before publish; `FR-PL-12` requires moving to the next Poll. | Add remove-option buttons (min 2 options) and a Poll queue/list sidebar or stepper in Screen 3 so Hosts can prepare multiple Polls per Session. |
| 5 | **Q&A Configuration Persistence (`Screen 3`)** | Builder has `Open-Ended Prompt`, `Allow Anonymous Submissions`, `Enable Student Voting`, and `Submission Moderation` (`immediate` vs `host approval`). | §9.1 `sessions` table lacks columns for `qa_moderation_required`, `allow_qa_voting`, and `qa_prompt`. | Add those columns to `sessions` (or a `qa_settings` schema) in Module 2. |
| 6 | **Live Host Q&A Moderation & Answers (`Screen 4`)** | Has `Mark Answered`, `Pin`, `Delete` — **missing** a `Pending Approval` queue UI (`FR-PB-12`/`FR-QA-04`) and **missing** an input to publish written answer text (`FR-QA-12`). | `FR-QA-04` and `FR-QA-12` require approval workflow and optional Host answer text. | Add a Pending/Approved filter or Approve button on Screen 4 when moderation is enabled, and an inline/modal `Add Answer` action. |
| 7 | **QR Code Display (`Screen 4`)** | Only a `36x36` tiny inline SVG icon in the header. | `FR-SS-10` & §18.6 require scannable QR joining for classroom projection. | Make the header QR chip clickable to open a large classroom-projector QR modal with copyable join URL. |
| 8 | **Student `Change Answer` & Host Name (`Screen 6`)** | Shows `Change Answer` button after submission and `Host: Dr. Elena Vance`. | §9.5 enforces `UNIQUE(poll_id, participant_id)` for v1; §4.2/FR-PL-05 allow changes only if configured; `sessions` has no `host_name`. | Confirm whether `Change Answer` is enabled via a Poll/Session setting (updating the existing row) or hidden in v1, and whether optional `host_name` is added to `sessions`. |
| 9 | **Student Q&A Unvoting & Host Answers (`Screen 7`)** | `toggleUpvote()` increments and decrements (`unvote`); answered cards show no Host answer text block. | `FR-QA-07` specifies one vote per Participant per question; `FR-QA-12` supports Host answer text. | Confirm whether Participants can toggle/remove their upvote or if votes are one-way; render Host answer text block when present. |
| 10 | **Analytics Q&A Section (`Screen 8`)** | Displays KPI counts and Poll bar charts, **but omits the Q&A question & vote summary list**. | `FR-AN-04` requires displaying Q&A question and vote summaries; `FR-AN-07` requires an empty state. | Add a `Q&A Summary` section below Poll charts and an empty state in Screen 8. |
| 11 | **Missing Network/Error/Loading/Empty States (`Screens 1–8`)** | Prototypes show ideal happy-path static data only (e.g., no `Offline`/`Reconnecting` banner on student screens, no error banner on Student Join, no empty states). | Module 1 & §7.5 explicitly require loading, empty, error, disabled, and accessible connection states. | Add standardized state components using the Stitch color tokens (`error-tint`/`error-text`, `yellow-container`, `surface-muted`). |
