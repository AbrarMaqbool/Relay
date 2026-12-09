import { MOCK_POLLS, MOCK_QA_QUESTIONS, MOCK_SESSIONS } from '../mock/mock-data.js';
import { escapeHtml } from '../utils/dom.js';
import { getQueryParam, routeUrl } from '../utils/routes.js';
import { getPreviewState } from '../utils/storage.js';
import { getParticipantSession, removeParticipantSession } from '../utils/participant-store.js';
import { verifyParticipantSession } from '../api/participants.api.js';
import { RelaySocketClient, WS_EVENTS } from '../realtime/ws-client.js';
import { mountParticipantHeader } from '../components/participant-header.js';
import { renderAlert, renderEmptyState, showToast } from '../components/feedback.js';
import { renderMcqOptions, renderPollResultBars } from '../components/poll-widgets.js';

const sessionCode = getQueryParam('code', '').toUpperCase();
let session = MOCK_SESSIONS.find((s) => s.code === (sessionCode || 'CS-4029')) || MOCK_SESSIONS[0];
const previewState = getPreviewState();
let participantLabel = previewState.participantName || 'Anonymous';
let activePoll = sessionCode ? null : structuredClone(MOCK_POLLS[0]);
let wsClient = null;
let isSubmittingVote = false;

let selectedOptionId = activePoll ? (activePoll.options[1]?.id || activePoll.options[0].id) : '';
let viewMode = sessionCode ? 'waiting' : 'voting'; // waiting | voting | submitted | revealed | closed | reconnecting

function renderHeader(conn = 'connected') {
  const publishedQaCount = MOCK_QA_QUESTIONS.filter((q) => q.status !== 'pending').length;
  mountParticipantHeader({
    sessionCode: session.code,
    sessionTitle: session.title,
    participantLabel,
    activeTab: 'polls',
    qaCount: publishedQaCount,
    connectionState: conn,
  });
}

async function verifyJoinedParticipant() {
  if (!sessionCode) return;
  const stored = getParticipantSession(sessionCode);
  if (!stored?.participantToken) {
    window.location.href = routeUrl('studentJoin', { code: sessionCode });
    return;
  }
  try {
    const res = await verifyParticipantSession(sessionCode, stored.participantToken);
    session = res.session;
    participantLabel = res.participant.displayName || 'Anonymous';
    renderHeader('connected');

    wsClient = new RelaySocketClient({
      sessionCode: session.code,
      token: stored.participantToken,
      onStatusChange: (status) => {
        if (status === 'connected') renderHeader('connected');
        else if (status === 'reconnecting' || status === 'connecting') renderHeader('reconnecting');
        else renderHeader('offline');
      },
    });
    wsClient.on(WS_EVENTS.SESSION_STATE, (msg) => {
      if (msg.payload?.session) session = msg.payload.session;
      activePoll = msg.payload?.activePoll || null;
      const myVote = msg.payload?.myResponseOptionId || '';
      if (!activePoll) {
        viewMode = 'waiting';
      } else if (myVote) {
        selectedOptionId = myVote;
        viewMode = activePoll.correctOptionId ? 'revealed' : 'submitted';
      } else if (activePoll.status === 'closed') {
        viewMode = activePoll.correctOptionId ? 'revealed' : 'closed';
      } else {
        selectedOptionId = '';
        viewMode = 'voting';
      }
      renderStage();
    });
    wsClient.on(WS_EVENTS.POLL_PUBLISHED, (msg) => {
      activePoll = msg.payload?.poll || null;
      selectedOptionId = '';
      viewMode = activePoll ? 'voting' : 'waiting';
      renderStage();
      showToast('New Poll published!', 'info');
    });
    wsClient.on(WS_EVENTS.POLL_RESULTS_UPDATED, (msg) => {
      if (activePoll && activePoll.id === msg.payload?.pollId) {
        activePoll.totalResponses = msg.payload.responseCount;
        activePoll.results = msg.payload.results;
        if (viewMode === 'submitted' || viewMode === 'closed' || viewMode === 'revealed') {
          renderStage();
        }
      }
    });
    wsClient.on(WS_EVENTS.POLL_CLOSED, (msg) => {
      if (activePoll && activePoll.id === msg.payload?.pollId) {
        activePoll.status = 'closed';
        if (msg.payload.results) activePoll.results = msg.payload.results;
        if (msg.payload.totalResponses !== undefined) activePoll.totalResponses = msg.payload.totalResponses;
        viewMode = 'closed';
        renderStage();
      }
    });
    wsClient.on(WS_EVENTS.POLL_CORRECT_ANSWER_REVEALED, (msg) => {
      if (activePoll && activePoll.id === msg.payload?.pollId) {
        activePoll.correctOptionId = msg.payload.correctOptionId;
        if (msg.payload.results) activePoll.results = msg.payload.results;
        if (msg.payload.totalResponses !== undefined) activePoll.totalResponses = msg.payload.totalResponses;
        viewMode = 'revealed';
        renderStage();
      }
    });
    wsClient.on(WS_EVENTS.SESSION_NOTIFICATION, (msg) => {
      if (msg.payload?.message) showToast(msg.payload.message, msg.payload.level || 'info');
    });
    wsClient.connect();
  } catch (err) {
    if (err.code === 'PARTICIPANT_TOKEN_INVALID' || err.code === 'PARTICIPANT_AUTH_REQUIRED') {
      removeParticipantSession(sessionCode);
      window.location.href = routeUrl('studentJoin', { code: sessionCode });
    }
  }
}

function renderStage() {
  const stage = document.getElementById('student-poll-stage');
  const banner = document.getElementById('student-poll-banner');
  if (!stage || !banner) return;

  if (viewMode === 'reconnecting') {
    renderHeader('reconnecting');
    banner.innerHTML = renderAlert({
      variant: 'warning',
      title: 'Reconnecting to Session...',
      message: 'Waiting for live WebSocket connection. Your already submitted responses remain saved.',
    });
    banner.classList.remove('is-hidden');
  } else {
    renderHeader('connected');
    banner.classList.add('is-hidden');
  }

  if (viewMode === 'waiting' || !activePoll) {
    stage.innerHTML = renderEmptyState({
      icon: 'hourglass_top',
      title: 'Waiting for the next Poll',
      description: 'Your Host has not published an active Poll yet. You can switch to Q&A to ask or upvote questions.',
    });
    return;
  }

  if (viewMode === 'closed') {
    stage.innerHTML = `
      <section class="card card-pad-md" style="display:flex;flex-direction:column;gap:16px;">
        ${renderAlert({
          variant: 'error',
          title: 'Poll Closed',
          message: 'This Poll is no longer accepting responses.',
          icon: 'lock',
        })}
        <h2 class="type-title-lg">${escapeHtml(activePoll.questionText)}</h2>
        ${
          session.showResultsAutomatically && activePoll.results
            ? renderPollResultBars(activePoll, { boxed: false, revealCorrect: false, showVotes: false })
            : `<p class="type-body-md text-muted">The Host has closed this Poll.</p>`
        }
      </section>
    `;
    return;
  }

  if (viewMode === 'submitted' || viewMode === 'revealed') {
    const selectedOpt = activePoll.options.find((o) => o.id === selectedOptionId);
    const isRevealed = viewMode === 'revealed';
    const selectedSummary = selectedOpt
      ? `You selected Option ${selectedOpt.letter}: ${selectedOpt.optionText ?? selectedOpt.text}.`
      : 'Your response is recorded.';

    stage.innerHTML = `
      <section class="card card-pad-md" style="display:flex;flex-direction:column;gap:16px;">
        ${renderAlert({
          variant: 'success',
          title: isRevealed ? 'Correct Answer Revealed' : 'Answer Submitted',
          message: `${selectedSummary}${session.showResultsAutomatically && activePoll.results ? ' Live results are shown below.' : ''}`,
        })}
        <h2 class="type-title-lg">${escapeHtml(activePoll.questionText)}</h2>
        ${
          (session.showResultsAutomatically || isRevealed) && activePoll.results
            ? renderPollResultBars(activePoll, { boxed: false, revealCorrect: isRevealed, showVotes: false })
            : `<p class="type-body-md text-muted">Results will appear once permitted by the Host.</p>`
        }
      </section>
    `;
    return;
  }

  // Default: active voting view
  stage.innerHTML = `
    <section class="card card-pad-md" style="display:flex;flex-direction:column;gap:16px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span class="type-label-md text-primary">Live Poll</span>
        ${
          activePoll.responseTimerSeconds
            ? `<span class="badge badge-warning tabular-nums" style="font-family:var(--font-mono);">
                 <span class="material-symbols-outlined icon-14" aria-hidden="true">timer</span>
                 <span>${activePoll.responseTimerSeconds}s</span>
               </span>`
            : ''
        }
      </div>

      <h2 class="type-headline-sm">${escapeHtml(activePoll.questionText)}</h2>

      <div id="student-mcq-mount">${renderMcqOptions(activePoll.options, selectedOptionId)}</div>

      <button type="button" id="student-submit-answer-btn" class="btn btn-primary btn-lg btn-block" ${isSubmittingVote ? 'disabled' : ''}>
        ${isSubmittingVote ? 'Submitting...' : 'Submit Answer'}
      </button>
    </section>
  `;

  stage.querySelectorAll('[data-option-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isSubmittingVote) return;
      selectedOptionId = btn.getAttribute('data-option-id') || '';
      renderStage();
    });
  });

  stage.querySelector('#student-submit-answer-btn')?.addEventListener('click', async () => {
    if (!selectedOptionId) {
      showToast('Select an answer option first', 'warning');
      return;
    }

    if (!sessionCode || !wsClient) {
      viewMode = 'submitted';
      renderStage();
      showToast('Answer recorded in UI preview', 'success');
      return;
    }

    isSubmittingVote = true;
    renderStage();
    try {
      await wsClient.sendCommand(WS_EVENTS.POLL_SUBMIT_RESPONSE, {
        pollId: activePoll.id,
        optionId: selectedOptionId,
      });
      viewMode = 'submitted';
      showToast('Answer submitted!', 'success');
    } catch (err) {
      showToast(err.message || 'Unable to submit answer', 'error');
    } finally {
      isSubmittingVote = false;
      renderStage();
    }
  });
}

function initStudentLive() {
  renderStage();
  verifyJoinedParticipant();

  document.querySelectorAll('[data-poll-preview]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewMode = btn.getAttribute('data-poll-preview') || 'voting';
      renderStage();
    });
  });
}

initStudentLive();
