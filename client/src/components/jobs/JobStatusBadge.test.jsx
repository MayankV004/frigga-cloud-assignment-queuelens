import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { JobStatusBadge } from './JobStatusBadge.jsx';

describe('JobStatusBadge', () => {
  it('renders visible status text for all four statuses', () => {
    render(
      <div>
        <JobStatusBadge status="queued" />
        <JobStatusBadge status="active" />
        <JobStatusBadge status="completed" />
        <JobStatusBadge status="dead" />
      </div>
    );

    expect(screen.getByText('Queued')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('Dead')).toBeTruthy();
  });
});
