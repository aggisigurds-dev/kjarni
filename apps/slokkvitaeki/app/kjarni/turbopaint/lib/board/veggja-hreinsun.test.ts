import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { kassiUtlinu, utveggirSemVantar } from "./veggja-hreinsun";

test("utveggirSemVantar: hlið sem veggur liggur eftir er sleppt, hinar verða útveggir; hurð og þverveggur þekja ekki", () => {
  const dpm = 50; // 50 dílar á metra
  const utlina = [0, 0, 1000, 0, 1000, 600, 0, 600]; // 20 × 12 m
  const veggir = [
    { p: [10, 8, 990, 12], t: 8 }, // efri hliðin: veggur 0,2 m innan við útlínuna → þakin
    { p: [1000, 0, 1000, 150], t: 8 }, // hægri hliðin: aðeins fjórðungur þakinn → vantar
    { p: [500, 590, 500, 300], t: 8 }, // þverveggur sem snertir neðri hliðina — ekki samsíða → þekur ekki
    { p: [0, 100, 0, 500], t: 8, tegund: "hurd" as const }, // hurð á vinstri hlið → þekur ekki
  ];
  const ut = utveggirSemVantar(utlina, veggir, dpm);
  assert.deepEqual(ut, [
    [1000, 0, 1000, 600],
    [1000, 600, 0, 600],
    [0, 600, 0, 0],
  ]);
  assert.deepEqual(utveggirSemVantar(utlina, [], dpm).length, 4, "engir veggir → allar fjórar hliðar");
  assert.deepEqual(utveggirSemVantar([1, 2, 3], veggir, dpm), [], "ógild útlína");
  assert.deepEqual(utveggirSemVantar(utlina, veggir, 0), [], "enginn kvarði");
});

test("kassiUtlinu: kassi handteiknaðrar útlínu með 2,5 % spássíu af lengri hlið; ógild útlína → null", () => {
  const k = kassiUtlinu([100, 100, 300, 100, 300, 180, 100, 180]);
  assert.ok(k);
  assert.deepEqual(k, { x0: 95, y0: 95, x1: 305, y1: 185 });
  assert.equal(kassiUtlinu([1, 2, 3]), null);
  assert.equal(kassiUtlinu([5, 5, 5, 5, 5, 5]), null);
});
import {
  hillurButar,
  maelaSkekkju,
  hreinsaVeggi,
  husKassi,
  HAND_SPASSIA_M,
  husUtlina,
  kassaButar,
  lengdLinu,
  lesaHandUtlinu,
  lesaVikmork,
  punktIFjolhyrningi,
  retta,
  sameinaSamlinur,
  SJALFGEFIN_VIKMORK,
  skeraUtstaedaEnda,
  stakirButar,
  strikPunktLinur,
  utanHuss,
  type HLina,
} from "./veggja-hreinsun";

// 1 eining = 1 cm (dpm = 100)
const DPM = 100;
const L = (x0: number, y0: number, x1: number, y1: number, t = 15, tegund?: HLina["tegund"]): HLina =>
  tegund ? { p: [x0, y0, x1, y1], t, tegund } : { p: [x0, y0, x1, y1], t };
const ferningur = (x: number, y: number, b: number, h: number, t = 15): HLina[] => [
  L(x, y, x + b, y, t),
  L(x + b, y, x + b, y + h, t),
  L(x + b, y + h, x, y + h, t),
  L(x, y + h, x, y, t),
];
const endar = (l: HLina) => [l.p[0], l.p[1], l.p[l.p.length - 2], l.p[l.p.length - 1]].map((n) => Math.round(n));

test("vikmörk: sjálfgefin gildi og stilling úr JSON — ógild gildi hunsast", () => {
  const v = lesaVikmork('{"smellaM":0.2,"hurd":{"maxM":1.4},"lengjaM":-3,"rugl":5}');
  assert.equal(v.smellaM, 0.2);
  assert.equal(v.hurd.maxM, 1.4);
  assert.equal(v.hurd.minM, SJALFGEFIN_VIKMORK.hurd.minM);
  assert.equal(v.lengjaM, SJALFGEFIN_VIKMORK.lengjaM);
  assert.equal((v as unknown as Record<string, unknown>).rugl, undefined);
  assert.deepEqual(lesaVikmork("ekki json"), SJALFGEFIN_VIKMORK);
});

test("rétta: ±3° verður nákvæmlega 0° / 90° um miðjuna; 5° skáveggur óbreyttur", () => {
  assert.deepEqual(retta([0, 0, 1000, 30], 3), [0, 15, 1000, 15]); // 1,7°
  assert.deepEqual(retta([0, 0, 40, 1000], 3), [20, 0, 20, 1000]); // 2,3° frá lóðréttu
  assert.equal(retta([0, 0, 1000, 90], 3), null); // 5,1°
  assert.equal(retta([0, 0, 1000, 0], 3), null); // þegar beinn
});

test("sameina: samlínu bútar með < 10 cm bili og skörun renna saman; 30 cm bil og ólík tegund ekki", () => {
  const r = sameinaSamlinur([L(0, 0, 300, 0), L(306, 2, 600, 2), L(580, 0, 900, 0), L(1200, 0, 1500, 0), L(1500, 0, 1800, 0, 15, "gler")], 10, 5);
  const veggir = r.butar.filter((b) => !b.tegund);
  assert.equal(veggir.length, 2, JSON.stringify(r.butar));
  const langur = veggir.find((b) => Math.abs(b.p[2] - b.p[0]) > 800)!;
  assert.ok(Math.abs(Math.min(langur.p[0], langur.p[2]) - 0) < 1 && Math.abs(Math.max(langur.p[0], langur.p[2]) - 900) < 1);
  assert.equal(r.horfnir, 2);
  assert.equal(r.butar.filter((b) => b.tegund === "gler").length, 1);
});

test("sameina: súla (40 cm) í 10 cm vegg rennur EKKI saman við hann; tvítekning ofan á fastri línu fer", () => {
  const r = sameinaSamlinur([L(0, 0, 500, 0, 10), L(500, 0, 540, 0, 40), L(540, 0, 900, 0, 10)], 10, 5);
  assert.ok(r.butar.some((b) => b.t === 40), "súlan stendur");
  const fast = [L(0, 300, 1000, 300, 15)];
  const r2 = sameinaSamlinur([L(100, 302, 400, 302, 14), L(0, 600, 300, 600)], 10, 5, fast);
  assert.equal(r2.butar.length, 1);
  assert.equal(r2.butar[0].p[1], 600);
});

test("sameina: bútur sem rennur ekki saman kemur ÓBREYTTUR út — líka langt frá núllpunkti í hópi með örlítið skökkum bút", () => {
  // Fiskislóð 2. hæð 08.10.2026: meðalstefna hópsins (0,05°) hliðraði lóðréttum veggjum um 7–10 díla
  const a = L(3260, 1556, 3260, 3947, 7), b = L(1786, 1917, 1789, 3875, 6);
  const r = sameinaSamlinur([a, b], 7, 4);
  assert.equal(r.horfnir, 0);
  assert.ok(r.butar.some((x) => x.p.join() === a.p.join()), JSON.stringify(r.butar));
  assert.ok(r.butar.some((x) => x.p.join() === b.p.join()), JSON.stringify(r.butar));
});

test("strik-punkt: regluleg röð (langt strik + punktur) fer; veggur með hurðargötum stendur", () => {
  const asalina: HLina[] = [];
  for (let x = 0; x < 2000; x += 260) {
    asalina.push(L(x, 0, x + 200, 0, 5));
    asalina.push(L(x + 220, 0, x + 240, 0, 5));
  }
  const s = strikPunktLinur(asalina, DPM);
  assert.equal(s.size, asalina.length);
  // veggur með þremur hurðum (90 cm göt) — bilin eru utan strik-punkt-bilsins
  const hurdaveggur = [L(0, 500, 300, 500), L(390, 500, 700, 500), L(790, 500, 1100, 500), L(1190, 500, 1500, 500)];
  assert.equal(strikPunktLinur(hurdaveggur, DPM).size, 0);
  // stutt strikalína (falin lína): 60 cm strik, 20 cm bil
  const falin: HLina[] = [];
  for (let y = 0; y < 600; y += 80) falin.push(L(800, y, 800, y + 60, 4));
  assert.equal(strikPunktLinur(falin, DPM).size, falin.length);
});

test("stakir: 30 cm bútur sem tengist engu fer; tengdur í öðrum enda stendur; 80 cm stakur stendur", () => {
  const veggir = [L(0, 0, 1000, 0), L(500, 300, 530, 300), L(1000, 0, 1000, 40), L(200, 600, 280, 600)];
  const st = stakirButar(veggir, [], 50, 4);
  assert.deepEqual([...st], [1]);
});

test("hreinsun: horn smellast (≤ 15 cm), laus endi lengist að þvervegg (≤ 40 cm), 60 cm bil stendur opið", () => {
  const veggir = [
    L(0, 0, 990, 0), // 10 cm frá horninu
    L(1000, 8, 1000, 800), // horn
    L(500, 30, 500, 600), // laus endi 30 cm frá veggnum fyrir ofan → lengist (T)
    L(0, 800, 400, 800),
    L(460, 800, 1000, 800), // 60 cm bil (hurð / op) stendur
  ];
  const r = hreinsaVeggi(veggir, [], DPM);
  const a = r.linur.find((l) => Math.abs(l.p[1]) < 1 && Math.abs(l.p[3]) < 1 && Math.max(l.p[0], l.p[2]) > 900)!;
  assert.ok(a && Math.abs(Math.max(a.p[0], a.p[2]) - 1000) < 1, "lárétti veggurinn nær horninu: " + JSON.stringify(a));
  const b = r.linur.find((l) => Math.abs(l.p[0] - 1000) < 1 && Math.abs(l.p[2] - 1000) < 1)!;
  assert.ok(Math.abs(Math.min(b.p[1], b.p[3])) < 1, "lóðrétti veggurinn nær horninu: " + JSON.stringify(b));
  const t = r.linur.find((l) => Math.abs(l.p[0] - 500) < 1 && Math.abs(l.p[2] - 500) < 1)!;
  assert.ok(Math.abs(Math.min(t.p[1], t.p[3])) < 1, "T: endinn lengdist að veggnum: " + JSON.stringify(t));
  const nedri = r.linur.filter((l) => Math.abs(l.p[1] - 800) < 1 && Math.abs(l.p[3] - 800) < 1);
  assert.equal(nedri.length, 2, "60 cm bilið lokast ekki");
  assert.ok(r.talning.smellt >= 1 && r.talning.lengdir >= 1, JSON.stringify(r.talning));
});

test("hreinsun: fastar línur (Agnars) hreyfast aldrei — nýr veggur smellist AÐ þeim", () => {
  const fast = [L(0, 0, 1000, 0, 15)];
  const ny = [L(300, 12, 300, 500)];
  const r = hreinsaVeggi(ny, fast, DPM);
  assert.equal(r.linur.length, 1);
  assert.ok(Math.abs(Math.min(r.linur[0].p[1], r.linur[0].p[3])) < 1, JSON.stringify(r.linur[0]));
  assert.deepEqual(fast[0].p, [0, 0, 1000, 0]);
});

test("hreinsun: skáveggur (20°) heldur stefnu, næstum lóðréttur réttist, 2 cm brotalína verður bútar", () => {
  const r = hreinsaVeggi([L(0, 0, 940, 342), L(2000, 0, 2030, 800), { p: [3000, 0, 3000, 400, 3400, 400], t: 15 }], [], DPM, { ...SJALFGEFIN_VIKMORK, hillurM: 0 }); // hillusían slökkt: línurnar eru frístandandi
  const ska = r.linur.find((l) => l.p[0] < 100)!;
  assert.ok(Math.abs(Math.atan2(ska.p[3] - ska.p[1], ska.p[2] - ska.p[0]) * (180 / Math.PI) - 20) < 0.1);
  const rettur = r.linur.find((l) => l.p[0] > 1900 && l.p[0] < 2100)!;
  assert.equal(rettur.p[0], rettur.p[2]);
  assert.equal(r.linur.filter((l) => l.p[0] >= 3000).length, 2);
  assert.equal(r.talning.rettir, 1);
});

test("utan húss: lóðarmörk og nágrannahús utan útlínunnar fara; innveggir og útveggir með hurðargati standa", () => {
  const hus = [
    L(0, 0, 1000, 0),
    L(1000, 0, 1000, 800),
    L(1000, 800, 600, 800),
    L(510, 800, 0, 800), // 90 cm hurðargat í útvegg
    L(0, 800, 0, 0),
    L(500, 0, 500, 400), // innveggur
  ];
  const ruslid = [L(-800, -500, 1800, -500, 8), L(2500, 0, 3000, 0), L(2500, 0, 2500, 500)];
  const u = husUtlina([...hus, ...ruslid], DPM);
  assert.equal(u.lokud, true);
  const burt = utanHuss([...hus, ...ruslid], u);
  assert.deepEqual([...burt].sort(), [6, 7, 8]);
});

test("utan húss: raungögn veggjavélarinnar (Breiðhöfði 13, 2018-skönnun) — útlínan lokast ekki, en húsið helst: færri en 10 línur fara", () => {
  // 127 línur sem veggjavélin skilaði 04.11.2026; kvarðinn 49,4 dílar/m (blaðstærð 1:100). Áður fóru 80 af 110 línum út (492 m),
  // því varaleiðin var kassinn utan um minnsta lokaða herbergið.
  const raun = JSON.parse(readFileSync(new URL("./fixtures/veggjavel-breidhofdi-13-2018.json", import.meta.url), "utf8")) as { linur: { p: number[]; t: number; tegund?: HLina["tegund"] }[] };
  const dpm = 49.4;
  const vik = { ...SJALFGEFIN_VIKMORK, stakurM: Math.max(SJALFGEFIN_VIKMORK.stakurM, SJALFGEFIN_VIKMORK.stakurSkonnunM) };
  const hreint = hreinsaVeggi(raun.linur as HLina[], [], dpm, vik).linur;
  const u = husUtlina(hreint, dpm, vik.lokunM);
  assert.equal(u.lokud, false);
  const burt = utanHuss(hreint, u);
  assert.ok(burt.size < 10, "fjarlægðar línur: " + burt.size + " af " + hreint.length);
});

test("húskassi: stærsti veggjaklasinn + 2,5 % spássía; titilreitur (þunnar línur) utan hans", () => {
  const hus = [...ferningur(0, 0, 3000, 2000, 25), L(1500, 0, 1500, 2000, 15)];
  const titill = [...ferningur(5000, 1500, 800, 400, 2), L(5000, 1600, 5800, 1600, 2), L(5000, 1700, 5800, 1700, 2)];
  const k = husKassi([...hus, ...titill], DPM)!;
  assert.ok(k);
  assert.ok(Math.abs(k.x0 - -75) < 1 && Math.abs(k.x1 - 3075) < 1 && Math.abs(k.y0 - -75) < 1 && Math.abs(k.y1 - 2075) < 1, JSON.stringify(k));
});

test("hillur: langar frístandandi línur (rekkar) fara, veggir sem tengjast standa", () => {
  const dpm = 49.4;
  const hus = ferningur(0, 0, 2000, 1500, 12); // 40 x 30 m hús
  const rekkar = [L(500, 100, 500, 1400, 4), L(900, 100, 900, 1400, 4), L(1300, 100, 1300, 1400, 4), L(900, 700, 960, 700, 4)];
  const r = hreinsaVeggi([...hus, ...rekkar], [], dpm);
  assert.equal(r.talning.hillur, 3);
  assert.ok(r.linur.every((l) => !(l.p[0] === l.p[2] && l.p[0] >= 500 && l.p[0] <= 1300)), "enginn rekki eftir");
  const lag = hreinsaVeggi([...hus, ...rekkar], [], dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0 });
  assert.equal(lag.talning.hillur, 0);
});

test("hillur (lota 5): útveggur og brunaveggur sem greiningin tengdi ekki í hornum standa — aðeins rekkaröð fer", () => {
  const dpm = 49.4;
  // 60 × 40 m lager: hornin opin (~1 m bil) eins og þegar þverveggurinn greinist ekki alla leið
  const veggir = [L(50, 0, 2950, 0, 12), L(0, 50, 0, 1950, 12), L(3000, 50, 3000, 1950, 12), L(50, 2000, 2950, 2000, 12), L(1500, 50, 1500, 1950, 12)];
  const rekkar = [600, 800, 1000, 1200].map((x) => L(x, 300, x, 1700, 4));
  const r = hreinsaVeggi([...veggir, ...rekkar], [], dpm);
  assert.equal(r.talning.hillur, 4, "rekkaröðin fer");
  for (const v of veggir)
    assert.ok(r.linur.some((l) => Math.abs(l.p[0] - v.p[0]) < 30 && Math.abs(l.p[1] - v.p[1]) < 30), `veggur ${v.p.join(",")} stendur`);
  // gamla reglan (hillurSystkini 0) felldi útveggina og brunavegginn líka
  const gamla = hreinsaVeggi([...veggir, ...rekkar], [], dpm, { ...SJALFGEFIN_VIKMORK, hillurSystkini: 0, hillurEinarUndirM: 0 });
  assert.ok(gamla.talning.hillur > 4);
});

test("hillur: raungögn Breiðhöfða 13 (2018-skönnun) — engin frístandandi lína ≥ 6 m eftir hreinsun, ytri veggur hússins stendur", () => {
  const raun = JSON.parse(readFileSync(new URL("./fixtures/veggjavel-breidhofdi-13-2018.json", import.meta.url), "utf8")) as { linur: HLina[] };
  const dpm = 49.4;
  const vik = { ...SJALFGEFIN_VIKMORK, stakurM: Math.max(SJALFGEFIN_VIKMORK.stakurM, SJALFGEFIN_VIKMORK.stakurSkonnunM) };
  const r = hreinsaVeggi(raun.linur, [], dpm, vik);
  assert.ok(r.talning.hillur >= 6, "hillur fjarlægðar: " + r.talning.hillur);
  // Engin rekkaröð eftir. Stakur frístandandi langur bútur (≥ 12 m) má standa — hann gæti verið útveggur sem greiningin
  // tengdi ekki í hornum (lota 5, 17.11.2026: gamla reglan felldi útveggi og brunaveggi iðnaðarhúsa).
  const v = SJALFGEFIN_VIKMORK;
  assert.equal(hillurButar(r.linur, [], v.hillurM * dpm, v.hillurTengingM * dpm, v.hillurSystkini, v.hillurRodM * dpm, v.hillurEinarUndirM * dpm).size, 0);
  assert.ok(hillurButar(r.linur, [], 6 * dpm, 0.15 * dpm).size <= 1, "fleiri en einn stakur langur bútur eftir");
  assert.ok(r.linur.length >= 80, "of fáar línur eftir: " + r.linur.length);
});

test("utan húss: raungögn 2. hæðar (Breiðhöfði 13) — stærsti klasinn er skrifstofuhornið, en þungu klasarnir halda húsinu", () => {
  // 78 línur veggjavélarinnar 05.11.2026. Áður fóru 41 af 66 línum sem „utan húss": húskassinn náði aðeins yfir
  // skrifstofuhornið (flestir stuttir þykkir veggir) því ytri veggir lagersins voru hvorki 20 % af þeim klasa né innan 4 m.
  const raun = JSON.parse(readFileSync(new URL("./fixtures/veggjavel-breidhofdi-13-2018-2h.json", import.meta.url), "utf8")) as { linur: HLina[] };
  const dpm = 49.4;
  const vik = { ...SJALFGEFIN_VIKMORK, stakurM: Math.max(SJALFGEFIN_VIKMORK.stakurM, SJALFGEFIN_VIKMORK.stakurSkonnunM) };
  const hreint = hreinsaVeggi(raun.linur, [], dpm, vik).linur;
  const k = husKassi(hreint, dpm, { spassia: 0.02 })!;
  const br = (k.x1 - k.x0) / dpm, hae = (k.y1 - k.y0) / dpm;
  assert.ok(br > 60 && br < 80, "húskassinn nær yfir allt húsið, ekki bara hornið, og ekki út fyrir blaðið: " + Math.round(br) + " m");
  assert.ok(hae > 40 && hae < 60, "hæð kassans: " + Math.round(hae) + " m");
  const u = husUtlina(hreint, dpm, vik.lokunM);
  assert.equal(u.lokud, false);
  const burt = utanHuss(hreint, u);
  assert.ok(burt.size <= 10, "fjarlægðar línur: " + burt.size + " af " + hreint.length);
});

test("skekkja blaðsins: skakkt blað mælist og veggirnir réttast eftir því, beint blað mælist 0", () => {
  const dpm = 50;
  const sk = -0.6, r = (sk * Math.PI) / 180;
  const sn = (x: number, y: number): [number, number] => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  // tíu langir veggir á skökku blaði, hver með örlitlu viðbótarfrávki
  const skakkt: HLina[] = [];
  for (let i = 0; i < 6; i++) {
    const a = sn(100, 100 + i * 300), b = sn(1600 + (i % 2) * 4, 100 + i * 300 + (i % 2 ? 3 : -2));
    skakkt.push(L(a[0], a[1], b[0], b[1]));
  }
  for (let i = 0; i < 4; i++) {
    const a = sn(200 + i * 400, 100), b = sn(200 + i * 400 + 2, 1600);
    skakkt.push(L(a[0], a[1], b[0], b[1]));
  }
  const m = maelaSkekkju(skakkt, dpm);
  assert.ok(Math.abs(m - sk) < 0.25, "mæld skekkja " + m.toFixed(2) + "°");
  const h = hreinsaVeggi(skakkt, [], dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0 });
  assert.ok(Math.abs(h.talning.skekkja - sk) < 0.25, JSON.stringify(h.talning));
  // réttir veggir halda hallanum (ekki snúnir í nákvæmlega 0°)
  const lar = h.linur.find((l) => Math.abs(l.p[2] - l.p[0]) > Math.abs(l.p[3] - l.p[1]))!;
  const g = (Math.atan2(lar.p[3] - lar.p[1], lar.p[2] - lar.p[0]) * 180) / Math.PI;
  assert.ok(Math.abs(g - sk) < 0.15, "veggurinn fylgir blaðinu: " + g.toFixed(2) + "°");
  // beint blað: engin skekkja, og veggir verða nákvæmlega láréttir
  const beint = hreinsaVeggi([L(0, 0, 1500, 4), L(0, 400, 1500, -3), L(300, 0, 302, 1500), L(800, 0, 798, 1500), L(0, 800, 1500, 2), L(1200, 0, 1201, 1500)], [], dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0 });
  assert.equal(beint.talning.skekkja, 0);
  assert.equal(beint.linur[0].p[1], beint.linur[0].p[3]);
});

test("skekkja: notandinn getur sett hana sjálfur (skekkjaGradur) og 0 slekkur á mælingunni", () => {
  const dpm = 50;
  const sk = -0.6, r = (sk * Math.PI) / 180;
  const sn = (x: number, y: number): [number, number] => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  const linur: HLina[] = [];
  for (let i = 0; i < 8; i++) {
    const a = sn(100, 100 + i * 220), b = sn(1600, 100 + i * 220 + 3);
    linur.push(L(a[0], a[1], b[0], b[1]));
  }
  const med0 = hreinsaVeggi(linur, [], dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0, skekkjaGradur: 0 });
  assert.equal(med0.talning.skekkja, 0);
  assert.equal(med0.linur[0].p[1], med0.linur[0].p[3], "með skekkju 0 verða veggirnir nákvæmlega láréttir");
  const sett = hreinsaVeggi(linur, [], dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0, skekkjaGradur: -0.6 });
  assert.equal(sett.talning.skekkja, -0.6);
  assert.notEqual(sett.linur[0].p[1], sett.linur[0].p[3]);
});

test("húskassi: þungareglan hleypir hvorki titilreit, nágrannahúsi né ásalínum inn (Lisbeth 05.11.2026)", () => {
  const dpm = 50;
  const hus = [...ferningur(0, 0, 1500, 1000, 25), L(700, 0, 700, 1000, 15), L(0, 500, 1500, 500, 15)];
  const innan = (k: { x0: number; y0: number; x1: number; y1: number }, r: { x0: number; y0: number; x1: number; y1: number }) =>
    k.x0 <= r.x0 && k.y0 <= r.y0 && k.x1 >= r.x1 && k.y1 >= r.y1;
  // titilreitur 20 m til hliðar: kassi úr hárlínum með sjö textaröðum
  const titill = [...ferningur(2500, 400, 400, 200, 2), ...Array.from({ length: 7 }, (_, i) => L(2520, 430 + i * 22, 2880, 430 + i * 22, 2))];
  const kT = husKassi([...hus, ...titill], dpm)!;
  assert.ok(!innan(kT, { x0: 2500, y0: 400, x1: 2900, y1: 600 }), "titilreitur utan kassans: " + JSON.stringify(kT));
  // fjórar langar ásalínur 5 m fyrir ofan húsið
  const asar = Array.from({ length: 4 }, (_, i) => L(-200, -250 - i * 40, 2000, -250 - i * 40, 1));
  const kA = husKassi([...hus, ...asar], dpm)!;
  assert.ok(kA.y0 > -250, "ásalínur utan kassans: " + JSON.stringify(kA));
  // nágrannahús 20 m til hliðar, þykkir veggir en minna en 8 % af þunga hússins
  const nagr = ferningur(2600, 0, 300, 250, 20);
  const kN = husKassi([...hus, ...nagr], dpm)!;
  assert.ok(!innan(kN, { x0: 2600, y0: 0, x1: 2900, y1: 250 }), "nágrannahús utan kassans: " + JSON.stringify(kN));
});

test("skekkja: veggir Agnars eru mældir með — nógu langir ásréttir veggir hans ráða og halda nýjum veggjum ásréttum", () => {
  const dpm = 50;
  const sk = -0.6, r = (sk * Math.PI) / 180;
  const sn = (x: number, y: number): [number, number] => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  const nyjar: HLina[] = [];
  for (let i = 0; i < 8; i++) {
    const a = sn(100, 100 + i * 220), b = sn(1600, 100 + i * 220 + 3);
    nyjar.push(L(a[0], a[1], b[0], b[1]));
  }
  // Agnar hefur teiknað þrjá langa ásrétta veggi: þeir vega þyngra en skakka mælingin
  const fastar = [L(0, 0, 3000, 0), L(0, 1800, 3000, 1800), L(0, 0, 0, 1800)];
  // stuttir fastir veggir breyta engu (miðgildið liggur áfram í skakka hópnum) — en langir ásréttir veggir Agnars ráða
  const med = hreinsaVeggi(nyjar, fastar, dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0 });
  assert.ok(Math.abs(med.talning.skekkja - sk) < 0.25, "fáir stuttir fastir veggir ráða ekki: " + med.talning.skekkja);
  const langir = [L(0, 0, 9000, 0), L(0, 1800, 9000, 1800), L(0, 3600, 9000, 3600)];
  const radandi = hreinsaVeggi(nyjar, langir, dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0 });
  assert.equal(radandi.talning.skekkja, 0, "ásréttir veggir Agnars ráða: " + radandi.talning.skekkja);
  assert.deepEqual(fastar[0].p, [0, 0, 3000, 0], "fastar línur hreyfast aldrei");
});

test("húskassi: lítil álma með veggjaþykkum línum kemst inn, blaðrammi og hárfín lóðarmörk ekki (Lisbeth 05.11.2026)", () => {
  const dpm = 50;
  const hus = [...ferningur(0, 0, 1500, 1000, 25), L(700, 0, 700, 1000, 15)];
  const innan = (k: { x0: number; y0: number; x1: number; y1: number }, r: { x0: number; y0: number; x1: number; y1: number }) =>
    k.x0 <= r.x0 && k.y0 <= r.y0 && k.x1 >= r.x1 && k.y1 >= r.y1;
  // 8 × 6 m inngangsskúr úr 20 cm veggjum, 2 m frá húsinu — Á að komast inn
  const alma = ferningur(1600, 200, 400, 300, 20);
  const kA = husKassi([...hus, ...alma], dpm)!;
  assert.ok(innan(kA, { x0: 1600, y0: 200, x1: 2000, y1: 500 }), "lítil álma inni í kassanum: " + JSON.stringify(kA));
  // blaðrammi (hárlína) utan um allt — má EKKI stækka kassann
  const rammi = ferningur(-400, -400, 3000, 2000, 2);
  const kR = husKassi([...hus, ...rammi], dpm)!;
  assert.ok(kR.x1 - kR.x0 < 1800, "blaðrammi utan kassans: " + JSON.stringify(kR));
  // hárfín lóðarmörk sem umlykja húsið
  const lod = ferningur(-300, -300, 2600, 1800, 3);
  const kL = husKassi([...hus, ...lod], dpm)!;
  assert.ok(kL.x1 - kL.x0 < 1800, "hárfín lóðarmörk utan kassans: " + JSON.stringify(kL));
});

test("skekkja: aðeins handvirkt gildi blaðsins gengur fyrir — mælt gildi læsir ekki mælingunni", () => {
  const dpm = 50;
  const sk = -0.6, r = (sk * Math.PI) / 180;
  const sn = (x: number, y: number): [number, number] => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  const nyjar: HLina[] = [];
  for (let i = 0; i < 8; i++) {
    const a = sn(100, 100 + i * 220), b = sn(1600, 100 + i * 220 + 3);
    nyjar.push(L(a[0], a[1], b[0], b[1]));
  }
  // Agnar hefur teiknað langa ásrétta veggi: mælingin verður að fá að keyra svo þeir ráði
  const langir = [L(0, 0, 9000, 0), L(0, 1800, 9000, 1800), L(0, 3600, 9000, 3600)];
  const maelt = hreinsaVeggi(nyjar, langir, dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0 });
  assert.equal(maelt.talning.skekkja, 0, "mælingin keyrir og veggir Agnars ráða");
  // handvirkt gildi á blaðinu (skekkjaGradur) gengur fyrir og mælingin keyrir ekki
  const handvirkt = hreinsaVeggi(nyjar, langir, dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0, skekkjaGradur: -0.6 });
  assert.equal(handvirkt.talning.skekkja, -0.6, "handvirkt gildi ræður");
});

test("skekkja: 45 % fastar ráða EKKI (miðgildið er vegið með lengd — þröskuldurinn er helmingur)", () => {
  const dpm = 50;
  const sk = -0.6, r = (sk * Math.PI) / 180;
  const sn = (x: number, y: number): [number, number] => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  const nyjar: HLina[] = [];
  for (let i = 0; i < 10; i++) {
    const a = sn(100, 100 + i * 200), b = sn(1600, 100 + i * 200 + 3);
    nyjar.push(L(a[0], a[1], b[0], b[1]));
  }
  const nyLengd = 10 * 1500;
  // fastar ~45 % af heildarlengd: 4 × 3000 = 12.000 á móti 15.000
  const f45 = [L(0, 0, 3000, 0), L(0, 500, 3000, 500), L(0, 1000, 3000, 1000), L(0, 1500, 3000, 1500)];
  assert.ok(Math.abs(4 * 3000 / (nyLengd + 4 * 3000) - 0.44) < 0.02);
  assert.ok(Math.abs(hreinsaVeggi(nyjar, f45, dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0 }).talning.skekkja - sk) < 0.25, "45 % duga ekki");
  // 55 %: 6 × 3000 = 18.000 á móti 15.000
  const f55 = [...f45, L(0, 2000, 3000, 2000), L(0, 2500, 3000, 2500)];
  assert.equal(hreinsaVeggi(nyjar, f55, dpm, { ...SJALFGEFIN_VIKMORK, hillurM: 0 }).talning.skekkja, 0, "55 % ráða");
});

// ── handteiknuð útlína hússins (Agnar 06.11.2026: „ég vil að 2. hæð virki … þoli ekki að hafa læst") ─────────────────────

test("handteiknuð útlína: gild/ógild er lesin rétt, ógild fellur á vélina", () => {
  assert.deepEqual(lesaHandUtlinu([0, 0, 10, 0, 10, 10]), [0, 0, 10, 0, 10, 10]);
  assert.equal(lesaHandUtlinu([0, 0, 10, 0]), null, "tvö horn eru ekki útlína");
  assert.equal(lesaHandUtlinu([0, 0, 10, 0, 10]), null, "oddatala er ekki hnit");
  assert.equal(lesaHandUtlinu([0, 0, 10, NaN, 10, 10]), null);
  assert.equal(lesaHandUtlinu(null), null);
  assert.equal(lesaHandUtlinu("x"), null);
});

test("punktIFjolhyrningi: kúpt og íhvolf margstika", () => {
  const ferningur2 = [0, 0, 100, 0, 100, 100, 0, 100];
  assert.ok(punktIFjolhyrningi(50, 50, ferningur2));
  assert.ok(!punktIFjolhyrningi(150, 50, ferningur2));
  // L-laga hús: hornið uppi til hægri vantar
  const el = [0, 0, 100, 0, 100, 40, 40, 40, 40, 100, 0, 100];
  assert.ok(punktIFjolhyrningi(20, 80, el), "inni í leggnum");
  assert.ok(!punktIFjolhyrningi(80, 80, el), "í hornskarðinu sem er utan húss");
});

test("handteiknuð útlína gengur ALLTAF fyrir — líka þegar vélin hefði getað lokað útlínunni", () => {
  // lokað hús 0..1000 × 0..600, plús stakur veggur langt utan þess
  const hus = ferningur(0, 0, 1000, 600);
  const nagranni = L(2000, 0, 2400, 0);
  const vel = husUtlina([...hus, nagranni], DPM);
  assert.ok(vel.lokud && !vel.handvirk, "vélin finnur lokaða útlínu");
  assert.ok(vel.inni(500, 300));
  // Agnar teiknar útlínu utan um BARA vesturhelminginn (hann ræður hvað telst húsið)
  const hand = husUtlina([...hus, nagranni], DPM, undefined, undefined, [0, 0, 500, 0, 500, 600, 0, 600]);
  assert.ok(hand.handvirk && hand.lokud);
  assert.ok(hand.inni(250, 300), "vesturhelmingur er inni");
  assert.ok(!hand.inni(750, 300), "austurhelmingur er UTAN húss því Agnar sagði það, þótt vélin sæi hann sem hluta hússins");
  assert.deepEqual(hand.kassi, { x0: 0, y0: 0, x1: 500, y1: 600 });
});

test("handteiknuð útlína: veggur á jaðrinum fer ekki þótt hann liggi örlítið utan við hana", () => {
  const sp = HAND_SPASSIA_M * DPM; // 30 einingar
  const hand = [0, 0, 1000, 0, 1000, 600, 0, 600];
  const hus = husUtlina([], DPM, undefined, undefined, hand);
  // útveggur 20 cm utan við útlínuna (teiknuð með augunum) — innan svigrúmsins
  const utveggur = L(0, -20, 1000, -20);
  // 2 m utan við — raunverulega utan húss
  const lodarmork = L(0, -200, 1000, -200);
  const burt = utanHuss([utveggur, lodarmork], hus);
  assert.ok(!burt.has(0), "útveggurinn er EKKI fjarlægður");
  assert.ok(burt.has(1), "lóðarmörk 2 m utan útlínunnar eru fjarlægð");
  assert.ok(sp > 20 && sp < 200, "prófið mælir rétt svigrúm");
});

test("handteiknuð útlína: 2. hæðar-tilfellið — útlína vélarinnar lokast ekki, handteiknuð gerir það", () => {
  // opið hús: vantar austurvegginn (stórt op án hurðar) — vélin getur ekki lokað útlínunni
  const opid = [L(0, 0, 1000, 0), L(0, 600, 1000, 600), L(0, 0, 0, 600)];
  const vel = husUtlina(opid, DPM);
  assert.ok(!vel.lokud, "vélin: útlínan lokaðist ekki (aðeins kassinn)");
  const hand = husUtlina(opid, DPM, undefined, undefined, [0, 0, 1000, 0, 1000, 600, 0, 600]);
  assert.ok(hand.lokud && hand.handvirk, "handteiknuð: lokuð");
  assert.ok(hand.inni(500, 300));
  assert.ok(!hand.inni(1500, 300), "og það sem er utan hennar er utan húss");
});

test("kassar (lota 5, umferð 3): einangruð smurgryfja (lokaður mjór kassi) og bíll (smár opinn hópur) fara — kassi við vegg og stakur veggur standa", () => {
  const dpm = 50, t = 8;
  const L = (x0: number, y0: number, x1: number, y1: number): HLina => ({ p: [x0, y0, x1, y1], t });
  const hus = [L(0, 0, 3000, 0), L(3000, 0, 3000, 1500), L(3000, 1500, 0, 1500), L(0, 1500, 0, 0)];
  const gryfja = [L(500, 300, 500, 1500 - 300), L(570, 300, 570, 1200), L(500, 300, 570, 300), L(500, 1200, 570, 1200)]; // 18 × 1,4 m
  const bill = [L(1500, 400, 1720, 400), L(1500, 480, 1720, 480), L(1500, 400, 1500, 470), L(1730, 410, 1730, 480)]; // 4,4 × 1,6 m, opinn
  const vidVegg = [L(2600, 0, 2600, 400), L(2680, 0, 2680, 400), L(2600, 400, 2680, 400)]; // skápur upp við útvegg
  const stakur = [L(1000, 1000, 1400, 1000)];
  const k = kassaButar([...hus, ...gryfja, ...bill, ...vidVegg, ...stakur], [], 0.15 * dpm, 0.5 * dpm, 2.5 * dpm, 6 * dpm, 4);
  const vis = (fyrsti: number, n: number) => Array.from({ length: n }, (_, i) => fyrsti + i);
  for (const i of vis(4, 4)) assert.ok(k.has(i), "gryfjan fer (" + i + ")");
  for (const i of vis(8, 4)) assert.ok(k.has(i), "bíllinn fer (" + i + ")");
  for (const i of [...vis(0, 4), ...vis(12, 3), 15]) assert.ok(!k.has(i), "stendur (" + i + ")");
  // og í heildarhreinsuninni
  const h = hreinsaVeggi([...hus, ...gryfja, ...vidVegg], [], dpm);
  assert.ok((h.talning.kassar ?? 0) >= 4, JSON.stringify(h.talning));
  assert.ok(!h.linur.some((l) => l.p[0] > 450 && l.p[0] < 620 && l.p[1] > 250), "engin lína gryfjunnar eftir");
});

test("útstæðar línur (lota 5, umferð 3): áslína sem stendur út úr útvegg fer; veggur sem rann saman við hana er skorinn við útlínuna", () => {
  const dpm = 50, t = 8;
  const L = (x0: number, y0: number, x1: number, y1: number): HLina => ({ p: [x0, y0, x1, y1], t });
  const hus = [L(0, 0, 1000, 0), L(1000, 0, 1000, 600), L(1000, 600, 0, 600), L(0, 600, 0, 0), L(500, 0, 500, 300)];
  const as = L(200, 600, 200, 850); // 5 m út úr neðri útveggnum
  const eldveggur = L(700, 0, 700, 800); // innveggur sem rann saman við áslínu 4 m niður fyrir húsið
  const allar = [...hus, as, eldveggur];
  const u = husUtlina(allar, dpm);
  assert.ok(u.lokud);
  const D = 0.95 * dpm;
  const burt = utanHuss(allar, u, D);
  assert.ok(burt.has(5), "áslínan fer");
  for (const i of [0, 1, 2, 3, 4, 6]) assert.ok(!burt.has(i), "stendur (" + i + ")");
  assert.equal(utanHuss(allar, u).size, 0, "án útstæðuprófsins fer ekkert (útlínan nær utan um línurnar)");
  const sk = skeraUtstaedaEnda(allar, u, D, 0.25 * dpm, 0.5 * dpm);
  const e = sk.linur[6].p;
  assert.ok(e[3] <= 600 + 0.5 * dpm && e[3] >= 600 - 0.5 * dpm, "eldveggurinn endar við útvegginn: " + e.join(","));
  assert.deepEqual(sk.linur[1].p, allar[1].p, "útveggur óbreyttur");
});

test("húskassi: veggjaþykk lóðarmörk sem umlykja húsið eru mörk, ekki álma (7663bfd9)", () => {
  const dpm = 50;
  // 30 × 20 m hús með 30 cm veggjum, lóðarmörk teiknuð 8 cm þykk 6 m utan við
  const hus = [...ferningur(0, 0, 1500, 1000, 15), L(700, 0, 700, 1000, 12)];
  const lod = ferningur(-300, -300, 2100, 1600, 4);
  const k = husKassi([...hus, ...lod], dpm)!;
  assert.ok(k.x1 - k.x0 < 1800, "lóðarmörkin utan kassans: " + JSON.stringify(k));
  // lítið hús á stórri lóð: mörkin bera meiri flöt en húsið og mega samt ekki verða aðalklasinn
  const litid = ferningur(1000, 1000, 600, 500, 12);
  const stor = ferningur(0, 0, 3000, 2500, 4);
  const k2 = husKassi([...litid, ...stor], dpm)!;
  assert.ok(k2.x1 - k2.x0 < 800, "kassinn er um húsið, ekki lóðina: " + JSON.stringify(k2));
  // þykkir útveggir umhverfis þykkari innri kjarna eru húsið sjálft, ekki mörk
  const utveggir = ferningur(0, 0, 1500, 1000, 10);
  const kjarni = ferningur(500, 300, 500, 400, 20);
  const k3 = husKassi([...utveggir, ...kjarni], dpm)!;
  assert.ok(k3.x1 - k3.x0 >= 1500, "útveggirnir standa: " + JSON.stringify(k3));
});

test("húskassi: aðskilið jafnstórt hús 25 m frá er annað hús; brot af sama húsi eru það ekki (7663bfd9)", () => {
  const dpm = 50;
  const hus = ferningur(0, 0, 1500, 1000, 15);
  const nagranni = ferningur(2750, 0, 1500, 1000, 15);
  const k = husKassi([...hus, ...nagranni], dpm)!;
  assert.ok(k.x1 < 1600, "nágrannahúsið utan kassans: " + JSON.stringify(k));
  // tveir útveggir í sömu fjarlægð (vöruhús sem greiningin tengdi ekki, sbr. Breiðhöfða 13) haldast með
  const brot = [L(2750, 0, 4250, 0, 15), L(4250, 0, 4250, 1000, 15)];
  const kB = husKassi([...hus, ...brot], dpm)!;
  assert.ok(kB.x1 > 4200, "útveggjabrotin haldast: " + JSON.stringify(kB));
});

test("húskassi: 6 × 5 m álma við stórt hús kemst inn; þunnlínu-kassi gerir það ekki (7663bfd9)", () => {
  const dpm = 50;
  const hus = ferningur(0, 0, 3000, 2000, 15); // 60 × 40 m
  const alma = ferningur(3100, 200, 300, 250, 10); // 6 × 5 m, 20 cm veggir, 2 m frá — undir 20 % og 8 % mörkunum
  const k = husKassi([...hus, ...alma], dpm)!;
  assert.ok(k.x1 >= 3400, "álman inni: " + JSON.stringify(k));
  const thunnur = ferningur(3100, 200, 300, 250, 4);
  const kT = husKassi([...hus, ...thunnur], dpm)!;
  assert.ok(kT.x1 < 3200, "þunnur kassi utan: " + JSON.stringify(kT));
});

// ── húskassi, seinni umferð (7663bfd9): veggjaþykk lóðarmörk, opið nágrannahús og þunn álma ──────────────────────────────

/** Þykktin sem efsti fjórðungur af lengd línanna nær — „útveggjaþykkt" settsins (sama mæling og í husKassi). */
function utveggjaThykkt(linur: HLina[]): number {
  const r = [...linur].sort((a, b) => b.t - a.t);
  const heild = r.reduce((s, l) => s + lengdLinu(l.p), 0);
  let sum = 0;
  for (const l of r) {
    sum += lengdLinu(l.p);
    if (sum >= heild * 0.25) return l.t;
  }
  return 0;
}
const mynd = (k: { x0: number; y0: number; x1: number; y1: number } | null) => (k ? [k.x0, k.y0, k.x1, k.y1].map((n) => Math.round(n)) : null);
const lesaSett = (nafn: string) => JSON.parse(readFileSync(new URL(`./fixtures/${nafn}`, import.meta.url), "utf8")) as { dpm: number; linur: HLina[] };
/** Raungögn sem sannleikur: leiðréttir veggir Agnars á fjórum hæðum (dílar frummyndar). */
const RAUNSETT = [
  { nafn: "R1", ...lesaSett("veggjamaeling/R1.json") },
  { nafn: "R2", ...lesaSett("veggjamaeling/R2.json") },
  { nafn: "R3", ...lesaSett("veggjamaeling/R3.json") },
  { nafn: "R4", ...lesaSett("veggjamaeling/R4.json") },
];

test("húskassi: veggjaþykk lóðarmörk (12–16 cm) um heila byggingu eru mörk — líka lítið hús á stórri lóð (7663bfd9)", () => {
  const dpm = 50;
  // 30 × 20 m hús með 30 cm útveggjum og 24 cm innveggjum; lóðin 6 m utan við, teiknuð 12, 14 og 16 cm þykk
  const hus = [...ferningur(0, 0, 1500, 1000, 15), L(700, 0, 700, 1000, 12), L(0, 500, 700, 500, 12)];
  for (const t of [6, 7, 8]) {
    const k = husKassi([...hus, ...ferningur(-300, -300, 2100, 1600, t)], dpm)!;
    assert.deepEqual(mynd(k), mynd(husKassi(hus, dpm)), `lóð ${t * 2} cm utan kassans: ${JSON.stringify(k)}`);
  }
  // lóðin ófullkomin (þrjár hliðar) er líka mörk
  const thrjarHlidar = [L(-300, -300, 2100, -300, 8), L(2100, -300, 2100, 1300, 8), L(2100, 1300, -300, 1300, 8)];
  assert.ok(husKassi([...hus, ...thrjarHlidar], dpm)!.x1 < 1700, "lóð úr þrem hliðum utan kassans");
  // 12 × 10 m hús á 60 × 50 m lóð: mörkin bera meiri flöt en húsið og mega samt ekki ráða
  const litid = [...ferningur(1000, 1000, 600, 500, 15), L(1300, 1000, 1300, 1500, 12)];
  const k2 = husKassi([...litid, ...ferningur(0, 0, 3000, 2500, 7)], dpm)!;
  assert.ok(k2.x1 - k2.x0 < 800 && k2.y1 - k2.y0 < 700, "kassinn er um húsið, ekki lóðina: " + JSON.stringify(k2));
  // þykkir útveggir (20 cm) um þykkari kjarna (40 cm) eru húsið sjálft, ekki lóð — þakið á þykktinni er 18 cm
  const k3 = husKassi([...ferningur(0, 0, 1500, 1000, 10), ...ferningur(500, 300, 500, 400, 20)], dpm)!;
  assert.ok(k3.x1 - k3.x0 >= 1500, "útveggirnir standa: " + JSON.stringify(k3));
  // umlykjandi klasi sem er jafnþykkur húsinu er ekki lóð (hún er teiknuð þynnri en útveggirnir)
  const jafn = husKassi([...ferningur(0, 0, 1500, 1000, 8), ...ferningur(-300, -300, 2100, 1600, 8)], dpm)!;
  assert.ok(jafn.x1 - jafn.x0 >= 2100, "jafnþykkt umlykjandi klasi er ekki lóð: " + JSON.stringify(jafn));
});

test("húskassi: lóðarmörk teiknuð 6 m utan við RAUNVEGGI fjögurra hæða komast ekki inn (7663bfd9)", () => {
  for (const s of RAUNSETT) {
    const grunnur = husKassi(s.linur, s.dpm, { spassia: 0.02 });
    assert.ok(grunnur, s.nafn);
    const ps = s.linur.flatMap((l) => l.p);
    const xs = ps.filter((_, i) => i % 2 === 0), ys = ps.filter((_, i) => i % 2 === 1), m = 6 * s.dpm;
    // veggjaþykk lóð: 55 % af útveggjaþykkt hússins
    const t = 0.55 * utveggjaThykkt(s.linur);
    const lod = ferningur(Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) - Math.min(...xs) + 2 * m, Math.max(...ys) - Math.min(...ys) + 2 * m, t);
    assert.deepEqual(mynd(husKassi([...s.linur, ...lod], s.dpm, { spassia: 0.02 })), mynd(grunnur), `${s.nafn}: lóð með þykkt ${t.toFixed(1)} dílar utan kassans`);
  }
});

test("húskassi: opið nágrannahús (blaðið klippir það) með vegg að aðalhúsinu er annað hús; brot af sama húsi sem er opið að húsinu er það ekki (7663bfd9)", () => {
  const dpm = 50;
  const hus = [...ferningur(0, 0, 1500, 1000, 15), L(700, 0, 700, 1000, 12)];
  const grunnur = mynd(husKassi(hus, dpm));
  const vinstri = L(2750, 0, 2750, 1000), efri = L(2750, 0, 4250, 0), nedri = L(2750, 1000, 4250, 1000), haegri = L(4250, 0, 4250, 1000);
  // þrjár hliðar sjást, hliðin að húsinu er veggur (vantar hægri hlið: blaðbrún)
  assert.deepEqual(mynd(husKassi([...hus, vinstri, efri, nedri], dpm)), grunnur, "opið hús utan kassans");
  // tvær hliðar sjást: veggur að húsinu og ein hlið
  assert.deepEqual(mynd(husKassi([...hus, vinstri, efri], dpm)), grunnur, "L með vegg að húsinu utan kassans");
  // dyr (1,5 m gat) á veggnum að húsinu: hliðin er enn þakin og telst veggur
  assert.deepEqual(mynd(husKassi([...hus, L(2750, 0, 2750, 450), L(2750, 525, 2750, 1000), efri, nedri], dpm)), grunnur, "vegg að húsinu með hurðargati");
  // brot sama húss: tvær hliðar en hliðin að húsinu opin — haldast með (útveggir vöruhúss sem greiningin tengdi ekki)
  assert.ok(husKassi([...hus, efri, haegri], dpm)!.x1 > 4200, "brot (efri + hægri) haldast");
  assert.ok(husKassi([...hus, efri, haegri, nedri], dpm)!.x1 > 4200, "U opið að húsinu heldur sér");
});

test("húskassi: opið nágrannahús við RAUNVEGGI — kassinn helst um húsið, brot opið að húsinu heldur sér (7663bfd9)", () => {
  // R1, R2, R3: veggir Agnars; nágranninn er 25 m til hægri, 80 % af stærð hússins, með útveggjaþykkt þess
  for (const s of RAUNSETT.filter((r) => ["R1", "R2", "R3"].includes(r.nafn))) {
    const g = husKassi(s.linur, s.dpm, { spassia: 0 })!;
    const w = g.x1 - g.x0, h = g.y1 - g.y0, t = Math.max(utveggjaThykkt(s.linur), 4);
    const x0 = g.x1 + 25 * s.dpm, y0 = g.y0 + h * 0.1, b = w * 0.8, d = h * 0.8;
    const opid = [L(x0, y0, x0 + b, y0, t), L(x0, y0 + d, x0 + b, y0 + d, t), L(x0, y0, x0, y0 + d, t)]; // veggur að húsinu, hægri hlið vantar
    assert.deepEqual(mynd(husKassi([...s.linur, ...opid], s.dpm, { spassia: 0 })), mynd(g), `${s.nafn}: opið nágrannahús utan kassans`);
    const brot = [L(x0, y0, x0 + b, y0, t), L(x0, y0 + d, x0 + b, y0 + d, t), L(x0 + b, y0, x0 + b, y0 + d, t)]; // hliðin að húsinu opin
    assert.ok(husKassi([...s.linur, ...brot], s.dpm, { spassia: 0 })!.x1 >= x0 + b, `${s.nafn}: brot sama húss helst með`);
  }
});

test("húskassi: þunn álma sem hallar sér að húsinu (veggir á þrem hliðum, opin að húsinu) kemst inn; lokaður þunnur kassi og hárlínur ekki (7663bfd9)", () => {
  const dpm = 50;
  const stort = ferningur(0, 0, 3000, 2000, 15); // 60 × 40 m, 30 cm útveggir
  // 6 × 5 m álma 2 m frá húsinu, veggir 8–16 cm: lokast af útvegg hússins
  for (const t of [4, 5, 6, 8]) {
    const alma = [L(3100, 200, 3400, 200, t), L(3400, 200, 3400, 450, t), L(3400, 450, 3100, 450, t)];
    const k = husKassi([...stort, ...alma], dpm)!;
    assert.ok(k.x1 >= 3400, `þunn álma (${t * 2} cm) inni: ${JSON.stringify(k)}`);
  }
  // 2 m frá húsinu, á hlið sem snýr upp
  const uppi = [L(500, -400, 500, -100, 4), L(500, -400, 800, -400, 4), L(800, -400, 800, -100, 4)];
  assert.ok(husKassi([...stort, ...uppi], dpm)!.y0 <= -400, "álma ofan við húsið, opin niður að því");
  // hús með þunna veggi líka (20 cm): álma með 10 cm veggjum
  const thunnt = [...ferningur(0, 0, 3000, 2000, 10), L(3100, 200, 3400, 200, 5), L(3400, 200, 3400, 450, 5), L(3400, 450, 3100, 450, 5)];
  assert.ok(husKassi(thunnt, dpm)!.x1 >= 3400, "þunn álma við þunnt hús");
  // lokaður þunnur kassi (gámur, húsgögn, titilreitur) með vegg að húsinu kemst EKKI inn
  assert.ok(husKassi([...stort, ...ferningur(3100, 200, 300, 250, 4)], dpm)!.x1 < 3200, "lokaður þunnur kassi utan");
  // hárlínu-U (málsetning með útdráttarlínum) er undir 7 cm gólfinu
  const mals = [L(3100, 200, 3400, 200, 1.5), L(3400, 200, 3400, 450, 1.5), L(3400, 450, 3100, 450, 1.5)];
  assert.ok(husKassi([...stort, ...mals], dpm)!.x1 < 3200, "hárlínur utan");
  // U sem opnast frá húsinu (vegg að húsinu en opið út) hallar sér ekki að því
  const afHusi = [L(3100, 200, 3100, 450, 4), L(3100, 200, 3400, 200, 4), L(3100, 450, 3400, 450, 4)];
  assert.ok(husKassi([...stort, ...afHusi], dpm)!.x1 < 3200, "U sem snýr frá húsinu utan");
  // álma lengra en 4 m frá húsinu hallar sér ekki að því
  const langt = [L(3300, 200, 3600, 200, 4), L(3600, 200, 3600, 450, 4), L(3600, 450, 3300, 450, 4)];
  assert.ok(husKassi([...stort, ...langt], dpm)!.x1 < 3200, "álma 6 m frá húsinu utan");
});
