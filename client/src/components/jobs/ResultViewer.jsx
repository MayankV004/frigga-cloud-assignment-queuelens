import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useToast } from '../../hooks/useToast.js';
import { Button } from '../ui/Button.jsx';
import { InlineAlert } from '../ui/InlineAlert.jsx';

export function ResultViewer({ result, error }) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const formattedResult = result ? JSON.stringify(result, null, 2) : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedResult);
      setCopied(true);
      showToast({ type: 'info', message: 'Result JSON copied.' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast({ type: 'error', message: 'Could not copy result JSON.' });
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <InlineAlert tone="error" title="Last error">
          <p className="font-mono text-xs break-words">{error}</p>
        </InlineAlert>
      )}

      {result ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Simulated result
            </h3>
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
            {formattedResult}
          </pre>
        </div>
      ) : (
        !error && (
          <p className="text-sm text-[var(--text-muted)]">
            No result or error recorded yet.
          </p>
        )
      )}
    </div>
  );
}
