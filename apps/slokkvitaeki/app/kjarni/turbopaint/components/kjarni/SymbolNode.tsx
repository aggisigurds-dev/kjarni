"use client";

import { useEffect, useState } from "react";
import { Circle, Group, Image as KonvaImage, Line, Rect, Shape, Text as KonvaText } from "react-konva";
import { afskraRaunMyndir, teiknaLykil } from "../../lib/board/merkjasafn";
import { getSymbol, symbolPaint } from "../../lib/board/symbols";
import { subscribeSymbolSettings, symbolOverride } from "../../lib/board/symbol-settings";

/* Eigin mynd á tákni (Agnar 29.08). Konva teiknar aðeins hlaðin HTMLImageElement,
 * svo myndin er sótt hér og teiknuð þegar hún er tilbúin — þangað til stendur
 * innbyggða teikningin, svo aldrei komi tómur reitur á borðið. */
function useSymbolImage(url: string | undefined) {
  const [img, setImg] = useState<HTMLImageElement | undefined>();
  useEffect(() => {
    if (!url) {
      setImg(undefined);
      return;
    }
    let alive = true;
    const el = new window.Image();
    el.crossOrigin = "anonymous";   // svo útflutningur á PNG mengi ekki strigann
    el.onload = () => {
      if (alive) setImg(el);
    };
    el.onerror = () => {
      if (alive) setImg(undefined);
    };
    el.src = url;
    return () => {
      alive = false;
    };
  }, [url]);
  return img;
}

function Glyph({
  id,
  color,
  outline,
}: {
  id: string;
  color: string;
  outline?: string;
}) {
  const s = { stroke: color, strokeWidth: 1.6, fillEnabled: false, lineCap: "round" as const, lineJoin: "round" as const };
  // Útlínan er það eina sem heldur dökkrauðu CO₂-teikningunni læsilegri á
  // rauða reitnum — fyllt form fá hana, strikuð teikna sig sjálf.
  const f = outline
    ? { fill: color, stroke: outline, strokeWidth: 0.9, strokeEnabled: true }
    : { fill: color, strokeEnabled: false };

  switch (id) {
    case "extinguisher":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={9} y={6} width={7} height={13} cornerRadius={1} {...f} />
          <Rect perfectDrawEnabled={false} x={10.5} y={3} width={4} height={3} {...f} />
          <Line perfectDrawEnabled={false} points={[14.5, 3, 18, 1.5, 18, 5]} {...s} />
          <Rect perfectDrawEnabled={false} x={11} y={19} width={3} height={2} {...f} />
        </Group>
      );
    case "sign-extinguisher":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={10} y={6} width={4} height={8} {...f} />
          <Rect perfectDrawEnabled={false} x={11} y={4.5} width={2.2} height={2} {...f} />
        </Group>
      );
    case "sign-hose":
      return (
        <Group>
          <Circle perfectDrawEnabled={false} x={12} y={11} radius={5} {...s} />
        </Group>
      );
    case "hose":
      return (
        <Group>
          <Circle perfectDrawEnabled={false} x={12} y={13} radius={6.5} {...s} />
          <Circle perfectDrawEnabled={false} x={12} y={13} radius={2.2} {...f} />
          <Line perfectDrawEnabled={false} points={[12, 6.5, 12, 3, 16, 3]} {...s} />
        </Group>
      );
    case "hydrant":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={8} y={8} width={8} height={11} {...f} />
          <Rect perfectDrawEnabled={false} x={6} y={11} width={12} height={3} {...f} />
          <Rect perfectDrawEnabled={false} x={10} y={4} width={4} height={4} {...f} />
        </Group>
      );
    case "alarm":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={6} y={6} width={12} height={12} {...s} />
          <Circle perfectDrawEnabled={false} x={12} y={12} radius={3} {...f} />
        </Group>
      );
    case "detector":
      return (
        <Group>
          <Circle perfectDrawEnabled={false} x={12} y={12} radius={7} {...s} />
          <Circle perfectDrawEnabled={false} x={12} y={12} radius={2.4} {...f} />
        </Group>
      );
    case "sprinkler":
      return (
        <Group>
          <Line perfectDrawEnabled={false} points={[12, 4, 12, 10]} {...s} />
          <Line perfectDrawEnabled={false} points={[6, 10, 18, 10]} {...s} />
          <Line perfectDrawEnabled={false} points={[7, 10, 4, 18]} {...s} />
          <Line perfectDrawEnabled={false} points={[12, 10, 12, 19]} {...s} />
          <Line perfectDrawEnabled={false} points={[17, 10, 20, 18]} {...s} />
        </Group>
      );
    case "blanket":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={6} y={5} width={12} height={14} cornerRadius={1} {...s} />
          <Line perfectDrawEnabled={false} points={[9, 9, 15, 9, 15, 15, 9, 15]} {...s} />
        </Group>
      );
    case "firedoor":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={6} y={4} width={12} height={16} {...s} />
          <Circle perfectDrawEnabled={false} x={15} y={12} radius={1.1} {...f} />
          <Line perfectDrawEnabled={false} points={[8, 4, 8, 20]} {...s} />
        </Group>
      );
    case "firewall":
      return (
        <Group>
          <Line perfectDrawEnabled={false} points={[5, 6, 19, 6]} {...s} />
          <Line perfectDrawEnabled={false} points={[5, 12, 8, 12, 10, 12, 13, 12, 16, 12, 19, 12]} {...s} />
          <Line perfectDrawEnabled={false} points={[5, 18, 19, 18]} {...s} />
        </Group>
      );
    case "exit":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={4} y={6} width={8} height={12} {...s} />
          <Line perfectDrawEnabled={false} points={[10, 12, 19, 12]} {...s} />
          <Line perfectDrawEnabled={false} points={[15, 8, 19, 12, 15, 16]} {...s} />
        </Group>
      );
    case "route":
      return (
        <Group>
          <Line perfectDrawEnabled={false} points={[5, 17, 10, 7, 14, 14, 19, 6]} {...s} />
        </Group>
      );
    case "assembly":
      return (
        <Group>
          <Circle perfectDrawEnabled={false} x={8} y={9} radius={2} {...f} />
          <Circle perfectDrawEnabled={false} x={16} y={9} radius={2} {...f} />
          <Line perfectDrawEnabled={false} points={[8, 12, 8, 19]} {...s} />
          <Line perfectDrawEnabled={false} points={[16, 12, 16, 19]} {...s} />
          <Line perfectDrawEnabled={false} points={[8, 14, 16, 14]} {...s} />
        </Group>
      );
    case "stairs":
      return (
        <Group>
          <Line perfectDrawEnabled={false} points={[5, 18, 9, 18, 9, 14, 13, 14, 13, 10, 17, 10, 17, 6, 20, 6]} {...s} />
        </Group>
      );
    case "e-light":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={6} y={8} width={12} height={8} {...s} />
          <Line perfectDrawEnabled={false} points={[12, 8, 12, 5, 16, 5]} {...s} />
          <Line perfectDrawEnabled={false} points={[9, 12, 15, 12]} {...s} />
        </Group>
      );
    case "firstaid":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={10} y={5} width={4} height={14} {...f} />
          <Rect perfectDrawEnabled={false} x={5} y={10} width={14} height={4} {...f} />
        </Group>
      );
    case "phone":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={8} y={4} width={8} height={16} cornerRadius={1.5} {...s} />
          <Line perfectDrawEnabled={false} points={[10, 7, 14, 7]} {...s} />
        </Group>
      );
    case "nosmoke":
      return (
        <Group>
          <Circle perfectDrawEnabled={false} x={12} y={12} radius={7.5} {...s} />
          <Line perfectDrawEnabled={false} points={[7, 7, 17, 17]} {...s} />
        </Group>
      );
    case "electric":
      return (
        <Group>
          {/* Konva fills a Line only when closed — without it the bolt was invisible */}
          <Line perfectDrawEnabled={false} points={[13, 4, 8, 13, 12, 13, 11, 20, 16, 10, 12, 10, 13, 4]} closed {...f} />
        </Group>
      );
    case "water":
      return (
        <Group>
          <Line perfectDrawEnabled={false} points={[12, 5, 12, 14]} {...s} />
          <Circle perfectDrawEnabled={false} x={12} y={17} radius={2.4} {...f} />
          <Line perfectDrawEnabled={false} points={[8, 8, 16, 8]} {...s} />
        </Group>
      );
    case "gas":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={8} y={8} width={8} height={11} {...s} />
          <Circle perfectDrawEnabled={false} x={12} y={6} radius={2.2} {...s} />
        </Group>
      );
    case "elevator":
      return (
        <Group>
          <Rect perfectDrawEnabled={false} x={6} y={4} width={12} height={16} {...s} />
          <Line perfectDrawEnabled={false} points={[12, 4, 12, 20]} {...s} />
          <Line perfectDrawEnabled={false} points={[8, 10, 10, 8, 10, 12]} {...s} />
          <Line perfectDrawEnabled={false} points={[16, 14, 14, 16, 14, 12]} {...s} />
        </Group>
      );
    case "wc":
      return (
        <Group>
          <Circle perfectDrawEnabled={false} x={12} y={8} radius={2.4} {...f} />
          <Line perfectDrawEnabled={false} points={[12, 11, 12, 16, 9, 20]} {...s} />
          <Line perfectDrawEnabled={false} points={[12, 16, 15, 20]} {...s} />
          <Line perfectDrawEnabled={false} points={[9, 13, 15, 13]} {...s} />
        </Group>
      );
    case "pin":
      return (
        <Group>
          <Circle perfectDrawEnabled={false} x={12} y={9} radius={5} {...f} />
          <Line perfectDrawEnabled={false} points={[12, 14, 12, 20]} {...s} />
        </Group>
      );
    default:
      return <Circle perfectDrawEnabled={false} x={12} y={12} radius={5} {...f} />;
  }
}

/** Merkjasafn Teikning-gluggans: málmplatan teiknuð með SAMA strigakóða og í Slökkvitæki-appinu (merkjasafn.ts
 * teiknaTakn) svo táknið líti eins út í báðum. Snúningur kemur frá hópnum (obj.rotation). */
function TeikningPlata({ lykill, size, litur, vantar }: { lykill: string; size: number; litur?: string; vantar?: boolean }) {
  return (
    <Shape perfectDrawEnabled={false}
      width={size}
      height={size}
      sceneFunc={(context) => {
        const ctx = (context as unknown as { _context: CanvasRenderingContext2D })._context;
        teiknaLykil(ctx, lykill, size / 2, size / 2, size, 0, litur, vantar);
      }}
      hitFunc={(context, shape) => {
        context.beginPath();
        context.rect(0, 0, size, size);
        context.closePath();
        context.fillStrokeShape(shape);
      }}
    />
  );
}

function Merkimidi({ size, label, fill = "#1c1917" }: { size: number; label: string; fill?: string }) {
  return (
    <KonvaText perfectDrawEnabled={false}
      y={size + 4}
      width={size + 28}
      x={-14}
      text={label}
      fontSize={Math.max(10, size * 0.22)}
      fontFamily="Inter, sans-serif"
      fill={fill}
      stroke="#ffffff"
      strokeWidth={3}
      fillAfterStrokeEnabled
      align="center"
    />
  );
}

export function SymbolNode({
  symbolId,
  size,
  label,
  litur,
  midiLitur,
  vantar,
}: {
  symbolId: string;
  size: number;
  label: string;
  /** Plötulitur merkis úr úttektinni (433 `color`). */
  litur?: string;
  /** Litur merkimiðans: Nýtt (indígó) / ótengt (grátt) — annars dökkur. */
  midiLitur?: string;
  /** Merkt „Vantar" í úttektinni. */
  vantar?: boolean;
}) {
  const def = getSymbol(symbolId);
  const colors = symbolPaint(def);
  const scale = size / 24;
  // Endurteiknar þegar stillingarnar berast/breytast (líka úr öðru tæki).
  const [, bump] = useState(0);
  useEffect(() => subscribeSymbolSettings(() => bump((n) => n + 1)), []);
  // Raunsæ mynd tákns hlóðst — teikna aftur (platan stóð á meðan)
  useEffect(() => afskraRaunMyndir(() => bump((n) => n + 1)), []);
  const ov = symbolOverride(symbolId);
  const customImg = useSymbolImage(def.teikn ? undefined : ov.imageUrl);
  if (def.teikn) {
    return (
      <Group>
        <TeikningPlata lykill={def.teikn} size={size} litur={litur} vantar={vantar} />
        {label ? <Merkimidi size={size} label={label} fill={midiLitur} /> : null}
      </Group>
    );
  }
  if (def.id === "firewall") {
    // Eldveggur is a wall overlay, not a badge: a thin translucent bar so the
    // plan's own wall stays visible underneath.
    return (
      <Group>
        <Rect perfectDrawEnabled={false}
          width={size}
          height={Math.max(4, size * 0.16)}
          y={size * 0.42}
          fill="#ea580c"
          opacity={0.55}
          cornerRadius={Math.max(1, size * 0.03)}
        />
        {label ? (
          <KonvaText perfectDrawEnabled={false}
            y={size * 0.42 + Math.max(4, size * 0.16) + 4}
            width={size + 28}
            x={-14}
            text={label}
            fontSize={Math.max(10, size * 0.2)}
            fontFamily="Inter, sans-serif"
            fill="#1c1917"
            stroke="#ffffff"
            strokeWidth={3}
            fillAfterStrokeEnabled
            align="center"
          />
        ) : null}
      </Group>
    );
  }
  return (
    <Group>
      <Rect perfectDrawEnabled={false}
        width={size}
        height={size}
        fill={colors.bg}
        cornerRadius={size * 0.12}
        shadowColor="rgba(0,0,0,0.78)"
        shadowBlur={Math.max(8, size * 0.22)}
        shadowOffsetY={2}
        shadowEnabled
        shadowForStrokeEnabled={false}
        stroke="#0c0a09"
        strokeWidth={Math.max(2.2, size / 11)}
      />
      {customImg ? (
        // „fit to frame": contain = öll myndin inni í reitnum (sjálfgefið),
        // cover = fyllir reitinn og skerst á lengri kantinum.
        (() => {
          const iw = customImg.naturalWidth || 1;
          const ih = customImg.naturalHeight || 1;
          const r = ov.fit === "cover" ? Math.max(size / iw, size / ih) : Math.min(size / iw, size / ih);
          const w = iw * r;
          const h = ih * r;
          return (
            <Group clipX={0} clipY={0} clipWidth={size} clipHeight={size}>
              <KonvaImage perfectDrawEnabled={false} image={customImg} x={(size - w) / 2} y={(size - h) / 2} width={w} height={h} />
            </Group>
          );
        })()
      ) : (
        <Group x={0} y={0} scaleX={scale} scaleY={scale}>
          <Glyph id={def.glyphId ?? def.id} color={colors.fg} outline={colors.outline} />
        </Group>
      )}
      {label ? (
        <KonvaText perfectDrawEnabled={false}
          y={size + 4}
          width={size + 28}
          x={-14}
          text={label}
          fontSize={Math.max(10, size * 0.22)}
          fontFamily="Inter, sans-serif"
          fill="#1c1917"
          stroke="#ffffff"
          strokeWidth={3}
          fillAfterStrokeEnabled
          align="center"
        />
      ) : null}
    </Group>
  );
}
