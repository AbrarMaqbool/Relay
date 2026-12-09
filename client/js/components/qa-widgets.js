import { escapeHtml } from '../utils/dom.js';

/**
 * Reusable Q&A card for both Participant view and Host moderation panel.
 */
export function renderQaCard(question, { mode = 'participant' } = {}) {
  const isPinned = Boolean(question.isPinned);
  const isAnswered = question.status === 'answered';
  const isPending = question.status === 'pending';

  const statusBadges = [];
  if (isPinned) {
    statusBadges.push(`
      <span class="badge badge-warning">
        <span class="material-symbols-outlined icon-14" aria-hidden="true">push_pin</span>
        <span>Pinned</span>
      </span>
    `);
  }
  if (isAnswered) {
    statusBadges.push(`<span class="badge badge-live">Answered</span>`);
  }
  if (isPending) {
    statusBadges.push(`<span class="badge badge-secondary">Pending Approval</span>`);
  }

  const answerHtml = question.answerText
    ? `<div class="qa-answer-box"><strong>Host answer:</strong> ${escapeHtml(question.answerText)}</div>`
    : '';

  if (mode === 'host') {
    return `
      <article class="qa-card qa-card--flat ${isPinned ? 'is-pinned' : ''} ${isAnswered ? 'is-answered' : ''}" data-qa-id="${escapeHtml(question.id)}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${statusBadges.join('')}
            <span class="type-label-md text-muted">${escapeHtml(question.authorLabel)} • ${escapeHtml(question.timeAgo)}</span>
          </div>
          <span class="badge badge-primary tabular-nums" style="background:var(--color-surface);border:1px solid var(--color-border);color:${isPinned ? 'var(--color-primary)' : 'var(--color-text)'};">
            <span class="material-symbols-outlined icon-16" aria-hidden="true">thumb_up</span>
            <span>${question.upvotes}</span>
          </span>
        </div>
        <p class="type-body-md ${isAnswered ? 'text-muted' : ''}">${escapeHtml(question.questionText)}</p>
        ${answerHtml}
        <div class="qa-card-actions">
          ${
            isPending
              ? `<button type="button" class="btn btn-primary btn-sm" data-qa-action="approve">
                   <span class="material-symbols-outlined icon-16" aria-hidden="true">check_circle</span>
                   <span>Approve</span>
                 </button>`
              : ''
          }
          ${
            !isPending && !isAnswered
              ? `<button type="button" class="btn btn-secondary btn-sm" data-qa-action="mark-answered">
                   <span class="material-symbols-outlined icon-16" aria-hidden="true">check</span>
                   <span>Mark Answered</span>
                 </button>`
              : ''
          }
          ${
            !isPending
              ? `<button type="button" class="btn btn-secondary btn-sm" data-qa-action="add-answer">
                   <span class="material-symbols-outlined icon-16" aria-hidden="true">reply</span>
                   <span>${question.answerText ? 'Edit Answer' : 'Add Answer'}</span>
                 </button>
                 <button type="button" class="btn-icon ${isPinned ? 'btn-icon--active' : ''}" data-qa-action="toggle-pin" aria-label="${isPinned ? 'Unpin question' : 'Pin question'}">
                   <span class="material-symbols-outlined icon-16" aria-hidden="true">push_pin</span>
                 </button>`
              : ''
          }
          <button type="button" class="btn-icon btn-icon--danger ml-auto" data-qa-action="delete" aria-label="Delete question">
            <span class="material-symbols-outlined icon-16" aria-hidden="true">delete</span>
          </button>
        </div>
      </article>
    `;
  }

  return `
    <article class="qa-card ${isPinned ? 'is-pinned' : ''}" data-qa-id="${escapeHtml(question.id)}">
      <div style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${statusBadges.join('')}
          <span class="type-label-sm text-muted">${escapeHtml(question.authorLabel)} • ${escapeHtml(question.timeAgo)}</span>
        </div>
        <p class="type-body-md ${isAnswered ? 'text-muted' : ''}">${escapeHtml(question.questionText)}</p>
        ${answerHtml}
      </div>
      <button type="button" class="qa-upvote-btn ${question.hasVoted ? 'is-voted' : ''}" data-qa-upvote aria-pressed="${question.hasVoted ? 'true' : 'false'}" aria-label="Upvote question (${question.upvotes})">
        <span class="material-symbols-outlined icon-18" aria-hidden="true">thumb_up</span>
        <span class="type-label-md tabular-nums">${question.upvotes}</span>
      </button>
    </article>
  `;
}
