import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { resetBackStack, useBackClose } from './back-close';
import { swipeDirection } from './swipe';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
// jsdom runs history traversal as a task; give it a few turns.
const settle = async () => {
  for (let i = 0; i < 5; i++) await tick();
};

afterEach(async () => {
  cleanup();
  // Let the unmounted layers take their steps off before the next test reads the history.
  await settle();
  await settle();
  resetBackStack();
});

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

const token = () => (window.history.state as { wbBack?: string } | null)?.wbBack;

function Trio(props: { x: boolean; y: boolean; z: boolean; onX: () => void; onY: () => void; onZ: () => void }) {
  useBackClose(props.x, props.onX);
  useBackClose(props.y, props.onY);
  useBackClose(props.z, props.onZ);
  return null;
}

test('switching layers in one tick hands the entry over: no back racing a push', async () => {
  const a = vi.fn();
  const b = vi.fn();
  const none = vi.fn();
  const { rerender } = render(<Trio x y={false} z={false} onX={a} onY={b} onZ={none} />);
  await settle();
  const length = window.history.length;
  const aToken = token();
  // Inspector closes and Parts opens in the same commit.
  rerender(<Trio x={false} y z={false} onX={a} onY={b} onZ={none} />);
  await settle();
  expect(window.history.length).toBe(length); // replaced, not pushed
  expect(token()).not.toBe(aToken);
  window.history.back();
  await settle();
  expect(b).toHaveBeenCalledTimes(1); // back still closes the open sheet
  expect(a).not.toHaveBeenCalled();
});

test('a step left by a layer closed from below is walked over, not kept as a dead back', async () => {
  const fx = vi.fn();
  const fy = vi.fn();
  const fz = vi.fn();
  const start = token();
  const { rerender } = render(<Trio x y={false} z={false} onX={fx} onY={fy} onZ={fz} />);
  await settle();
  rerender(<Trio x y z={false} onX={fx} onY={fy} onZ={fz} />);
  await settle();
  // x closes from the UI while y sits above it: x's entry stays behind, dead.
  rerender(<Trio x={false} y z={false} onX={fx} onY={fy} onZ={fz} />);
  await settle();
  // y closes from the UI: its step comes off, and the dead one under it too.
  rerender(<Trio x={false} y={false} z={false} onX={fx} onY={fy} onZ={fz} />);
  await settle();
  await settle();
  expect(token()).toBe(start);
  expect(fx).not.toHaveBeenCalled();
  expect(fy).not.toHaveBeenCalled();
});

test('back over a dead step closes only what sat above it', async () => {
  const fx = vi.fn();
  const fy = vi.fn();
  const fz = vi.fn();
  const { rerender } = render(<Trio x y={false} z={false} onX={fx} onY={fy} onZ={fz} />);
  await settle();
  const xToken = token();
  rerender(<Trio x y z={false} onX={fx} onY={fy} onZ={fz} />);
  await settle();
  rerender(<Trio x y z onX={fx} onY={fy} onZ={fz} />);
  await settle();
  rerender(<Trio x y={false} z onX={fx} onY={fy} onZ={fz} />); // y's step goes dead under z
  await settle();
  window.history.back();
  await settle();
  await settle();
  expect(fz).toHaveBeenCalledTimes(1);
  expect(fx).not.toHaveBeenCalled(); // below the dead step: stays open
  expect(token()).toBe(xToken); // landed on x's own step, past the dead one
});

test('a swipe is vertical travel past the threshold; taps and sideways drags are not', () => {
  expect(swipeDirection(0, 60)).toBe('down');
  expect(swipeDirection(4, -50)).toBe('up');
  expect(swipeDirection(0, 10)).toBeNull();
  expect(swipeDirection(80, 40)).toBeNull();
});
