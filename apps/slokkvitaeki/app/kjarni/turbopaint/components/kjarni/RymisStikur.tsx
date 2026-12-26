"use client";

// Mælistikurnar inni í rými: breidd og lengd milli gagnstæðra veggja (room-polygon.ts maelistikur). Reiknaðar af hornum
// rýmisins við hverja teikningu, aldrei geymdar, svo þær geta ekki orðið eftir þegar veggur færist.

import type Konva from "konva";
import { Group, Line, Text as KonvaText } from "react-konva";
import { maelistikur, stikuTexti, type Maelistika, type Stikurymi } from "../../lib/board/room-polygon";
import { useMaelistikur } from "../../lib/board/maelistikur-stada";

const LITUR = "#1f2937";
/** Rými undir þessu fá aðeins m²: annars verður teikningin ólæsileg. */
const LAGMARK_M2 = 4;

const breiddTexta = (texti: string, letur: number) => texti.length * letur * 0.55;

/** Stikur rýmisins, eða engar: litlu rýmin, þau sem merkingin fyllir og þau sem eiga sér engan kvarða. `merki` er
 * reiturinn sem nafn, m² og númer taka (í hnitum rýmisins). */
export function stikurRymis(horn: number[], m2: number, dilarAMetra: number, letur: number, merki: Stikurymi["merki"]): Maelistika[] {
  if (!(dilarAMetra > 0) || m2 < LAGMARK_M2) return [];
  return maelistikur(horn, { merki, tala: { b: breiddTexta("00,00 m", letur), h: letur * 1.3 } });
}

const bendill = (e: Konva.KonvaEventObject<MouseEvent>, c: string) => {
  const d = e.target.getStage()?.container();
  if (d) d.style.cursor = c;
};

export function RymisStikur({ stikur, dilarAMetra, letur, rymiId, horn }: { stikur: Maelistika[]; dilarAMetra: number; letur: number; rymiId: string; horn: number[] }) {
  const leidretta = (s: Maelistika) => (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    // Smellur á töluna leiðréttir hana, annars staðar velur hann rýmið eins og áður.
    e.cancelBubble = true;
    const m = e.target.getParent()?.getAbsoluteTransform().copy();
    const svid = e.target.getLayer()?.getAbsoluteTransform().copy().invert();
    if (!m || !svid) return;
    const ibord = (x: number, y: number) => svid.point(m.point({ x, y }));
    const [a, b] = [ibord(s.ax, s.ay), ibord(s.bx, s.by)];
    useMaelistikur.getState().leidretta({
      rymiId,
      a: [a.x, a.y],
      b: [b.x, b.y],
      horn: Array.from({ length: horn.length / 2 }, (_, i) => ibord(horn[2 * i]!, horn[2 * i + 1]!)).flatMap((p) => [p.x, p.y]),
      px: Math.hypot(b.x - a.x, b.y - a.y),
      nu: stikuTexti(s.lengd, dilarAMetra).replace(" m", ""),
    });
  };
  return (
    <Group name="rymis-stikur">
      {stikur.map((s, i) => {
        const [dx, dy] = [(s.bx - s.ax) / s.lengd, (s.by - s.ay) / s.lengd];
        const [nx, ny] = [-dy * letur * 0.4, dx * letur * 0.4];
        const texti = stikuTexti(s.lengd, dilarAMetra);
        const b = breiddTexta(texti, letur) + letur * 0.6;
        // Talan les alltaf frá vinstri til hægri eða neðan frá og upp, eins og á byggingarteikningum.
        let horn = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (horn >= 89 || horn < -91) horn += horn >= 89 ? -180 : 180;
        const strik = { stroke: LITUR, strokeWidth: letur / 11, opacity: 0.75, listening: false, perfectDrawEnabled: false } as const;
        const [mx, my] = [s.tx, s.ty];
        return (
          <Group key={i}>
            <Line {...strik} points={[s.ax, s.ay, mx - (dx * b) / 2, my - (dy * b) / 2]} />
            <Line {...strik} points={[mx + (dx * b) / 2, my + (dy * b) / 2, s.bx, s.by]} />
            <Line {...strik} points={[s.ax - nx, s.ay - ny, s.ax + nx, s.ay + ny]} />
            <Line {...strik} points={[s.bx - nx, s.by - ny, s.bx + nx, s.by + ny]} />
            <KonvaText
              name="rymis-stika"
              x={mx}
              y={my}
              offsetX={b / 2}
              offsetY={letur * 0.75}
              rotation={horn}
              width={b}
              height={letur * 1.5}
              align="center"
              verticalAlign="middle"
              text={texti}
              fontSize={letur}
              fontStyle="bold"
              fontFamily="Inter, sans-serif"
              fill={LITUR}
              stroke="#ffffff"
              strokeWidth={letur / 5}
              fillAfterStrokeEnabled
              perfectDrawEnabled={false}
              onClick={leidretta(s)}
              onTap={leidretta(s)}
              onMouseEnter={(e) => bendill(e, "pointer")}
              onMouseLeave={(e) => bendill(e, "")}
            />
          </Group>
        );
      })}
    </Group>
  );
}
