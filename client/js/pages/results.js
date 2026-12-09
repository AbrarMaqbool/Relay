import { escapeHtml } from '../utils/dom.js';
import { getQueryParam, routeUrl } from '../utils/routes.js';
import { getHostTokenForSession } from '../utils/host-store.js';
import { downloadSessionCsv, getSessionResults } from '../api/analytics.api.js';
import { mountHostShell } from '../components/host-shell.js';
import { renderKpiCard, renderPollResultBars } from '../components/poll-widgets.js';
import { renderEmptyState, showToast } from '../components/feedback.js';

const sessionIdParam = getQueryParam('id', '');
let session = { id: sessionIdParam, code: '—', title: 'Session Analytics', dateLabel: '' };
let realResults = null;

let viewState = 'empty'; // ready | empty | loading | error
let errorMessage = '';

function renderResults() {
  const kpiGrid = document.getElementById('results-kpi-grid');
  const pollGrid = document.getElementById('results-poll-grid');
  const qaList = document.getElementById('results-qa-list');
  const qaCount = document.getElementById('results-qa-count');
  if (!kpiGrid || !pollGrid || !qaList || !qaCount) return;

  if (viewState === 'loading') {
    kpiGrid.innerHTML = '';
    pollGrid.innerHTML = `<div style="grid-column:1/-1;"><p class="type-body-md text-muted">Loading session analytics...</p></div>`;
    qaCount.textContent = 'Loading...';
    qaList.innerHTML = '';
    return;
  }

  if (viewState === 'error') {
    kpiGrid.innerHTML = '';
    pollGrid.innerHTML = `
      <div style="grid-column:1/-1;">
        ${renderEmptyState({
          icon: 'error',
          title: 'Unable to load analytics',
          description: errorMessage || 'Please verify your Host session credentials and try again.',
        })}
      </div>
    `;
    qaCount.textContent = '0 Questions';
    qaList.innerHTML = '';
    return;
  }

  if (viewState === 'empty') {
    kpiGrid.innerHTML = '';
    pollGrid.innerHTML = `
      <div style="grid-column:1/-1;">
        ${renderEmptyState({
          icon: 'analytics',
          title: 'No Session selected or no responses yet',
          description: 'Open a Session from the Host Dashboard to view live analytics and export CSV.',
          actionLabel: 'Back to Host Dashboard',
          actionHref: routeUrl('hostDashboard'),
        })}
      </div>
    `;
    qaCount.textContent = '0 Questions';
    qaList.innerHTML = renderEmptyState({
      icon: 'forum',
      title: 'No Q&A questions recorded',
      description: 'Questions submitted by Participants during the Session will be summarized here.',
    });
    return;
  }

  if (realResults) {
    const s = realResults.summary;
    const kpis = [
      { label: 'Participants', value: String(s.totalParticipants), subtext: 'Joined session', subtextTone: 'muted', icon: 'groups' },
      { label: 'Poll Responses', value: String(s.totalPollResponses), subtext: `${s.participationRate}% participation`, subtextTone: 'muted', icon: 'poll' },
      { label: 'Polls', value: `${s.completedPolls}/${s.totalPolls}`, subtext: 'Completed / Total', subtextTone: 'muted', icon: 'check_circle' },
      { label: 'Q&A Questions', value: String(s.totalQuestions), subtext: `${s.answeredQuestions} answered`, subtextTone: 'muted', icon: 'forum' },
    ];
    kpiGrid.innerHTML = kpis.map(renderKpiCard).join('');

    if (realResults.polls.length === 0) {
      pollGrid.innerHTML = `
        <div style="grid-column:1/-1;">
          ${renderEmptyState({
            icon: 'analytics',
            title: 'No Polls created yet',
            description: 'Create and launch Polls in this Session to see response distributions here.',
          })}
        </div>
      `;
    } else {
      pollGrid.innerHTML = realResults.polls
        .map((poll, idx) => `
          <article class="card card-pad-lg results-poll-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span class="badge badge-primary">Poll ${idx + 1}</span>
              <span class="type-label-md text-muted tabular-nums">${poll.totalResponses} responses (${poll.responseRate}%)</span>
            </div>
            <h3 class="type-title-lg">${escapeHtml(poll.questionText)}</h3>
            ${renderPollResultBars(poll, { boxed: false, revealCorrect: true, showVotes: true })}
          </article>
        `)
        .join('');
    }

    const qaItems = realResults.qa.questions || [];
    qaCount.textContent = `${qaItems.length} Question${qaItems.length === 1 ? '' : 's'}`;
    if (qaItems.length === 0) {
      qaList.innerHTML = renderEmptyState({
        icon: 'forum',
        title: 'No Q&A questions recorded',
        description: 'Questions submitted by Participants during the Session will be summarized here.',
      });
    } else {
      qaList.innerHTML = qaItems
        .map((q) => `
          <article class="card card-pad-md" style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;">
            <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:220px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                ${q.isPinned ? `<span class="badge badge-warning">Pinned</span>` : ''}
                ${q.status === 'answered' ? `<span class="badge badge-live">Answered</span>` : `<span class="badge badge-neutral">${escapeHtml(q.status)}</span>`}
                <span class="type-label-md text-muted">${escapeHtml(q.authorLabel)}</span>
              </div>
              <p class="type-body-md">${escapeHtml(q.questionText)}</p>
              ${q.answerText ? `<div class="qa-answer-box"><strong>Host answer:</strong> ${escapeHtml(q.answerText)}</div>` : ''}
            </div>
            <span class="badge badge-primary tabular-nums" style="padding:6px 12px;">
              <span class="material-symbols-outlined icon-16" aria-hidden="true">thumb_up</span>
              <span>${q.upvoteCount} votes</span>
            </span>
          </article>
        `)
        .join('');
    }
    return;
  }

  kpiGrid.innerHTML = MOCK_ANALYTICS_SUMMARY.kpis.map(renderKpiCard).join('');

  pollGrid.innerHTML = MOCK_POLLS.slice(0, 2)
    .map((poll, idx) => {
      const rate = poll.totalParticipants ? ((poll.totalResponses / poll.totalParticipants) * 100).toFixed(1) : '0.0';
      return `
        <article class="card card-pad-lg results-poll-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="badge badge-primary">Poll ${idx + 1}</span>
            <span class="type-label-md text-muted tabular-nums">${poll.totalResponses} responses (${rate}%)</span>
          </div>
          <h3 class="type-title-lg">${escapeHtml(poll.questionText)}</h3>
          ${renderPollResultBars(poll, { boxed: false, revealCorrect: true, showVotes: true })}
        </article>
      `;
    })
    .join('');

  const qaItems = MOCK_QA_QUESTIONS.filter((q) => q.status !== 'pending').sort((a, b) => b.upvotes - a.upvotes);
  qaCount.textContent = `${qaItems.length} Questions`;

  qaList.innerHTML = qaItems
    .map(
      (q) => `
      <article class="card card-pad-md" style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;">
        <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:220px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${q.isPinned ? `<span class="badge badge-warning">Pinned</span>` : ''}
            ${q.status === 'answered' ? `<span class="badge badge-live">Answered</span>` : `<span class="badge badge-neutral">Open</span>`}
            <span class="type-label-md text-muted">${escapeHtml(q.authorLabel)} • ${escapeHtml(q.timeAgo)}</span>
          </div>
          <p class="type-body-md">${escapeHtml(q.questionText)}</p>
          ${q.answerText ? `<div class="qa-answer-box"><strong>Host answer:</strong> ${escapeHtml(q.answerText)}</div>` : ''}
        </div>
        <span class="badge badge-primary tabular-nums" style="padding:6px 12px;">
          <span class="material-symbols-outlined icon-16" aria-hidden="true">thumb_up</span>
          <span>${q.upvotes} votes</span>
        </span>
      </article>
    `
    )
    .join('');
}

function initResults() {
  mountHostShell({ activeNav: 'analytics' });

  const codeEl = document.getElementById('results-session-code');
  const dateEl = document.getElementById('results-session-date');
  const subtitleEl = document.getElementById('results-session-subtitle');
  if (codeEl) codeEl.textContent = session.code;
  if (dateEl) dateEl.textContent = session.dateLabel;
  if (subtitleEl) subtitleEl.textContent = `${session.title} — Post-session engagement summary`;

  document.getElementById('results-export-csv-btn')?.addEventListener('click', async () => {
    if (sessionIdParam) {
      const token = getHostTokenForSession(sessionIdParam);
      if (!token) {
        showToast('Host credential missing for this Session', 'error');
        return;
      }
      try {
        const { filename, blob } = await downloadSessionCsv(sessionIdParam, token);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(`Exported ${filename}`, 'success');
      } catch (err) {
        showToast(err.message || 'Unable to export CSV', 'error');
      }
      return;
    }
    showToast('CSV export preview only — open a real Session to export CSV', 'info');
  });

  if (sessionIdParam) {
    const token = getHostTokenForSession(sessionIdParam);
    if (!token) {
      viewState = 'error';
      errorMessage = 'Host credential missing for this Session ID.';
      renderResults();
      return;
    }
    viewState = 'loading';
    renderResults();
    getSessionResults(sessionIdParam, token)
      .then((res) => {
        realResults = res;
        session = res.session;
        if (codeEl) codeEl.textContent = session.code;
        if (subtitleEl) subtitleEl.textContent = `${session.title} — Post-session engagement summary`;
        const hasAnyData =
          res.summary.totalParticipants > 0 ||
          res.summary.totalPolls > 0 ||
          res.summary.totalQuestions > 0;
        viewState = hasAnyData ? 'ready' : 'empty';
        renderResults();
      })
      .catch((err) => {
        viewState = 'error';
        errorMessage = err.message || 'Unable to load Session results.';
        renderResults();
      });
    return;
  }

  document.querySelectorAll('[data-results-state]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewState = btn.getAttribute('data-results-state') || 'ready';
      renderResults();
    });
  });

  renderResults();
}

initResults();
