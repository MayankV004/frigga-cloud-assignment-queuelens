import pino from 'pino';

/**
 * Create a structured JSON logger with sensitive field redaction.
 * @param {string} [level]
 */
export function createLogger(level = process.env.LOG_LEVEL || 'info') {
  return pino({
    level: process.env.NODE_ENV === 'test' ? 'silent' : level,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        '*.password',
        '*.passwordHash',
        '*.jwt',
        '*.token',
        '*.JWT_SECRET',
      ],
      censor: '[REDACTED]',
    },
  });
}

export const logger = createLogger();
