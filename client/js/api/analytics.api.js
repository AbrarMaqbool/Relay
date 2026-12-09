async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data?.error?.message || 'Request failed');
    err.status = response.status;
    err.code = data?.error?.code;
    throw err;
  }
  return data;
}

export function getSessionResults(sessionId, hostToken) {
  return apiRequest(`/api/sessions/${encodeURIComponent(sessionId)}/results`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${hostToken}`,
    },
  });
}

export async function downloadSessionCsv(sessionId, hostToken) {
  const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/export`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${hostToken}`,
    },
  });

  if (!response.ok) {
    let message = 'Unable to export CSV';
    try {
      const err = await response.json();
      if (err?.error?.message) message = err.error.message;
    } catch {
      // ignore non-JSON error
    }
    throw new Error(message);
  }

  const disposition = response.headers.get('Content-Disposition') || '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match ? match[1] : `relay-session-results.csv`;
  const blob = await response.blob();
  return { filename, blob };
}
