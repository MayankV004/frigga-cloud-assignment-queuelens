import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EventTimeline } from './EventTimeline.jsx';

describe('EventTimeline', () => {
  it('announces empty state and renders chronological events', () => {
    const { rerender } = render(<EventTimeline events={[]} />);
    expect(screen.getByRole('status').textContent).toContain(
      'No execution events recorded yet.'
    );

    rerender(
      <EventTimeline
        events={[
          {
            id: 'e1',
            eventType: 'JOB_CREATED',
            message: 'Job queued',
            attempt: 0,
            generation: 0,
            createdAt: '2026-12-16T00:00:00.000Z',
          },
          {
            id: 'e2',
            eventType: 'JOB_COMPLETED',
            message: 'Job finished',
            attempt: 1,
            generation: 0,
            createdAt: '2026-12-16T00:00:05.000Z',
          },
        ]}
      />
    );

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('JOB_CREATED');
    expect(items[1].textContent).toContain('JOB_COMPLETED');
  });
});
