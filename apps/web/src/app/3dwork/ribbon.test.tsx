import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Box } from 'lucide-react';
import { afterEach, expect, test, vi } from 'vitest';

import { Ribbon, type RibbonTabDef } from './ribbon';

afterEach(cleanup);

const tabs: RibbonTabDef[] = [
  { id: 'insert', label: 'Insert', groups: [{ cap: 'Pipes', tools: [{ icon: Box, label: 'Pipe ⌀28', onClick: vi.fn() }] }] },
  { id: 'object', label: 'Object', groups: [{ cap: 'Select', tools: [{ icon: Box, label: 'Select all', onClick: vi.fn() }] }] },
];

test('phone: tapping the open tab folds the tools away and back', () => {
  render(<Ribbon tabs={tabs} active="insert" onActive={vi.fn()} compact />);
  expect(screen.getByRole('button', { name: 'Pipe ⌀28' })).toBeTruthy();
  expect(screen.queryByText('Pipes')).toBeNull(); // no group captions on a phone
  fireEvent.click(screen.getByRole('button', { name: /insert/i }));
  expect(screen.queryByRole('button', { name: 'Pipe ⌀28' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /insert/i }));
  expect(screen.getByRole('button', { name: 'Pipe ⌀28' })).toBeTruthy();
});

test('phone: autoFold hides the tools while on and puts them back after', () => {
  const { rerender } = render(<Ribbon tabs={tabs} active="insert" onActive={vi.fn()} compact autoFold />);
  expect(screen.queryByRole('button', { name: 'Pipe ⌀28' })).toBeNull();
  rerender(<Ribbon tabs={tabs} active="insert" onActive={vi.fn()} compact autoFold={false} />);
  expect(screen.getByRole('button', { name: 'Pipe ⌀28' })).toBeTruthy();
});

test('desktop: captions shown and the open tab does not fold', () => {
  render(<Ribbon tabs={tabs} active="insert" onActive={vi.fn()} />);
  expect(screen.getByText('Pipes')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /insert/i }));
  expect(screen.getByRole('button', { name: 'Pipe ⌀28' })).toBeTruthy();
});
