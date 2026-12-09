import { MOCK_POLLS } from '../mock/mock-data.js';
import { renderPollResultBars } from '../components/poll-widgets.js';
import { routeUrl } from '../utils/routes.js';
import { updatePreviewState } from '../utils/storage.js';

function initLanding() {
  const heroBarsEl = document.getElementById('landing-hero-bars');
  if (heroBarsEl) {
    heroBarsEl.innerHTML = renderPollResultBars(MOCK_POLLS[0], {
      boxed: false,
      revealCorrect: false,
      showVotes: false,
    });
  }

  const form = document.getElementById('landing-quick-join-form');
  const codeInput = document.getElementById('landing-join-code');
  const errorEl = document.getElementById('landing-join-error');

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const rawCode = (codeInput?.value || '').trim().toUpperCase();

    if (!rawCode) {
      errorEl.textContent = 'Please enter a Session code (for example, CS-4029).';
      errorEl.classList.remove('is-hidden');
      codeInput?.classList.add('is-invalid');
      codeInput?.focus();
      return;
    }

    errorEl.classList.add('is-hidden');
    codeInput?.classList.remove('is-invalid');
    updatePreviewState({ lastJoinCode: rawCode });
    window.location.href = routeUrl('studentJoin', { code: rawCode });
  });
}

initLanding();
