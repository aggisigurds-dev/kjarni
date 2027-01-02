// Gervitæki fyrir prófin: Tuya-borði á 127.0.0.1 sem svarar eins og borðarnir í eldhúsinu.
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { lotulykill, opnaSkeyti, pakka, skipta, SKEYTI } from "./tuya.mjs";

const hmac = (k, d) => createHmac("sha256", k).update(d).digest();
export const LYKILL = "0123456789abcdef";
/** Gervitæki sem talar eins og borðarnir í eldhúsinu. `hegdun` breytir svörunum. */
export async function gervitaeki(t, { lykill = LYKILL, dps = { 20: true, 21: "white" }, hegdun = {} } = {}) {
  const LK = Buffer.from(lykill, "latin1"), g = { dps, skipanir: [], tengingar: 0, slog: 0, opin: new Set() };
  const srv = createServer((s) => {
    g.tengingar++; g.opin.add(s); s.on("close", () => g.opin.delete(s)).on("error", () => {});
    let b = Buffer.alloc(0), S = null, N, R, nr = 1;
    const senda = (teg, efni, k = S) => { const p = pakka(nr++, teg, efni, k); s.write(p.subarray(0, 7)); s.write(p.subarray(7)); }; // svarið kemur í bútum
    g.segja = (x) => senda(SKEYTI.breytt, Buffer.concat([Buffer.alloc(4), Buffer.from("3.5"), Buffer.alloc(12, 0x7b), Buffer.from(JSON.stringify({ protocol: 4, t: 1, data: { dps: x } }))]));
    s.on("data", (d) => {
      let heil; [heil, b] = skipta(Buffer.concat([b, d]));
      for (const p of heil) {
        let x; try { x = opnaSkeyti(p, S ?? LK); } catch { return s.end(); } // rangur lykill: tækið lokar
        if (x.teg === SKEYTI.hefja) { N = x.efni; R = randomBytes(16); senda(SKEYTI.svar, Buffer.concat([Buffer.alloc(4), R, hmac(LK, N)]), LK); }
        else if (x.teg === SKEYTI.stadfesta) { assert.deepEqual(x.efni, hmac(LK, R)); S = lotulykill(LK, N, R); }
        else if (x.teg === SKEYTI.hjartslattur) { g.slog++; senda(SKEYTI.hjartslattur, Buffer.alloc(4)); }
        else if (hegdun.thegir) return;
        else if (x.teg === SKEYTI.lesa && hegdun.olaesilegt) senda(SKEYTI.lesa, Buffer.from("\0\0\0\x01data unvalid"));
        else if (x.teg === SKEYTI.lesa) senda(SKEYTI.lesa, Buffer.concat([Buffer.alloc(4), Buffer.from(JSON.stringify({ dps: g.dps }))]));
        else if (x.teg === SKEYTI.stilla) {
          assert.equal(x.efni.subarray(0, 3).toString(), "3.5"); assert.equal(x.efni.indexOf("{"), 15);
          const ny = JSON.parse(x.efni.subarray(15)).data.dps; g.skipanir.push({ ...ny });
          // Borðarnir svara „málningunni“ í 61 sem birtu og tóni eða lit í 24. Mælt á borðunum sjálfum 02.01.2027.
          if (ny[61]) { const m = Buffer.from(ny[61], "base64"); ny[24] = m.subarray(5).toString("hex").padEnd(12, "0"); delete ny[61]; }
          if (hegdun.hafnar) { senda(SKEYTI.stilla, Buffer.from([0, 0, 0, 1])); continue; }
          Object.assign(g.dps, ny); senda(SKEYTI.stilla, Buffer.alloc(4)); g.segja(ny);
        }
      }
    });
  }).listen(0, "127.0.0.1");
  await new Promise((r) => srv.on("listening", r));
  t.after(() => { for (const s of g.opin) s.destroy(); srv.close(); });
  // Straumurinn tekinn af borðanum.
  const slokkva = () => new Promise((r) => { srv.close(r); for (const s of g.opin) s.destroy(); });
  return Object.assign(g, { gatt: srv.address().port, hegdun, slokkva });
}
