'use client';

import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { HOME, MAX_ZOOM, MIN_ZOOM, type View, clampView, zoomAt } from './zoom';

type Options = {
  /** Sviðið er aðeins til þegar mynd er opin. */
  active: boolean;
  /** Má draga myndina til með einum fingri eða vinstri músarhnappi (ekki þegar málað er). */
  dragPans: () => boolean;
  /** Tveggja fingra hreyfing hófst: hætta við strok sem fyrri fingurinn byrjaði á. */
  onGesture: () => void;
};

/** Músarhjól, klíp og drag á sviðinu. Hreyfingin fer beint á `target` án endurteikningar;
 *  aðeins stækkunin sjálf er React-staða (fyrir prósentuna og stærð punktanna). */
export function useZoom(stage: RefObject<HTMLElement | null>, target: RefObject<HTMLElement | null>, options: Options) {
  const view = useRef<View>(HOME);
  const [zoom, setZoom] = useState(1);
  const latest = useRef(options);
  latest.current = options;

  const apply = useCallback((next: View) => {
    const area = stage.current;
    const clamped = area ? clampView(next, area.clientWidth, area.clientHeight) : next;
    view.current = clamped;
    if (target.current) target.current.style.transform = `translate(${clamped.x}px, ${clamped.y}px) scale(${clamped.z})`;
    setZoom(clamped.z);
  }, [stage, target]);

  const zoomBy = useCallback((factor: number) => {
    const area = stage.current;
    if (area) apply(zoomAt(view.current, factor, 0, 0, area.clientWidth, area.clientHeight));
  }, [apply, stage]);

  const reset = useCallback(() => apply(HOME), [apply]);

  useEffect(() => {
    const area = stage.current;
    if (!options.active || !area) return;
    const touches = new Map<number, { x: number; y: number }>();
    const swallowed = new Set<number>();
    let pinch: { distance: number; x: number; y: number; from: View } | null = null;
    let pan: { id: number; x: number; y: number; from: View } | null = null;
    let space = false;

    const fromCenter = (x: number, y: number) => {
      const bounds = area.getBoundingClientRect();
      return { x: x - bounds.left - bounds.width / 2, y: y - bounds.top - bounds.height / 2 };
    };
    const pair = () => {
      const [a, b] = [...touches.values()];
      const middle = fromCenter((a.x + b.x) / 2, (a.y + b.y) / 2);
      return { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), ...middle };
    };

    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      // Klíp á snertifleti kemur sem ctrl + hjól með litlum skrefum.
      const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      const factor = Math.exp(-step * (event.ctrlKey ? 0.01 : 0.0015));
      const at = fromCenter(event.clientX, event.clientY);
      apply(zoomAt(view.current, factor, at.x, at.y, area.clientWidth, area.clientHeight));
    };

    const down = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size === 2) {
          latest.current.onGesture();
          pan = null;
          pinch = { ...pair(), from: view.current };
          for (const id of touches.keys()) swallowed.add(id);
          event.stopPropagation();
          return;
        }
        if (touches.size > 2) {
          swallowed.add(event.pointerId);
          event.stopPropagation();
          return;
        }
      }
      const onHandle = event.target instanceof Element && !!event.target.closest('[data-handle], button');
      const middle = event.pointerType === 'mouse' && event.button === 1;
      const drag = event.button === 0 && !onHandle && view.current.z > 1 && (space || latest.current.dragPans());
      if (!middle && !drag) return;
      event.preventDefault();
      event.stopPropagation();
      pan = { id: event.pointerId, x: event.clientX, y: event.clientY, from: view.current };
      try { area.setPointerCapture(event.pointerId); } catch { /* bendillinn er þegar farinn */ }
      area.dataset.panning = '';
    };

    const move = (event: PointerEvent) => {
      if (touches.has(event.pointerId)) touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pinch && touches.size >= 2) {
        const now = pair();
        const z = pinch.from.z * now.distance / pinch.distance;
        const ratio = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) / pinch.from.z;
        apply({ z, x: now.x - (pinch.x - pinch.from.x) * ratio, y: now.y - (pinch.y - pinch.from.y) * ratio });
        event.stopPropagation();
        return;
      }
      if (pan?.id === event.pointerId) {
        apply({ z: pan.from.z, x: pan.from.x + event.clientX - pan.x, y: pan.from.y + event.clientY - pan.y });
        event.stopPropagation();
        return;
      }
      if (swallowed.has(event.pointerId)) event.stopPropagation();
    };

    const up = (event: PointerEvent) => {
      touches.delete(event.pointerId);
      if (touches.size < 2) pinch = null;
      if (pan?.id === event.pointerId) {
        pan = null;
        delete area.dataset.panning;
        event.stopPropagation();
      }
      // Fingur sem tók þátt í klípi málar ekki þótt hinn lyftist á undan.
      if (swallowed.delete(event.pointerId)) event.stopPropagation();
    };

    const key = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      const typing = event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(event.target.tagName);
      space = event.type === 'keydown' && !typing;
    };

    area.addEventListener('wheel', wheel, { passive: false });
    area.addEventListener('pointerdown', down, true);
    area.addEventListener('pointermove', move, true);
    area.addEventListener('pointerup', up, true);
    area.addEventListener('pointercancel', up, true);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    const resized = new ResizeObserver(() => apply(view.current));
    resized.observe(area);
    return () => {
      area.removeEventListener('wheel', wheel);
      area.removeEventListener('pointerdown', down, true);
      area.removeEventListener('pointermove', move, true);
      area.removeEventListener('pointerup', up, true);
      area.removeEventListener('pointercancel', up, true);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      resized.disconnect();
    };
  }, [apply, options.active, stage]);

  return { zoom, zoomBy, reset };
}
