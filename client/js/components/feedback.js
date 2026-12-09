import { escapeHtml } from '../utils/dom.js';

let toastRegionEl = null;

function ensureToastRegion() {
  if (!toastRegionEl) {
    toastRegionEl = document.createElement('div');
    toastRegionEl.className = 'toast-region';
    toastRegionEl.setAttribute('aria-live', 'polite');
    toastRegionEl.setAttribute('aria-atomic', 'true');
    document.body.appendChild(toastRegionEl);
  }
  return toastRegionEl;
}

const TOAST_ICONS = {
  info: 'info',
  success: 'check_circle',
  warning: 'warning',
  error: 'error',
};

export function showToast(message, variant = 'info', durationMs = 3400) {
  const region = ensureToastRegion();
  const toast = document.createElement('div');
  toast.className = `toast ${variant !== 'info' ? `toast--${variant}` : ''}`;
  toast.setAttribute('role', 'status');

  const icon = TOAST_ICONS[variant] || 'info';
  toast.innerHTML = `
    <span class="material-symbols-outlined icon-18" aria-hidden="true">${icon}</span>
    <span>${escapeHtml(message)}</span>
  `;

  region.appendChild(toast);
  window.setTimeout(() => {
    toast.remove();
  }, durationMs);
}

export function renderAlert({ variant = 'info', title = '', message = '', icon = '' }) {
  const iconName = icon || TOAST_ICONS[variant] || 'info';
  return `
    <div class="alert alert-${escapeHtml(variant)}" role="${variant === 'error' ? 'alert' : 'status'}">
      <span class="material-symbols-outlined icon-20 is-filled" aria-hidden="true">${escapeHtml(iconName)}</span>
      <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
        ${title ? `<span class="type-label-lg">${escapeHtml(title)}</span>` : ''}
        ${message ? `<span class="type-body-md">${escapeHtml(message)}</span>` : ''}
      </div>
    </div>
  `;
}

export function renderLoadingState(label = 'Loading preview data...') {
  return `
    <div class="card card-pad-lg" style="display:flex;flex-direction:column;gap:14px;" aria-busy="true" aria-label="${escapeHtml(label)}">
      <div style="display:flex;align-items:center;gap:10px;">
        <span class="spinner" aria-hidden="true"></span>
        <span class="type-label-lg text-muted">${escapeHtml(label)}</span>
      </div>
      <div class="skeleton-line" style="width:72%;"></div>
      <div class="skeleton-line" style="width:94%;"></div>
      <div class="skeleton-line" style="width:56%;"></div>
    </div>
  `;
}

export function renderEmptyState({
  icon = 'inbox',
  title = 'Nothing here yet',
  description = '',
  actionLabel = '',
  actionId = '',
  actionHref = '',
}) {
  let actionHtml = '';
  if (actionLabel) {
    if (actionHref) {
      actionHtml = `<a href="${escapeHtml(actionHref)}" class="btn btn-primary btn-sm">${escapeHtml(actionLabel)}</a>`;
    } else {
      actionHtml = `<button type="button" ${actionId ? `id="${escapeHtml(actionId)}"` : ''} class="btn btn-primary btn-sm">${escapeHtml(actionLabel)}</button>`;
    }
  }

  return `
    <div class="empty-state">
      <div class="empty-state-icon">
        <span class="material-symbols-outlined icon-24" aria-hidden="true">${escapeHtml(icon)}</span>
      </div>
      <h3 class="type-title-lg">${escapeHtml(title)}</h3>
      ${description ? `<p class="type-body-md text-muted" style="max-width:42ch;">${escapeHtml(description)}</p>` : ''}
      ${actionHtml}
    </div>
  `;
}

export function openModal({ title, bodyHtml, footerHtml = '', onMount = null }) {
  closeActiveModal();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.id = 'relay-active-modal';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', title);

  backdrop.innerHTML = `
    <div class="modal-dialog">
      <div class="modal-header">
        <h2 class="type-title-lg">${escapeHtml(title)}</h2>
        <button type="button" class="btn-icon" data-modal-close aria-label="Close dialog">
          <span class="material-symbols-outlined icon-20" aria-hidden="true">close</span>
        </button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>
  `;

  document.body.appendChild(backdrop);

  const close = () => closeActiveModal();
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });
  backdrop.querySelectorAll('[data-modal-close]').forEach((btn) => {
    btn.addEventListener('click', close);
  });

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      close();
      document.removeEventListener('keydown', onKeyDown);
    }
  };
  document.addEventListener('keydown', onKeyDown);

  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
  });

  if (typeof onMount === 'function') {
    onMount(backdrop, close);
  }
  return close;
}

export function closeActiveModal() {
  const existing = document.getElementById('relay-active-modal');
  if (existing) existing.remove();
}

export function initDropdowns(root = document) {
  const dropdowns = root.querySelectorAll('[data-dropdown]');
  dropdowns.forEach((dropdown) => {
    const trigger = dropdown.querySelector('[data-dropdown-trigger]');
    if (!trigger) return;
    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      const willOpen = !dropdown.classList.contains('is-open');
      root.querySelectorAll('[data-dropdown].is-open').forEach((other) => {
        other.classList.remove('is-open');
      });
      if (willOpen) dropdown.classList.add('is-open');
    });
  });

  document.addEventListener('click', () => {
    document.querySelectorAll('[data-dropdown].is-open').forEach((open) => {
      open.classList.remove('is-open');
    });
  });
}
