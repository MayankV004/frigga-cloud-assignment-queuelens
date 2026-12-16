import { z } from 'zod';
import { AppError } from '../utils/AppError.js';

const demoOptions = {
  durationMs: z.number().int().min(0).max(10000).optional(),
  failUntilAttempt: z.number().int().min(0).max(5).optional(),
};

export const sendEmailPayloadSchema = z
  .object({
    to: z.string().trim().email('Valid recipient email is required.').max(254),
    subject: z
      .string()
      .trim()
      .min(1, 'Subject is required.')
      .max(120, 'Subject must be at most 120 characters.'),
    bodyPreview: z
      .string()
      .trim()
      .min(1, 'Body preview is required.')
      .max(500, 'Body preview must be at most 500 characters.'),
    ...demoOptions,
  })
  .strict();

export const generateReportPayloadSchema = z
  .object({
    reportName: z
      .string()
      .trim()
      .min(1, 'Report name is required.')
      .max(100, 'Report name must be at most 100 characters.'),
    ...demoOptions,
  })
  .strict();

export const resizeImagePayloadSchema = z
  .object({
    fileName: z
      .string()
      .trim()
      .min(1, 'File name is required.')
      .max(120, 'File name must be at most 120 characters.'),
    width: z.number().int().min(1).max(4000),
    height: z.number().int().min(1).max(4000),
    ...demoOptions,
  })
  .strict();

export const HANDLER_PAYLOAD_SCHEMAS = Object.freeze({
  SEND_EMAIL: sendEmailPayloadSchema,
  GENERATE_REPORT: generateReportPayloadSchema,
  RESIZE_IMAGE: resizeImagePayloadSchema,
});

/**
 * Enforce maximum serialized byte size for a job payload or result.
 * @param {unknown} value
 * @param {number} maxBytes
 */
export function assertWithinPayloadLimit(value, maxBytes) {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Payload must be JSON-serializable.');
  }
  if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
    throw new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      `Job payload exceeds the ${maxBytes}-byte limit.`
    );
  }
}

/**
 * Validate a job payload against the allowlisted schema for its job type.
 * @param {string} type
 * @param {unknown} payload
 */
export function validateHandlerPayload(type, payload) {
  if (!Object.hasOwn(HANDLER_PAYLOAD_SCHEMAS, type)) {
    throw new AppError(400, 'VALIDATION_ERROR', `Unsupported job type: ${type}.`);
  }
  return HANDLER_PAYLOAD_SCHEMAS[type].parse(payload);
}
