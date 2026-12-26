import assert from "node:assert/strict";
import test from "node:test";
import { festaUrLidamotum, teikning, type Festa } from "./beinagrindTeikning.ts";
import { semGreind, type GreindLidamot } from "./posuMatcher.ts";
import { finnaPosu, POSUR } from "./posur.ts";

const B = 720;
const H = 1280;

const posa = (id: string) => {
  const p = finnaPosu(id);
  assert.ok(p, `pósan ${id} er ekki til`);
  return p;
};

/** Búkstrikið (axlamiðja → mjaðmamiðja) er þriðja miðjustrikið í teikningunni. */
const bukur = (t: ReturnType<typeof teikning>) => t.strik.filter((s) => s.hlid === "midja")[2];
const haesta = (t: ReturnType<typeof teikning>) => Math.max(...t.strik.flatMap((s) => [s.y1, s.y2]));

test("án festu kemst öll beinagrindin fyrir í rammanum", () => {
  for (const p of POSUR) {
    const t = teikning(p.lidir, B, H);
    for (const s of t.strik) {
      for (const [x, y] of [
        [s.x1, s.y1],
        [s.x2, s.y2],
      ]) {
        assert.ok(x >= 0 && x <= B && y >= 0 && y <= H, `${p.id} fer út fyrir rammann`);
      }
    }
  }
});

test("með festu er búkurinn jafn langur og á sama stað og á upphafsmyndinni", () => {
  // Mynd skorin við læri: axlir ofarlega, mjaðmir neðarlega, fætur utan myndar.
  const festa: Festa = { axl: { x: 360, y: 500 }, mjodm: { x: 360, y: 1100 }, heill: false };
  const t = teikning(posa("standandi-krosslagdir-armar").lidir, B, H, undefined, festa);
  const b = bukur(t);
  assert.ok(Math.abs(Math.hypot(b.x2 - b.x1, b.y2 - b.y1) - 600) < 1e-6);
  assert.ok(Math.abs((b.x1 + b.x2) / 2 - 360) < 1e-6);
  assert.ok(Math.abs((b.y1 + b.y2) / 2 - 800) < 1e-6);
  // Fæturnir lenda neðan við rammann, eins og á upphafsmyndinni.
  assert.ok(haesta(t) > H);
});

test("sæist allur líkaminn og pósan kemst ekki fyrir með festu, er hún lögð inn í rammann", () => {
  const festa: Festa = { axl: { x: 360, y: 500 }, mjodm: { x: 360, y: 1100 }, heill: true };
  const t = teikning(posa("standandi-krosslagdir-armar").lidir, B, H, undefined, festa);
  assert.ok(haesta(t) <= H);
});

test("festa sem rúmar alla pósuna er notuð þótt allur líkaminn sjáist", () => {
  const festa: Festa = { axl: { x: 360, y: 400 }, mjodm: { x: 360, y: 640 }, heill: true };
  const t = teikning(posa("standandi-bein").lidir, B, H, undefined, festa);
  const b = bukur(t);
  assert.ok(Math.abs(Math.hypot(b.x2 - b.x1, b.y2 - b.y1) - 240) < 1e-6);
  assert.ok(haesta(t) <= H);
});

test("festaUrLidamotum: búkmiðjur, kvarði og hvort ökkli sást", () => {
  const p = posa("standandi-bein");
  const f = festaUrLidamotum(semGreind(p.lidir), 2, 3);
  assert.ok(f);
  assert.ok(Math.abs(f.axl.x - (p.lidir[1][0] + p.lidir[2][0])) < 1e-9);
  assert.ok(Math.abs(f.mjodm.y - ((p.lidir[7][1] + p.lidir[8][1]) / 2) * 3) < 1e-9);
  assert.equal(f.heill, true);

  const anFota: GreindLidamot = semGreind(p.lidir).map((l, i) => (i >= 9 ? null : l));
  assert.equal(festaUrLidamotum(anFota)?.heill, false);
  const anMjadma: GreindLidamot = semGreind(p.lidir).map((l, i) => (i === 7 ? null : l));
  assert.equal(festaUrLidamotum(anMjadma), null);
});
