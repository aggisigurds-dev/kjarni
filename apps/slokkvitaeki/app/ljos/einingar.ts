// Setur ljósin á sinn stað í húsinu og raðar þeim í herbergi. Sama útkoman ræður bæði teikningunni og listanum.
// Engin hnit eru í kóðanum: staðir ljósanna og herbergin koma dulkóðuð frá heimatölvunni.
import type { Stadir } from "./bunadur";
import { herbergiEftirStad, herbergisheiti, herbergiVid, herbergjalisti, rymiHeitis, type Herbergi, type Teikning } from "./herbergi";
import type { HeimaLjos } from "./ras";

type Punktur = { x: number; y: number };
type Rammi = Teikning["rammi"];

/** Rými sem eru opin hvort í annað. Ljósið berst á milli þeirra, annars stöðvast það við vegg. */
export const OPID: readonly (readonly [string, string])[] = [["stofa", "hol"], ["stofa", "eldhus"], ["hol", "anddyri"]];
const KRONA = 5; // svona margar perur á sama stað, eða staðlausar í sama herbergi, eru eitt ljós

/** Eitt ljós á teikningunni og í listanum: stök pera, eða króna með mörgum perum sem sitja saman. */
export type Eining = Punktur & { lykill: string; heiti: string; ljos: HeimaLjos[]; ids: string[]; rymi?: string; samband: boolean; stadsett: boolean };
export type Rod = Herbergi & { einingar: Eining[] };
export type Hus = { rammi: Rammi; einingar: Eining[]; rodir: Rod[]; an: HeimaLjos[] };

const umgjord = (p: Punktur[]) => { const x = p.map((q) => q.x), y = p.map((q) => q.y), x0 = Math.min(...x), y0 = Math.min(...y); return { x: x0, y: y0, b: Math.max(...x) - x0, h: Math.max(...y) - y0 }; };

/** Mitt herbergið, eða eins langt frá veggjum og öðrum ljósum og hægt er. Herbergin eru ekki öll ferhyrnd. */
function lausStadur(herbergi: Teikning["herbergi"][number], onnur: Punktur[]): Punktur {
  const p = herbergi.p, m = umgjord(p.map(([x, y]) => ({ x, y }))), cx = m.x + m.b / 2, cy = m.y + m.h / 2;
  const aVegg = (x: number, y: number) => Math.min(...p.map(([a, b], i) => { const [c, d] = p[(i + 1) % p.length], l = (c - a) ** 2 + (d - b) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)); return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); }));
  let best = { x: cx, y: cy, v: -Infinity };
  const skref = Math.max(6, Math.max(m.b, m.h) / 24);
  for (let y = m.y + skref / 2; y < m.y + m.h; y += skref) for (let x = m.x + skref / 2; x < m.x + m.b; x += skref) {
    if (!herbergiVid([herbergi], x, y)) continue;
    const v = Math.min(aVegg(x, y), ...onnur.map((o) => Math.hypot(o.x - x, o.y - y) / 2)) - Math.hypot(x - cx, y - cy) / 50;
    if (v > best.v) best = { x, y, v };
  }
  return { x: Math.round(best.x), y: Math.round(best.y) };
}

export function husid(ljos: HeimaLjos[], stadir: Stadir, teikning?: Teikning): Hus {
  // Ljós sem notandinn hefur staðsett telst í því rými sem það stendur í, annars ræður herbergið í ljósaappinu.
  const allt = ljos.map((l) => {
    const s = stadir[l.id], r = s && teikning && herbergiVid(teikning.herbergi, s.x, s.y);
    return { l: s ? { ...l, room: herbergiEftirStad(l.room, r) } : l, s, rymi: r?.key ?? rymiHeitis(l.room) };
  });
  // Perur á nákvæmlega sama stað eru eitt ljós, og líka margar staðlausar perur í sama herbergi.
  const hopar = new Map<string, typeof allt>();
  for (const a of allt) {
    const heiti = herbergisheiti(a.l.room), stadlaus = !a.s && allt.filter((b) => !b.s && herbergisheiti(b.l.room) === heiti).length >= KRONA;
    const k = a.s ? `${heiti} ${a.s.x} ${a.s.y}` : stadlaus ? heiti : a.l.id;
    hopar.set(k, [...(hopar.get(k) ?? []), a]);
  }
  const einingar: Eining[] = [...hopar.values()].map((h) => {
    const perur = h.map((a) => a.l), naest = perur.filter((l) => l.reachable), n = perur.length;
    // Lykillinn má ekki ráðast af því hvort ljósakerfið svarar fyrst, annars dettur valið út.
    return { lykill: perur.map((l) => l.id).sort()[0], heiti: n >= KRONA ? "Ljósakróna" : perur.map((l) => l.name.trim()).join(" og "), ljos: naest.length ? naest : perur, ids: perur.map((l) => l.id), x: h[0].s?.x ?? 0, y: h[0].s?.y ?? 0, rymi: h[0].rymi, samband: naest.length > 0, stadsett: Boolean(h[0].s) };
  });
  const naest = allt.filter((a) => a.l.reachable).map((a) => a.l);
  const rodir = herbergjalisti(naest).map((h) => ({ ...h, einingar: einingar.filter((e) => e.samband && h.ljos.some((l) => e.ids.includes(l.id))) }));
  const hus = { einingar, rodir, an: allt.filter((a) => !a.l.reachable).map((a) => a.l) };

  // Ljós sem ná sambandi fá pláss á undan hinum.
  const stadlaus = einingar.filter((e) => !e.stadsett).sort((a, b) => Number(b.samband) - Number(a.samband));
  if (teikning) {
    let utan = 0;
    for (const e of stadlaus) {
      const r = teikning.herbergi.find((h) => h.key === e.rymi);
      if (r) { Object.assign(e, lausStadur(r, einingar.filter((m) => m.stadsett && m.rymi === e.rymi))); e.stadsett = true; }
      // Herbergið er ekki á teikningunni. Ljósið bíður við efri brún þar til því er raðað og sést aðeins þá.
      else Object.assign(e, { x: teikning.rammi[0] + 50 + (utan++ % 6) * 75, y: teikning.rammi[1] + teikning.rammi[3] * 0.12 });
    }
    return { ...hus, rammi: teikning.rammi };
  }
  // Teikningin er ekki komin: sléttur flötur þar sem ljósin standa rétt hvert gagnvart öðru, og staðlaus ljós í röð undir.
  const fost = einingar.filter((e) => e.stadsett), m = fost.length ? umgjord(fost) : { x: 0, y: 0, b: 0, h: -150 }, b = Math.max(m.b, 420), x0 = m.x - (b - m.b) / 2, i = 4;
  const rodud = stadlaus.filter((e) => e.samband).sort((p, q) => herbergisheiti(p.ljos[0].room).localeCompare(herbergisheiti(q.ljos[0].room), "is"));
  rodud.forEach((e, n) => { const iRod = Math.min(i, rodud.length - Math.floor(n / i) * i); Object.assign(e, { x: Math.round(x0 + (b * ((n % i) + 0.5)) / iRod), y: Math.round(m.y + m.h + 150 + Math.floor(n / i) * 130), stadsett: true }); });
  const u = umgjord([...einingar.filter((e) => e.stadsett), { x: x0, y: m.y }, { x: x0 + b, y: m.y }]), h = Math.max(u.h, 300);
  return { ...hus, rammi: [u.x - 90, u.y - 90 - (h - u.h) / 2, u.b + 180, h + 180] };
}

/** Teikningin kemur yfir netið. Það sem er ekki heilt er ekki sýnt. */
export const erTeikning = (t: unknown): t is Teikning => {
  const x = t as Partial<Teikning> | null, tala = (n: unknown) => typeof n === "number" && Number.isFinite(n);
  return typeof x?.mynd === "string" && x.mynd.startsWith("data:image/") && Array.isArray(x.rammi) && x.rammi.length === 4 && x.rammi.every(tala) && x.rammi[2] > 0 && x.rammi[3] > 0
    && Array.isArray(x.herbergi) && x.herbergi.every((h) => typeof h?.key === "string" && typeof h.nafn === "string" && Array.isArray(h.p) && h.p.length > 2 && h.p.every((q) => Array.isArray(q) && tala(q[0]) && tala(q[1])));
};
