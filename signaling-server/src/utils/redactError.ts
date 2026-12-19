const ENV_SECRET_KEYS = [
  'JWT_SECRET',
  'LIVEKIT_API_SECRET',
  'INTERNAL_API_TOKEN',
];

/**
 * Extracts a concise error message with database credentials, tokens, and API
 * keys redacted so server logs never expose secrets or full Axios/Prisma dumps.
 */
export function safeErrorMessage(err: unknown): string {
  let msg = err instanceof Error ? err.message : String(err ?? 'Unknown error');

  for (const key of ENV_SECRET_KEYS) {
    const val = process.env[key];
    if (val && val.length > 6) {
      msg = msg.split(val).join(`[REDACTED_${key}]`);
    }
  }

  msg = msg.replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]');
  msg = msg.replace(/Bearer\s+[A-Za-z0-9\-_.~+/]+=*/gi, 'Bearer [REDACTED]');
  msg = msg.replace(/:\/\/[^:\s]*:[^@\s]+@/g, '://[REDACTED_USER]:[REDACTED_PW]@');
  return msg;
}
