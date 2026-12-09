import { escapeHtml } from '../utils/dom.js';
import { getQueryParam, routeUrl } from '../utils/routes.js';
import { getPreviewState, updatePreviewState } from '../utils/storage.js';
import {
  getParticipantSession,
  removeParticipantSession,
  saveParticipantSession,
} from '../utils/participant-store.js';
import { fetchJoinableSession, joinSession } from '../api/participants.api.js';
import { renderAlert, showToast } from '../components/feedback.js';

let isSubmitting = false;
let checkedSession = null;

function showJoinError(title, message) {
  const banner = document.getElementById('join-error-banner');
  if (!banner) return;
  banner.innerHTML = renderAlert({ variant: 'error', title, message });
  banner.classList.remove('is-hidden');
}

function clearJoinError() {
  document.getElementById('join-error-banner')?.classList.add('is-hidden');
}

function updateDisplayNameRequirement(session) {
  const labelEl = document.getElementById('join-name-label');
  const hintEl = document.getElementById('join-name-hint');
  const nameInput = document.getElementById('join-name-input');
  const previewEl = document.getElementById('join-session-preview');

  if (!session) {
    previewEl?.classList.add('is-hidden');
    return;
  }

  if (previewEl) {
    previewEl.innerHTML = renderAlert({
      variant: 'success',
      title: session.title,
      message: session.allowAnonymousJoining
        ? 'Session is live. Anonymous participation is enabled.'
        : 'Session is live. Please enter your display name to join.',
      icon: 'podcasts',
    });
    previewEl.classList.remove('is-hidden');
  }

  if (session.allowAnonymousJoining) {
    if (labelEl) {
      labelEl.innerHTML = `Display Name <span class="text-muted" style="font-weight:400;">(Optional)</span>`;
    }
    if (hintEl) {
      hintEl.textContent = 'Leave blank to participate anonymously.';
    }
    if (nameInput) nameInput.required = false;
  } else {
    if (labelEl) {
      labelEl.innerHTML = `Display Name <span class="text-error">*</span>`;
    }
    if (hintEl) {
      hintEl.textContent = 'The Host requires a display name for this Session.';
    }
    if (nameInput) nameInput.required = true;
  }
}

async function lookupSessionCode(code) {
  if (!code || code.length < 3) return null;
  clearJoinError();
  try {
    const { session } = await fetchJoinableSession(code);
    checkedSession = session;
    updateDisplayNameRequirement(session);
    return session;
  } catch (err) {
    checkedSession = null;
    updateDisplayNameRequirement(null);
    showJoinError(
      err.code === 'SESSION_NOT_JOINABLE' ? 'Session not open' : 'Session unavailable',
      err.message
    );
    return null;
  }
}

function navigateToParticipantView(session) {
  const targetRoute = session.sessionMode === 'qa_only' ? 'studentQa' : 'studentLive';
  window.location.href = routeUrl(targetRoute, { code: session.code });
}

function initStudentJoin() {
  const codeInput = document.getElementById('join-code-input');
  const nameInput = document.getElementById('join-name-input');
  const form = document.getElementById('student-join-form');
  const submitBtn = document.getElementById('join-submit-btn');

  const queryCode = getQueryParam('code', '').trim().toUpperCase();
  const savedPreview = getPreviewState();
  const initialCode = queryCode || (savedPreview.lastJoinCode || '').trim().toUpperCase();

  if (initialCode && codeInput) {
    codeInput.value = initialCode;
    lookupSessionCode(initialCode);
  }

  codeInput?.addEventListener('blur', () => {
    const code = (codeInput.value || '').trim().toUpperCase();
    if (code && (!checkedSession || checkedSession.code !== code)) {
      lookupSessionCode(code);
    }
  });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    clearJoinError();

    const code = (codeInput?.value || '').trim().toUpperCase();
    const displayName = (nameInput?.value || '').trim();

    if (!code || code.length < 3) {
      codeInput?.classList.add('is-invalid');
      showJoinError('Session code required', 'Enter the Session code displayed by your Host.');
      codeInput?.focus();
      return;
    }
    codeInput?.classList.remove('is-invalid');

    const stored = getParticipantSession(code);
    const reconnectToken = stored?.participantToken || '';

    isSubmitting = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('is-loading');
      submitBtn.innerHTML = `<span class="spinner spinner--on-primary" aria-hidden="true"></span><span>Joining...</span>`;
    }

    try {
      let result;
      try {
        result = await joinSession(code, {
          displayName: displayName || null,
          reconnectToken,
        });
      } catch (err) {
        // If a stale stored reconnect token was rejected, clear it and retry fresh join once
        if (reconnectToken && err.code === 'PARTICIPANT_TOKEN_INVALID') {
          removeParticipantSession(code);
          result = await joinSession(code, { displayName: displayName || null });
        } else {
          throw err;
        }
      }

      const finalToken = result.participantToken || reconnectToken;
      saveParticipantSession({
        code: result.session.code,
        sessionId: result.session.id,
        participantId: result.participant.id,
        displayName: result.participant.displayName,
        isAnonymous: result.participant.isAnonymous,
        participantToken: finalToken,
      });

      updatePreviewState({
        lastJoinCode: result.session.code,
        participantName: result.participant.displayName || 'Anonymous',
      });

      showToast(
        result.reconnected ? 'Reconnected to Session' : `Joined ${escapeHtml(result.session.title)}`,
        'success'
      );

      window.setTimeout(() => {
        navigateToParticipantView(result.session);
      }, 200);
    } catch (err) {
      if (err.details?.fields?.displayName) {
        nameInput?.classList.add('is-invalid');
        nameInput?.focus();
      } else {
        nameInput?.classList.remove('is-invalid');
      }
      showJoinError(
        err.code === 'SESSION_NOT_JOINABLE' ? 'Session closed' : 'Unable to join Session',
        err.message || 'Check the Session code and try again.'
      );
      isSubmitting = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-loading');
        submitBtn.innerHTML = `<span>Join Session</span><span class="material-symbols-outlined icon-20" aria-hidden="true">arrow_forward</span>`;
      }
    }
  });
}

initStudentJoin();
