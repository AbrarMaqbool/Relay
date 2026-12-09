import { escapeHtml } from '../utils/dom.js';

export function renderKpiCard({ label, value, subtext, subtextTone = 'muted', icon = 'analytics', iconBg = 'primary' }) {
  const bgMap = {
    primary: 'feature-icon--primary',
    secondary: 'feature-icon--secondary',
    mint: 'feature-icon--mint',
    yellow: 'feature-icon--yellow',
  };
  const subColor = subtextTone === 'mint' ? 'text-mint' : 'text-muted';
  return `
    <article class="card card-pad-lg kpi-card" data-component-id="card-elevated">
      <header style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span class="type-label-lg text-muted">${escapeHtml(label)}</span>
        <span class="kpi-icon-box ${bgMap[iconBg] || 'feature-icon--primary'}">
          <span class="material-symbols-outlined icon-20" aria-hidden="true">${escapeHtml(icon)}</span>
        </span>
      </header>
      <div>
        <p class="type-headline-lg tabular-nums">${escapeHtml(value)}</p>
        <p class="type-body-md ${subColor}">${escapeHtml(subtext)}</p>
      </div>
    </article>
  `;
}

export function renderPollResultBars(poll, { boxed = false, revealCorrect = false, showVotes = true } = {}) {
  const items = Array.isArray(poll.results) && poll.results.length > 0 ? poll.results : poll.options || [];
  const rows = items
    .map((opt) => {
      const optId = opt.optionId ?? opt.id;
      const optText = opt.optionText ?? opt.text ?? '';
      const votes = opt.count ?? opt.votes ?? 0;
      const pct = opt.percentage ?? 0;
      const isCorrect = revealCorrect && poll.correctAnswerEnabled && optId === poll.correctOptionId;
      const isTop = optId === poll.correctOptionId;
      const barClass = isCorrect ? 'poll-bar-fill--mint' : isTop ? 'poll-bar-fill--primary' : '';
      const countText = showVotes ? `${votes} votes (${pct}%)` : `${pct}%`;

      return `
        <div class="poll-bar-row ${boxed ? 'poll-bar-row--boxed' : ''} ${isCorrect ? 'poll-bar-row--correct' : ''}">
          <div class="poll-bar-head">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex-wrap:wrap;">
              ${boxed ? `<span class="option-letter ${isCorrect ? 'option-letter--mint' : isTop ? 'option-letter--primary' : ''}">${escapeHtml(opt.letter)}</span>` : ''}
              <span class="${boxed ? 'type-title-md' : 'type-body-md'}">${boxed ? '' : `${escapeHtml(opt.letter)}. `}${escapeHtml(optText)}</span>
              ${
                isCorrect
                  ? `<span class="badge badge-live" style="padding:2px 8px;">
                       <span class="material-symbols-outlined icon-14 is-filled" aria-hidden="true">check_circle</span>
                       <span>Correct</span>
                     </span>`
                  : ''
              }
            </div>
            <span class="type-label-lg tabular-nums ${isCorrect ? 'text-mint' : isTop ? 'text-primary' : 'text-muted'}">${escapeHtml(countText)}</span>
          </div>
          <div class="poll-bar-track ${boxed ? 'poll-bar-track--lg' : ''}">
            <div class="poll-bar-fill ${barClass}" style="width:${Number(pct) || 0}%;"></div>
          </div>
        </div>
      `;
    })
    .join('');

  return `<div class="poll-bars">${rows}</div>`;
}

export function renderMcqOptions(options, selectedOptionId = '') {
  return `
    <div class="mcq-list" role="radiogroup" aria-label="Poll Options">
      ${options
        .map((opt) => {
          const selected = opt.id === selectedOptionId;
          const optText = opt.optionText ?? opt.text ?? '';
          return `
            <button type="button"
              class="mcq-option ${selected ? 'is-selected' : ''}"
              data-option-id="${escapeHtml(opt.id)}"
              role="radio"
              aria-checked="${selected ? 'true' : 'false'}">
              <span class="mcq-option-left">
                <span class="option-letter">${escapeHtml(opt.letter)}</span>
                <span class="${selected ? 'type-title-md' : 'type-body-lg'}">${escapeHtml(optText)}</span>
              </span>
              <span class="material-symbols-outlined icon-22 ${selected ? 'is-filled text-primary' : ''}"
                style="${selected ? '' : 'color:var(--color-border-strong);'}"
                aria-hidden="true">${selected ? 'check_circle' : 'radio_button_unchecked'}</span>
            </button>
          `;
        })
        .join('')}
    </div>
  `;
}
