import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useToast } from '../../hooks/useToast.js';
import { Button } from '../ui/Button.jsx';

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
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const safePayload = redactObject(payload, redactedKeys);
  const formatted = JSON.stringify(safePayload, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      showToast({ type: 'info', message: 'Payload JSON copied.' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast({ type: 'error', message: 'Could not copy payload JSON.' });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-muted)]">
          Job payload (redacted sensitive keys)
        </span>
        <Button variant="ghost" size="sm" onClick={handleCopy}>
          {copied ? (
            <Check
              aria-hidden="true"
              className="h-3.5 w-3.5 text-[var(--status-completed-fg)]"
            />
          ) : (
            <Copy aria-hidden="true" className="h-3.5 w-3.5" />
          )}
          <span>{copied ? 'Copied' : 'Copy JSON'}</span>
        </Button>
      </div>
      <pre className="max-h-80 overflow-auto rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-4 font-mono text-xs leading-relaxed text-[var(--text)] whitespace-pre-wrap break-all">
        {formatted}
      </pre>
    </div>
  );
}
