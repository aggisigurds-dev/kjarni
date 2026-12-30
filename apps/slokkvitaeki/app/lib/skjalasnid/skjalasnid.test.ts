/* Próf Skjalasniðsins (prentútlit Kjarna-skjala). Keyrsla, úr apps/slokkvitaeki:
 *   node --import tsx --test app/lib/skjalasnid/skjalasnid.test.ts
 * Öll gögn eru tilbúin (nöfn, tölur, dagsetningar): repóið er opinbert. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// tsx þýðir JSX í React.createElement (tsconfig: jsx preserve), svo React þarf að vera í hnattrænu rými áður en íhlutir eru lesnir.
(globalThis as unknown as { React: typeof React }).React = React;

const HER = dirname(fileURLToPath(import.meta.url));
const APP = join(HER, "..", "..");
const lesa = (slod: string) => readFileSync(join(APP, slod), "utf8");
/** Sýnilegur texti: reitir (input, textarea) út, merki verða að skilum. Sama aðferð og þegar viðmiðið í gull/ var fangað. */
const texti = (html: string) => html.replace(/<(input|textarea)[^>]*>(?:[^<]*<\/textarea>)?/g, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
const anHauss = (html: string) => html.replace(/<header class="sn-haus"[\s\S]*?<\/header>/, "");

const SKJOL = [
  { heiti: "stöðuskýrsla", tsx: "kjarni/skraning/skyrsla/SkyrslaClient.tsx", css: "kjarni/skraning/skyrsla/skyrsla.css", snid: "a4" },
  { heiti: "fundarblað", tsx: "kjarni/skraning/skyrsla/Fundarblad.tsx", css: "kjarni/skraning/skyrsla/skyrsla.css", snid: "a4-langs" },
  { heiti: "hæðarskýrsla", tsx: "kjarni/skraning/prenta/PrentaClient.tsx", css: "kjarni/skraning/prenta/prenta.css", snid: "a3-langs" },
  { heiti: "efnislisti", tsx: "kjarni/apex-constructions/Efnislisti.tsx", css: "kjarni/apex-constructions/apexc.module.css", snid: "a4" },
];

test("Skjalasnið: haus með merki, pillu, yfirskrift og titli; efnið fer óbreytt í gegn", async () => {
  const { default: Skjalasnid } = await import("./Skjalasnid");
  const efni = React.createElement("p", { className: "mitt" }, "Efni 1 · 12 m² · 3 × plata");
  const html = renderToStaticMarkup(React.createElement(Skjalasnid, { snid: "a4", yfirskrift: "Efnislisti", titill: "Prufuverk", pilla: "02.02.2027", haegri: "14 línur" }, efni));
  assert.match(html, /^<div class="sn-skjal sn-a4">/);
  assert.match(html, /<header class="sn-haus"/);
  assert.ok(html.includes("<style>@page{size:A4;margin:0}</style>"), "blaðstærðin fylgir skjalinu: A4 upprétt, spássía 0");
  assert.match(html, /<img class="sn-merki" src="data:image\/webp;base64,[^"]+" alt="Brunahólf"\/>/);
  assert.match(html, /<span class="sn-pilla">02\.02\.2027<\/span>/);
  assert.match(html, /<div class="sn-yfirskrift">Efnislisti<\/div>/);
  assert.match(html, /<div class="sn-heiti">Prufuverk<\/div>/);
  assert.match(html, /<div class="sn-haegri">14 línur<\/div>/);
  assert.match(html, /<div class="sn-rond"/, "röndin neðst fylgir hverju skjali");
  assert.ok(html.includes('<div class="sn-efni"><p class="mitt">Efni 1 · 12 m² · 3 × plata</p></div>'), "efnið er óbreytt innan sniðsins");
});

test("Skjalasnið: langsnið og A3 fá eigin klasa; pilla og hægri hlið eru valfrjáls", async () => {
  const { default: Skjalasnid } = await import("./Skjalasnid");
  const a = renderToStaticMarkup(React.createElement(Skjalasnid, { snid: "a4-langs", yfirskrift: "Fundarblað", titill: "T" }, "x"));
  assert.match(a, /^<div class="sn-skjal sn-a4-langs">/);
  assert.ok(a.includes("<style>@page{size:A4 landscape;margin:0}</style>"));
  assert.ok(!a.includes("sn-pilla") && !a.includes("sn-haegri"));
  const a3 = renderToStaticMarkup(React.createElement(Skjalasnid, { snid: "a3-langs", yfirskrift: "Hæðarskýrsla", titill: "T" }, "x"));
  assert.match(a3, /^<div class="sn-skjal sn-a3-langs">/);
  assert.ok(a3.includes("<style>@page{size:A3 landscape;margin:0}</style>"));
});

test("Fundarblað: ber nýja hausinn og efnið (textar og tölur) er óbreytt á tilbúnum gögnum", async () => {
  const { default: Fundarblad } = await import("../../kjarni/skraning/skyrsla/Fundarblad");
  const r = (kl: number, m: number, opid = 0) => ({ kl, m, opid });
  const svaedi = [
    { id: "9H-X1", haed: "9H", deild: "X1", an: [r(5, 10), r(8, 8), r(0, 4, 2)], raf: [r(3, 6), r(6, 6), r(1, 2)] },
    { id: "9H-X2", haed: "9H", deild: "X2", an: [r(10, 10), r(9, 10, 1), r(2, 8)], raf: [r(0, 5), r(5, 5), r(4, 4)] },
  ];
  const gogn = { nr: 3, dags: "2027-02-02", fyrri_dags: "2027-01-26", svaedi: { "9H-X1": { timabil: "1.1.27 – 1.3.27 · 40 virkir d.", aaetl: 60, thg: 55, ath: "Prufuathugasemd þessa fundar.", ath_fyrri: "Prufuathugasemd síðasta fundar." } } };
  const html = renderToStaticMarkup(React.createElement(Fundarblad, { svaedi, gogn, onBreyta: () => {}, onVista: () => {}, onTilBaka: () => {}, ovistad: false, villa: "", golf: { kl: 7, m: 9 }, alag: 10, tolurTil: "" }));
  // Nýi hausinn: A4 langsnið, yfirskrift og titill með dagsetningu fundar
  assert.match(html, /<div class="sn-skjal sn-a4-langs">/);
  const haus = /<header class="sn-haus"[\s\S]*?<\/header>/.exec(html)?.[0] ?? "";
  assert.match(haus, /<div class="sn-yfirskrift">Fundarblað<\/div>/);
  assert.match(haus, /<div class="sn-heiti">Framvinda verkþátta · 02\.02\.2027<\/div>/);
  assert.match(haus, /<span class="sn-pilla">02\.02\.2027<\/span>/);
  // Efnið: sami texti og áður en sniðið kom (fangað á origin/main, 30.12.2026)
  assert.equal(texti(anHauss(html)).trim(), readFileSync(join(HER, "gull", "fundarblad.txt"), "utf8").trim());
});

for (const s of SKJOL) {
  test(`${s.heiti}: notar sameiginlega sniðið (${s.snid}) og á engar eigin síðureglur`, () => {
    const tsx = lesa(s.tsx);
    assert.match(tsx, /import Skjalasnid from "@\/app\/lib\/skjalasnid\/Skjalasnid"/, "íhluturinn er sóttur úr sameiginlegu skránni");
    assert.ok(tsx.includes(`<Skjalasnid snid="${s.snid}"`), `skjalið er vafið í <Skjalasnid snid="${s.snid}">`);
    assert.ok(!/@page\b/.test(lesa(s.css)), "blaðstærð og spássíur koma aðeins frá sameiginlega sniðinu");
  });
}

test("sameiginlega stílskráin: litir sniðsins, letur úr leturhleðslu appsins, engir ytri hlekkir", () => {
  const css = lesa("lib/skjalasnid/skjalasnid.css");
  for (const litur of ["#12396c", "#081e41", "#ff6702", "#b34105", "#e9f0fa", "#cdd9ea"]) assert.ok(css.includes(litur), `liturinn ${litur} er í sniðinu`);
  assert.match(css, /var\(--sn-letur\)/, "letrið kemur úr leturhleðslu appsins (next/font), ekki ytri hlekk");
  assert.ok(!/@import|fonts\.googleapis|https?:\/\//.test(css), "enginn ytri hlekkur í stílskránni");
  assert.ok(!/@page\b/.test(css.replace(/\/\*[\s\S]*?\*\//g, "")), "blaðstærðin er sett á einum stað, í íhlutnum");
});

test("sameiginlega stílskráin snertir ekki skjáinn: utan @media print er aðeins falið eða hleypt í gegn", () => {
  let css = lesa("lib/skjalasnid/skjalasnid.css").replace(/\/\*[\s\S]*?\*\//g, "");
  // klippa burt @media print { … } og @page … { … } með talningu á slaufusvigum
  for (const upphaf of ["@media print", "@page"]) {
    for (let i = css.indexOf(upphaf); i >= 0; i = css.indexOf(upphaf)) {
      let j = css.indexOf("{", i), dypt = 1;
      for (j++; dypt > 0 && j < css.length; j++) dypt += css[j] === "{" ? 1 : css[j] === "}" ? -1 : 0;
      css = css.slice(0, i) + css.slice(j);
    }
  }
  const reglur = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ velja: m[1].trim(), efni: m[2].trim() }));
  assert.ok(reglur.length > 0, "skjáreglurnar fela prenthlutana");
  const LEYFT = /^(display:\s*(none|contents)|position:\s*absolute|width:\s*0|height:\s*0|overflow:\s*hidden|visibility:\s*hidden|pointer-events:\s*none)$/;
  for (const r of reglur) for (const d of r.efni.split(";").map((x) => x.trim()).filter(Boolean)) assert.match(d, LEYFT, `„${r.velja}“ má aðeins fela á skjá, fann: ${d}`);
});

test("leturhleðslan er next/font (Poppins) með breytunni --sn-letur", () => {
  const ts = lesa("lib/skjalasnid/letur.ts");
  assert.match(ts, /from "next\/font\/google"/);
  assert.match(ts, /variable:\s*"--sn-letur"/);
  for (const sida of ["kjarni/skraning/skyrsla/page.tsx", "kjarni/skraning/prenta/page.tsx", "kjarni/apex-constructions/page.tsx"]) {
    const p = lesa(sida);
    assert.match(p, /skjalasnid\/skjalasnid\.css"/, `${sida} sækir sameiginlegu stílskrána`);
    assert.match(p, /snLetur\.variable/, `${sida} setur leturbreytuna á síðuna`);
  }
});
