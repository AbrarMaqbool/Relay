/**
 * REST API client for Module 4 Participant Joining & Reconnect endpoints.
 */

async function requestJson(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    const netErr = new Error('Unable to reach the Relay server. Check your network connection.');
    netErr.code = 'NETWORK_ERROR';
    netErr.status = 0;
    throw netErr;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const apiErr = new Error(data?.error?.message || `Request failed (${response.status})`);
    apiErr.code = data?.error?.code || 'API_ERROR';
    apiErr.status = response.status;
    apiErr.details = data?.error?.details;
    throw apiErr;
  }

  return data;
}

export function fetchJoinableSession(code) {
  return requestJson(`/api/sessions/${encodeURIComponent(code)}`, {
    method: 'GET',
  });
}

export function joinSession(code, { displayName = null, reconnectToken = '' } = {}) {
  return requestJson(`/api/sessions/${encodeURIComponent(code)}/join`, {
    method: 'POST',
    body: JSON.stringify({
      ...(displayName !== null ? { displayName } : {}),
      ...(reconnectToken ? { reconnectToken } : {}),
    }),
  });
}

export function verifyParticipantSession(code, participantToken) {
  return requestJson(`/api/sessions/${encodeURIComponent(code)}/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${participantToken}`,
    },
  });
}
