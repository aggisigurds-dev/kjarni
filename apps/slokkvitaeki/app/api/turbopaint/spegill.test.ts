import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { eintakFyrir, myndLykill, spegilLykill } from "./spegill";

const FRUMRIT = join(process.env.SLOKKVITAEKI_REPO || join(process.cwd(), "../slokkvitaeki"), "netlify/functions/_teikn-spegill.cjs");
const TIF = "https://skjalasafn.reykjavik.is/fotoweb/archives/5000-A%C3%B0aluppdr%C3%A6ttir/2015-12-H%C3%A6%C3%B0%201.tif.info";
const PDF = "https://skjalasafn.reykjavik.is/fotoweb/archives/5000/Vinnsla%201/2021-05-1133286.pdf.info";
const HFJ = "https://teikningar.hafnarfjordur.is/data/Moberg_6_8_1_0023.pdf";

test("lyklarnir eru þeir sömu og appið geymir undir", { skip: !existsSync(FRUMRIT) && "slokkvitaeki-repóið er ekki á vélinni" }, () => {
  const S = createRequire(import.meta.url)(FRUMRIT) as { spegilLykill: (s: string) => string; myndLykill: (s: string) => string };
  for (const s of [TIF, PDF, HFJ, "https://gagnasja.kopavogur.is/teikningar/%C3%9Eingh%C3%B3ll%20(2).PDF"]) {
    assert.equal(spegilLykill(s), S.spegilLykill(s), s);
    assert.equal(myndLykill(s), S.myndLykill(s), s);
  }
});

test("rétt eintak fyrir hverja beiðni: PDF sem vigur, skönnun sem JPEG, TIF aðeins þegar beðið er um hana", () => {
  assert.equal(eintakFyrir(PDF, null)!.lykill, spegilLykill(PDF));
  assert.equal(eintakFyrir(PDF, "image")!.lykill, myndLykill(PDF));
  assert.equal(eintakFyrir(TIF, null)!.lykill, myndLykill(TIF));
  assert.match(eintakFyrir(TIF, null)!.nafn, /\.jpg$/);
  assert.equal(eintakFyrir(TIF, "tif")!.lykill, spegilLykill(TIF));
  assert.match(eintakFyrir(TIF, "original")!.nafn, /\.tif$/);
  assert.equal(eintakFyrir(PDF, "tif"), null, "PDF á enga TIF-skönnun");
  assert.deepEqual(eintakFyrir(HFJ, null), { lykill: spegilLykill(HFJ), nafn: "Moberg_6_8_1_0023.pdf" });
  assert.equal(eintakFyrir("https://osfdzskyvisifcwyjkuk.supabase.co/storage/v1/object/public/turbopaint/x.jpg", null), null);
});
