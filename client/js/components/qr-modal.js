import { escapeHtml } from '../utils/dom.js';
import { routeUrl } from '../utils/routes.js';
import { getSessionQr } from '../api/sessions.api.js';
import { openModal, showToast } from './feedback.js';

export function renderQrIconSvg(size = 36) {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" aria-hidden="true" style="background:#FFFFFF;padding:2px;border-radius:6px;border:1px solid var(--color-border);">
      <rect x="2" y="2" width="10" height="10" stroke="#202534" stroke-width="2" fill="none"></rect>
      <rect x="5" y="5" width="4" height="4" fill="#202534"></rect>
      <rect x="24" y="2" width="10" height="10" stroke="#202534" stroke-width="2" fill="none"></rect>
      <rect x="27" y="5" width="4" height="4" fill="#202534"></rect>
      <rect x="2" y="24" width="10" height="10" stroke="#202534" stroke-width="2" fill="none"></rect>
      <rect x="5" y="27" width="4" height="4" fill="#202534"></rect>
      <rect x="15" y="4" width="3" height="3" fill="#202534"></rect>
      <rect x="19" y="8" width="3" height="3" fill="#202534"></rect>
      <rect x="15" y="15" width="6" height="6" fill="#4059AD"></rect>
      <rect x="24" y="16" width="4" height="3" fill="#202534"></rect>
      <rect x="15" y="25" width="4" height="4" fill="#202534"></rect>
      <rect x="24" y="24" width="5" height="5" fill="#202534"></rect>
      <rect x="30" y="30" width="4" height="4" fill="#202534"></rect>
    </svg>
  `;
}

export async function openQrModal({
  sessionId = '',
  hostToken = '',
  sessionCode = 'CS-4029',
  sessionTitle = 'Relay Session',
} = {}) {
  const fallbackJoinUrl = new URL(routeUrl('studentJoin', { code: sessionCode }), window.location.href).href;

  let joinUrl = fallbackJoinUrl;
  let lanJoinUrl = null;
  let qrMarkup = `<div style="padding:12px;background:#FFFFFF;border-radius:12px;border:1px solid var(--color-border);">${renderQrIconSvg(168)}</div>`;
  let qrNote = 'Save or publish the Session to generate a live scannable QR code.';

  if (sessionId && hostToken) {
    try {
      const qr = await getSessionQr(sessionId, hostToken);
      joinUrl = qr.joinUrl || fallbackJoinUrl;
      lanJoinUrl = qr.lanJoinUrl || null;
      if (qr.qrDataUrl) {
        qrMarkup = `<img src="${escapeHtml(qr.qrDataUrl)}" width="210" height="210" alt="QR Code to join Session ${escapeHtml(sessionCode)}" style="border-radius:12px;border:1px solid var(--color-border);background:#FFFFFF;">`;
      } else if (qr.qrSvg) {
        qrMarkup = qr.qrSvg;
      }
      qrNote = 'Scan with any phone camera on the classroom network to join immediately.';
    } catch (err) {
      showToast(err.message || 'Could not generate QR code from server', 'warning');
    }
  }

  openModal({
    title: 'Join Session via QR or Code',
    bodyHtml: `
      <p class="type-body-md text-muted">${escapeHtml(sessionTitle)}</p>
      <div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:16px;border-radius:12px;background:var(--color-bg);border:1px solid var(--color-border);">
        ${qrMarkup}
        <span class="type-label-md text-muted">Join Code</span>
        <span class="type-mono-lg text-primary tabular-nums">${escapeHtml(sessionCode)}</span>
        <span class="type-label-md text-subtle" style="text-align:center;">${escapeHtml(qrNote)}</span>
      </div>
      <div class="field">
        <span class="field-label">Shareable Join Link</span>
        <div style="display:flex;gap:8px;">
          <input type="text" class="input" readonly value="${escapeHtml(joinUrl)}" id="qr-join-url-input" aria-label="Shareable join URL">
          <button type="button" class="btn btn-secondary" id="qr-copy-link-btn">Copy</button>
        </div>
      </div>
      ${
        lanJoinUrl
          ? `<div class="field">
               <span class="field-label">LAN Device Link</span>
               <div style="display:flex;gap:8px;">
                 <input type="text" class="input" readonly value="${escapeHtml(lanJoinUrl)}" id="qr-lan-url-input" aria-label="LAN join URL">
                 <button type="button" class="btn btn-secondary" id="qr-copy-lan-btn">Copy</button>
               </div>
               <span class="field-hint">Use this address for phones on the same Wi-Fi/LAN when accessing the server locally.</span>
             </div>`
          : ''
      }
    `,
    footerHtml: `
      <a href="${escapeHtml(joinUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-tint">Open Join Page</a>
      <button type="button" class="btn btn-primary" data-modal-close>Done</button>
    `,
    onMount: (modalEl) => {
      modalEl.querySelector('#qr-copy-link-btn')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(joinUrl);
          showToast('Join link copied to clipboard', 'success');
        } catch {
          modalEl.querySelector('#qr-join-url-input')?.select();
          showToast('Select and copy the join URL above', 'info');
        }
      });
      modalEl.querySelector('#qr-copy-lan-btn')?.addEventListener('click', async () => {
        if (!lanJoinUrl) return;
        try {
          await navigator.clipboard.writeText(lanJoinUrl);
          showToast('LAN join link copied to clipboard', 'success');
        } catch {
          modalEl.querySelector('#qr-lan-url-input')?.select();
          showToast('Select and copy the LAN URL above', 'info');
        }
      });
    },
  });
}
