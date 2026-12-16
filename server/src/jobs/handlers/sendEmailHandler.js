import { sendEmailPayloadSchema } from '../../schemas/handlerSchemas.js';
import { maybeThrowDemoFailure, waitWithAbort } from './handlerUtils.js';

/**
 * Deterministic simulated email handler (does not send real email).
 * @param {unknown} rawPayload
 * @param {{ jobId: string, attempt: number, generation: number, signal?: AbortSignal, logger?: any }} context
 */
export async function sendEmailHandler(rawPayload, context) {
  const payload = sendEmailPayloadSchema.parse(rawPayload);
  const durationMs = payload.durationMs ?? 250;

  await waitWithAbort(durationMs, context.signal);
  maybeThrowDemoFailure(payload, context.attempt);

  const recipientDomain = payload.to.split('@')[1] || 'unknown';
  context.logger?.info(
    {
      jobId: context.jobId,
      attempt: context.attempt,
      recipientDomain,
      subjectLength: payload.subject.length,
    },
    'handler.send_email_simulated'
  );

  return {
    simulated: true,
    deliveryStatus: 'simulated_sent',
    recipientDomain,
    subjectLength: payload.subject.length,
  };
}
