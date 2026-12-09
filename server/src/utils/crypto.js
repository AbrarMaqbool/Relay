import crypto from 'node:crypto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates an unguessable 256-bit host credential token (base64url).
 */
export function generateHostToken() {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Computes a deterministic SHA-256 hex digest for high-entropy tokens.
 */
export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/**
 * Constant-time comparison between a raw token and its stored SHA-256 hex hash.
 */
export function verifyTokenHash(rawToken, expectedHashHex) {
  if (!rawToken || !expectedHashHex) return false;
  const candidateHex = hashToken(rawToken);
  const a = Buffer.from(candidateHex, 'hex');
  const b = Buffer.from(String(expectedHashHex), 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Generates a human-friendly unambiguous Session join code (e.g. RLY-7K4M or K7M-4P9).
 */
export function generateSessionCode() {
  const bytes = crypto.randomBytes(6);
  let chars = '';
  for (let i = 0; i < 6; i += 1) {
    chars += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${chars.slice(0, 3)}-${chars.slice(3, 6)}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}
