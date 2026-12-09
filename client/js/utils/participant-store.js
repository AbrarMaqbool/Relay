/**
 * Client-side storage for Participant session identities & reconnect credentials.
 * Stored per Session code in localStorage so page refreshes or QR re-scans
 * reconnect cleanly without creating duplicate Participant records.
 */

const PARTICIPANT_STORE_KEY = 'relay_participant_sessions_v1';

function readMap() {
  try {
    const raw = localStorage.getItem(PARTICIPANT_STORE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getParticipantSession(code) {
  if (!code) return null;
  const map = readMap();
  return map[String(code).trim().toUpperCase()] || null;
}

export function saveParticipantSession({
  code,
  sessionId,
  participantId,
  displayName,
  isAnonymous,
  participantToken,
}) {
  if (!code || !participantToken) return;
  const key = String(code).trim().toUpperCase();
  const map = readMap();
  map[key] = {
    code: key,
    sessionId,
    participantId,
    displayName: displayName || null,
    isAnonymous: Boolean(isAnonymous),
    participantToken,
    savedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(PARTICIPANT_STORE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function removeParticipantSession(code) {
  if (!code) return;
  const key = String(code).trim().toUpperCase();
  const map = readMap();
  delete map[key];
  try {
    localStorage.setItem(PARTICIPANT_STORE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}
