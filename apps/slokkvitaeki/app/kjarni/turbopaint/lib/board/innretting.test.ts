import assert from "node:assert/strict";
import { test } from "node:test";
import { bilMilli, haedYfir, hornABordi, innkeyrslur, lesaHusid, skorunVidKassa, type Husid } from "./husgerd";
import { HLUTIR, arekstrar, einingar, fjoldiSlokkvitaekja, husAnTeikningar, innrettingMal, kassaHorn, radaUpp, stadurHlutar, type Uppstilling } from "./innretting";
import { leidsogn } from "./leidsogn";
import { smidaSenu, trapisur, veggnet } from "./raunmynd-sena";
import type { BoardObject } from "./types";

const PPM = 20;
const rect = (id: string, x: number, y: number, b: number, h: number, husgerd: object, auka = {}) => ({ id, type: "rect", name: id, x: x * PPM, y: y * PPM, width: b * PPM, height: h * PPM, rotation: 0, husgerd, ...auka });
const hurd = (id: string, x0: number, y0: number, x1: number, y1: number, haed = 3.5, stada = "til") => ({ id, type: "line", name: id, x: x0 * PPM, y: y0 * PPM, points: [0, 0, (x1 - x0) * PPM, (y1 - y0) * PPM], rotation: 0, husgerd: { gerd: "op", haed, stada } });
const HUS = { gerd: "hus", vegghaed: 5, maenir: 6.4, thak: 0.3, bitar: null };
const bord = (...o: object[]) => o as unknown as BoardObject[];

/** Fimm ólík hús: hurðir á langhlið, á gafli, L-laga rými með millilofti, hurðir á efri langhlið og hátt hús með 2. hæð yfir hurðunum. */
const HUSIN: Record<string, BoardObject[]> = {
  langhlid: bord(rect("hus", 0, 0, 30, 14, HUS), hurd("a", 3, 14, 7, 14), hurd("b", 8.5, 14, 12.5, 14), hurd("c", 14, 14, 18, 14)),
  gafl: bord(rect("hus", 0, 0, 34, 16, HUS), hurd("a", 0, 2, 0, 6), hurd("b", 0, 8, 0, 12)),
  ofan: bord(rect("hus", 0, 0, 26, 12, HUS), hurd("a", 4, 0, 8, 0), hurd("b", 10, 0, 14, 0)),
  ellaga: bord(
    rect("hus", 0, 0, 60, 30, { ...HUS, vegghaed: 5.6, maenir: 7, bitabil: 6, bitar: { vidVegg: 4.7, iMaeni: 6.2 } }),
    rect("holf", 0, 0, 40, 30, { gerd: "holf", alag: "medal" }, { horn: [0, 0.6, 0.8, 0.6, 0.8, 0, 1, 0, 1, 1, 0, 1] }),
    rect("loft", 32, 8, 8, 10, { gerd: "loft", hlutverk: "milliloft", golf: 2.8, thykkt: 0.3, stada: "nytt" }),
    hurd("a", 6, 30, 12, 30), hurd("b", 13, 30, 19, 30), hurd("c", 20, 30, 26, 30), hurd("inn", 35, 30, 36.8, 30, 2.2), hurd("bruna", 10, 18, 11, 18, 2.1),
  ),
  tvaerHaedir: bord(
    rect("hus", 0, 0, 42, 32, { ...HUS, vegghaed: 7, maenir: 9.5, utlit: { skilti: "PRÓFVERK", klaedning: "dokk", litur: "#0f766e" } }),
    rect("holf", 2, 0, 34, 12, { gerd: "holf", alag: "lagt" }),
    rect("loft", 0, 0, 31, 8.6, { gerd: "loft", hlutverk: "haed", golf: 4, thykkt: 0.3, stada: "til" }),
    ...[9.4, 13.8, 18.2, 22.6, 27, 31.4].map((x, i) => hurd(`h${i}`, x, 0, x + 3.6, 0, 3.2)), hurd("inn", 3, 0, 4, 0, 2.1),
  ),
};
function setja(o: BoardObject[], u: Uppstilling): Husid {
  return lesaHusid([...o, ...u.hlutir.map((t, i) => ({ id: `n${i}`, type: "rect", name: t.heiti, rotation: 0, ...t.kassi, husgerd: t.husgerd })), ...u.op.map((t, i) => ({ id: `o${i}`, type: "line", name: t.heiti, x: t.lina[0], y: t.lina[1], points: [0, 0, t.lina[2] - t.lina[0], t.lina[3] - t.lina[1]], husgerd: { gerd: "op", haed: t.haed, stada: "nytt" } }))] as unknown as BoardObject[]);
}

for (const [nafn, o] of Object.entries(HUSIN)) {
  test(`${nafn}: allt er innan rýmisins, rekst hvergi á og kemst undir þakið`, () => {
    const h0 = lesaHusid(o), u = radaUpp(h0, PPM)!, h = setja(o, u), rymi = hornABordi(h.holf ?? h.hus!);
    assert.deepEqual(arekstrar(h, PPM), []);
    for (const t of u.hlutir) {
      assert.ok(skorunVidKassa(rymi, t.kassi) > 0.99 * t.kassi.width * t.kassi.height, `${t.heiti} stendur út úr`);
      if (t.husgerd.gerd === "hlutur") assert.ok(haedYfir(h0, kassaHorn(t.kassi), PPM) >= HLUTIR[t.husgerd.tegund].haed - 1e-6, `${t.heiti} rekst upp undir`);
    }
  });
  test(`${nafn}: ein lyfta eða fleiri við hverja hurð, afgreiðsla, kaffistofa, rekkar og tvö slökkvitæki`, () => {
    const h0 = lesaHusid(o), h = setja(o, radaUpp(h0, PPM)!), m = innrettingMal(h, PPM);
    assert.ok(m.lyftur >= innkeyrslur(h0, PPM).length, `lyftur ${m.lyftur}`);
    assert.ok(m.afgreidsla > 15 && m.kaffistofa > 6 && m.rekkar >= 10, JSON.stringify(m));
    assert.ok(h.hlutir.filter((q) => q.husgerd.tegund === "slokkvitaeki").length >= 2);
  });
  test(`${nafn}: ekkert annað en lyftan stendur í innkeyrslunni`, () => {
    const h0 = lesaHusid(o), u = radaUpp(h0, PPM)!;
    for (const i of innkeyrslur(h0, PPM)) {
      const s = i.hlid, p = (e: number, d: number) => [s.x + s.ex * e + s.nx * d * PPM, s.y + s.ey * e + s.ny * d * PPM], b = (i.breidd / 2 - 0.05) * PPM;
      const braut = [...p(i.midja - b, 0), ...p(i.midja + b, 0), ...p(i.midja + b, 5.5), ...p(i.midja - b, 5.5)];
      for (const t of u.hlutir) if (!(t.husgerd.gerd === "hlutur" && HLUTIR[t.husgerd.tegund].fyrirBil)) assert.ok(bilMilli(braut, kassaHorn(t.kassi)) > 0, `${t.heiti} teppir hurð`);
    }
  });
  test(`${nafn}: senan verður til, engar rangar tölur og öll sjónarhorn eru á réttum stað`, () => {
    const h = setja(o, radaUpp(lesaHusid(o), PPM)!), s = smidaSenu(h, PPM)!, tolur: number[] = [];
    for (const k of s.kassar) tolur.push(k.x, k.y, k.z, k.b, k.h, k.d, k.sn);
    for (const n of s.net) {
      assert.equal(n.punktar.length % 9, 0);
      assert.equal(n.uv.length * 3, n.punktar.length * 2);
      tolur.push(...n.punktar);
    }
    for (const l of s.likon) tolur.push(l.x, l.y, l.z, l.sn);
    assert.ok(tolur.every(Number.isFinite));
    assert.ok(s.kassar.every((k) => k.b > 0 && k.h > 0 && k.d > 0), "kassi án stærðar");
    assert.deepEqual(s.sjonarhorn.map((q) => q.id), ["yfirlit", "framhlid", "salur", "afgreidsla"]);
    // Glerið í afgreiðslunni snýr að lyftunum og felguveggurinn frá þeim
    const midja = (l: { x: number; y: number; width: number; height: number }[]) => l.reduce((n, q) => n + (q.x + q.width / 2 - h.hus!.x - h.hus!.width / 2) / PPM / l.length, 0);
    const midjaY = (l: { x: number; y: number; width: number; height: number }[]) => l.reduce((n, q) => n + (q.y + q.height / 2 - h.hus!.y - h.hus!.height / 2) / PPM / l.length, 0);
    const lyftur = h.hlutir.filter((q) => HLUTIR[q.husgerd.tegund].fyrirBil), af = h.herbergi.filter((q) => q.husgerd.hlutverk === "afgreidsla"), felgur = s.likon.filter((l) => l.nafn === "felga");
    const fra = (x: number, z: number) => Math.hypot(x - midja(lyftur), z - midjaY(lyftur));
    assert.ok(felgur.length > 0 && felgur.every((f) => fra(f.x, f.z) > fra(midja(af), midjaY(af)) - 1.2), "felguveggurinn er lyftumegin");
    const horn = hornABordi(h.holf ?? h.hus!), hus = h.hus!, m = { x: hus.x + hus.width / 2, y: hus.y + hus.height / 2 };
    for (const q of s.sjonarhorn) {
      const inni = skorunVidKassa(horn, { x: m.x + q.auga[0] * PPM - 1, y: m.y + q.auga[2] * PPM - 1, width: 2, height: 2 }) > 2;
      assert.equal(inni, q.id === "salur" || q.id === "afgreidsla", q.id);
    }
  });
}

test("bílar sem standa á borðinu halda sér: lyftan fer undir þá og fær ekki annan bíl", () => {
  const o = [...HUSIN.langhlid, rect("bill", 4, 7.5, 2, 5, { gerd: "bill", tegund: "jeppi", stefna: 270 })] as unknown as BoardObject[];
  const h = setja(o, radaUpp(lesaHusid(o), PPM)!), undir = h.hlutir.filter((q) => bilMilli(hornABordi(q), hornABordi(h.bilar[0])) === 0);
  assert.equal(undir.length, 1);
  assert.equal(undir[0].husgerd.bill ?? null, null);
  const s = smidaSenu(h, PPM)!;
  assert.ok(s.likon.find((l) => l.nafn === "jeppi")!.y > 0.5, "bíllinn lyftist");
});

test("dökk klæðning fær ljósa stafi og hátt hús fær nafnið yfir innganginn", () => {
  const o = HUSIN.tvaerHaedir, s = smidaSenu(setja(o, radaUpp(lesaHusid(o), PPM)!), PPM)!, uti = s.skilti.filter((k) => k.veggur !== undefined);
  assert.ok(uti.filter((k) => k.gerd === "stafir" || k.gerd === "numer").length >= 7);
  assert.ok(uti.every((k) => k.gerd === "litur" || k.ljosir), "dökkir stafir á dökkri klæðningu");
  const nafn = uti.find((k) => k.gerd === "litur")!, afgr = uti.find((k) => k.gerd === "stafir")!;
  assert.ok(Math.hypot(nafn.x - afgr.x, nafn.z - afgr.z) < 0.5, "nafnið er ekki yfir innganginum");
  assert.ok(nafn.y - nafn.h / 2 > afgr.y + afgr.h / 2 && nafn.y + nafn.h / 2 < 7);
  const ljost = smidaSenu(setja(HUSIN.langhlid, radaUpp(lesaHusid(HUSIN.langhlid), PPM)!), PPM)!;
  assert.ok(ljost.skilti.every((k) => !k.ljosir));
});

test("án innkeyrsluhurðar er sagt frá því í stað þess að raða út í bláinn", () => {
  const u = radaUpp(lesaHusid(bord(rect("hus", 0, 0, 20, 10, HUS))), PPM)!;
  assert.equal(u.hlutir.length, 0);
  assert.equal(u.athugasemdir.length, 1);
});

test("lágt hús fær skæralyftur í stað hárra lyfta", () => {
  const o = bord(rect("hus", 0, 0, 24, 12, { ...HUS, vegghaed: 3.7, maenir: 4 }), hurd("a", 4, 12, 7.5, 12, 2.8), hurd("b", 9, 12, 12.5, 12, 2.8));
  const t = radaUpp(lesaHusid(o), PPM)!.hlutir.flatMap((q) => (q.husgerd.gerd === "hlutur" ? [q.husgerd.tegund] : []));
  assert.ok(t.includes("skaeralyfta") && !t.includes("lyfta"));
});

test("stakur hlutur lendir á lausum stað og fjöldi í röð telst eftir lengd", () => {
  const o = HUSIN.langhlid, h = setja(o, radaUpp(lesaHusid(o), PPM)!), p = stadurHlutar(h, PPM, "loftpressa")!;
  const alls = lesaHusid([...h.hlutir, ...h.herbergi, h.hus!, { id: "x", type: "rect", name: "Loftpressa", ...p.kassi, husgerd: { gerd: "hlutur", tegund: "loftpressa", stefna: p.stefna } }] as unknown as BoardObject[]);
  assert.deepEqual(arekstrar(alls, PPM), []);
  assert.equal(einingar({ width: 7.36 * PPM, height: 0.7 * PPM, husgerd: { gerd: "hlutur", tegund: "rekkar", stefna: 90 } }, PPM), 4);
  assert.equal(einingar({ width: 0.7 * PPM, height: 3.68 * PPM, husgerd: { gerd: "hlutur", tegund: "rekkar", stefna: 0 } }, PPM), 2);
});

test("slökkvigildið: 0,065 × m² í 13A tækjum, aldrei færri en tvö", () => {
  assert.equal(fjoldiSlokkvitaekja(150), 2);
  assert.equal(fjoldiSlokkvitaekja(800), 4);
});

test("hús án teikningar: hurðirnar rúmast innan lengdarinnar og skarast ekki", () => {
  for (const lengd of [6, 9, 14, 22, 40, 90]) for (const hurdir of [1, 3, 6]) {
    const u = husAnTeikningar({ lengd, breidd: 6, vegghaed: 4, hurdir });
    assert.ok(u.komast >= 1 && u.komast <= hurdir);
    u.hurdir.forEach((d, i) => {
      assert.ok(d.x0 >= 0.3 && d.x1 <= lengd - 0.3, `${lengd} m, ${hurdir} hurðir: ${JSON.stringify(d)}`);
      if (i) assert.ok(d.x0 - u.hurdir[i - 1].x1 > 1);
    });
  }
});

test("leiðsögnin les stöðuna af borðinu", () => {
  assert.equal(leidsogn([], null).naesta, "grunnur");
  assert.equal(leidsogn(bord({ id: "m", type: "image", name: "m" }), null).naesta, "kvardi");
  assert.equal(leidsogn(bord({ id: "m", type: "image", name: "m" }), PPM).naesta, "hus");
  const hus = bord(rect("hus", 0, 0, 30, 14, HUS));
  assert.equal(leidsogn(hus, PPM).naesta, "rymi");
  // Rýmið má sleppa: sé hurð komin er innréttingin næst
  assert.equal(leidsogn(HUSIN.langhlid, PPM).naesta, "innrett");
  const allt = [...HUSIN.langhlid, rect("l", 3, 7, 3.9, 4.8, { gerd: "hlutur", tegund: "lyfta", stefna: 90 })] as unknown as BoardObject[];
  assert.equal(leidsogn(allt, PPM).naesta, "utlit");
});

test("trapisur: það sem er inni og það sem er úti fyllir kassann nákvæmlega", () => {
  const L = [{ x: 0, z: 6 }, { x: 8, z: 6 }, { x: 8, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }], k = { x0: 0, x1: 14, z0: 0, z1: 10 };
  const m2 = (t: ReturnType<typeof trapisur>) => t.reduce((s, q) => s + ((q.b0 - q.a0 + q.b1 - q.a1) / 2) * (q.z1 - q.z0), 0);
  assert.ok(Math.abs(m2(trapisur(L, k, [5], true)) - 52) < 1e-6);
  assert.ok(Math.abs(m2(trapisur(L, k, [5], false)) - 88) < 1e-6);
});

test("veggur með hurð: flöturinn er heildin að frádregnu opinu", () => {
  const n = veggnet({ x: 0, z: 0 }, { x: 10, z: 0 }, 0.2, { x: 0, z: 1 }, () => 5, [{ u0: 2, u1: 6, v0: 0, v1: 3 }]);
  let m2 = 0;
  for (let i = 0; i < n.ytra.punktar.length; i += 9) {
    const p = n.ytra.punktar.slice(i, i + 9);
    m2 += Math.abs((p[3] - p[0]) * (p[7] - p[1]) - (p[6] - p[0]) * (p[4] - p[1])) / 2;
  }
  assert.ok(Math.abs(m2 - (50 - 12)) < 1e-6);
});
