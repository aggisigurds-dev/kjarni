import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { LYKILL_MYNSTUR, OPID, opinSkuffa, skuffa, undirrita } from "./gagnalag";

const upphaf = globalThis.fetch, LYKILL = "a".repeat(40), SKUFFA = "b".repeat(64);
afterEach(() => { globalThis.fetch = upphaf; });
/** Gervigrunnur: svarar með `svor` í röð og geymir slóð, haus og sendan texta hvers kalls. */
function gervi(...svor: (unknown | Error)[]) {
  const koll: { slod: string; lykill: string | null; bolur: string }[] = [];
  globalThis.fetch = (async (slod: string, init: RequestInit) => {
    koll.push({ slod, lykill: new Headers(init.headers).get("x-apexc-key"), bolur: String(init.body ?? "") });
    const s = svor.shift();
    if (s instanceof Error) throw s;
    return new Response(JSON.stringify(s ?? null));
  }) as typeof fetch;
  return koll;
}

test("OPID getur aldrei verið lykill og er aldrei sent sem lykill", async () => {
  assert.equal(LYKILL_MYNSTUR.test(OPID), false);
  const koll = gervi(SKUFFA);
  assert.equal(await opinSkuffa(), SKUFFA);
  assert.equal(koll[0].lykill, null);
});

test("læst síða: skúffan er null og skjöl opnast ekki, en næsta tilraun spyr aftur", async () => {
  gervi(null);
  assert.equal(await opinSkuffa(), null);
  gervi(null);
  await assert.rejects(skuffa(OPID), /læst/);
  gervi(new Error("net"));
  await assert.rejects(skuffa(OPID), /ekkert samband/);
  const koll = gervi(SKUFFA);
  assert.equal(await skuffa(OPID), SKUFFA);
  assert.equal(await skuffa(OPID), SKUFFA);
  assert.equal(koll.length, 1);
});

test("skjal: án lykils er mappan sótt í grunninn, með lykli er hún reiknuð í tækinu", async () => {
  const an = gervi([{ path: `${SKUFFA}/v/a.png`, signedURL: "/object/sign/x" }]);
  assert.match((await undirrita(OPID, ["v/a.png"]))["v/a.png"], /\/storage\/v1\/object\/sign\/x$/);
  assert.deepEqual([an.length, an[0].lykill, JSON.parse(an[0].bolur).paths], [1, null, [`${SKUFFA}/v/a.png`]]);

  const eigin = await skuffa(LYKILL), med = gervi([{ path: `${eigin}/v/a.png`, signedURL: "/object/sign/y" }]);
  assert.match(eigin, /^[0-9a-f]{64}$/);
  assert.ok((await undirrita(LYKILL, ["v/a.png"]))["v/a.png"]);
  assert.equal(med[0].lykill, LYKILL);
});
