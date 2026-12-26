import assert from "node:assert/strict";
import test from "node:test";
import {
  finnaPosu,
  fyrirmaeliFyrirPosu,
  gildPosurod,
  lysingMedPosu,
  POSU_FLOKKAR,
  POSUR,
  POSUROD_MAX,
  posaFyrirBut,
  umgjord,
} from "./posur.ts";
import {
  fraMediapipe,
  HAMARK_SAMSVORUNAR,
  LAGMARK_BEINA,
  LIDIR,
  likastaPosa,
  posuFjarlaegd,
  radaEftirNaelgd,
  semGreind,
  spegla,
  type GreindLidamot,
} from "./posuMatcher.ts";

const posa = (id: string) => {
  const p = finnaPosu(id);
  assert.ok(p, `pósan ${id} er ekki til`);
  return p;
};

/** Sama pósa, færð til og stækkuð: eins og manneskja annars staðar á stærri mynd. */
function faera(l: GreindLidamot, kvardi: number, dx: number, dy: number): GreindLidamot {
  return l.map((p) => (p ? ([p[0] * kvardi + dx, p[1] * kvardi + dy] as const) : null));
}

/** Endurtakanlegt suð (engin Math.random í prófum). */
function sud(l: GreindLidamot, styrkur: number): GreindLidamot {
  let s = 12345;
  const naesta = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return (s / 2147483648 - 0.5) * 2 * styrkur;
  };
  return l.map((p) => (p ? ([p[0] + naesta(), p[1] + naesta()] as const) : null));
}

// ── Gögnin ──────────────────────────────────────────────────────────────

test("galleríið hefur um 20 pósur, í öllum flokkum, með einkvæm auðkenni", () => {
  assert.ok(POSUR.length >= 20, `aðeins ${POSUR.length} pósur`);
  assert.equal(new Set(POSUR.map((p) => p.id)).size, POSUR.length);
  assert.equal(new Set(POSUR.map((p) => p.nafn)).size, POSUR.length);
  for (const flokkur of POSU_FLOKKAR) {
    assert.ok(POSUR.filter((p) => p.flokkur === flokkur).length >= 3, `of fáar pósur í ${flokkur}`);
  }
});

test("hver pósa er heil: öll liðamót, endanleg hnit, lýsing á ensku", () => {
  for (const p of POSUR) {
    assert.match(p.id, /^[a-z0-9-]+$/, p.id);
    assert.equal(p.lidir.length, LIDIR.length, `${p.id}: fjöldi liðamóta`);
    for (const [x, y] of p.lidir) assert.ok(Number.isFinite(x) && Number.isFinite(y), `${p.id}: hnit`);
    assert.ok(p.enska.length > 20 && /^[a-z]/.test(p.enska), `${p.id}: enska lýsingin fellur inn í setningu`);
    assert.ok(!/[.!?]$/.test(p.enska), `${p.id}: enska lýsingin endar ekki á punkti`);
    const u = umgjord(p.lidir);
    assert.ok(u.breidd > 0.05 && u.haed > 0.05, `${p.id}: beinagrindin er fallin saman`);
  }
});

test("pósurnar eru nógu ólíkar til að matcherinn rugli þeim ekki saman", () => {
  for (let i = 0; i < POSUR.length; i++) {
    for (let j = i + 1; j < POSUR.length; j++) {
      const f = posuFjarlaegd(POSUR[i].lidir, POSUR[j].lidir);
      assert.ok(f, `${POSUR[i].id} og ${POSUR[j].id}`);
      assert.ok(f.fjarlaegd > 0.06, `${POSUR[i].id} og ${POSUR[j].id} eru of líkar (${f.fjarlaegd.toFixed(3)})`);
    }
  }
});

// ── Matcherinn ──────────────────────────────────────────────────────────

test("hver pósa finnur sjálfa sig, með fjarlægð 0", () => {
  for (const p of POSUR) {
    const naest = likastaPosa(semGreind(p.lidir), POSUR);
    assert.equal(naest?.posa.id, p.id);
    assert.ok(naest.fjarlaegd < 1e-9);
  }
});

test("stærð og staðsetning á myndinni skipta ekki máli", () => {
  for (const p of POSUR) {
    const naest = likastaPosa(faera(p.lidir, 740, 180, -55), POSUR);
    assert.equal(naest?.posa.id, p.id);
    assert.ok(naest.fjarlaegd < 1e-9, `${p.id}: ${naest.fjarlaegd}`);
  }
});

test("spegluð pósa er sama pósan og er merkt spegluð", () => {
  const hlid = posa("liggjandi-a-hlid");
  const f = posuFjarlaegd(spegla(hlid.lidir), hlid.lidir);
  assert.ok(f && f.fjarlaegd < 1e-9);
  assert.equal(f.speglud, true);
  assert.equal(likastaPosa(spegla(hlid.lidir), POSUR)?.posa.id, hlid.id);
  // Óspegluð er ekki merkt spegluð.
  assert.equal(posuFjarlaegd(hlid.lidir, hlid.lidir)?.speglud, false);
});

test("ónákvæm greining (suð í liðamótum) finnur samt rétta pósu", () => {
  for (const p of POSUR) {
    const naest = likastaPosa(sud(p.lidir, 0.012), POSUR);
    assert.equal(naest?.posa.id, p.id, `${p.id} fannst sem ${naest?.posa.id}`);
  }
});

test("standandi og liggjandi eru langt hvor frá annarri þótt liðirnir séu jafn beinir", () => {
  const f = posuFjarlaegd(posa("standandi-bein").lidir, posa("liggjandi-a-baki").lidir);
  assert.ok(f && f.fjarlaegd > 0.5, `fjarlægð ${f?.fjarlaegd}`);
  // Og krjúpandi upprétt (stuttir leggir á mynd) er ekki sama og að standa.
  const k = posuFjarlaegd(posa("standandi-bein").lidir, posa("krjupandi-upprett").lidir);
  assert.ok(k && k.fjarlaegd > 0.06);
});

test("röðun eftir nálægð: standandi pósur eru nær beinni stöðu en liggjandi", () => {
  const rod = radaEftirNaelgd(posa("standandi-bein").lidir, POSUR);
  assert.equal(rod.length, POSUR.length);
  assert.equal(rod[0].posa.id, "standandi-bein");
  for (let i = 1; i < rod.length; i++) assert.ok(rod[i].fjarlaegd >= rod[i - 1].fjarlaegd);
  const saeti = (id: string) => rod.findIndex((r) => r.posa.id === id);
  assert.ok(saeti("standandi-hendur-a-mjodmum") < saeti("sitjandi-a-stol"));
  assert.ok(saeti("sitjandi-a-stol") < saeti("liggjandi-a-baki"));
  // Næstu fimm við beina stöðu eru allar standandi eða krjúpandi upprétt.
  for (const r of rod.slice(1, 5)) {
    assert.ok(r.posa.flokkur === "standandi" || r.posa.id === "krjupandi-upprett", r.posa.id);
  }
});

test("ólík pósa utan gallerísins er ekki sögð vera nein þeirra", () => {
  // Stendur á höndum: bein staða á hvolfi.
  const aHvolfi = posa("standandi-bein").lidir.map(([x, y]) => [x, 1 - y] as const);
  const naest = radaEftirNaelgd(aHvolfi, POSUR)[0];
  assert.ok(naest.fjarlaegd > HAMARK_SAMSVORUNAR, `næst: ${naest.posa.id} ${naest.fjarlaegd}`);
  assert.equal(likastaPosa(aHvolfi, POSUR), null);
});

test("liðir sem sjást ekki eru hlaupnir yfir; of fáir gefa enga niðurstöðu", () => {
  const stoll = posa("sitjandi-a-stol");
  // Fætur fyrir neðan hné utan myndar: ökklarnir sjást ekki.
  const anOkkla: GreindLidamot = stoll.lidir.map((p, i) => (LIDIR[i].endsWith("Okkli") ? null : p));
  assert.equal(likastaPosa(anOkkla, POSUR)?.posa.id, stoll.id);
  // Aðeins höfuð og axlir (andlitsmynd): ekki hægt að segja til um pósu.
  const adeinsAxlir: GreindLidamot = stoll.lidir.map((p, i) => (i <= 2 ? p : null));
  assert.equal(posuFjarlaegd(adeinsAxlir, stoll.lidir), null);
  assert.deepEqual(radaEftirNaelgd(adeinsAxlir, POSUR), []);
  assert.equal(likastaPosa(adeinsAxlir, POSUR), null);
  // Án mjaðma er enginn búkur til að miða við, þótt nógu mörg bein sjáist.
  const anMjadma: GreindLidamot = stoll.lidir.map((p, i) => (LIDIR[i].endsWith("Mjodm") ? null : p));
  assert.ok(LAGMARK_BEINA <= 5);
  assert.equal(posuFjarlaegd(anMjadma, stoll.lidir), null);
});

test("MediaPipe-hnit eru leiðrétt fyrir hlutfalli myndar (9:16 skekkir annars stefnur)", () => {
  const p = posa("a-fjorum-fotum");
  const breidd = 720;
  const haed = 1280;
  // Manneskjan á 9:16 mynd: MediaPipe gefur x sem hlutfall af breidd og y af hæð.
  const landmarks = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const visar = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  p.lidir.forEach(([x, y], i) => {
    landmarks[visar[i]] = { x: (x * 600 + 60) / breidd, y: (y * 600 + 300) / haed, visibility: 0.95 };
  });
  const naest = likastaPosa(fraMediapipe(landmarks, breidd, haed), POSUR);
  assert.equal(naest?.posa.id, p.id);
  assert.ok(naest.fjarlaegd < 1e-9);
  // Án leiðréttingar (eins og myndin væri ferningur) er lögunin önnur.
  const oleidrett = posuFjarlaegd(fraMediapipe(landmarks, 1, 1), p.lidir);
  assert.ok(oleidrett && oleidrett.fjarlaegd > 0.05);
});

test("liðir með lágan sýnileika frá MediaPipe teljast ekki hafa sést", () => {
  const landmarks = Array.from({ length: 33 }, (_, i) => ({ x: i / 33, y: i / 33, visibility: i === 27 ? 0.2 : 0.9 }));
  const l = fraMediapipe(landmarks, 100, 100);
  assert.equal(l.length, LIDIR.length);
  assert.equal(l[LIDIR.indexOf("vOkkli")], null);
  assert.notEqual(l[LIDIR.indexOf("hOkkli")], null);
  // Vantar liði í fylkið (styttra en 33): null, engin villa.
  assert.equal(fraMediapipe(landmarks.slice(0, 12), 100, 100)[LIDIR.indexOf("hOkkli")], null);
});

// ── Pósuröðin í V3 ──────────────────────────────────────────────────────

test("pósuröð: aðeins pósur sem eru til, ekki sama pósan tvisvar í röð, upp að þakinu", () => {
  assert.deepEqual(gildPosurod(["standandi-bein", "ekki-til", 7, "sitjandi-a-stol"]), [
    "standandi-bein",
    "sitjandi-a-stol",
  ]);
  assert.deepEqual(gildPosurod(["ganga", "ganga", "standandi-bein", "ganga"]), ["ganga", "standandi-bein", "ganga"]);
  assert.deepEqual(gildPosurod("ganga"), []);
  assert.deepEqual(gildPosurod(null), []);
  const long = Array.from({ length: 40 }, (_, i) => (i % 2 ? "ganga" : "standandi-bein"));
  assert.equal(gildPosurod(long).length, POSUROD_MAX);
});

test("bútur i endar í i-tu pósunni; bútar umfram röðina fá enga pósu", () => {
  const rod = ["sitjandi-a-stol", "krjupandi-a-odru-hne"];
  assert.equal(posaFyrirBut(rod, 0)?.id, "sitjandi-a-stol");
  assert.equal(posaFyrirBut(rod, 1)?.id, "krjupandi-a-odru-hne");
  assert.equal(posaFyrirBut(rod, 2), null);
  assert.equal(posaFyrirBut(rod, -1), null);
  assert.equal(posaFyrirBut([], 0), null);
});

test("lýsing búts fær pósulýsinguna aftan við hreyfilýsinguna", () => {
  const p = posa("sitjandi-a-stol");
  const l = lysingMedPosu("She turns slowly toward the window. ", p);
  assert.ok(l.startsWith("She turns slowly toward the window. The person moves"));
  assert.ok(l.endsWith(`${p.enska}.`));
  assert.ok(!l.includes(".."));
  // Tóm hreyfilýsing: pósan ein dugar sem lýsing.
  assert.ok(lysingMedPosu("  ", p).startsWith("The person moves"));
});

test("fyrirmælin til myndbreytingarlíkansins nefna pósuna", () => {
  const p = posa("liggjandi-a-maga");
  assert.ok(fyrirmaeliFyrirPosu(p).includes(p.enska));
});
