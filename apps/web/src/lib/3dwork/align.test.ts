import { describe, expect, test } from 'vitest';

import { alignDelta, fitNote, longestAxis, tubeOf } from './align';

// Two 300 mm pipes along X, like Insert → Pipe ⌀28 and Pipe ⌀20 lay them out.
const big = { min: [-150, -14, -14], max: [150, 14, 14] }; // ⌀28, centred on the origin
const small = { min: [-100, 30, 5], max: [200, 50, 25] }; // ⌀20, off to the side and along

describe('alignDelta', () => {
  test('the target pipe is longest along X', () => {
    expect(longestAxis(big)).toBe(0);
  });

  test('coaxial moves only across the axis, never along it', () => {
    expect(alignDelta(small, big, 'coaxial')).toEqual({ x: 0, y: -40, z: -15 });
  });

  test('inside also centres it along the axis — a pipe in a pipe', () => {
    expect(alignDelta(small, big, 'inside')).toEqual({ x: -50, y: -40, z: -15 });
  });

  test('end butts it against the nearer end of the target', () => {
    // small's middle (x 50) is past big's middle (x 0): it goes on big's +X end.
    expect(alignDelta(small, big, 'end')).toEqual({ x: 250, y: -40, z: -15 });
    const behind = { min: [-400, 30, 5], max: [-100, 50, 25] };
    expect(alignDelta(behind, big, 'end')).toEqual({ x: -50, y: -40, z: -15 });
  });

  test('a target standing up uses its height as the centre-line', () => {
    const upright = { min: [-10, 0, -10], max: [10, 300, 10] };
    const box = { min: [40, 50, 40], max: [60, 70, 60] };
    expect(alignDelta(box, upright, 'coaxial')).toEqual({ x: -50, y: 0, z: -50 });
  });
});

describe('fitNote', () => {
  test('⌀20 in a ⌀28 × 1.5 pipe (⌀25 bore)', () => {
    expect(fitNote({ outer: 20, bore: 16 }, { outer: 28, bore: 25 })).toEqual({
      text: '⌀20 fits the ⌀25 bore · 2.5 mm gap each side',
      fits: true,
    });
  });

  test('the order of the two does not matter', () => {
    expect(fitNote({ outer: 28, bore: 25 }, { outer: 20, bore: 16 })?.text).toBe(
      '⌀20 fits the ⌀25 bore · 2.5 mm gap each side'
    );
  });

  test('says so when it does not fit', () => {
    expect(fitNote({ outer: 26, bore: 22 }, { outer: 28, bore: 25 })).toEqual({ text: '⌀26 does not fit the ⌀25 bore', fits: false });
  });

  test('nothing to say when the bigger one is a solid rod', () => {
    expect(fitNote({ outer: 10, bore: 0 }, { outer: 28, bore: 0 })).toBeNull();
  });
});

describe('tubeOf', () => {
  test('uses the sized section, not the spec it was made from', () => {
    expect(tubeOf({ kind: 'pipe', diameter: 20, wall: 2 })).toEqual({ outer: 20, bore: 16 });
    // Unsized, the ⌀20 fits the ⌀28 pipe's ⌀25 bore; Size made it 1.5× — a ⌀30 now, so
    // the line must stop saying it fits (the ⌀28 is now the thinner one, and not the ⌀24 bore).
    const big = tubeOf({ kind: 'pipe', diameter: 20, wall: 2 }, { y: 1.5, z: 1.5 })!;
    expect(big).toEqual({ outer: 30, bore: 24 });
    expect(fitNote(big, { outer: 28, bore: 25 })).toEqual({ text: '⌀28 does not fit the ⌀24 bore', fits: false });
    expect(tubeOf({ kind: 'rod', diameter: 10 }, { y: 2, z: 2 })).toEqual({ outer: 20, bore: 0 });
  });
  test('an oval section or a part that is not stock has no tube', () => {
    expect(tubeOf({ kind: 'pipe', diameter: 20, wall: 2 }, { y: 1, z: 1.2 })).toBeNull();
    expect(tubeOf({ kind: 'bolt', diameter: 8 })).toBeNull();
    expect(tubeOf(undefined)).toBeNull();
  });
});
