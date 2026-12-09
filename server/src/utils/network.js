import os from 'node:os';

/**
 * Returns the first non-internal IPv4 address on the host machine (for LAN QR links).
 */
export function detectLanIpv4() {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal && entry.address) {
        return entry.address;
      }
    }
  }
  return '';
}

/**
 * Resolves the canonical base URL for QR codes and shareable Session links.
 * Uses PUBLIC_BASE_URL when configured; otherwise derives from the request Host header.
 */
export function resolveJoinLinks({ sessionCode, publicBaseUrl = '', reqProtocol = 'http', reqHost = '', port = 3000 }) {
  const encodedCode = encodeURIComponent(sessionCode);
  const pathSuffix = `/participant/join.html?code=${encodedCode}`;

  const primaryBase = publicBaseUrl
    ? publicBaseUrl.replace(/\/+$/, '')
    : `${reqProtocol}://${reqHost || `localhost:${port}`}`;

  const joinUrl = `${primaryBase}${pathSuffix}`;

  let lanJoinUrl = null;
  if (!publicBaseUrl && (!reqHost || /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(reqHost))) {
    const lanIp = detectLanIpv4();
    if (lanIp) {
      const hostPort = reqHost && reqHost.includes(':') ? reqHost.split(':')[1] : String(port);
      lanJoinUrl = `http://${lanIp}:${hostPort}${pathSuffix}`;
    }
  }

  return { joinUrl, lanJoinUrl };
}
