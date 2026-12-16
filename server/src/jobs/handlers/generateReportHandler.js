import { generateReportPayloadSchema } from '../../schemas/handlerSchemas.js';
import { maybeThrowDemoFailure, waitWithAbort } from './handlerUtils.js';

/**
 * Deterministic simulated report generation handler.
 * @param {unknown} rawPayload
 * @param {{ jobId: string, attempt: number, generation: number, signal?: AbortSignal, logger?: any }} context
 */
export async function generateReportHandler(rawPayload, context) {
  const payload = generateReportPayloadSchema.parse(rawPayload);
  const durationMs = payload.durationMs ?? 350;

  await waitWithAbort(durationMs, context.signal);
  maybeThrowDemoFailure(payload, context.attempt);

  const reportId = `rpt_${String(context.jobId).slice(-8)}_g${context.generation}`;
  context.logger?.info(
    { jobId: context.jobId, attempt: context.attempt, reportId },
    'handler.generate_report_simulated'
  );

  return {
    simulated: true,
    reportId,
    rowsGenerated: 142,
    format: 'json',
  };
}
