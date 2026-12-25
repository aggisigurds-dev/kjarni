'use client';

/**
 * Android back — the edge-swipe gesture or the back button — closes whatever
 * is open on top (a sheet, the move dock, a menu) before it leaves the page,
 * the way Material 3 apps behave. Each open layer owns one history entry; back
 * closes the layers above the entry it lands on. A layer closed from the UI
 * takes its own entry back off, so the history never fills with stale steps.
 *
 * History is written in one place, once per tick (`flush`), never straight
 * from an effect. That keeps the order fixed when one layer closes and another
 * opens in the same tick (Parts → Inspector): the closing layer's entry is
 * handed to the opening one with replaceState instead of a history.back()
 * racing a pushState. While one of our own backs is still travelling, nothing
 * new is written, so an entry can never land underneath it.
 *
 * Every entry carries its sequence number (`wbSeq`), so "above the entry it
 * lands on" is a comparison, and an entry whose layer was closed from the UI
 * while it was not on top (a dead step) is walked over on the way back.
 *
 * Next.js copies its router state into entries pushed or replaced this way (see
 * its patched history methods), so landing on one is a same-page restore, not
 * a reload.
 */

import { useEffect, useRef } from 'react';

interface Layer {
  token: string;
  seq: number;
  close: () => void;
}

interface EntryState {
  wbBack?: string;
  wbSeq?: number;
}

/** Open layers that own a history entry, oldest first (ascending seq). */
const stack: Layer[] = [];
/** Opened this tick; their entry is written at the next flush. */
const opening: Layer[] = [];
/** Closed from the UI this tick; if one owns the top entry, flush reuses or removes it. */
const closedNow = new Set<string>();
let seq = 0;
/** Our own history.back() calls whose popstate has not arrived yet. */
let ownBacks = 0;
let ownBackAt = 0;
let flushTimer: number | undefined;
let listening = false;

const current = () => (window.history.state ?? null) as EntryState | null;

function goBack() {
  ownBacks += 1;
  ownBackAt = Date.now();
  window.history.back();
}

function schedule(delay = 0) {
  if (flushTimer !== undefined) return;
  flushTimer = window.setTimeout(flush, delay);
}

function flush() {
  flushTimer = undefined;
  if (ownBacks > 0) {
    // Wait for our back to land before writing; give up waiting after a second.
    if (Date.now() - ownBackAt < 1000) {
      schedule(16);
      return;
    }
    ownBacks = 0;
  }
  const top = current()?.wbBack;
  const reuse = top !== undefined && closedNow.has(top);
  closedNow.clear();
  const opens = opening.splice(0);
  opens.forEach((layer, i) => {
    seq += 1;
    layer.seq = seq;
    stack.push(layer);
    const mark: EntryState = { wbBack: layer.token, wbSeq: seq };
    if (i === 0 && reuse) window.history.replaceState({ ...window.history.state, ...mark }, '');
    else window.history.pushState(mark, '');
  });
  if (opens.length === 0 && reuse) goBack();
}

function onPop() {
  if (ownBacks > 0) ownBacks -= 1;
  const state = current();
  const at = state?.wbSeq ?? 0;
  const cut = stack.findIndex((layer) => layer.seq > at);
  const closing = cut === -1 ? [] : stack.splice(cut);
  for (const layer of closing.reverse()) layer.close();
  // A dead step — its layer was closed from the UI while another sat above it.
  if (state?.wbBack && !stack.some((layer) => layer.token === state.wbBack)) goBack();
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
    const layer: Layer = { token, seq: 0, close: () => closeRef.current() };
    opening.push(layer);
    schedule();
    return () => {
      const waiting = opening.indexOf(layer);
      if (waiting !== -1) {
        // Opened and shut before its entry was written (React strict mode).
        opening.splice(waiting, 1);
        return;
      }
      const at = stack.indexOf(layer);
      if (at === -1) return; // already closed by back
      stack.splice(at, 1);
      closedNow.add(token);
      schedule();
    };
  }, [active]);
}

/** Test hook: forget every layer (between tests). */
export function resetBackStack() {
  stack.length = 0;
  opening.length = 0;
  closedNow.clear();
  ownBacks = 0;
  if (flushTimer !== undefined) window.clearTimeout(flushTimer);
  flushTimer = undefined;
}
