'use client';

/**
 * Android back — the edge-swipe gesture or the back button — closes whatever
 * is open on top (a sheet, the move dock, a menu) before it leaves the page,
 * the way Material 3 apps behave. Each open layer adds one history entry; back
 * closes the layers above the entry it lands on. A layer closed from the UI
 * takes its own entry back off, so the history never fills with stale steps.
 *
 * Next.js copies its router state into entries pushed this way (see its patched
 * history.pushState), so landing on one is a same-page restore, not a reload.
 */

import { useEffect, useRef } from 'react';

interface Layer {
  token: string;
  close: () => void;
}

const stack: Layer[] = [];
let ignorePops = 0;
let listening = false;

function onPop(event: PopStateEvent) {
  if (ignorePops > 0) {
    ignorePops -= 1;
    return;
  }
  const landed = (event.state as { wbBack?: string } | null)?.wbBack;
  const keep = landed ? stack.findIndex((layer) => layer.token === landed) : -1;
  const closing = stack.splice(keep + 1);
  for (const layer of closing.reverse()) layer.close();
}

/** While `active`, Android back calls `close` (topmost open layer first). */
export function useBackClose(active: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    if (!listening) {
      window.addEventListener('popstate', onPop);
      listening = true;
    }
    const token = `wb${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const layer: Layer = { token, close: () => closeRef.current() };
    let pushed = false;
    // Deferred, so a mount that is undone at once (React strict mode, a layer
    // opened and shut in the same tick) never touches the history.
    const timer = window.setTimeout(() => {
      stack.push(layer);
      window.history.pushState({ wbBack: token }, '');
      pushed = true;
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (!pushed) return;
      const at = stack.indexOf(layer);
      if (at === -1) return; // already closed by back
      stack.splice(at, 1);
      if ((window.history.state as { wbBack?: string } | null)?.wbBack === token) {
        ignorePops += 1;
        window.history.back();
      }
    };
  }, [active]);
}

/** Test hook: forget every layer (between tests). */
export function resetBackStack() {
  stack.length = 0;
  ignorePops = 0;
}
