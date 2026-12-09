# Relay — Product Requirements Document (PRD)

**Product:** Relay  
**Tagline:** Connect. Ask. Interact.  
**Document type:** Product Requirements Document and phased implementation blueprint  
**Version:** 1.0  
**Status:** Development baseline  
**Primary users:** Hosts (teachers/instructors) and Participants (students)  
**Implementation agent:** Antigravity  
**UI source:** `stitch_relay_classroom_interaction_platform.zip`

---

## 1. Product overview

Relay is a real-time classroom interaction platform. A Host creates a Session and publishes multiple-choice Polls or open-ended Q&A activities. Participants join through a session code or QR code using a phone or computer. They can submit poll responses and written questions, upvote questions, and receive updates while the session is live.

Relay is being developed as a Computer Networks semester project. The networking implementation is a core product capability, not an incidental implementation detail. The system must demonstrate client-server architecture, TCP/IP communication, HTTP request/response, WebSocket full-duplex communication, concurrent client connections, connection lifecycle management, and network performance testing.

The system must work in both:
- **LAN mode:** Host and participants access a server running on a local machine through the same local network.
- **Internet mode:** Host and participants access a publicly deployed server from different networks.

Both modes must use the same application and backend code. Deployment configuration determines the server address and security settings.

## 2. Product goals

1. Allow a Host to create and manage classroom Sessions.
2. Allow a Host to publish MCQ Polls and open-ended Q&A activities.
3. Allow Participants to join Sessions through a code or QR code.
4. Deliver new activities and live updates through WebSockets.
5. Collect and persist participant responses reliably.
6. Provide live poll results and Q&A moderation tools.
7. Provide session-level results and CSV export.
8. Demonstrate and measure networking behavior in LAN and internet environments.
9. Preserve the visual design supplied in the Stitch UI package.

## 3. Non-goals for the initial release

The initial release will not include:
- Video conferencing, audio calls or screen sharing.
- PowerPoint, Google Slides, Zoom or Teams integrations.
- Native iOS or Android applications.
- Payments, subscriptions or commercial billing.
- AI-generated questions or AI moderation.
- Complex institution-wide roles, departments or organization management.
- A managed real-time backend such as Firebase or Supabase Realtime.
- A distributed multi-region WebSocket cluster.

These may be considered after the semester-project release, but must not delay the core requirements.

## 4. Users and roles

### 4.1 Host

The Host is the teacher, instructor or presenter who owns and controls a Session.

The Host can:
- Create and configure a Session.
- Save a Session as a draft.
- Publish a Session.
- Create MCQ Polls and open-ended Q&A activities.
- Publish, close and advance Polls.
- Reveal the correct answer when configured.
- View live response counts and results.
- Manage incoming Q&A questions.
- Mark questions as answered, pin them or delete them.
- End a Session.
- Review results and export CSV data.

### 4.2 Participant

The Participant is a student or audience member.

The Participant can:
- Join a Session using its code or QR link.
- Enter a display name when required or permitted.
- Join anonymously when the Host enables anonymous joining.
- View currently published activities.
- Submit a response to an active Poll.
- Change a response only when the Poll/session configuration permits it.
- Submit a written question.
- Post a question anonymously when allowed.
- Upvote eligible questions, subject to one-vote-per-participant rules.
- View results when the Host permits result visibility.

### 4.3 Authentication and identity baseline

The first release should avoid a complex account-registration system.

- A Host must receive a secure, unguessable host credential when creating a Session. Store only a hash of the credential on the server.
- Host-only actions must be authorized by the server; hiding buttons in the frontend is not authorization.
- A Participant receives a server-issued participant identity/token after joining. The browser may retain the token for reconnecting to the same Session.
- Anonymous participation means the Participant's display name is hidden or omitted in the interface; it does not mean that the server accepts unauthenticated or unvalidated writes.
- Never trust a participant ID, role, vote count, correct answer, or session ownership claim supplied by the browser without server-side validation.

A full email/password account system is outside the initial scope unless explicitly added later.

## 5. UI and design requirements

The supplied Stitch package is the visual source of truth. Implement the supplied screens rather than inventing a different design.

### 5.1 Screens supplied

| Screen | Source folder | Main purpose |
|---|---|---|
| Landing Page | `relay_landing_page/` | Explain Relay and guide users to start or join |
| Host Dashboard | `relay_host_dashboard/` | Overview, recent Sessions and quick actions |
| Create Session & Poll Builder | `relay_create_session_poll_builder/` | Configure Session and activities |
| Live Host Dashboard | `relay_live_host_dashboard/` | Control live Poll and moderate Q&A |
| Student Join | `relay_student_join/` | Join with Session code and optional name |
| Student Live Participation | `relay_student_live_participation/` | View and answer active Poll |
| Live Student Q&A | `relay_live_student_q_a/` | Submit and upvote written questions |
| Session Results & Analytics | `relay_session_results_analytics/` | Review results and export CSV |

The ZIP also contains `relay_design_system.md`. Read it before implementing any page or shared component.

### 5.2 Brand and design tokens

Use the supplied design-system values:

| Token | Value | Use |
|---|---|---|
| Primary blue | `#4059AD` | Main actions, active navigation, key headings |
| Secondary blue | `#6B9AC4` | Supporting actions and chart series |
| Mint green | `#97D8C4` | Live, success and positive states |
| Light background | `#EFF2F1` | Application canvas |
| Warm yellow | `#F4B942` | Pinned, highlighted and warning states |
| White | `#FFFFFF` | Cards and surfaces |
| Dark text | `#202534` | Main text |
| Muted text | `#5B5F5F` | Supporting text |
| Borders | `#E3E7EC` | Dividers and card borders |
| Error | `#CA4C4C` | Error and destructive states |

Typography:
- Headings: Plus Jakarta Sans.
- Body and UI labels: Instrument Sans.
- Session codes, timers and tabular metrics: Spline Sans Mono.
- Use tabular numerals for counts, percentages, timers and timestamps.

Layout and components:
- Landing page max-width: 1280px.
- Host desktop layout: persistent sidebar and fluid workspace.
- Participant screens: mobile-first, single-column layout.
- Use the 4px/8px spacing scale from the design-system file.
- Cards: generally 12–16px radius; buttons and inputs: 8px radius.
- Use subtle borders and shadows. Avoid heavy gradients, glassmorphism and decorative clutter.
- Respect reduced-motion preferences.
- Maintain accessible contrast, keyboard focus states and semantic controls.

Terminology must remain consistent:
- Use **Session**, not room or event.
- Use **Host**, not teacher account or presenter account in product labels.
- Use **Participant**, not student account in generic product labels.
- Use **Poll** for MCQ activities.
- Use **Q&A** for open-ended audience questions.

### 5.3 Responsive requirements

- Host dashboard and builder: desktop-first, usable on tablet.
- Student join, Poll and Q&A: mobile-first and usable on narrow phone screens.
- QR joining must lead to the same Session join flow as manually entering a code.
- Avoid horizontal scrolling on standard phone widths.
- Primary student actions must be easy to tap.

## 6. Functional requirements

Priority labels:
- **P0:** Required for the semester-project core release.
- **P1:** Required for the complete planned release, but can follow the core networking and polling path.
- **P2:** Optional enhancement if time permits.

### 6.1 Landing page

- **FR-LP-01 (P1):** Display Relay branding, tagline and product explanation.
- **FR-LP-02 (P1):** Provide navigation to product sections and Host entry points.
- **FR-LP-03 (P1):** Provide a clear action to start using Relay.
- **FR-LP-04 (P1):** Explain Polls, Q&A, live results, anonymous participation and QR joining.
- **FR-LP-05 (P1):** Provide a way for Participants to join using a Session code.

### 6.2 Host dashboard

- **FR-HD-01 (P0):** Display a Host dashboard after valid Host access.
- **FR-HD-02 (P0):** Provide a Create New Session action.
- **FR-HD-03 (P1):** Display recent Sessions with title, date, status and participant count.
- **FR-HD-04 (P1):** Allow the Host to open an active Session.
- **FR-HD-05 (P1):** Allow the Host to open completed Session results.
- **FR-HD-06 (P1):** Provide quick actions for creating a Poll or starting Q&A.
- **FR-HD-07 (P1):** Display summary metrics based on persisted Session data.

### 6.3 Session creation and configuration

- **FR-SS-01 (P0):** Host can create a Session with a required title.
- **FR-SS-02 (P1):** Host can add an optional description.
- **FR-SS-03 (P0):** Generate a unique, human-readable Session code.
- **FR-SS-04 (P0):** Create a secure Host credential and return it only to the authorized Host flow.
- **FR-SS-05 (P0):** Support Session modes: Polls + Q&A, Polls only, Q&A only.
- **FR-SS-06 (P0):** Support anonymous joining configuration.
- **FR-SS-07 (P1):** Support automatic display of live Poll results to Participants.
- **FR-SS-08 (P1):** Support saving a draft before publishing.
- **FR-SS-09 (P0):** Allow the Host to publish a Session.
- **FR-SS-10 (P0):** Generate a QR join URL for a published Session.
- **FR-SS-11 (P0):** Prevent joining a Session that does not exist or is not joinable.
- **FR-SS-12 (P1):** Allow the Host to update supported Session settings while respecting live-state constraints.

### 6.4 Poll builder

- **FR-PB-01 (P0):** Host can create an MCQ Poll with question text.
- **FR-PB-02 (P0):** Host can add at least two answer options.
- **FR-PB-03 (P0):** Host can edit and remove options before publishing.
- **FR-PB-04 (P1):** Host can configure a correct answer or leave correctness disabled.
- **FR-PB-05 (P1):** Host can configure a response timer or choose no time limit.
- **FR-PB-06 (P1):** Host can enable anonymous responses.
- **FR-PB-07 (P0):** Validate required question text and valid option count before publishing.
- **FR-PB-08 (P0):** A published Poll becomes available to connected Participants in the Session.
- **FR-PB-09 (P1):** Support an Open-Ended Question/Q&A activity.
- **FR-PB-10 (P1):** Support anonymous Q&A submissions.
- **FR-PB-11 (P1):** Support student voting on Q&A questions.
- **FR-PB-12 (P1):** Support immediate publishing or Host approval/moderation for Q&A submissions.

### 6.5 Participant joining

- **FR-JN-01 (P0):** Participant can enter a Session code.
- **FR-JN-02 (P0):** Participant can join from a QR-generated URL.
- **FR-JN-03 (P0):** Validate Session code on the server.
- **FR-JN-04 (P0):** Collect a display name when required by Session settings.
- **FR-JN-05 (P0):** Permit anonymous joining when enabled by the Host.
- **FR-JN-06 (P0):** Return a Participant identity/token after successful joining.
- **FR-JN-07 (P0):** Show clear errors for invalid, closed or unavailable Sessions.
- **FR-JN-08 (P0):** Prevent duplicate active membership from accidentally creating multiple participants when a valid reconnect token is reused.

### 6.6 Live networking and connection management

- **FR-NW-01 (P0):** Implement a Node.js WebSocket server using the `ws` library.
- **FR-NW-02 (P0):** Establish a persistent WebSocket connection for each connected Host and Participant client.
- **FR-NW-03 (P0):** Authenticate each socket connection using a valid Host or Participant credential.
- **FR-NW-04 (P0):** Associate each connection with its authorized Session and role.
- **FR-NW-05 (P0):** Broadcast Session-scoped events only to authorized connections in that Session.
- **FR-NW-06 (P0):** Validate every incoming message's type, payload, size and authorization.
- **FR-NW-07 (P0):** Return structured acknowledgements or errors for client commands.
- **FR-NW-08 (P1):** Implement heartbeat/ping-pong to detect stale connections.
- **FR-NW-09 (P1):** Implement client reconnection with bounded exponential backoff.
- **FR-NW-10 (P1):** On reconnect, revalidate identity and synchronize the latest Session state.
- **FR-NW-11 (P1):** Maintain online connection state in server memory; do not treat a database participant record as proof of current connectivity.
- **FR-NW-12 (P1):** Track basic network metrics such as active sockets, messages sent/received and round-trip latency.
- **FR-NW-13 (P0):** Keep the WebSocket application protocol independent of LAN versus internet deployment.
- **FR-NW-14 (P0):** Support `ws://` for local development/LAN testing and `wss://` behind TLS for internet deployment.

### 6.7 Live Poll participation

- **FR-PL-01 (P0):** Publish an MCQ Poll to all eligible Participants in the Session.
- **FR-PL-02 (P0):** Display a newly published Poll without a browser refresh.
- **FR-PL-03 (P0):** Allow a Participant to select and submit one answer.
- **FR-PL-04 (P0):** Validate that the Poll is active and accepts responses.
- **FR-PL-05 (P0):** Prevent duplicate submissions unless response changes are explicitly enabled.
- **FR-PL-06 (P0):** Persist each accepted response.
- **FR-PL-07 (P0):** Update the Host response count as responses arrive.
- **FR-PL-08 (P0):** Broadcast updated aggregate results to authorized clients.
- **FR-PL-09 (P1):** Support timer expiration and close the Poll when its timer ends.
- **FR-PL-10 (P1):** Allow Host to manually close a Poll.
- **FR-PL-11 (P1):** Allow Host to reveal the correct answer when correctness is configured.
- **FR-PL-12 (P1):** Allow Host to move to the next Poll/activity.
- **FR-PL-13 (P1):** Respect the Session setting controlling whether Participants can see results.
- **FR-PL-14 (P1):** Show clear submitted, closed and expired states to Participants.

### 6.8 Live Q&A

- **FR-QA-01 (P1):** Participant can submit a written question to the Session.
- **FR-QA-02 (P1):** Enforce question length and content validation on the server.
- **FR-QA-03 (P1):** Support anonymous submission when enabled.
- **FR-QA-04 (P1):** Publish questions immediately or place them in a moderation queue according to Session settings.
- **FR-QA-05 (P1):** Broadcast approved questions to the live Q&A board.
- **FR-QA-06 (P1):** Allow Participants to sort questions by Most Popular and Newest.
- **FR-QA-07 (P1):** Allow one vote per Participant per question.
- **FR-QA-08 (P1):** Recalculate vote totals on the server and broadcast updates.
- **FR-QA-09 (P1):** Allow Host to pin a question.
- **FR-QA-10 (P1):** Allow Host to mark a question as answered.
- **FR-QA-11 (P1):** Allow Host to delete a question.
- **FR-QA-12 (P1):** Allow Host to publish an answer or answer text associated with a question.
- **FR-QA-13 (P1):** Ensure only authorized Host connections can moderate questions.

### 6.9 Results and analytics

- **FR-AN-01 (P1):** Display Session-level participant and response totals.
- **FR-AN-02 (P1):** Display individual Poll answer distributions.
- **FR-AN-03 (P1):** Display response percentages and counts.
- **FR-AN-04 (P1):** Display Q&A question and vote summaries.
- **FR-AN-05 (P1):** Allow Host to export Session results as CSV.
- **FR-AN-06 (P1):** Ensure exported data belongs only to the authorized Host's Session.
- **FR-AN-07 (P1):** Display a useful empty state when a Session has no responses.

## 7. Non-functional requirements

### 7.1 Performance

- The UI should acknowledge local interactions promptly.
- Under the agreed test conditions, live events should normally be delivered within 500ms on a healthy LAN. Record actual measurements rather than claiming a guaranteed value.
- The system should be tested with at least 5, 10, 25 and 50 concurrent simulated/browser clients where hardware permits.
- The application must not block the event loop with long synchronous work during normal operation.
- Poll aggregates must be computed consistently and must not rely on client-supplied totals.

### 7.2 Reliability

- A temporary socket disconnection must not silently discard an already acknowledged and persisted response.
- Reconnecting clients must receive current Session state.
- Duplicate command delivery must not create duplicate votes or responses.
- Server restart behavior must be documented. Persisted Session data must remain in the database.
- If a database operation fails, the server must not broadcast a success event for an operation that was not committed.

### 7.3 Security and privacy

- Validate and sanitize all user input on the server.
- Use parameterized SQL queries.
- Hash Host credentials and avoid logging secrets or tokens.
- Enforce Session ownership and role-based authorization on every Host-only operation.
- Enforce Participant membership before accepting Poll responses or Q&A votes.
- Apply message-size limits, rate limits and basic spam protection.
- Configure CORS and WebSocket origin checks for deployed environments.
- Use TLS (`HTTPS` and `WSS`) for public internet deployment.
- Keep Supabase database credentials on the server. Never expose the database service-role key or connection password in frontend code.
- Use least-privilege database access and environment variables for secrets.
- Do not collect unnecessary personal information.

### 7.4 Compatibility

- Support current desktop versions of Chrome, Edge and Firefox.
- Support modern mobile browsers, especially Chrome on Android and Safari on iOS.
- Test responsive layouts at common phone, tablet and desktop widths.

### 7.5 Accessibility

- Use semantic HTML and correctly associated labels.
- Provide visible keyboard focus.
- Ensure controls can be used without a mouse.
- Do not rely on color alone to communicate Poll correctness or connection state.
- Respect reduced-motion preferences.
- Maintain readable text contrast.

## 8. Technical architecture

### 8.1 Architecture overview

Use a centralized client-server architecture:

1. Browser clients render Host and Participant interfaces.
2. Express provides HTTP REST endpoints for initial and non-live operations.
3. A Node.js `ws` server manages persistent WebSocket connections and live events.
4. The application server validates commands, enforces permissions and coordinates state changes.
5. Supabase-hosted PostgreSQL stores persistent application data.
6. Wireshark and test scripts are used to inspect and measure network behavior.

**Important architecture rule:** Supabase is the online PostgreSQL database only. Do not use Supabase Realtime as the primary live messaging layer. The project's own Node.js WebSocket server must implement the live communication.

### 8.2 Technology stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend runtime | Node.js |
| HTTP framework | Express.js |
| Real-time protocol | WebSocket using `ws` |
| Transport | TCP/IP |
| Online database | Supabase-hosted PostgreSQL |
| Database client | `pg` (node-postgres) |
| QR code | A maintained QR-code generation library |
| Network inspection | Wireshark |
| API testing | Postman or automated HTTP tests |
| Version control | Git and GitHub |
| Development environment | VS Code or Antigravity |

Use the native browser WebSocket API on the frontend and `ws` on the server. Do not substitute Socket.IO unless a later approved change is made; the direct WebSocket implementation is important to the networking learning objectives.

### 8.3 HTTP responsibilities

HTTP/REST should handle:
- Health check.
- Session creation and retrieval.
- Session configuration.
- Participant joining.
- Initial Session state and historical data.
- Results retrieval and CSV export.

### 8.4 WebSocket responsibilities

WebSockets should handle:
- Host and Participant live connection.
- Session-scoped event delivery.
- Poll publication and closure notifications.
- Poll response acknowledgements and aggregate updates.
- Q&A submission and moderation updates.
- Vote updates.
- Participant presence updates.
- Heartbeat and connection health.

### 8.5 LAN and internet operation

**LAN mode**
- Run the Node.js server on a laptop connected to the local router.
- Configure the server to listen on an accessible network interface.
- Participants open the host laptop's private LAN address and application port.
- The router must allow local device-to-device communication.
- Internet access is not required for the live application after the app and database connectivity requirements are considered. Since the selected database is cloud-hosted, the server itself still needs internet access to reach Supabase. This limitation must be clearly explained in the project demonstration.

**Internet mode**
- Deploy the Node.js server to a VPS or other persistent application host.
- Configure a domain or public endpoint.
- Put TLS termination in front of the application.
- Use HTTPS and WSS.
- Restrict database access and store credentials as server environment variables.

### 8.6 Suggested source structure

```text
relay/
├── client/
│   ├── assets/
│   ├── css/
│   ├── js/
│   │   ├── api/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── realtime/
│   │   └── utils/
│   ├── index.html
│   ├── host/
│   └── participant/
├── server/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       ├── services/
│       ├── repositories/
│       ├── sockets/
│       ├── validators/
│       └── app.js
├── database/
│   ├── migrations/
│   └── seeds/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── websocket/
│   └── load/
├── docs/
│   ├── architecture/
│   ├── network-testing/
│   └── api/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

The exact structure can be adjusted during Module 1, but keep frontend, server, database and tests separated.

## 9. Database requirements and initial data model

Use Supabase as a managed PostgreSQL host. The application server should connect using the `pg` driver over TLS. Use migrations checked into the repository so the schema can be recreated consistently.

Recommended initial tables:

### 9.1 `sessions`

- `id` — UUID primary key.
- `code` — unique join code.
- `title` — required title.
- `description` — nullable description.
- `host_token_hash` — hashed Host credential.
- `session_mode` — `polls_and_qa`, `polls_only`, or `qa_only`.
- `allow_anonymous_joining` — boolean.
- `show_results_automatically` — boolean.
- `status` — draft, active, closed or completed.
- `created_at`, `updated_at`, `started_at`, `ended_at`.

### 9.2 `participants`

- `id` — UUID primary key.
- `session_id` — foreign key to sessions.
- `display_name` — nullable when anonymous joining is allowed.
- `participant_token_hash` — hash of reconnect credential, if stored.
- `joined_at`.
- `last_seen_at` — optional informational timestamp.

### 9.3 `polls`

- `id` — UUID primary key.
- `session_id` — foreign key.
- `question_text`.
- `status` — draft, published, closed.
- `correct_answer_enabled` — boolean.
- `correct_option_id` — nullable reference to an option.
- `response_timer_seconds` — nullable.
- `anonymous_responses` — boolean.
- `published_at`, `closed_at`, `created_at`.

### 9.4 `poll_options`

- `id` — UUID primary key.
- `poll_id` — foreign key.
- `option_text`.
- `display_order`.

### 9.5 `poll_responses`

- `id` — UUID primary key.
- `poll_id` — foreign key.
- `participant_id` — foreign key.
- `option_id` — foreign key.
- `submitted_at`.
- Unique constraint on `(poll_id, participant_id)` for one response per Participant per Poll in the initial release.

### 9.6 `qa_questions`

- `id` — UUID primary key.
- `session_id` — foreign key.
- `participant_id` — nullable if the design supports fully anonymous records.
- `question_text`.
- `is_anonymous`.
- `status` — pending, published, answered or deleted.
- `is_pinned`.
- `answer_text` — nullable.
- `created_at`, `answered_at`.

### 9.7 `qa_votes`

- `id` — UUID primary key.
- `question_id` — foreign key.
- `participant_id` — foreign key.
- `created_at`.
- Unique constraint on `(question_id, participant_id)`.

### 9.8 Data integrity rules

- Use foreign keys and appropriate cascade/restrict behavior.
- Use unique constraints for Session codes and one-response/one-vote rules.
- Use database transactions for operations that update multiple related records.
- Calculate counts from persisted data or maintain them through a reliable server-side strategy; never trust counts submitted by clients.
- Do not store live socket objects or current connection state in PostgreSQL.
- Store timestamps consistently in UTC and format them for the user's locale in the UI.

## 10. WebSocket application protocol

Use JSON messages with a consistent envelope. Define and document the protocol before implementing individual live features.

### 10.1 Suggested envelope

Client command:

```json
{
  "type": "POLL_SUBMIT_RESPONSE",
  "requestId": "client-generated-unique-id",
  "payload": {
    "pollId": "poll-uuid",
    "optionId": "option-uuid"
  }
}
```

Server event:

```json
{
  "type": "POLL_RESULTS_UPDATED",
  "eventId": "server-generated-event-id",
  "payload": {
    "pollId": "poll-uuid",
    "responseCount": 24,
    "results": [
      {
        "optionId": "option-uuid",
        "count": 18,
        "percentage": 75
      }
    ]
  }
}
```

Acknowledgement:

```json
{
  "type": "ACK",
  "requestId": "client-generated-unique-id",
  "success": true,
  "payload": {
    "message": "Response recorded"
  }
}
```

Error:

```json
{
  "type": "ERROR",
  "requestId": "client-generated-unique-id",
  "code": "POLL_CLOSED",
  "message": "This Poll is no longer accepting responses"
}
```

### 10.2 Initial event catalogue

| Event | Direction | Purpose |
|---|---|---|
| `JOIN_SESSION` | Client → Server | Join/subscribe to authorized Session |
| `JOIN_SUCCESS` | Server → Client | Confirm joining |
| `SESSION_STATE` | Server → Client | Send current state after join/reconnect |
| `POLL_PUBLISHED` | Server → Session clients | Notify of a newly published Poll |
| `POLL_SUBMIT_RESPONSE` | Client → Server | Submit an answer |
| `POLL_RESPONSE_RECORDED` | Server → Client | Confirm accepted response |
| `POLL_RESULTS_UPDATED` | Server → authorized clients | Send aggregate results |
| `POLL_CLOSED` | Server → Session clients | Notify Poll closure |
| `POLL_CORRECT_ANSWER_REVEALED` | Server → authorized clients | Reveal configured correct answer |
| `QA_SUBMIT_QUESTION` | Client → Server | Submit written question |
| `QA_QUESTION_PUBLISHED` | Server → Session clients | Broadcast approved question |
| `QA_VOTE` | Client → Server | Upvote a question |
| `QA_VOTE_UPDATED` | Server → Session clients | Broadcast vote count |
| `QA_QUESTION_UPDATED` | Server → Session clients | Pin/answer/status update |
| `QA_QUESTION_DELETED` | Server → Session clients | Notify removal |
| `PARTICIPANT_COUNT_UPDATED` | Server → Host/Session clients | Presence count update |
| `PING` / `PONG` | Both directions | Heartbeat and RTT measurement |

All event names and payloads must be centralized in shared protocol documentation/constants. Validate event payloads at runtime. The server must determine the Session and role from authenticated socket context rather than trusting a client-supplied session or role field.

### 10.3 Reliability rules

- Important client commands must include a `requestId`.
- The server must acknowledge accepted or rejected commands.
- Use database constraints and idempotent handling to prevent duplicate Poll responses and Q&A votes.
- A successful acknowledgement must be sent only after the required database transaction commits.
- On reconnect, the client must request or receive a fresh Session snapshot.
- Broadcasts should be scoped to a single Session.
- Avoid sending the correct answer to Participants before the Host reveals it.

## 11. REST API baseline

The precise response schemas should be documented during the backend module. Initial endpoint list:

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/sessions` | Create Session |
| `GET` | `/api/sessions/:code` | Retrieve joinable Session details |
| `POST` | `/api/sessions/:code/join` | Register or reconnect Participant |
| `GET` | `/api/sessions/:id` | Retrieve authorized Session details |
| `PATCH` | `/api/sessions/:id/settings` | Update Session settings |
| `GET` | `/api/sessions/:id/questions` | Retrieve Q&A questions |
| `GET` | `/api/sessions/:id/results` | Retrieve Session results |
| `GET` | `/api/sessions/:id/export` | Export CSV |

Host-protected routes must require valid Host authorization. Participant routes must validate membership and Session status. Do not expose secret tokens in API responses or logs.

## 12. Phased implementation plan

Development must be performed in the following modules. Each module should end with working code, tests and a short completion report.

### Module 0 — Requirements and repository inspection

**Goal:** Establish the project baseline before coding.

Tasks:
1. Inspect all files in the supplied Stitch ZIP.
2. Read `relay_design_system.md`.
3. Inspect all eight HTML screens and identify shared components, routes, assets and page-specific interactions.
4. Create the repository and baseline folder structure.
5. Create `README.md`, `.gitignore` and `.env.example`.
6. Record the UI-to-route mapping.
7. Record unresolved design or product questions instead of silently inventing behavior.

Deliverables:
- Repository initialized.
- UI inventory.
- Design-system notes.
- Initial route map.
- Initial implementation checklist.

Acceptance criteria:
- All eight supplied UI pages have been inspected.
- The design-system values are captured.
- No supplied UI page is silently omitted.
- No real secrets are committed.

### Module 1 — Frontend foundation and design system

**Goal:** Reproduce the supplied UI as a consistent navigable frontend using HTML, CSS and Vanilla JavaScript.

Tasks:
1. Set up static frontend serving.
2. Implement design tokens as CSS variables.
3. Load the specified fonts.
4. Build shared components: buttons, cards, badges, inputs, tables, navigation, modals, tabs and alerts as required by the supplied screens.
5. Implement responsive layouts.
6. Convert all eight supplied screens into maintainable page files.
7. Add navigation between pages using mock data only.
8. Add loading, empty, error, disabled and success states.
9. Keep frontend code modular; avoid duplicating shared markup and styles.

Deliverables:
- All eight screens navigable.
- Shared CSS/design tokens.
- Reusable frontend components.
- Responsive layouts.

Acceptance criteria:
- The implementation visually follows the Stitch reference.
- Colors, fonts, spacing, radii and terminology follow `relay_design_system.md`.
- Host pages are desktop-first and Participant pages mobile-first.
- No backend or database dependency is required to preview the UI.
- All visible buttons have a defined action or are clearly marked as not yet functional; no fake success behavior.

### Module 2 — Backend foundation and Supabase PostgreSQL

**Goal:** Establish the server and persistent data layer.

Tasks:
1. Initialize Node.js and Express.
2. Add environment-based configuration.
3. Configure Supabase PostgreSQL connectivity using `pg`.
4. Require TLS for hosted database connections.
5. Add migration scripts for the initial schema.
6. Implement a repository/data-access layer.
7. Add health-check endpoint.
8. Add request validation, centralized error handling and structured logging.
9. Seed development data safely.
10. Document local setup and database initialization.

Deliverables:
- Running Express server.
- Supabase database connection.
- Versioned migrations.
- Initial schema and seed scripts.
- Health-check endpoint.

Acceptance criteria:
- Server starts from documented commands.
- Database connection is not exposed to the browser.
- Migrations can create the schema from an empty database.
- Invalid input returns structured errors.
- Secrets are loaded from environment variables and excluded from Git.

### Module 3 — Host access and Session management

**Goal:** Implement Host dashboard data and Session lifecycle.

Tasks:
1. Implement Session creation.
2. Generate unique join codes.
3. Generate and securely store Host credential hashes.
4. Implement draft, active and completed Session states.
5. Implement Session configuration and mode selection.
6. Implement Host dashboard summary and recent Sessions.
7. Implement Session settings updates.
8. Implement Host authorization middleware.
9. Connect the Host dashboard and Session builder to real APIs.

Deliverables:
- Working Host dashboard.
- Create Session flow.
- Session settings.
- Host authorization.

Acceptance criteria:
- Host can create and retrieve a Session.
- Session code uniqueness is enforced.
- Unauthorized users cannot access Host-only routes.
- Session settings persist after server restart.
- Dashboard data comes from the API/database rather than hard-coded demo values.

### Module 4 — Participant joining and QR flow

**Goal:** Allow Participants to join a Session.

Tasks:
1. Implement Session code validation.
2. Implement Participant join endpoint.
3. Generate Participant identity and reconnect credential.
4. Enforce anonymous joining configuration.
5. Generate QR URL for each active Session.
6. Connect join page to the API.
7. Show success, invalid-code, closed-Session and connection-error states.
8. Prevent duplicate Participant records during valid reconnect.

Deliverables:
- Working join page.
- Session code join flow.
- QR join flow.
- Participant identity/token handling.

Acceptance criteria:
- A Participant can join with a valid code.
- QR and manual code joining reach the same Session.
- Invalid or closed Sessions cannot be joined.
- Anonymous joining follows Host settings.
- Credentials are not exposed in URLs unnecessarily or logged.

### Module 5 — WebSocket networking engine

**Goal:** Implement the core Computer Networks component before adding all live product features.

Tasks:
1. Create a WebSocket server using `ws`.
2. Implement authenticated socket connection.
3. Associate each socket with Session ID, role and user identity.
4. Build an in-memory connection manager.
5. Implement Session-scoped broadcast.
6. Define the JSON message envelope and event catalogue.
7. Implement runtime validation for incoming events.
8. Implement acknowledgements and structured errors.
9. Implement heartbeat/ping-pong.
10. Implement disconnect cleanup.
11. Implement reconnect and Session state synchronization.
12. Add a basic test client or browser test page.

Deliverables:
- Working WebSocket server.
- Connection manager.
- Documented event protocol.
- Reconnect behavior.
- Automated WebSocket tests.

Acceptance criteria:
- Host and multiple Participants can connect to the same Session.
- Clients from different Sessions do not receive each other's events.
- Invalid credentials and unauthorized events are rejected.
- Server can broadcast a test event to all authorized Session clients.
- Disconnected clients are removed from active connection tracking.
- Reconnecting clients receive current Session state.
- Acknowledgements and errors use the documented envelope.

**This module is a critical project milestone.** Do not implement the entire Poll or Q&A feature until the basic networking engine has been tested.

### Module 6 — Live Poll system

**Goal:** Implement end-to-end MCQ Poll functionality.

Tasks:
1. Implement Poll and option creation.
2. Implement draft and published Poll states.
3. Implement Host publish and close commands.
4. Broadcast published Polls to connected Participants.
5. Implement Participant option selection and submission.
6. Validate active Poll, Session membership and option ownership.
7. Persist responses transactionally.
8. Enforce one response per Participant per Poll in the initial release.
9. Calculate aggregate counts and percentages on the server.
10. Broadcast live result updates.
11. Implement response timer and expiration.
12. Implement correct-answer reveal.
13. Implement next Poll and closed states.
14. Connect Host and Participant Poll UIs to real-time events.

Deliverables:
- Poll builder connected to backend.
- Live Host Poll controls.
- Student Poll participation.
- Live result charts.

Acceptance criteria:
- Host can publish a Poll.
- All connected Participants in that Session receive it without refresh.
- Participants can submit valid responses.
- Invalid, duplicate and late responses are rejected appropriately.
- Results match persisted responses.
- Host receives live updates.
- Correct answer is not revealed before Host action.
- Poll state survives page reload and reconnect.

### Module 7 — Live Q&A system

**Goal:** Implement written questions and moderation.

Tasks:
1. Implement Q&A submission.
2. Implement anonymous submissions.
3. Implement immediate publishing or moderation queue.
4. Implement Session-scoped question broadcasts.
5. Implement one-vote-per-Participant constraints.
6. Implement Most Popular and Newest sorting.
7. Implement pin, answer, mark answered and delete actions.
8. Broadcast question and vote updates.
9. Connect Host Q&A panel and Participant Q&A page.

Deliverables:
- Live Student Q&A page.
- Host moderation panel.
- Persisted Q&A questions and votes.

Acceptance criteria:
- Participant can submit a valid question.
- Moderated questions are not visible publicly until approved.
- Duplicate votes are rejected.
- Vote counts are server-calculated.
- Host-only moderation operations are authorized.
- Updates reach other clients in the same Session without refresh.

### Module 8 — Results, analytics and CSV export

**Goal:** Provide useful Session reporting.

Tasks:
1. Implement results aggregation endpoints.
2. Display participant and response totals.
3. Display individual Poll answer distributions.
4. Display percentages and counts.
5. Display Q&A summaries and vote counts.
6. Implement CSV export.
7. Connect analytics UI to real data.
8. Add empty and no-response states.

Deliverables:
- Session Results & Analytics page.
- Results API.
- CSV export.

Acceptance criteria:
- Results match the underlying database records.
- Export is limited to the authorized Host's Session.
- CSV opens correctly in common spreadsheet software.
- Empty Sessions display a clear empty state.

### Module 9 — LAN/internet deployment and network testing

**Goal:** Demonstrate the same application in LAN and internet environments and collect network evidence.

Tasks:
1. Configure server host/port through environment variables.
2. Test server access through a private LAN IP.
3. Document router/firewall requirements.
4. Deploy server to a persistent public host.
5. Configure HTTPS/WSS.
6. Configure production CORS and WebSocket origin policy.
7. Verify Supabase connectivity from the deployed server.
8. Test clients from different networks.
9. Use Wireshark to capture TCP handshake, HTTP request/response and WebSocket upgrade.
10. Measure WebSocket round-trip latency.
11. Test concurrent connections at 5, 10, 25 and 50 clients, and 100 if hardware permits.
12. Record results, environment and limitations.

Deliverables:
- LAN deployment guide.
- Internet deployment guide.
- Wireshark captures/screenshots.
- Performance test results.
- Known limitations.

Acceptance criteria:
- Multiple devices on the same LAN can join a Session.
- Clients on different internet networks can join a deployed Session.
- Public deployment uses HTTPS/WSS.
- TCP and WebSocket traffic can be explained using captured evidence.
- Performance claims are based on measured results.
- Cloud database dependency is documented: LAN clients can use a local server, but that server needs internet access to reach Supabase unless an offline database mode is separately implemented.

### Module 10 — Final QA, documentation and demonstration

**Goal:** Prepare a stable project for evaluation.

Tasks:
1. Run end-to-end tests across Host and Participant flows.
2. Test Session isolation and authorization.
3. Test duplicate submissions and votes.
4. Test disconnections and reconnections.
5. Test responsive UI.
6. Test failure states and database outages.
7. Fix critical and high-priority bugs.
8. Complete README and setup guide.
9. Prepare architecture, database ERD and sequence diagrams.
10. Prepare a Computer Networks demonstration script.
11. Prepare final project report material and screenshots.

Deliverables:
- Release candidate.
- Test report.
- Setup and deployment documentation.
- Architecture and ERD diagrams.
- Network demonstration evidence.

Acceptance criteria:
- Core flows pass end-to-end tests.
- No known critical authorization or cross-Session data leakage issue remains.
- A new developer can run the project using the README.
- Demonstration can be completed using the documented setup.
- Known limitations are explicitly recorded.

## 13. Module dependency map

```text
Module 0: Requirements and repository inspection
                 |
                 v
Module 1: Frontend foundation and design system
                 |
                 v
Module 2: Backend foundation and database
                 |
                 v
Module 3: Host access and Session management
                 |
                 v
Module 4: Participant joining and QR flow
                 |
                 v
Module 5: WebSocket networking engine
              /       \
             v         v
Module 6: Polls     Module 7: Q&A
              \       /
               v     v
Module 8: Results and analytics
                 |
                 v
Module 9: LAN/internet deployment and network testing
                 |
                 v
Module 10: Final QA and documentation
```

Module 1 and Module 2 can be developed in parallel after Module 0, provided their shared interfaces are agreed. Module 6 and Module 7 can be developed in parallel after Module 5, using the shared WebSocket protocol and data-access patterns.

## 14. Testing strategy

### 14.1 Unit tests

Test:
- Session code generation and validation.
- Poll state transitions.
- Poll option validation.
- Response validation.
- Result aggregation.
- Q&A voting rules.
- Host and Participant authorization.
- CSV formatting.

### 14.2 API integration tests

Test:
- Session creation and retrieval.
- Participant join.
- Invalid and closed Session handling.
- Host-only settings changes.
- Poll and Q&A persistence.
- Results and export authorization.

### 14.3 WebSocket integration tests

Test:
- Connection establishment.
- Invalid credential rejection.
- Session isolation.
- Publish Poll broadcast.
- Submit response and acknowledgement.
- Live results broadcast.
- Q&A submission and vote updates.
- Disconnect cleanup.
- Reconnect and state synchronization.

### 14.4 Network experiments

Record the following for each experiment:
- Date and test environment.
- Server location and network type.
- Client count.
- Number of messages.
- Successful and failed operations.
- Average and percentile round-trip latency where possible.
- Reconnection time.
- Any packet loss or connection errors observed.

Do not claim that WebSockets are always faster than HTTP in every situation. Compare behavior under the same controlled workload and explain the results.

## 15. Project management rules for Antigravity

Antigravity must work in small, reviewable increments.

### 15.1 General execution rules

1. Read this PRD completely before implementation.
2. Inspect the supplied ZIP and use its UI files as the frontend reference.
3. Read `relay_design_system.md` before creating UI components.
4. Do not replace the selected stack without asking for approval.
5. Do not implement the entire application in one pass.
6. Work only on the current module unless a dependency requires a small preparatory change.
7. Before coding a module, list the files to create/change and the implementation plan.
8. After coding, run relevant tests and report actual results.
9. Do not claim a feature works if it has not been tested.
10. Keep `README.md`, `.env.example` and module documentation updated.
11. Never commit secrets, real tokens, passwords or database credentials.
12. Use mock data only for frontend development in Module 1; replace it with real API data in the relevant integration modules.
13. Do not add Firebase, Supabase Realtime, Socket.IO or another real-time managed service.
14. Keep the server authoritative for all important state changes.
15. Ask for clarification when a product requirement is ambiguous; record the question instead of inventing a behavior that changes scope.

### 15.2 Module completion report

At the end of every module, Antigravity must provide:

- Module name and objective.
- Features implemented.
- Files created or changed.
- Commands used to run the application.
- Tests executed and their actual results.
- Screenshots or other evidence where applicable.
- Known bugs and limitations.
- Any deviations from the PRD.
- Confirmation of whether acceptance criteria passed.
- Recommended next module.

Do not begin the next module automatically if the current module has failing critical tests or unresolved architectural decisions.

### 15.3 Documentation files to maintain

Create and maintain:
- `docs/PRD.md` — this document.
- `docs/ARCHITECTURE.md` — architecture and module boundaries.
- `docs/DATABASE.md` — schema, relationships and migrations.
- `docs/API.md` — REST endpoints and schemas.
- `docs/WEBSOCKET_PROTOCOL.md` — event catalogue and payload schemas.
- `docs/TESTING.md` — test strategy and results.
- `docs/NETWORK_EXPERIMENTS.md` — Wireshark and performance evidence.
- `docs/DECISIONS.md` — important technical decisions and reasons.

## 16. Definition of done

A feature or module is complete only when:
- Its requirements are implemented.
- Its UI follows the supplied design system where applicable.
- Server-side validation and authorization are in place.
- Persistent data behavior is correct where applicable.
- Relevant tests pass.
- Error, loading and empty states are handled.
- Documentation is updated.
- Acceptance criteria are checked.
- No success is reported without evidence.

The overall project is ready for evaluation when:
- A Host can create and publish a Session.
- Participants can join through code or QR.
- Host can publish MCQ Polls.
- Participants can answer Polls.
- Host sees live results.
- Participants can submit and upvote Q&A questions.
- Host can moderate and answer questions.
- Results can be reviewed and exported.
- The same backend supports LAN and internet deployment.
- WebSocket behavior, TCP transport and network performance can be demonstrated and explained.
- The application has been tested with multiple concurrent clients.

## 17. Key technical decisions

| Decision | Selected approach | Reason |
|---|---|---|
| Frontend | HTML, CSS, Vanilla JS | Keep focus on networking and use supplied UI |
| Backend | Node.js + Express | One runtime for HTTP and WebSocket server |
| Real-time | Native WebSocket API + `ws` | Direct WebSocket implementation for CN learning |
| Database | Supabase-hosted PostgreSQL | Online relational database |
| DB access | `pg` from server | Keep credentials and data access server-side |
| Live state | Node.js connection manager | Track active sockets in memory |
| Persistent state | PostgreSQL | Preserve Sessions, Polls, responses and Q&A |
| Network analysis | Wireshark | Inspect TCP and WebSocket setup/traffic |
| Deployment | Persistent Node.js host + TLS | Support long-lived WSS connections |
| LAN mode | Private IP and configurable server URL | Support local classroom demonstrations |

## 18. Known constraints and risks

1. **Cloud database in LAN mode:** A LAN-hosted application server still needs internet access to connect to Supabase. Truly offline LAN operation would require an additional local database mode and is not part of the current baseline.
2. **Single server instance:** The initial design uses one Node.js application instance. In-memory connection tracking is not shared between multiple server instances. Horizontal scaling would require a shared pub/sub and connection coordination layer, which is out of scope.
3. **Browser lifecycle:** Mobile browsers may suspend background tabs and sockets. Reconnection and state synchronization are required; continuous background connectivity cannot be guaranteed.
4. **Anonymous identity:** Anonymous participation still requires a server-issued identity to enforce duplicate-response and vote rules. Clearing browser storage may result in a new identity unless a recovery mechanism is added.
5. **Network measurements:** Results depend on Wi-Fi quality, client devices, server location and internet routing. All reported metrics must include test conditions.
6. **QR code reachability:** A QR code must contain a URL reachable by the scanning device. LAN QR codes must use the server's LAN address; internet QR codes must use the deployed public URL.
7. **Supabase limits and credentials:** Check the selected Supabase plan's connection limits and use an appropriate connection method/pooler for the deployed environment. Never expose privileged database credentials to clients.

---

## Appendix A — UI source inventory

The supplied archive should be kept in the project reference material. Its expected contents are:

```text
stitch_relay_classroom_interaction_platform/
├── relay_design_system.md
├── relay_landing_page/
│   └── code.html
├── relay_host_dashboard/
│   └── code.html
├── relay_create_session_poll_builder/
│   └── code.html
├── relay_live_host_dashboard/
│   └── code.html
├── relay_student_join/
│   └── code.html
├── relay_student_live_participation/
│   └── code.html
├── relay_live_student_q_a/
│   └── code.html
└── relay_session_results_analytics/
    └── code.html
```

The supplied HTML is a visual implementation reference. Antigravity should inspect its markup, styles, assets and interactions, then integrate it into a maintainable application structure. Do not blindly paste all generated HTML into one file.

## Appendix B — Initial development instruction

The first instruction to Antigravity should be:

> Read `docs/PRD.md` completely. Inspect the supplied Stitch UI archive and the Relay design system. Do not begin implementing the complete product. Start with Module 0 only: inspect the UI files, document the eight screens, identify shared components and assets, map the screens to routes, and prepare the repository structure. Report findings, uncertainties and a proposed Module 1 plan. Wait for approval before proceeding to Module 1.
