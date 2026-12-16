import { Button } from './Button.jsx';
import { InlineAlert } from './InlineAlert.jsx';

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}) {
  return (
    <InlineAlert tone="error" title={title}>
      <p>{message}</p>
      {onRetry && (
        <div className="mt-3">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}
    </InlineAlert>
  );
}
