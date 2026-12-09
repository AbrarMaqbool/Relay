/**
 * REST API client for Module 6 Poll Management endpoints.
 */

async function requestJson(url, hostToken, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${hostToken}`,
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    const netErr = new Error('Unable to reach the Relay server.');
    netErr.code = 'NETWORK_ERROR';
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

export function listPolls(sessionId, hostToken) {
  return requestJson(`/api/sessions/${encodeURIComponent(sessionId)}/polls`, hostToken, {
    method: 'GET',
  });
}

export function createPoll(sessionId, hostToken, payload) {
  return requestJson(`/api/sessions/${encodeURIComponent(sessionId)}/polls`, hostToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updatePoll(sessionId, pollId, hostToken, payload) {
  return requestJson(
    `/api/sessions/${encodeURIComponent(sessionId)}/polls/${encodeURIComponent(pollId)}`,
    hostToken,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function publishPoll(sessionId, pollId, hostToken) {
  return requestJson(
    `/api/sessions/${encodeURIComponent(sessionId)}/polls/${encodeURIComponent(pollId)}/publish`,
    hostToken,
    { method: 'POST' }
  );
}

export function closePoll(sessionId, pollId, hostToken) {
  return requestJson(
    `/api/sessions/${encodeURIComponent(sessionId)}/polls/${encodeURIComponent(pollId)}/close`,
    hostToken,
    { method: 'POST' }
  );
}

export function revealPoll(sessionId, pollId, hostToken) {
  return requestJson(
    `/api/sessions/${encodeURIComponent(sessionId)}/polls/${encodeURIComponent(pollId)}/reveal`,
    hostToken,
    { method: 'POST' }
  );
}
