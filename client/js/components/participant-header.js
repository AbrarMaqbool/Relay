import { escapeHtml } from '../utils/dom.js';
import { routeUrl } from '../utils/routes.js';
import { renderBrandSvg } from './brand-logo.js';

/**
 * Shared Sticky Mobile-First Header for Participant Screens (Polls & Q&A).
 */
export function mountParticipantHeader({
  sessionCode = 'CS-4029',
  sessionTitle = 'CS-301: TCP & Congestion Control',
  participantLabel = 'Participant',
  activeTab = 'polls',
  qaCount = 4,
  connectionState = 'connected',
} = {}) {
  const mount = document.getElementById('participant-header-mount');
  if (!mount) return;

  const badgeMap = {
    connected: { cls: 'badge-live', icon: '', text: 'Live' },
    reconnecting: { cls: 'badge-warning', icon: 'sync', text: 'Reconnecting' },
    offline: { cls: 'badge-error', icon: 'wifi_off', text: 'Offline' },
  };
  const status = badgeMap[connectionState] || badgeMap.connected;

  mount.className = 'participant-header';
  mount.innerHTML = `
    <div class="participant-header-top">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
        <a href="${escapeHtml(routeUrl('studentJoin', { code: sessionCode }))}" aria-label="Change session" style="display:inline-flex;align-items:center;gap:8px;">
          ${renderBrandSvg(24)}
          <span class="code-pill">${escapeHtml(sessionCode)}</span>
        </a>
      </div>
      <span class="badge ${status.cls}" role="status">
        ${status.icon ? `<span class="material-symbols-outlined icon-14" aria-hidden="true">${status.icon}</span>` : '<span class="badge-dot" aria-hidden="true"></span>'}
        <span>${escapeHtml(status.text)}</span>
      </span>
    </div>
    <div style="display:flex;flex-direction:column;gap:2px;">
      <h1 class="type-title-md">${escapeHtml(sessionTitle)}</h1>
      <span class="type-label-md text-muted">Joined as: ${escapeHtml(participantLabel)}</span>
    </div>
    <nav aria-label="Student Session Tabs" class="session-tabs">
      <a href="${escapeHtml(routeUrl('studentLive', { code: sessionCode }))}" class="session-tab ${activeTab === 'polls' ? 'is-active' : ''}" ${activeTab === 'polls' ? 'aria-current="page"' : ''}>Polls</a>
      <a href="${escapeHtml(routeUrl('studentQa', { code: sessionCode }))}" class="session-tab ${activeTab === 'qa' ? 'is-active' : ''}" ${activeTab === 'qa' ? 'aria-current="page"' : ''}>Q&amp;A (${qaCount})</a>
    </nav>
  `;
}
