const SENSITIVE_KEY_RE = /(password|passwd|secret|token|authorization|cookie|connectionstring|database_url)/i;
const PG_URI_CREDS_RE = /(postgres(?:ql)?:\/\/[^:\s]+:)([^@\s]+)(@)/gi;

export function sanitizeValue(value) {
  if (typeof value === 'string') {
    return value.replace(PG_URI_CREDS_RE, '$1***$3');
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_RE.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeValue(val);
      }
    }
    return out;
  }
  return value;
}

function writeLog(level, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: sanitizeValue(message),
    ...sanitizeValue(meta),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info(message, meta) {
    writeLog('info', message, meta);
  },
  warn(message, meta) {
    writeLog('warn', message, meta);
  },
  error(message, meta) {
    writeLog('error', message, meta);
  },
};
