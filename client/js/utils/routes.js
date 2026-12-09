/**
 * Centralized frontend route helpers for Module 1 static preview.
 * Works regardless of whether files are served from /client or a sub-path.
 */

const PATH_MAP = {
  landing: 'index.html',
  hostDashboard: 'host/index.html',
  hostBuilder: 'host/builder.html',
  hostLive: 'host/live.html',
  hostResults: 'host/results.html',
  studentJoin: 'participant/join.html',
  studentLive: 'participant/live.html',
  studentQa: 'participant/qa.html',
};

function getDepthPrefix() {
  const path = window.location.pathname.replace(/\\/g, '/');
  if (path.includes('/host/') || path.includes('/participant/')) {
    return '../';
  }
  return './';
}

export function routeUrl(routeKey, params = {}) {
  const target = PATH_MAP[routeKey];
  if (!target) return getDepthPrefix() + PATH_MAP.landing;

  const url = `${getDepthPrefix()}${target}`;
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      query.set(key, String(val));
    }
  });
  const qs = query.toString();
  return qs ? `${url}?${qs}` : url;
}

export function getQueryParam(name, fallback = '') {
  const params = new URLSearchParams(window.location.search);
  return params.get(name) ?? fallback;
}
