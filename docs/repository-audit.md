# Relay — Repository Audit (Module 0)

**Project:** Relay (`Connect. Ask. Interact.`)  
**Workspace root:** `c:\Users\Alsaba\Pictures\Relay`  
**Audit date:** 2026-12-05  
**Primary source of truth:** [`docs/PRD.md`](PRD.md)

---

## 1. Existing Project Structure

Inspection of the project root (`c:\Users\Alsaba\Pictures\Relay`) found the following existing directories and files:

```text
Relay/
├── docs/
│   ├── PRD.md                   (51,876 bytes — Product Requirements Document & Blueprint)
│   ├── repository-audit.md      (Module 0 audit)
│   ├── screen-route-mapping.md  (Module 0 screen-to-route map)
│   ├── development-plan.md      (Module 0 development plan)
│   └── ui-reference-analysis.md (Verified Stitch UI & design-system analysis)
├── reference/
│   └── stitch_ui/
│       └── stitch_relay_classroom_interaction_platform/
│           ├── relay_design_system.md
│           └── [8 screen folders, each containing code.html]
└── README.md                    (1,720 bytes — Project overview and structure guide)
```

No application source code (`client/`, `server/`, `database/`, `tests/`), package manifests (`package.json`), environment templates (`.env.example`), or `.gitignore` currently exist inside the project directory.

---

## 2. Available UI Screens and Assets (Verified Inspection)

The Stitch UI reference has been placed into `reference/stitch_ui/stitch_relay_classroom_interaction_platform/` and inspected completely (see [`docs/ui-reference-analysis.md`](ui-reference-analysis.md) for the full technical breakdown). All original files in `reference/stitch_ui/` are preserved untouched.

| # | Screen Name | Reference File | Size | Inspection Status |
|---|---|---|---|---|
| 1 | Landing Page | `relay_landing_page/code.html` | 28,956 B | **Inspected** |
| 2 | Host Dashboard | `relay_host_dashboard/code.html` | 25,831 B | **Inspected** |
| 3 | Create Session & Poll Builder | `relay_create_session_poll_builder/code.html` | 26,222 B | **Inspected** |
| 4 | Live Host Dashboard | `relay_live_host_dashboard/code.html` | 25,432 B | **Inspected** |
| 5 | Student Join | `relay_student_join/code.html` | 9,889 B | **Inspected** |
| 6 | Student Live Participation | `relay_student_live_participation/code.html` | 17,357 B | **Inspected** |
| 7 | Live Student Q&A | `relay_live_student_q_a/code.html` | 15,943 B | **Inspected** |
| 8 | Session Results & Analytics | `relay_session_results_analytics/code.html` | 20,319 B | **Inspected** |
| — | Design System Spec | `relay_design_system.md` | 9,589 B | **Inspected** |

### 2.1 Verified Design System & Technical Findings
- **Styling in Stitch prototypes:** All 8 HTML files use Tailwind CSS Play CDN (`https://cdn.tailwindcss.com?plugins=forms,container-queries`) with an inline `tailwind.config` defining the complete Relay color palette (including semantic container/tint/text variants such as `primary-tint`, `mint-container`, `error-dark`, `error-tint`), typography scale (`display-lg` through `mono-md`), `4px`/`8px` spacing scale, border radii (`6px`–`9999px`), and motion timings (`150ms`, `250ms`, `300ms`).
- **Fonts & icons:** Google Fonts (`Plus Jakarta Sans`, `Instrument Sans`, `Spline Sans Mono`) + `Material Symbols Outlined` via Google Fonts CSS.
- **Graphics & assets:** Zero external raster images; uses inline SVG for the Relay logo mark and a `36x36` inline SVG placeholder QR code on Screen 4 (`relay_live_host_dashboard/code.html`).
- **Missing sticker sheets:** `relay_design_system.md` references `@components/badge.html`, `@components/button.html`, `@components/card.html`, `@components/input-field.html`, and `@components/table.html`, which are not present as standalone files in the package; however, those component patterns appear directly inside the 8 `code.html` screens with `data-component-id` attributes.
- **LAN-mode CSS/font risk:** Relying on `cdn.tailwindcss.com` and Google Fonts CDNs in production would break offline/restricted classroom LAN deployments. Module 1 will translate the exact Tailwind config tokens and classes into local static CSS (`client/css/tokens.css`, `base.css`, `components.css`).

---

## 3. PRD Review Summary

[`docs/PRD.md`](PRD.md) defines Relay as a Computer Networks semester project where real-time networking is a first-class requirement:

- **Core capabilities:**
  - **Host flow:** Create/configure/save-draft/publish Sessions, generate unique join codes and QR join URLs, create/publish/close/advance MCQ Polls (with optional timer and correct-answer reveal), moderate Q&A (approve/publish, pin, mark answered, publish answer text, delete), view live results, and export CSV.
  - **Participant flow:** Join via Session code or QR link, enter display name or join anonymously (per Session settings), answer active Polls, submit and upvote Q&A questions, and view live results when permitted.
  - **Networking:** Node.js `ws` WebSocket server + browser native `WebSocket` API, session-scoped broadcasts, authenticated socket context, `requestId`-based `ACK`/`ERROR` envelope, heartbeat (`PING`/`PONG`), bounded exponential backoff reconnect, and state synchronization via `SESSION_STATE`.
  - **Dual deployment modes:** Same codebase runs in **LAN mode** (`http://` + `ws://` on private LAN IP) and **Internet mode** (`https://` + `wss://` behind TLS).
- **Database model (Section 9):** 7 PostgreSQL tables (`sessions`, `participants`, `polls`, `poll_options`, `poll_responses`, `qa_questions`, `qa_votes`) hosted on Supabase PostgreSQL and accessed from the Express/Node backend via `pg` over TLS.
- **Phased roadmap:** Modules `0` through `10` (with Module `5` — WebSocket networking engine — marked as a critical milestone before Polls/Q&A live features).
- **Priority breakdown:**
  - **P0 (Core release):** Host dashboard entry, Session creation/code/QR/publish, MCQ Poll creation & live submission/results, Participant join/token/reconnect, `ws` server, auth, validation, `ACK`/`ERROR`, LAN (`ws://`) & Internet (`wss://`) protocol parity.
  - **P1 (Complete planned release):** Landing page, draft Sessions, Poll timers, correct-answer reveal, Q&A submission/moderation/voting/sorting, heartbeat & metrics, results analytics & CSV export.

---

## 4. Technology Stack Confirmation

Per [`docs/PRD.md`](PRD.md) Sections 8.2 and 17, the confirmed stack is:

| Layer | Confirmed Technology | Constraints / Notes |
|---|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript | No frontend framework (React/Vue/etc.) |
| Backend Runtime | Node.js | Local environment verified: `v26.13.1` |
| HTTP Framework | Express.js | REST endpoints + static serving |
| Real-time Layer | Native browser `WebSocket` + Node.js `ws` | **Do not** use Socket.IO or Supabase Realtime |
| Transport | TCP/IP (`ws://` LAN, `wss://` Internet) | TLS termination in front of app for Internet mode |
| Database | Supabase-hosted PostgreSQL | **Online relational DB only** (no Supabase Realtime) |
| Database Driver | `pg` (`node-postgres`) | Server-side only with TLS and parameterized SQL |
| QR Generation | Maintained QR-code library (TBD) | Must be selected and approved before Module 4 |
| Network Inspection | Wireshark | Used in Module 9 for TCP/HTTP/WS packet analysis |

### Local Environment Tooling Audit

| Tool | Observed Status | Notes |
|---|---|---|
| `node` | Installed (`v26.13.1`) | Ready for backend & test scripts |
| `npm` (`npm.ps1`) | Blocked in PowerShell | Fails due to `UnauthorizedAccess` (script execution policy disabled) |
| `npm.cmd` | Working (`11.20.0`) | Use `npm.cmd` in PowerShell scripts/commands |
| `git` | **Not found in `PATH`** | `git --version` failed (`CommandNotFoundException`); needs installation or `PATH` update before commits |

---

## 5. Missing Files and Dependencies

1. **Missing Stitch `components/*.html` sticker sheets:** `relay_design_system.md` references `@components/badge.html`, `@components/button.html`, `@components/card.html`, `@components/input-field.html`, and `@components/table.html`, which were not included in the Stitch export (non-blocking, since those component patterns are directly embedded in the 8 `code.html` files).
2. **Repository baseline config:** Missing `.gitignore`, `.env.example`, and `package.json` (planned for creation after Module 0 review / at the start of Module 1–2; not generated yet per Module 0 rules).
3. **Database credentials & connection details:** No Supabase project URL, pooled/direct PostgreSQL connection string, or SSL CA requirements have been provided yet (needed for Module 2).
4. **QR code library selection:** PRD Section 8.2 specifies "A maintained QR-code generation library" without naming a specific package (e.g., `qrcode`).
5. **Documentation files required by PRD Section 15.3:** `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API.md`, `docs/WEBSOCKET_PROTOCOL.md`, `docs/TESTING.md`, `docs/NETWORK_EXPERIMENTS.md`, and `docs/DECISIONS.md` will be created across their respective modules.

---

## 6. Identified Risks and Uncertainties

### 6.1 Resolved & Remaining Operational Risks

1. **Stitch UI Reference Access (Resolved):**
   - *Status:* UI files are now placed in `reference/stitch_ui/stitch_relay_classroom_interaction_platform/` and fully inspected (see [`docs/ui-reference-analysis.md`](ui-reference-analysis.md)).
   - *Remaining UI-to-PRD gaps:* 11 UI-vs-PRD discrepancies were discovered (documented below and in `docs/ui-reference-analysis.md` §5) and should be confirmed before Module 1/3/6/7 implementation.

2. **CDN Dependency in Stitch HTML (`cdn.tailwindcss.com` & Google Fonts) During LAN Mode:**
   - *Risk:* All 8 Stitch prototypes rely on Tailwind Play CDN and Google Fonts stylesheets. In a classroom LAN without external internet on student phones, CDN-loaded Tailwind CSS will fail completely.
   - *Resolution:* Convert all Tailwind token/utility styles into self-contained local CSS (`client/css/`) in Module 1, and verify font/icon fallbacks (or local font hosting) for offline LAN operation.

3. **Cloud Database Dependency During LAN Mode:**
   - *Risk:* PRD Section 8.5 & 18.1 notes that even in LAN mode, the local Node.js server requires outbound internet access to reach Supabase PostgreSQL. Classroom Wi-Fi without internet or with blocked PostgreSQL ports (`5432` / `6543`) will prevent persistence.
   - *Resolution:* Test outbound connectivity to Supabase early in Module 2 (including pooler port `6543` over TLS) and clearly document this constraint in demonstrations.

4. **Windows PowerShell Execution Policy & Missing `git`:**
   - *Risk:* Running `npm` directly in PowerShell fails on `npm.ps1`, and `git` is unavailable in `PATH`, which blocks version-control initialization.
   - *Resolution:* Use `npm.cmd` for package commands, and install Git for Windows (or add it to `PATH`) if Git tracking is desired locally.

### 6.2 PRD & UI Ambiguities Requiring Clarification (Do Not Guess)

The following requirements in [`docs/PRD.md`](PRD.md) and discrepancies with the inspected Stitch UI ([`docs/ui-reference-analysis.md`](ui-reference-analysis.md) §5) should be clarified before implementing the relevant modules:

1. **Landing Page Join Flow & `Log In` Button (Module 1):**
   - *Question:* `relay_landing_page/code.html` displays `Log In` / `Get Started` buttons and has no Session join-code input, whereas `FR-LP-05` requires a Session code join entry on the Landing Page and §4.3 excludes email/password accounts. Should we replace `Log In` with `Join Session` (`/join`) and add an inline Session code form on the Landing Page?
2. **Host Dashboard, Sidebar Links & Profile (`Dr. Elena Vance`, `Settings`, `Logout`) (Modules 1 & 3):**
   - *Question:* Since full email/password accounts are out of scope (§4.3) and each Session issues a `host_token_hash` (§9.1), how should the Host Dashboard (`FR-HD-03`, `FR-HD-07`) retrieve "recent Sessions" (e.g., browser `localStorage` list of Host tokens/IDs validated by the server)? Also, how should the sidebar links `My Sessions`, `Analytics`, `Settings`, and `Logout` map across the 4 Host routes, and should the hardcoded `Dr. Elena Vance` profile block be replaced by a local Host workspace/name control?
3. **Host Builder: Multi-Poll Queue & Option Removal (Modules 1 & 6):**
   - *Question:* `relay_create_session_poll_builder/code.html` shows a single `Question 1 of 1` form and lacks a Remove Option button (`FR-PB-03`), whereas `relay_live_host_dashboard/code.html` displays `Poll 1 of 3`. Should Screen 3 support adding/removing options (min 2, max 6) and managing an ordered list of multiple Polls per Session (`polls.display_order`)?
4. **Q&A Configuration, Moderation Queue & Answer Text (Modules 2, 3 & 7):**
   - *Question:* Screen 3's Open-Ended tab includes `Open-Ended Prompt`, `Allow Anonymous Submissions`, `Enable Student Voting`, and `Submission Moderation` (`immediate` vs `host approval`), while PRD §9.1 `sessions` lacks columns for these settings. Also, Screen 4 lacks a `Pending Approval` queue UI (`FR-QA-04`) and an `Add Answer Text` input (`FR-QA-12`). Confirm adding those DB columns and UI moderation/answer controls.
5. **Changing Poll Responses (`Change Answer` Button) & Q&A Unvoting (Modules 6 & 7):**
   - *Question:* Screen 6 (`relay_student_live_participation`) has a `Change Answer` button after submission, and Screen 7 (`relay_live_student_q_a`) toggles upvotes on and off. Meanwhile, PRD §9.5 defines `UNIQUE(poll_id, participant_id)` for one response per Poll in v1 (though §4.2/`FR-PL-05` mention configurable response changes) and `FR-QA-07` specifies one vote per question. Confirm whether response changes and upvote toggling (unvoting) should be allowed.
6. **Participant Results Visibility & Optional `host_name` (Modules 3 & 6):**
   - *Question:* When `show_results_automatically` is `false`, when do Participants see aggregate poll results—after Poll closure, only on Host reveal, or never? Also, Screen 6/7 show `Host: Dr. Elena Vance`; confirm whether an optional `host_name` should be stored on `sessions` or omitted.
7. **Session Status Labels & Analytics Q&A Summary (Modules 1, 3 & 8):**
   - *Question:* Screen 2 uses `Scheduled` instead of PRD's `draft` (`FR-SS-08`), and Screen 8 omits the Q&A question & vote summary list required by `FR-AN-04` and empty state (`FR-AN-07`). Confirm mapping `draft` → `Draft` (or `Scheduled`) and adding the Q&A summary + empty state to Screen 8, plus CSV row format/anonymity rules.
8. **QR Code Library & LAN IP Discovery (Module 4):**
   - *Question:* Confirm using an npm package like `qrcode` for dynamic QR generation (replacing Screen 4's `36x36` placeholder SVG with an expandable projector modal) and how LAN base URLs are selected (`os.networkInterfaces()` vs `PUBLIC_BASE_URL`).
