import { generateReportHandler } from './handlers/generateReportHandler.js';
import { resizeImageHandler } from './handlers/resizeImageHandler.js';
import { sendEmailHandler } from './handlers/sendEmailHandler.js';

const HANDLER_REGISTRY = Object.freeze({
  SEND_EMAIL: sendEmailHandler,
  GENERATE_REPORT: generateReportHandler,
  RESIZE_IMAGE: resizeImageHandler,
});

/**
 * Look up an allowlisted job handler by exact job type.
 * @param {string} type
 */
export function getHandler(type) {
  if (!Object.hasOwn(HANDLER_REGISTRY, type)) {
    throw new Error(`Unsupported job handler type: ${type}`);
  }
  return HANDLER_REGISTRY[type];
}

export { HANDLER_REGISTRY };
