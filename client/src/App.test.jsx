import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App.jsx';

describe('App', () => {
  it('renders the P0 workspace shell', () => {
    render(<App />);
    expect(screen.getByText('QueueLens')).toBeTruthy();
    expect(screen.getByText('Workspace Ready')).toBeTruthy();
  });
});
