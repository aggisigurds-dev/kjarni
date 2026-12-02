"use client";

/** Tveir brjósthringir ofan á mynd: draga til að færa, horn til að stækka.
 *  Hnitin eru 0..1 af upprunalegu myndinni. Ef fótleggir lengja forsýnina
 *  þekur overlayið aðeins efri hlutann svo hringirnir haldist á bringunni. */

import { useRef, type PointerEvent as RPointerEvent } from "react";
import { overlayYCover, scaleBreastRadius, setBreastCup, type BodyFrame, type BreastHit, type BreastSide } from "./bodyWarp";

type Props = {
  frame: BodyFrame;
  onChange: (frame: BodyFrame) => void;
  /** Fela meðan „sjá fyrir“ er haldið inni. */
  hidden?: boolean;
  /** Upprunaleg hæð (fyrir fótleggjateygju). */
  sourceHeight?: number;
  /** Hæð birtu myndarinnar (eftir teygju). */
  displayHeight?: number;
};

export default function BreastOverlay({ frame, onChange, hidden, sourceHeight, displayHeight }: Props) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    hit: BreastHit;
    grabX: number;
    grabY: number;
    grabDist: number;
    start: BodyFrame;
    id: number;
  } | null>(null);
  const cover = overlayYCover(sourceHeight ?? 0, displayHeight ?? 0);

  function localNorm(clientX: number, clientY: number) {
    const b = overlayRef.current?.getBoundingClientRect();
    const w = Math.max(1, b?.width ?? 1);
    const h = Math.max(1, b?.height ?? 1);
    return { x: (clientX - (b?.left ?? 0)) / w, y: (clientY - (b?.top ?? 0)) / h, w };
  }

  function down(side: BreastSide, mode: BreastHit["mode"]) {
    return (e: RPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      overlayRef.current?.setPointerCapture(e.pointerId);
      const { x, y, w } = localNorm(e.clientX, e.clientY);
      const h = overlayRef.current?.getBoundingClientRect().height ?? w;
      const cup = frame.breasts[side];
      const grabDist = Math.hypot(x * w - cup.x * w, y * h - cup.y * h);
      drag.current = { hit: { side, mode }, grabX: x, grabY: y, grabDist, start: frame, id: e.pointerId };
    };
  }

  function move(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    e.stopPropagation();
    const { x, y, w } = localNorm(e.clientX, e.clientY);
    const cup = d.start.breasts[d.hit.side];
    if (d.hit.mode === "move") {
      onChange(setBreastCup(d.start, d.hit.side, { ...cup, x: cup.x + (x - d.grabX), y: cup.y + (y - d.grabY) }));
    } else {
      const h = overlayRef.current?.getBoundingClientRect().height ?? w;
      const nowDist = Math.hypot(x * w - cup.x * w, y * h - cup.y * h);
      onChange(setBreastCup(d.start, d.hit.side, { ...cup, r: scaleBreastRadius(cup.r, d.grabDist, nowDist) }));
    }
  }

  function up(e: RPointerEvent<HTMLDivElement>) {
    if (drag.current?.id === e.pointerId) drag.current = null;
  }

  const { left, right } = frame.breasts;
  const cups: Array<{ side: BreastSide; cup: typeof left }> = [
    { side: "left", cup: left },
    { side: "right", cup: right },
  ];

  return (
    <div
      ref={overlayRef}
      className="breast-overlay"
      hidden={hidden}
      style={cover < 1 ? { height: `${cover * 100}%` } : undefined}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      aria-hidden="true"
    >
      {cups.map(({ side, cup: c }) => (
        <div
          key={side}
          className="breast-cup"
          style={{
            left: `${c.x * 100}%`,
            top: `${c.y * 100}%`,
            width: `${c.r * 200}%`,
            transform: "translate(-50%, -50%)",
          }}
          onPointerDown={down(side, "move")}
        >
          <span className="breast-handle" onPointerDown={down(side, "resize")} />
        </div>
      ))}
    </div>
  );
}
