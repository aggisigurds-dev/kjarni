import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { test } from "node:test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { skrifaBreytingar } from "./rita.ts";
import {
  breyttar,
  erTaekjalina,
  fyrirLetur,
  lesaFjolda,
  lesaHeiti,
  lesaIlagi,
  linesFromGlyphs,
  setjaFjolda,
  setjaHeiti,
  setjaIlagi,
} from "./ritill.ts";

const LINA = "Slökkvitæki léttvatn 6-9 ltr.  Fjöldi: 2  Í lagi: Já";

test("glyphs on the same baseline become one editable line", () => {
  const lines = linesFromGlyphs(0, [
    { str: "Slökkvitæki", x: 40, y: 500, w: 70, h: 12 },
    { str: "léttvatn", x: 116, y: 500.4, w: 55, h: 12 },
    { str: "Fjöldi:", x: 40, y: 480, w: 40, h: 12 },
    { str: "2", x: 84, y: 480, w: 8, h: 12, eol: true },
  ]);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text, "Slökkvitæki léttvatn");
  assert.equal(lines[1].text, "Fjöldi: 2");
  assert.equal(lines[0].page, 0);
});

test("equipment row splits into name, count and status and writes back", () => {
  assert.equal(erTaekjalina(LINA), true);
  assert.equal(lesaHeiti(LINA), "Slökkvitæki léttvatn 6-9 ltr.");
  assert.equal(lesaFjolda(LINA), "2");
  assert.equal(lesaIlagi(LINA), "Já");
  const next = setjaIlagi(setjaFjolda(setjaHeiti(LINA, "Brunaslöngur"), "1"), "Nei");
  assert.equal(next, "Brunaslöngur  Fjöldi: 1  Í lagi: Nei");
  const tom = "Brunaslöngur  Fjöldi:  Í lagi: Já";
  assert.equal(lesaFjolda(tom), "");
  assert.equal(setjaFjolda(tom, "1"), "Brunaslöngur  Fjöldi: 1  Í lagi: Já");
  const anStodu = "Brunaslöngur  Fjöldi: 1  Í lagi:";
  assert.equal(lesaIlagi(anStodu), "");
  assert.equal(setjaIlagi(anStodu, "Já"), "Brunaslöngur  Fjöldi: 1  Í lagi: Já");
});

test("only changed lines are sent to the PDF", () => {
  const lines = linesFromGlyphs(1, [{ str: "Annað", x: 10, y: 100, w: 30, h: 11 }]);
  assert.deepEqual(breyttar(lines, {}), []);
  assert.deepEqual(breyttar(lines, { [lines[0].id]: "Annað" }), []);
  const edit = breyttar(lines, { [lines[0].id]: "Nýtt" });
  assert.equal(edit.length, 1);
  assert.equal(edit[0].text, "Nýtt");
  assert.equal(edit[0].page, 1);
});

test("a changed line replaces the old glyphs and keeps the rest of the page", async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 200]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText("Fjoldi: 2", { x: 40, y: 80, size: 12, font });
  page.drawText("Logo", { x: 40, y: 160, size: 12, font });
  const src = await doc.save();
  const out = await skrifaBreytingar(src, [{ page: 0, x: 40, y: 80, w: 60, h: 12, text: "Fjoldi: 9" }]);
  const raw = Buffer.from(out);
  const chunks: Buffer[] = [];
  const re = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  const latin = raw.toString("latin1");
  while ((m = re.exec(latin))) {
    const start = m.index + m[0].length;
    const end = latin.indexOf("endstream", start);
    chunks.push(raw.subarray(start, end - 1));
  }
  const text = chunks.map((c) => { try { return inflateSync(c).toString("latin1"); } catch { return ""; } }).join("\n");
  assert.match(text, /466A6F6C64693A2039/);
  assert.match(text, /4C6F676F/);
});

test("gæsalappir, bandstrik, evrumerki og úrfellingarpunktar haldast — Helvetica (WinAnsi) á þau til", async () => {
  const texti = "„Í lagi“ – já — ‘a’ ‚b‘ “c” • 5 € … ™ þæö ŠšŽžŒœŸƒˆ˜†‡‰‹›";
  assert.equal(fyrirLetur(texti), texti);
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  assert.ok(font.widthOfTextAtSize(fyrirLetur(texti), 10) > 0);
});

test("hvert einasta tákn sem fyrirLetur sleppir í gegn er til í letrinu", async () => {
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  for (let i = 0; i <= 0xffff; i++) {
    const t = fyrirLetur(String.fromCharCode(i));
    if (t !== "?") assert.doesNotThrow(() => font.encodeText(t), `U+${i.toString(16)}`);
  }
  assert.equal(fyrirLetur("a\tb\r\nc\nd"), "a b c d");
  assert.equal(fyrirLetur("漢"), "?");
});
