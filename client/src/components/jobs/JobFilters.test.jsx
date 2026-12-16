import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { JobFilters } from './JobFilters.jsx';

describe('JobFilters', () => {
  it('updates segmented status, select filter values, and clears active filters', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onClear = vi.fn();

    render(
      <JobFilters
        filters={{ status: 'dead', sort: 'createdAt_desc' }}
        onChange={onChange}
        onClear={onClear}
      />
    );

    const statusGroup = screen.getByRole('group', { name: 'Status' });
    expect(
      within(statusGroup)
        .getByRole('button', { name: 'Dead' })
        .getAttribute('aria-pressed')
    ).toBe('true');

    await user.click(
      within(statusGroup).getByRole('button', { name: 'Queued' })
    );
    expect(onChange).toHaveBeenCalledWith({ status: 'queued' });

    await user.selectOptions(screen.getByLabelText('Type'), 'GENERATE_REPORT');
    expect(onChange).toHaveBeenCalledWith({ type: 'GENERATE_REPORT' });

    await user.selectOptions(screen.getByLabelText('Sort'), 'priority_desc');
    expect(onChange).toHaveBeenCalledWith({ sort: 'priority_desc' });

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
