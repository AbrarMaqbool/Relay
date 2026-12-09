/**
 * Module 1 UI preview state helper (sessionStorage only).
 * Used strictly to carry mock navigation choices across static HTML screens
 * (for example, a join code typed on the Landing Page).
 * Not used for real persistence or authentication.
 */

const PREVIEW_KEY = 'relay_m1_preview_state';

export function getPreviewState() {
  try {
    const raw = sessionStorage.getItem(PREVIEW_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function updatePreviewState(patch) {
  try {
    const current = getPreviewState();
    const next = { ...current, ...patch };
    sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(next));
    return next;
  } catch {
    return patch;
  }
}
