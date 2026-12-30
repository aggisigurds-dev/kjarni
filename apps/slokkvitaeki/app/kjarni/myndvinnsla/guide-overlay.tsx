'use client';

import { type PointerEvent, useRef } from 'react';
import type { Guides } from './body-guides';
import type { Point } from './reshape';
import styles from './photo-editor.module.css';

/** Punktarnir ofan á myndinni. Hnit eru 0..1 af upprunamynd; `box` er staða
 *  striga innan sviðsins í skjápixlum, því myndin fyllir ekki alltaf sviðið. */
export function GuideOverlay({ guides, box, zoom = 1, onStart, onMove, onEnd }: {
  guides: Guides;
  box: { left: number; top: number; width: number; height: number };
  /** Stækkun sviðsins: punktar og línur halda skjástærð sinni þótt myndin stækki. */
  zoom?: number;
  onStart: () => void;
  onMove: (id: string, point: Point) => void;
  onEnd: () => void;
}) {
  const drag = useRef<{ pointer: number; id: string; dx: number; dy: number } | null>(null);

  function locate(event: PointerEvent<SVGElement>): Point {
    const bounds = event.currentTarget.ownerSVGElement?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height };
  }

  function start(event: PointerEvent<SVGGElement>, id: string, x: number, y: number) {
    if (event.button !== 0 || drag.current) return;
    event.preventDefault();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* bendillinn er þegar farinn */ }
    const at = locate(event);
    // Punkturinn hoppar ekki undir fingurinn: gripið heldur fjarlægð sinni frá miðju hans.
    drag.current = { pointer: event.pointerId, id, dx: x - at.x, dy: y - at.y };
    onStart();
  }

  function move(event: PointerEvent<SVGGElement>) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    const at = locate(event);
    onMove(active.id, { x: at.x + active.dx, y: at.y + active.dy });
  }

  function end(event: PointerEvent<SVGGElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    onEnd();
  }

  const { width, height } = box;
  return (
    <svg
      className={styles.guides}
      style={{ left: box.left, top: box.top, width, height }}
      viewBox={`0 0 ${width} ${height}`}
      role="group"
      aria-label="Punktar líkamsgreiningar"
    >
      {guides.shapes.map((shape, index) => shape.type === 'line'
        ? <line key={index} x1={shape.a.x * width} y1={shape.a.y * height} x2={shape.b.x * width} y2={shape.b.y * height} />
        : <circle key={index} cx={shape.center.x * width} cy={shape.center.y * height} r={shape.r * width} />)}
      {guides.handles.map((handle) => (
        <g
          key={handle.id}
          className={handle.kind === 'size' ? styles.sizeHandle : styles.moveHandle}
          data-handle=""
          transform={`translate(${handle.x * width} ${handle.y * height}) scale(${1 / zoom})`}
          onPointerDown={(event) => start(event, handle.id, handle.x, handle.y)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
        >
          <title>{handle.label}</title>
          <circle r={22} fill="transparent" stroke="none" />
          <circle r={handle.kind === 'size' ? 6 : 9} />
        </g>
      ))}
    </svg>
  );
}
