import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { finnaHolf, type HolfVeggur } from "./holf";
import { keyraHolf, type Thradur } from "./holf-keyrsla";
import { rymisMal, rymisMalTexti } from "./room-polygon";
import { listRooms, roomAreaPx } from "./rooms";
import { flokkaHolf, hlutiInni, rymisHornIBordi, rymiUrTillogu, samtalsTillogu } from "./rymi-tillaga";
import {
  finnaRymi,
  haettaVidRymi,
  nuverandiFar,
  samthykkjaRymi,
  useRymiTillaga,
  veljaOllHolf,
  vixlaHolfi,
} from "./rymi-tillaga-stada";
import { useBoardStore } from "./store";
import type { BoardObject, RectObject } from "./types";

// 100 dílar = 1 m. Hús 8 × 4 m með millivegg í x = 3: herbergi 2,8 × 3,8 og 4,8 × 3,8 m.
const DPM = 100;
const linur = (dx = 0): number[][] => [
  [0, 0, 8, 0],
  [8, 0, 8, 4],
  [8, 4, 0, 4],
  [0, 4, 0, 0],
  [3 + dx, 0, 3 + dx, 4],
];
const veggur = (id: string, p: number[]) =>
  ({ id, type: "polyline", x: 1000, y: 500, points: p.map((m) => m * DPM), stroke: "#111", strokeWidth: 20, veggur: true, name: "Veggur", rotation: 0, opacity: 1, locked: false, hidden: false, parentId: "plan", layerId: "veggir" }) as unknown as BoardObject;
const veggir = (dx = 0) => linur(dx).map((p, i) => veggur("v" + i, p));
const plan = { id: "plan", type: "image", x: 900, y: 400, width: 1200, height: 800, name: "Plan", assetId: "a", rotation: 0, opacity: 1, locked: false, hidden: false, layerId: "teikning" } as unknown as BoardObject;
const rymi = (x: number, y: number, width: number, height: number, auka: Partial<RectObject> = {}) =>
  ({ id: `r${x}-${y}`, type: "rect", x, y, width, height, fill: "#16a34a38", stroke: "#16a34a", strokeWidth: 2, cornerRadius: 0, rotation: 0, opacity: 1, locked: false, hidden: false, name: "Mitt", isRoom: true, layerId: "almennt", ...auka }) as RectObject;

const bord = (objects: BoardObject[], pixelsPerMeter: number | null = DPM) =>
  useBoardStore.getState().replaceBoard({ name: "Próf", objects, camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter, grid: false, snap: false } as never);
const s = () => useBoardStore.getState();
const t = () => useRymiTillaga.getState();
const m2 = () => listRooms(s().objects).map((r) => roomAreaPx(s().objects, r.ids) / DPM ** 2);
const holfHussins = (dx = 0) => finnaHolf(linur(dx).map((p): HolfVeggur => ({ p: p.map((m, i) => m * DPM + (i % 2 ? 500 : 1000)), t: 20 })), { dpm: DPM });

beforeEach(() => haettaVidRymi());

test("breidd × lengd: rétthyrningur, snúinn rétthyrningur og L-laga rými", () => {
  const r = [0, 0, 480, 0, 480, 380, 0, 380];
  assert.equal(rymisMalTexti(r, DPM), "3,80 × 4,80 m");
  const [c, sn] = [Math.cos(0.4), Math.sin(0.4)];
  const snuid = r.map((v, i) => (i % 2 === 0 ? c * v - sn * r[i + 1]! : sn * r[i - 1]! + c * v));
  assert.equal(rymisMalTexti(snuid, DPM), "3,80 × 4,80 m");
  assert.equal(rymisMalTexti([0, 0, 600, 0, 600, 300, 300, 300, 300, 500, 0, 500], DPM), "mest 5,00 × 6,00 m");
  assert.equal(rymisMal([0, 0, 1, 1]), null);
  assert.equal(rymisMalTexti(r, 0), "", "enginn kvarði → engin tala");
});

test("skörun: hluti a inni í b, líka þegar annað er miklu minna", () => {
  const stort = [0, 0, 1000, 0, 1000, 1000, 0, 1000];
  const litid = [10, 10, 60, 10, 60, 60, 10, 60];
  assert.equal(hlutiInni(litid, stort), 1);
  assert.ok(hlutiInni(stort, litid) < 0.01);
  assert.equal(hlutiInni(stort, [2000, 0, 3000, 0, 3000, 100]), 0);
});

test("rými notandans: hólf undir því er sleppt, hvort sem rýmið er stórt, lítið, falið eða snúið", () => {
  const holf = holfHussins();
  assert.equal(holf.length, 2);
  const rett = flokkaHolf(holf, [rymi(1010, 510, 280, 380)], DPM);
  assert.deepEqual([rett.holf.length, rett.sleppt, rett.thegar], [1, 1, 0]);
  // Lítið rými (1 × 1 m) inni í stóru hólfi: hólfið myndi tvítelja fermetrann.
  assert.equal(flokkaHolf(holf, [rymi(1500, 600, 100, 100)], DPM).sleppt, 1);
  assert.equal(flokkaHolf(holf, [rymi(1010, 510, 280, 380, { hidden: true })], DPM).sleppt, 1);
  assert.equal(flokkaHolf(holf, [rymi(1290, 510, 380, 280, { rotation: 90 })], DPM).sleppt, 1);
  // Teiknað yfir hálfan millivegginn: nágrannahólfið telst ekki með því.
  assert.equal(flokkaHolf(holf, [rymi(1000, 500, 310, 400)], DPM).sleppt, 1);
  // Lítið rými (1 × 1 m) sem nær 25 cm yfir vegginn: aðeins herbergið sem það er í dettur út.
  const yfir = flokkaHolf(holf, [rymi(1265, 600, 100, 100)], DPM);
  assert.deepEqual([yfir.sleppt, yfir.holf.map((h) => Math.round(h.m2))], [1, [11]]);
  // Stórt rými yfir allt húsið: ekkert er tekið með.
  assert.deepEqual(flokkaHolf(holf, [rymi(1000, 500, 800, 400)], DPM).holf, []);
});

test("snúið rými: hornin í borðhnitum fylgja snúningi Konva um efra vinstra horn", () => {
  const h = rymisHornIBordi(rymi(100, 100, 50, 20, { rotation: 90 })).map(Math.round);
  assert.deepEqual(h, [100, 100, 100, 150, 80, 150, 80, 100]);
});

test("ný leit: óbreytt rými úr veggjum kemur ekki aftur, breytt víkur og arfur þess helst", () => {
  const still = { color: "#FE653F", opacity: 0.2 };
  let n = 0;
  const id = () => "x" + (n += 1);
  const fyrst = rymiUrTillogu(flokkaHolf(holfHussins(), [], DPM).holf, [], still, "almennt", id).inn;
  assert.deepEqual(flokkaHolf(holfHussins(), fyrst, DPM), { holf: [], sleppt: 0, thegar: 2 });
  const nefnd = fyrst.map((r, i) => (i ? r : { ...r, name: "Eldhús", stroke: "#2563EB", roomExcluded: true, roomGataCount: 3 }));
  const ny = flokkaHolf(holfHussins(1), nefnd, DPM);
  assert.deepEqual([ny.holf.length, ny.sleppt, ny.thegar], [2, 0, 0]);
  const { burt, inn } = rymiUrTillogu(ny.holf, nefnd, still, "almennt", id);
  assert.deepEqual(new Set(burt), new Set(nefnd.map((r) => r.id)));
  assert.deepEqual(inn.map((r) => [r.name, r.stroke, r.roomExcluded ?? false, r.roomGataCount]), [["Eldhús", "#2563EB", true, 3], ["Rými", "#FE653F", false, 0]]);
  // Hólfið sem notandinn sleppir ýtir engu út.
  const annad = rymiUrTillogu(ny.holf.map((h) => ({ ...h, med: false })), nefnd, still, "almennt", id);
  assert.deepEqual(annad, { burt: [], inn: [] });
});

test("veggur sem hverfur sameinar tvö rými: nýja hólfið erfir það stærra, hitt víkur líka", () => {
  const still = { color: "#FE653F", opacity: 0.2 };
  let n = 0;
  const id = () => "y" + (n += 1);
  const tvo = rymiUrTillogu(flokkaHolf(holfHussins(), [], DPM).holf, [], still, "almennt", id).inn.map((r, i) => ({ ...r, name: i ? "Stofa" : "Hol" }));
  const eitt = finnaHolf(linur().slice(0, 4).map((p) => ({ p: p.map((m, i) => m * DPM + (i % 2 ? 500 : 1000)), t: 20 })), { dpm: DPM });
  const { burt, inn } = rymiUrTillogu(flokkaHolf(eitt, tvo, DPM).holf, tvo, still, "almennt", id);
  assert.equal(burt.length, 2);
  assert.deepEqual(inn.map((r) => r.name), ["Stofa"]);
});

test("borðið: tillaga snertir ekkert, samþykkt er eitt skref og Afturkalla skilar nákvæmlega sama borði", async () => {
  bord([plan, ...veggir()]);
  const fyrir = structuredClone(s().objects);
  assert.equal(await finnaRymi(), "ok");
  assert.equal(t().stig, "tillaga");
  assert.deepEqual(s().objects, fyrir, "tillagan breytir engu á borðinu");
  assert.equal(s().past.length, 0);
  assert.deepEqual(t().holf.map((h) => h.mal), ["2,80 × 3,80 m", "3,80 × 4,80 m"]);
  assert.ok(Math.abs(t().umfang!.b - 7.8) < 0.05 && Math.abs(t().umfang!.h - 3.8) < 0.05, JSON.stringify(t().umfang));
  const alls = samtalsTillogu(t().holf);
  assert.ok(Math.abs(alls.m2 - 2.8 * 3.8 - 4.8 * 3.8) < 0.6, String(alls.m2));

  const svar = samthykkjaRymi();
  assert.equal(svar?.fjoldi, 2);
  assert.ok(Math.abs(m2().reduce((a, b) => a + b, 0) - svar!.m2) < 1e-6, "sama tala í tillögu og Magntöflu");
  assert.equal(t().stig, "lokad");
  assert.equal(s().past.length, 1);
  s().undo();
  assert.deepEqual(s().objects, fyrir);
  s().redo();
  assert.equal(listRooms(s().objects).length, 2);
});

test("hólfi sleppt á teikningunni: aðeins hin verða að rýmum; ekkert valið → ekkert skref", async () => {
  bord([plan, ...veggir()]);
  await finnaRymi();
  vixlaHolfi(0);
  assert.equal(samtalsTillogu(t().holf).fjoldi, 1);
  veljaOllHolf(false);
  assert.equal(samthykkjaRymi(), null);
  assert.equal(s().past.length, 0);
  vixlaHolfi(1);
  assert.equal(samthykkjaRymi()?.fjoldi, 1);
});

test("rými notandans er ósnert eftir samþykkt, og önnur leit bætir engu við", async () => {
  const mitt = rymi(1010, 510, 280, 380);
  bord([plan, ...veggir(), mitt]);
  await finnaRymi();
  assert.equal(t().sleppt, 1);
  samthykkjaRymi();
  assert.deepEqual(s().objects.find((o) => o.id === mitt.id), mitt);
  assert.equal(listRooms(s().objects).length, 2);
  await finnaRymi();
  assert.deepEqual([t().holf.length, t().sleppt, t().thegar], [0, 1, 1]);
});

test("enginn kvarði: engin tala og ekkert reiknað; kvarðinn settur → sama leit gengur", async () => {
  bord([plan, ...veggir()], null);
  await finnaRymi();
  assert.deepEqual([t().stig, t().holf.length, t().umfang], ["vantar-kvarda", 0, null]);
  assert.equal(samthykkjaRymi(), null);
  s().setPixelsPerMeter(DPM);
  await finnaRymi(t().planId);
  assert.equal(t().stig, "tillaga");
});

test("engin teikning, engir veggir", async () => {
  bord([]);
  assert.equal(await finnaRymi(), "engin-teikning");
  bord([plan]);
  await finnaRymi();
  assert.equal(t().stig, "engir-veggir");
});

test("breytt borð gerir tillöguna úrelta: veggur, kvarði eða nýtt rými → samþykkt neitar", async () => {
  for (const breyta of [
    () => s().patchObject("v4", { x: 1050 }),
    () => s().setPixelsPerMeter(50),
    () => s().addObjects([rymi(1010, 510, 280, 380)]),
  ]) {
    haettaVidRymi();
    bord([plan, ...veggir()]);
    await finnaRymi();
    assert.equal(nuverandiFar(t().planId), t().far);
    breyta();
    assert.notEqual(nuverandiFar(t().planId), t().far);
    const fjoldi = listRooms(s().objects).length;
    assert.equal(samthykkjaRymi(), null);
    assert.equal(listRooms(s().objects).length, fjoldi);
  }
});

test("endurkeyrsluvörn og Hætta við meðan reiknað er", async () => {
  bord([plan, ...veggir()]);
  const fyrsta = finnaRymi();
  assert.equal(t().stig, "reiknar");
  assert.equal(await finnaRymi(), "upptekinn");
  haettaVidRymi();
  await fyrsta;
  assert.equal(t().stig, "lokad", "svar sem berst eftir á opnar tillöguna ekki aftur");
  await finnaRymi();
  assert.equal(t().stig, "tillaga", "og ný leit er leyfð");
});

test("hálfteiknað rými lokast áður en leitað er svo fyrsta Afturkalla taki rýmin en ekki hornin", async () => {
  bord([plan, ...veggir()]);
  s().startRoomPoly();
  s().addRoomCorner(1100, 600, 5);
  s().addRoomCorner(1200, 600, 5);
  await finnaRymi();
  assert.equal(s().roomCorners.length, 0);
  samthykkjaRymi();
  s().undo();
  assert.equal(listRooms(s().objects).length, 0);
});

test("falið eða læst lag: rýmin sjást og má leiðrétta eftir samþykkt", async () => {
  bord([plan, ...veggir()]);
  s().toggleLayerVisible("almennt");
  s().toggleLayerLocked("almennt");
  await finnaRymi();
  samthykkjaRymi();
  const lag = s().layers.find((l) => l.id === "almennt")!;
  assert.deepEqual([lag.visible, lag.locked], [true, false]);
  assert.ok(listRooms(s().objects).length === 2 && s().objects.filter((o) => o.type === "rect").every((o) => o.layerId === "almennt"));
});

/* ---- Vinnuþráðurinn ---- */

class GerviThradur implements Thradur {
  onmessage: Thradur["onmessage"] = null;
  onerror: Thradur["onerror"] = null;
  sent: unknown = null;
  lokad = false;
  postMessage(m: unknown) {
    this.sent = m;
  }
  terminate() {
    this.lokad = true;
  }
  svara(data: unknown) {
    this.onmessage?.({ data } as MessageEvent);
  }
}
const inntak = linur().map((p): HolfVeggur => ({ p: p.map((m) => m * DPM), t: 20 }));

test("þráður: framvinda berst, svarið lokar þræðinum", async () => {
  const w = new GerviThradur();
  const f: number[] = [];
  const k = keyraHolf(inntak, DPM, (h) => f.push(h), () => w);
  assert.deepEqual(w.sent, { veggir: inntak, dpm: DPM });
  w.svara({ framvinda: 0.4 });
  w.svara({ holf: [] });
  assert.deepEqual(await k.svar, { holf: [], hvar: "thradur" });
  assert.deepEqual([f, w.lokad], [[0.4], true]);
});

test("Hætta við stöðvar þráðinn strax og síðbúið svar er hunsað", async () => {
  const w = new GerviThradur();
  const f: number[] = [];
  const k = keyraHolf(inntak, DPM, (h) => f.push(h), () => w);
  k.haetta();
  assert.equal(w.lokad, true);
  w.svara({ framvinda: 0.9 });
  w.svara({ holf: [] });
  assert.equal(await k.svar, null);
  assert.deepEqual(f, []);
});

test("villa í þræði berst; þráður sem ræsist ekki → reiknað á aðalþræði og sagt frá því", async () => {
  const w = new GerviThradur();
  const k = keyraHolf(inntak, DPM, () => {}, () => w);
  w.svara({ villa: "er kvarðinn réttur? (K)" });
  await assert.rejects(k.svar, /kvarðinn/);
  const bilad = new GerviThradur();
  const b = keyraHolf(inntak, DPM, () => {}, () => bilad);
  bilad.onerror?.({} as ErrorEvent);
  assert.deepEqual([(await b.svar)?.hvar, (await b.svar)?.holf.length], ["adalthradur", 2]);
});
