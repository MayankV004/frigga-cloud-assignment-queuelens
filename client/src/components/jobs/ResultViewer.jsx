import { InlineAlert } from '../ui/InlineAlert.jsx';

export function ResultViewer({ result, error }) {
  return (
    <div className="space-y-4">
      {error && (
        <InlineAlert tone="error" title="Last error">
          <p className="font-mono text-xs break-words">{error}</p>
        </InlineAlert>
      )}

      {result ? (
        <div>
          <h3 className="mb-2 text-sm font-medium text-[var(--text)]">
            Simulated result
          </h3>
          <pre className="max-h-80 overflow-auto rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-4 font-mono text-xs leading-relaxed text-[var(--text)] whitespace-pre-wrap break-all">
            {JSON.stringify(result, null, 2)}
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
