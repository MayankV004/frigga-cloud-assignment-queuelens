import { JOB_STATUS_LABELS } from './jobStatus.js';

export { JOB_STATUS_LABELS };

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

const relativeFormatter = new Intl.RelativeTimeFormat('en', {
  numeric: 'auto',
});

export const JOB_TYPE_LABELS = Object.freeze({
  SEND_EMAIL: 'SEND_EMAIL',
  GENERATE_REPORT: 'GENERATE_REPORT',
  RESIZE_IMAGE: 'RESIZE_IMAGE',
});

export const PRIORITY_LABELS = Object.freeze({
  1: '1 · Lowest',
  2: '2 · Low',
  3: '3 · Normal',
  4: '4 · High',
  5: '5 · Critical',
});

export function formatDateTime(value) {
  if (!value) {
    return '—';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return dateTimeFormatter.format(date);
}

export function formatRelativeTime(value, nowMs = Date.now()) {
  if (!value) {
    return '—';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  const diffSec = Math.round((date.getTime() - nowMs) / 1000);
  const absSec = Math.abs(diffSec);

  if (absSec < 10) {
    return diffSec <= 0 ? 'just now' : 'in a few seconds';
  }
  if (absSec < 60) {
    return relativeFormatter.format(diffSec, 'second');
  }
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) {
    return relativeFormatter.format(diffMin, 'minute');
  }
  const diffHour = Math.round(diffMin / 60);
  if (Math.abs(diffHour) < 24) {
    return relativeFormatter.format(diffHour, 'hour');
  }
  const diffDay = Math.round(diffHour / 24);
  if (Math.abs(diffDay) < 30) {
    return relativeFormatter.format(diffDay, 'day');
  }
  return formatDateTime(date);
}

export function formatPriority(priority) {
  return PRIORITY_LABELS[priority] || `${priority}`;
}

export function formatSuccessRate(successRate) {
  if (successRate === null || successRate === undefined) {
    return '—';
  }
  return `${successRate}%`;
}

/**
 * Convert an HTML datetime-local string to an ISO-8601 UTC string.
 * Returns null if blank, or throws Error if invalid.
 * @param {string} localValue
 */
export function localDateTimeToUtcIso(localValue) {
  const trimmed = String(localValue || '').trim();
  if (!trimmed) {
    return null;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Please enter a valid date and time.');
  }
  return parsed.toISOString();
}
