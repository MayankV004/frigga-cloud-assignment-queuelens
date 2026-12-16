function redactObject(value, redactedKeys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return value;
  }
  const hiddenSet = new Set(redactedKeys);
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    out[key] = hiddenSet.has(key) ? '[REDACTED]' : val;
  }
  return out;
}

export function PayloadViewer({
  payload,
  redactedKeys = ['lockToken', 'requestFingerprint'],
}) {
  const safePayload = redactObject(payload, redactedKeys);

  return (
    <pre className="max-h-80 overflow-auto rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 font-mono text-xs leading-relaxed text-[var(--text)] whitespace-pre-wrap break-all">
      {JSON.stringify(safePayload, null, 2)}
    </pre>
  );
}
