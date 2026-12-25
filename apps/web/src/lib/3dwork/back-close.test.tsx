import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { resetBackStack, useBackClose } from './back-close';
import { swipeDirection } from './swipe';

afterEach(() => {
  cleanup();
  resetBackStack();
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
// jsdom runs history traversal as a task; give it a few turns.
const settle = async () => {
  for (let i = 0; i < 5; i++) await tick();
};

function Layer({ open, onClose }: { open: boolean; onClose: () => void }) {
  useBackClose(open, onClose);
  return null;
}

test('back closes the open layer instead of leaving the page', async () => {
  const onClose = vi.fn();
  const before = window.history.length;
  render(<Layer open onClose={onClose} />);
  await settle();
  expect(window.history.length).toBe(before + 1);
  window.history.back();
  await settle();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('back closes only the topmost of two layers', async () => {
  const dock = vi.fn();
  const sheet = vi.fn();
  render(
    <>
      <Layer open onClose={dock} />
    </>
  );
  await settle();
  render(<Layer open onClose={sheet} />);
  await settle();
  window.history.back();
  await settle();
  expect(sheet).toHaveBeenCalledTimes(1);
  expect(dock).not.toHaveBeenCalled();
});

test('closing from the UI takes its history step back off, without calling close', async () => {
  const onClose = vi.fn();
  const stateBefore = (window.history.state as { wbBack?: string } | null)?.wbBack;
  const { rerender } = render(<Layer open onClose={onClose} />);
  await settle();
  expect((window.history.state as { wbBack?: string } | null)?.wbBack).not.toBe(stateBefore);
  rerender(<Layer open={false} onClose={onClose} />);
  await settle();
  expect(onClose).not.toHaveBeenCalled();
  // back where it started: the layer's own step is gone
  expect((window.history.state as { wbBack?: string } | null)?.wbBack).toBe(stateBefore);
});

test('a swipe is vertical travel past the threshold; taps and sideways drags are not', () => {
  expect(swipeDirection(0, 60)).toBe('down');
  expect(swipeDirection(4, -50)).toBe('up');
  expect(swipeDirection(0, 10)).toBeNull();
  expect(swipeDirection(80, 40)).toBeNull();
});
