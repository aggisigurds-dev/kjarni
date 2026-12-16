/* TurboPaint: „borð verður til við það eitt að opna" (verk fdb863fa) — mæling á skrifum við opnun.
 *
 *   node tools/turbopaint-bord-opnun.cjs [http://localhost:4177] [úttaksmappa]
 *
 * ENGIN raunskrif og enginn raunlestur úr grunninum: allt á supabase.co er svarað hér (tilbúið borð, tilbúin úttekt) og
 * öll skrif skráð og svarað með gervi-200. Aðeins teikningin sjálf (opinbert teikningasafn) er sótt.
 *   A. Hæð úr Slökkvitæki-appinu (?uttekt=) sem á ekkert borð   → 0 skrif; fyrsta breyting → borðið vistast
 *   B. Verkefni → Teikningar eftir heimilisfangi → „Opna … á borði" → 0 skrif; fyrsta breyting → borðið vistast
 *   C. „Nýtt borð" án þess að gera neitt                          → 0 skrif; fyrsta teikning → borðið vistast
 */
const path = require("path");
const fs = require("fs");
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require("C:/Users/Slokkvitaeki/luna-bridge/node_modules/playwright"));
}
const BASE = process.argv[2] || "http://localhost:4177";
const OUT = process.argv[3] || path.join(process.env.TEMP || ".", "turbopaint-bord-opnun");
fs.mkdirSync(OUT, { recursive: true });
const PDF = "https://teikningar.hafnarfjordur.is/data/Dalshraun_10_1_0019.pdf";
const HEIMILISFANG = "Strandgata 6";
const HAEDIR = [{ id: "h1", nafn: "1. hæð", image_url: "/.netlify/functions/teikn-mynd?url=" + encodeURIComponent(PDF), markers: [], veggir: [], pdfVeggir: [] }];
const DOC = { version: 2, name: "Prófborð", objects: [], camera: { x: 80, y: 80, scale: 1 }, pixelsPerMeter: null, grid: true, snap: true, assetIds: [], syncRev: 2, boardId: "prof-bord", updatedAt: "2026-01-01T00:00:00.000Z" };

const ok = [], bad = [];
const check = (n, c, extra) => (c ? ok : bad).push(n + (c ? "" : `   ← ${extra ?? ""}`));

async function samhengi(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
  const skrif = [];
  await ctx.route("**/*", async (route) => {
    const req = route.request();
    const m = req.method();
    const url = req.url();
    const les = m === "GET" || m === "HEAD" || m === "OPTIONS";
    const svar = (body) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(body) });
    if (/supabase\.co/.test(url)) {
      if (m === "OPTIONS") return svar({});
      if (!les) {
        const tafla = (url.match(/\/rest\/v1\/([a-z_]+)/) || [])[1] || (/\/storage\//.test(url) ? "geymsla" : url);
        skrif.push({ m, tafla, t: Date.now() });
        return /\/storage\//.test(url) ? svar({ Key: "turbopaint/gervi", Id: "gervi" }) : route.fulfill({ status: 201, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "[]" });
      }
      if (/\/storage\//.test(url)) return route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" });
      const einn = /vnd\.pgrst\.object/.test(req.headers()["accept"] || "");
      const radir = (l) => svar(einn ? l[0] ?? null : l);
      if (/\/rest\/v1\/turbopaint_boards/.test(url)) {
        if (/select=id%2Cname|select=id,name/.test(url)) return radir([{ id: "prof-bord", name: "Prófborð", updated_at: DOC.updatedAt }]);
        if (/id=eq\.prof-bord/.test(url)) return radir([{ doc: DOC, updated_at: DOC.updatedAt, deleted: false }]);
        return radir([]);
      }
      if (/\/rest\/v1\/teikning_bord/.test(url)) return radir([{ company_id: 999001, markers: [], image_url: null, haedir: HAEDIR, updated_at: DOC.updatedAt }]);
      if (/\/rest\/v1\/fyrirtaeki\?/.test(url)) return radir([{ id: 999001, nafn: "Prófstaður" }]);
      return radir([]);
    }
    if (!les) {
      skrif.push({ m, tafla: url.replace(BASE, ""), t: Date.now() });
      return svar({});
    }
    return route.continue();
  });
  return { ctx, skrif };
}

const bordSkrif = (s) => s.filter((x) => x.tafla === "turbopaint_boards" || x.tafla === "geymsla");
const stada = (page) => page.evaluate(() => {
  const s = window.__tpStore.getState(), k = window.__tpSkodun.getState();
  return { nafn: s.name, myndir: s.objects.filter((o) => o.type === "image").length, hlutir: s.objects.length, skodun: k.virk };
});

/** Raunveruleg breyting notandans: ferningur dreginn á borðið. */
async function teikna(page) {
  const box = await page.locator(".konvajs-content").first().boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.keyboard.press("Escape");
  await page.keyboard.press("r");
  await page.mouse.move(cx - 90, cy - 60);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy + 40, { steps: 8 });
  await page.mouse.up();
}

async function opna(browser, slod) {
  const { ctx, skrif } = await samhengi(browser);
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.accept());
  await page.goto(BASE + slod, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForFunction(() => window.__tpStore?.getState().hydrated, null, { timeout: 180000, polling: 300 });
  return { ctx, page, skrif };
}
const bidaMynd = (page, n = 1) => page.waitForFunction(
  (n) => { const s = window.__tpStore.getState(); return !s.importProgress && s.objects.filter((o) => o.type === "image").length >= n; },
  n, { timeout: 240000, polling: 500 });

async function provaBreytingu(page, skrif, heiti) {
  const fyrir = bordSkrif(skrif).length;
  await teikna(page);
  await page.waitForTimeout(7000);
  const eftir = bordSkrif(skrif).filter((x) => x.tafla === "turbopaint_boards").length;
  check(`${heiti}: fyrsta breyting vistar borðið`, bordSkrif(skrif).length > fyrir && eftir > 0, JSON.stringify(bordSkrif(skrif).map((x) => x.m + " " + x.tafla)));
}

(async () => {
  const browser = await chromium.launch();
  try {
    { // A
      const { ctx, page, skrif } = await opna(browser, "/kjarni/turbopaint?uttekt=999001&haed=h1");
      await bidaMynd(page);
      await page.waitForTimeout(12000);
      const s = await stada(page);
      check("A ?uttekt: teikningin komin á borðið", s.myndir >= 1, JSON.stringify(s));
      check("A ?uttekt: 0 skrif við opnun", bordSkrif(skrif).length === 0, JSON.stringify(bordSkrif(skrif).map((x) => x.m + " " + x.tafla)));
      await page.screenshot({ path: path.join(OUT, "A-uttekt.png") });
      await provaBreytingu(page, skrif, "A ?uttekt");
      await ctx.close();
    }
    { // B
      const { ctx, page, skrif } = await opna(browser, "/kjarni/turbopaint");
      await page.waitForTimeout(1500);
      if (!(await page.locator("[data-verkefni]").count())) await page.getByRole("button", { name: "Verkefni" }).click();
      await page.locator('[data-flipi="teikningar"]').click();
      const reitur = page.locator("[data-teikningaleit] input").first();
      await reitur.fill(HEIMILISFANG);
      await reitur.press("Enter");
      const haka = page.locator('[aria-label="Velja til að opna á borði"]').first();
      try {
        await haka.waitFor({ timeout: 45000 });
      } catch {
        await page.locator("[data-teikningaleit] button", { hasText: /L \d+/ }).first().click();
        await haka.waitFor({ timeout: 90000 });
      }
      await haka.click();
      await page.screenshot({ path: path.join(OUT, "B-val.png") });
      await page.getByRole("button", { name: /Opna (saman )?á (nýju )?borði/ }).first().click();
      await bidaMynd(page);
      await page.waitForTimeout(12000);
      const s = await stada(page);
      check("B heimilisfang: teikningin komin á borðið", s.myndir >= 1, JSON.stringify(s));
      check("B heimilisfang: 0 skrif við opnun", bordSkrif(skrif).length === 0, JSON.stringify(bordSkrif(skrif).map((x) => x.m + " " + x.tafla)));
      await page.screenshot({ path: path.join(OUT, "B-opnad.png") });
      await provaBreytingu(page, skrif, "B heimilisfang");
      await ctx.close();
    }
    { // C
      const { ctx, page, skrif } = await opna(browser, "/kjarni/turbopaint");
      await page.waitForTimeout(2500);
      const fyrir = bordSkrif(skrif).length;
      await page.locator(".tp-board-switch").click();
      await page.getByRole("menuitem", { name: /Nýtt borð/ }).click();
      await page.waitForTimeout(7000);
      const s = await stada(page);
      check("C nýtt borð: autt borð opið", s.hlutir === 0 && s.nafn === "Nýtt borð", JSON.stringify(s));
      check("C nýtt borð: 0 skrif meðan ekkert er gert", bordSkrif(skrif).length === fyrir, JSON.stringify(bordSkrif(skrif).map((x) => x.m + " " + x.tafla)));
      await page.screenshot({ path: path.join(OUT, "C-nytt.png") });
      await page.locator(".konvajs-content").first().click({ position: { x: 300, y: 200 } }); // fókus úr nafnareitnum
      await provaBreytingu(page, skrif, "C nýtt borð");
      await ctx.close();
    }
  } catch (e) {
    bad.push("villa: " + (e && e.message ? e.message.slice(0, 400) : e));
  } finally {
    await browser.close();
  }
  for (const s of ok) console.log("  ok   " + s);
  for (const s of bad) console.log("  FAIL " + s);
  console.log(`${ok.length} stóðust, ${bad.length} brugðust`);
  process.exit(bad.length ? 1 : 0);
})();
