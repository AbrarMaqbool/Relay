/**
 * Client-side storage for Host-owned Session credentials (`localStorage`).
 * Enables the Host Dashboard to list recent Sessions and authorize Host-only
 * REST operations across reloads without a full user-account system.
 */

const HOST_SESSIONS_KEY = 'relay_host_sessions_v1';

export function getStoredHostSessions() {
  try {
    const raw = localStorage.getItem(HOST_SESSIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHostSession({ sessionId, code, title, hostToken }) {
  if (!sessionId || !hostToken) return;
  const list = getStoredHostSessions().filter((item) => item.sessionId !== sessionId);
  list.unshift({
    sessionId,
    code: code || '',
    title: title || '',
    hostToken,
    savedAt: new Date().toISOString(),
  });
  try {
    localStorage.setItem(HOST_SESSIONS_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // Ignore storage quota failures
  }
}

export function getHostTokenForSession(sessionId) {
  if (!sessionId) return '';
  const found = getStoredHostSessions().find((item) => item.sessionId === sessionId);
  return found?.hostToken || '';
}

export function getAllHostTokens() {
  return getStoredHostSessions()
    .map((item) => item.hostToken)
    .filter(Boolean);
}

export function removeHostSession(sessionId) {
  const next = getStoredHostSessions().filter((item) => item.sessionId !== sessionId);
  try {
    localStorage.setItem(HOST_SESSIONS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
}
