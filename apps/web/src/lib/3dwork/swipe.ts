'use client';

/**
 * A vertical swipe on a bottom sheet's handle, Material 3 style: pull down to
 * fold or close it, push up to open it again. Pointer events, so it works for
 * a finger and a mouse alike; taps (no travel) are left to the buttons.
 */

import { useRef, type PointerEvent } from 'react';

export type SwipeDir = 'up' | 'down';

/** Whether a drag from (0,0) by (dx,dy) counts as a vertical swipe, and which way. */
export function swipeDirection(dx: number, dy: number, threshold = 36): SwipeDir | null {
  if (Math.abs(dy) < threshold || Math.abs(dy) < Math.abs(dx) * 1.5) return null;
  return dy > 0 ? 'down' : 'up';
}

export function useSwipe(onSwipe: (dir: SwipeDir) => void) {
  const start = useRef<{ x: number; y: number; id: number; captured: boolean } | null>(null);
  return {
    onPointerDown: (event: PointerEvent) => {
      start.current = { x: event.clientX, y: event.clientY, id: event.pointerId, captured: false };
    },
    // A finger is captured by the browser already; a mouse is not. Capture once
    // the pointer has clearly travelled, so a plain tap still reaches its button.
    onPointerMove: (event: PointerEvent) => {
      const from = start.current;
      if (!from || from.captured || from.id !== event.pointerId) return;
      if (Math.abs(event.clientY - from.y) > 8) {
        (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
        from.captured = true;
      }
    },
    onPointerUp: (event: PointerEvent) => {
      const from = start.current;
      start.current = null;
      if (!from || from.id !== event.pointerId) return;
      const dir = swipeDirection(event.clientX - from.x, event.clientY - from.y);
      if (dir) onSwipe(dir);
    },
    onPointerCancel: () => {
      start.current = null;
    },
  };
}
