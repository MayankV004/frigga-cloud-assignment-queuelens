import { resizeImagePayloadSchema } from '../../schemas/handlerSchemas.js';
import { maybeThrowDemoFailure, waitWithAbort } from './handlerUtils.js';

/**
 * Deterministic simulated image resize handler (does not touch filesystem or remote URLs).
 * @param {unknown} rawPayload
 * @param {{ jobId: string, attempt: number, generation: number, signal?: AbortSignal, logger?: any }} context
 */
export async function resizeImageHandler(rawPayload, context) {
  const payload = resizeImagePayloadSchema.parse(rawPayload);
  const durationMs = payload.durationMs ?? 300;

  await waitWithAbort(durationMs, context.signal);
  maybeThrowDemoFailure(payload, context.attempt);

  context.logger?.info(
    {
      jobId: context.jobId,
      attempt: context.attempt,
      width: payload.width,
      height: payload.height,
    },
    'handler.resize_image_simulated'
  );

  return {
    simulated: true,
    fileName: payload.fileName,
    width: payload.width,
    height: payload.height,
    outputFormat: 'webp',
  };
}
