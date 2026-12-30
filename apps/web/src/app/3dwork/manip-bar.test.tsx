import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { ManipBar } from './manip-bar';

afterEach(cleanup);

function renderBar(overrides: Partial<Parameters<typeof ManipBar>[0]> = {}) {
  const props = {
    name: 'Pipe ⌀20 × 2 wall — 300 mm',
    mode: 'move' as const,
    onMode: vi.fn(),
    rotateAxis: 'y' as const,
    onRotateAxis: vi.fn(),
    moveStep: 1,
    rotateStep: 15,
    onMoveStep: vi.fn(),
    onRotateStep: vi.fn(),
    onNudge: vi.fn(),
    size: { x: 300, y: 20, z: 20 },
    onResize: vi.fn(),
    tube: { isPipe: true, outer: 20, wall: 2 },
    onTube: vi.fn(),
    onDone: vi.fn(),
    snapHint: null,
    alignTargets: [{ id: 'p28', name: 'Pipe ⌀28 × 1.5 wall — 300 mm' }],
    alignTargetId: 'p28',
    onAlignTarget: vi.fn(),
    onAlign: vi.fn(),
    fitNote: { text: '⌀20 fits the ⌀25 bore · 2.5 mm gap each side', fits: true },
    ...overrides,
  };
  render(<ManipBar {...props} />);
  return props;
}

test('phone: Align to puts the pipe inside the other one in one tap', () => {
  const props = renderBar({ touch: true });
  fireEvent.click(screen.getByRole('button', { name: 'Inside' }));
  expect(props.onAlign).toHaveBeenCalledWith('inside');
  expect(screen.getByText('⌀20 fits the ⌀25 bore · 2.5 mm gap each side')).toBeTruthy();
});

test('phone: size and pipe numbers are folded away until asked for', () => {
  renderBar({ touch: true });
  expect(screen.queryByText('keep proportions')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /size and pipe/i }));
  expect(screen.getByText('keep proportions')).toBeTruthy();
});

test('phone: nudge buttons are finger-sized and still nudge', () => {
  const props = renderBar({ touch: true });
  const plusX = screen.getByRole('button', { name: 'X plus 1 mm' });
  expect(plusX.className).toContain('h-12');
  fireEvent.click(plusX);
  expect(props.onNudge).toHaveBeenCalledWith('x', 1);
});

test('desktop keeps the compact strip, with Align to as well', () => {
  const props = renderBar();
  expect(screen.getByText('keep proportions')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'End to end' }));
  expect(props.onAlign).toHaveBeenCalledWith('end');
});

test('no Align to when there is nothing else on the table, or while rotating', () => {
  renderBar({ touch: true, alignTargets: [] });
  expect(screen.queryByText('Align to')).toBeNull();
  cleanup();
  renderBar({ touch: true, mode: 'rotate' });
  expect(screen.queryByText('Align to')).toBeNull();
});

test('phone: the dock folds down to its header and back', () => {
  renderBar({ touch: true });
  fireEvent.click(screen.getByRole('button', { name: 'Hide move controls' }));
  expect(screen.queryByRole('button', { name: 'Inside' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Show move controls' }));
  expect(screen.getByRole('button', { name: 'Inside' })).toBeTruthy();
});

test('phone: a pipe that does not fit is shown as a warning, and Inside is the one bronze key', () => {
  renderBar({ touch: true, fitNote: { text: '⌀26 does not fit the ⌀25 bore', fits: false } });
  const note = screen.getByRole('status');
  expect(note.textContent).toContain('⌀26 does not fit the ⌀25 bore');
  expect(note.className).toContain('text-[#a3341f]');
  expect(screen.getByRole('button', { name: 'Inside' }).className).toContain('wb-bronze-btn');
  expect(screen.getByRole('button', { name: 'Coaxial' }).className).not.toContain('wb-bronze-btn');
});

test('phone: typed numbers are 16 px so a phone does not zoom in on them', () => {
  renderBar({ touch: true });
  fireEvent.click(screen.getByRole('button', { name: /size and pipe/i }));
  expect(screen.getByTitle('X size (mm)').className).toContain('text-base');
});

test('phone: each section folds on its own and keeps a one-line summary', () => {
  renderBar({ touch: true });
  // Align to folds to its target (and whether it fits)
  fireEvent.click(screen.getByRole('button', { name: /^align to/i }));
  expect(screen.queryByRole('button', { name: 'Inside' })).toBeNull();
  expect(screen.getByText('Pipe ⌀28 × 1.5 wall — 300 mm · fits')).toBeTruthy();
  // Nudge folds to its step; the axis keys go away
  fireEvent.click(screen.getByRole('button', { name: /^nudge/i }));
  expect(screen.queryByRole('button', { name: 'X plus 1 mm' })).toBeNull();
  expect(screen.getByText('1mm')).toBeTruthy();
  // and they open again
  fireEvent.click(screen.getByRole('button', { name: /^align to/i }));
  expect(screen.getByRole('button', { name: 'Inside' })).toBeTruthy();
});

test('phone: the bench holds the folds, so they survive the dock closing', () => {
  const onFolds = vi.fn();
  renderBar({ touch: true, folds: { align: true, nudge: false, size: true }, onFolds });
  expect(screen.queryByRole('button', { name: 'Inside' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^nudge/i }));
  expect(onFolds).toHaveBeenCalledWith({ align: true, nudge: true, size: true });
});
