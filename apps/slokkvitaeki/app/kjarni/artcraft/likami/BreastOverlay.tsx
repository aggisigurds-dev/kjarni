"use client";

/** Tveir brjósthringir ofan á mynd: draga til að færa, horn til að stækka.
 *  Hnitin eru 0..1 af myndinni svo overlayið situr ofan á CSS-stærð strigans. */

import { useRef, type PointerEvent as RPointerEvent } from "react";
import { hitBreast, setBreastCup, type BodyFrame, type BreastHit } from "./bodyWarp";

type Props = {
  frame: BodyFrame;
  onChange: (frame: BodyFrame) => void;
  /** Fela meðan „sjá fyrir“ er haldið inni. */
  hidden?: boolean;
};

export default function BreastOverlay({ frame, onChange, hidden }: Props) {
  const drag = useRef<{ hit: BreastHit; grabX: number; grabY: number; start: BodyFrame; id: number } | null>(null);

  function localNorm(el: HTMLElement, clientX: number, clientY: number) {
    const b = el.getBoundingClientRect();
    const w = Math.max(1, b.width);
    const h = Math.max(1, b.height);
    return { x: (clientX - b.left) / w, y: (clientY - b.top) / h, w };
  }

  function down(e: RPointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const { x, y, w } = localNorm(e.currentTarget, e.clientX, e.clientY);
    const hit = hitBreast(frame.breasts, x, y, 22 / w);
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { hit, grabX: x, grabY: y, start: frame, id: e.pointerId };
  }

  function move(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    e.stopPropagation();
    const { x, y } = localNorm(e.currentTarget, e.clientX, e.clientY);
    const cup = d.start.breasts[d.hit.side];
    if (d.hit.mode === "move") {
      onChange(setBreastCup(d.start, d.hit.side, { ...cup, x: cup.x + (x - d.grabX), y: cup.y + (y - d.grabY) }));
    } else {
      onChange(setBreastCup(d.start, d.hit.side, { ...cup, r: Math.hypot(x - cup.x, y - cup.y) }));
    }
  }

  function up(e: RPointerEvent<HTMLDivElement>) {
    if (drag.current?.id === e.pointerId) drag.current = null;
  }

  const { left, right } = frame.breasts;

  return (
    <div
      className="breast-overlay"
      hidden={hidden}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      aria-hidden="true"
    >
      {([left, right] as const).map((c, i) => (
        <div
          key={i === 0 ? "left" : "right"}
          className="breast-cup"
          style={{
            left: `${c.x * 100}%`,
            top: `${c.y * 100}%`,
            width: `${c.r * 200}%`,
            transform: "translate(-50%, -50%)",
          }}
        >
          <span className="breast-handle" />
        </div>
      ))}
    </div>
  );
}
