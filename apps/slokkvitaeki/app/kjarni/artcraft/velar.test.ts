import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { erUtgafunumer, festUtgafa, finnaVel, VELAR, velarFyrirVerk, VERK } from "./velar.ts";

const API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../api");

function tsSkrar(mappa: string): string[] {
  return readdirSync(mappa).flatMap((nafn) => {
    const slod = path.join(mappa, nafn);
    if (statSync(slod).isDirectory()) return tsSkrar(slod);
    return nafn.endsWith(".ts") ? [slod] : [];
  });
}

const stutt = (slod: string) => path.relative(API, slod).split(path.sep).join("/");

/** Strengir línu, að frátöldum þeim sem aðeins er borið saman við (`=== "quality"`). */
function strengir(lina: string): string[] {
  return [...lina.replace(/[!=]==?\s*"[^"]*"/g, "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

/** Öll `eigandi/heiti` sem skráin kallar á: `owner:` + `name:` (á sömu línu eða
 * næstu línum, líka þegar þríliða velur á milli líkana) eða fastarnir MODEL_OWNER/MODEL_NAME. */
function likonISkra(texti: string): string[] {
  const likon: string[] = [];
  const linur = texti.split("\n");
  linur.forEach((lina, i) => {
    const eftir = lina.match(/\bowner:(.*)$/)?.[1];
    if (eftir === undefined) return;
    const samaLina = eftir.match(/^(.*?)\bname:(.*)$/);
    const eigendur = strengir(samaLina ? samaLina[1] : eftir);
    const heiti = samaLina
      ? strengir(samaLina[2].split(/\binput\b/)[0])
      : strengir(linur.slice(i + 1, i + 3).find((l) => /^\s*name:/.test(l)) ?? "");
    if (eigendur.length === heiti.length) eigendur.forEach((e, k) => likon.push(`${e}/${heiti[k]}`));
    else for (const e of eigendur) for (const h of heiti) likon.push(`${e}/${h}`);
  });
  const fastiEigandi = texti.match(/const MODEL_OWNER = "([^"]+)"/)?.[1];
  const fastaHeiti = texti.match(/const MODEL_NAME = "([^"]+)"/)?.[1];
  if (fastiEigandi && fastaHeiti) likon.push(`${fastiEigandi}/${fastaHeiti}`);
  return likon;
}

test("hver vél er annaðhvort með festa útgáfu eða skýrt merkt ófest", () => {
  for (const vel of VELAR) {
    if (vel.utgafa === null) {
      assert.ok(vel.ofest && vel.ofest.trim().length > 20, `${vel.likan}: ófest vél þarf ástæðu í 'ofest'`);
    } else {
      assert.ok(erUtgafunumer(vel.utgafa), `${vel.likan}: útgáfa er ekki 64 stafa útgáfunúmer`);
      assert.equal(vel.ofest, null, `${vel.likan}: fest vél má ekki vera merkt ófest`);
      assert.equal(vel.tillaga, null, `${vel.likan}: fest vél þarf ekki tillögu`);
    }
    if (vel.tillaga !== null) {
      assert.ok(erUtgafunumer(vel.tillaga), `${vel.likan}: tillaga er ekki 64 stafa útgáfunúmer`);
    }
  }
});

test("hver færsla er heil: eitt líkan, verk, leið og andlitsmerking", () => {
  const sed = new Set<string>();
  for (const vel of VELAR) {
    assert.match(vel.likan, /^[\w.-]+\/[\w.-]+$/, `${vel.likan}: á að vera eigandi/heiti`);
    assert.ok(!sed.has(vel.likan), `${vel.likan} er tvískráð`);
    sed.add(vel.likan);
    assert.ok(vel.verk.length > 0, `${vel.likan}: ekkert verk`);
    for (const verk of vel.verk) assert.ok(VERK.includes(verk), `${vel.likan}: óþekkt verk ${verk}`);
    assert.ok(vel.leidir.length > 0, `${vel.likan}: engin API-leið`);
    assert.equal(typeof vel.endurteiknarAndlit, "boolean");
    assert.ok(vel.kostnadur === null || vel.kostnadur.length > 0, `${vel.likan}: tómt kostnaðarviðmið`);
  }
});

test("festUtgafa skilar aðeins festum útgáfum", () => {
  assert.equal(
    festUtgafa("tencentarc", "gfpgan"),
    "0fbacf7afc6c144e5be9767cff80f25aff23e52b0708f17e20f9879b2f21516c",
  );
  assert.equal(festUtgafa("topazlabs", "image-upscale"), finnaVel("topazlabs", "image-upscale")?.utgafa);
  // Líkan utan skrárinnar: engin fest útgáfa.
  assert.equal(festUtgafa("enginn", "til"), null);
  assert.ok(velarFyrirVerk("staekka").length >= 2);
});

test("engin API-leið spyr Replicate um nýjustu útgáfu nema sameiginlegi lesarinn", () => {
  const brot = tsSkrar(API)
    .filter((slod) => /latest_version|resolveLatestVersion/.test(readFileSync(slod, "utf8")))
    .map(stutt);
  assert.deepEqual(brot, ["_lib/replicateUtgafa.ts"]);
});

test("hvert líkan sem API-leið kallar á er í vélaskránni, og öfugt", () => {
  const notad = new Map<string, Set<string>>();
  for (const slod of tsSkrar(API)) {
    for (const likan of likonISkra(readFileSync(slod, "utf8"))) {
      if (!notad.has(likan)) notad.set(likan, new Set());
      notad.get(likan)!.add(stutt(slod));
    }
  }
  assert.ok(notad.size >= 20, `fann aðeins ${notad.size} líkön í app/api; leitin er líklega biluð`);

  const skrad = new Map(VELAR.map((vel) => [vel.likan, vel]));
  for (const [likan, skrar] of notad) {
    const vel = skrad.get(likan);
    assert.ok(vel, `${likan} er notað í ${[...skrar].join(", ")} en vantar í velar.ts`);
    assert.deepEqual([...vel.leidir].sort(), [...skrar].sort(), `${likan}: 'leidir' stemmir ekki við kóðann`);
  }
  for (const vel of VELAR) {
    assert.ok(notad.has(vel.likan), `${vel.likan} er í velar.ts en engin API-leið kallar á það`);
    for (const leid of vel.leidir) assert.ok(existsSync(path.join(API, leid)), `${vel.likan}: ${leid} er ekki til`);
  }
});
