/* „Hús og breytingar" í alvöru vafra (Agnar 25.12.2026): slóð beint á borð (`?bord=…&ham=husgerd`), hús, milliloft,
 * brunaveggur og hurð teiknuð með tólum hamsins, tölurnar í spjaldinu, þrívíddin í dag og eftir breytingu, afturköllun.
 *
 *   NODE_PATH=<mappa með playwright> node tools/turbopaint-husgerd.cjs [http://localhost:3187] [úttaksmappa] [tolva|simi390|simi980]
 *
 * Borðið er tilbúin skemma (60 × 30 m á hvítu blaði). Engin innskráning og EKKERT samband við gagnagrunn: öll skrif eru
 * gripin og lestri úr Supabase svarað hér. */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { teljari } = require("./turbopaint-hjalp.cjs");

const BASE = process.argv[2] || "http://localhost:3187";
const OUT = process.argv[3] || path.join(process.cwd(), "turbopaint-husgerd-myndir");
const TAEKI = process.argv[4] ? [process.argv[4]] : ["tolva", "simi390", "simi980"];
fs.mkdirSync(OUT, { recursive: true });
const { ok, bad, check } = teljari();

const SNERTING = { isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 15; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36" };
const STILLINGAR = {
  tolva: { viewport: { width: 1440, height: 900 } },
  simi390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...SNERTING },
  simi980: { viewport: { width: 980, height: 2000 }, deviceScaleFactor: 1, ...SNERTING },
};
const BORD = "nProfHusgerd01", PPM = 20, HUS = { x: 100, y: 100, b: 60, d: 30 };
const DOC = {
  version: 2, name: "Prófskemma", boardId: BORD, updatedAt: "2026-12-25T10:00:00.000Z", syncRev: 2, assetIds: [], grid: true, snap: false,
  camera: { x: 0, y: 0, scale: 1 }, pixelsPerMeter: PPM,
  objects: [{ id: "blad", type: "rect", name: "Blað", x: 0, y: 0, width: 1400, height: 800, fill: "#ffffff", stroke: "#d6d3d1", strokeWidth: 1, cornerRadius: 0, rotation: 0, opacity: 1, locked: true, hidden: false }],
};

const SKEMMA = { ...DOC.objects[0], id: "skemma", name: "Skemma", x: HUS.x, y: HUS.y, width: HUS.b * PPM, height: HUS.d * PPM, fill: "transparent", husgerd: { gerd: "hus", vegghaed: 5.7, maenir: 7, thak: 0.33 } };

async function opna(b, taeki, bord = BORD, syn = "") {
  const ctx = await b.newContext(STILLINGAR[taeki]);
  const gripid = [];
  await ctx.route("**/*", (route) => {
    const r = route.request(), u = r.url();
    const skrif = !["GET", "HEAD", "OPTIONS"].includes(r.method());
    if (skrif) gripid.push(`${r.method()} ${u.replace(/\?.*$/, "")}`);
    if (!skrif && /turbopaint_boards/.test(u) && u.includes(`id=eq.${BORD}`)) {
      const rod = { id: BORD, doc: syn ? { ...DOC, objects: [...DOC.objects, SKEMMA] } : DOC, updated_at: DOC.updatedAt, deleted: false };
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(/pgrst\.object/.test(r.headers().accept || "") ? rod : [rod]) });
    }
    if (skrif || /supabase\.co\//.test(u)) return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    return route.continue();
  });
  await ctx.addInitScript(() => localStorage.setItem("vb_starfsmadur", "ZZ-prof"));
  const page = await ctx.newPage();
  const villur = [];
  page.on("pageerror", (e) => villur.push(e.message));
  await page.goto(`${BASE}/kjarni/turbopaint?bord=${bord}&ham=husgerd${syn}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForFunction(() => window.__tpStore?.getState().hydrated, null, { timeout: 120000 });
  return { ctx, page, villur, gripid };
}

const spjaldTexti = (page) => page.locator("[data-husgerd-spjald]:visible").first().innerText().then((t) => t.replace(/\s+/g, " "));
const hlutir = (page) => page.evaluate(() => window.__tpStore.getState().objects.filter((o) => o.husgerd).map((o) => ({ id: o.id, name: o.name, g: o.husgerd, isRoom: !!o.isRoom, x: o.x, y: o.y, w: o.width, h: o.height, p: o.points })));

(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const taeki of TAEKI) {
    const simi = taeki !== "tolva";
    const { ctx, page, villur, gripid } = await opna(b, taeki);
    const N = (t) => `${taeki}: ${t}`;
    const mynd = (n) => page.screenshot({ path: path.join(OUT, `${taeki}-${n}.png`) });
    const raest = await page.evaluate(() => ({ nafn: window.__tpStore.getState().name, ham: localStorage.getItem("tp_hamur"), forsida: !!document.querySelector("[data-verkefni]"), slod: location.search }));
    check(N("slóðin opnar rétt borð í hamnum, forsíðan er lokuð og slóðin hreinsuð"), raest.nafn === "Prófskemma" && raest.ham === "husgerd" && !raest.forsida && !raest.slod, JSON.stringify(raest));
    await page.evaluate(([H, P]) => {
      const sv = document.querySelector(".tp-drawing-surface").getBoundingClientRect();
      const s = Math.min(sv.width / (H.b * P + 160), sv.height / (H.d * P + 160));
      window.__tpStore.setState({ snap: false, camera: { scale: s, x: (sv.width - (H.b * P + 160) * s) / 2 - (H.x - 80) * s, y: (sv.height - (H.d * P + 160) * s) / 2 - (H.y - 80) * s } });
    }, [HUS, PPM]);
    const opnaSpjald = async () => {
      if (simi && !(await page.locator("[data-husgerd-spjald]:visible").count())) await page.locator('button[title="Lög og eiginleikar"]').first().click();
      await page.locator("[data-husgerd-spjald]:visible").first().waitFor({ timeout: 10000 });
    };
    /** Metrar frá horni hússins → skjápunktur. */
    const pkt = (x, y) => page.evaluate(([x, y, H, P]) => {
      const sv = document.querySelector(".tp-drawing-surface").getBoundingClientRect(), c = window.__tpStore.getState().camera;
      return [sv.left + (H.x + x * P) * c.scale + c.x, sv.top + (H.y + y * P) * c.scale + c.y];
    }, [x, y, HUS, PPM]);
    const draga = async (gerd, x0, y0, x1, y1) => {
      await opnaSpjald();
      await page.locator(`[data-husgerd-teikna="${gerd}"]:visible`).first().click();
      if (simi) await page.waitForFunction(() => !document.querySelector("[data-husgerd-spjald]"), null, { timeout: 5000 }).catch(() => check(N(`${gerd}: spjaldið víkur fyrir teikningunni`), false, "enn opið"));
      const a = await pkt(x0, y0), c = await pkt(x1, y1);
      await page.mouse.move(...a);
      await page.mouse.down();
      await page.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, { steps: 4 });
      await page.mouse.move(...c, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(250);
    };

    await opnaSpjald();
    check(N("ekkert hús: 3D-hnappurinn óvirkur"), await page.locator("[data-husgerd-3d]:visible").first().isDisabled());
    await draga("hus", 0, 0, HUS.b, HUS.d);
    await draga("milliloft", 5, 9, 25, 14.5);
    await draga("veggur", 0, 15, 60, 15);
    await draga("op", 40, 30, 44, 30);
    const h = await hlutir(page);
    check(N("húsið, milliloftið, veggurinn og hurðin fengu sína gerð"), JSON.stringify(h.map((o) => o.g.gerd).sort()) === '["hus","loft","op","veggur"]', JSON.stringify(h.map((o) => [o.name, o.g.gerd])));
    const hus = h.find((o) => o.g.gerd === "hus");
    check(N("húsið mælist 60 × 30 m"), hus && Math.abs(hus.w / PPM - 60) < 0.6 && Math.abs(hus.h / PPM - 30) < 0.6, hus && `${hus.w / PPM} × ${hus.h / PPM}`);
    check(N("tólið fer aftur í Velja"), (await page.evaluate(() => window.__tpStore.getState().tool)) === "select");
    if (simi) check(N("spjaldið opnast aftur þegar hluturinn er kominn"), (await page.locator("[data-husgerd-spjald]:visible").count()) > 0);

    // Hæðirnar skráðar í spjaldinu, komma í tölum
    await page.evaluate(() => window.__tpStore.getState().setSelected([]));
    await opnaSpjald();
    await page.locator("[data-husgerd-spjald]:visible summary").first().click();
    for (const [heiti, gildi] of [["Salarhæð við vegg", "5,7"], ["Salarhæð í mæni", "7"], ["Þykkt þaks", "0,3"]]) {
      const r = page.locator("[data-husgerd-spjald]:visible").getByLabel(heiti);
      await r.fill(gildi);
      await r.press("Enter");
    }
    await page.waitForTimeout(200);
    const t = await spjaldTexti(page);
    check(N("frí hæð = salarhæð mínus þak"), /Frí hæð 5,4–6,7 m/.test(t), t.slice(0, 200));
    check(N("milliloft: hæð undir og ofan á, og dómur um 2,50 m"), /Frí hæð undir 2,50 m/.test(t) && /Frí hæð ofan á 3,\d\d–3,\d\d m/.test(t) && /Nær 2,50 m undir og ofan á/.test(t), t.slice(150, 520));
    check(N("brunaveggur 60 → 90 með metrum og m² upp í þak"), /EI 60 → 90 60 m · 40\d m²/.test(t), (t.match(/EI 60.{0,40}/) || [])[0]);
    const m = await page.evaluate(() => {
      const d = [...document.querySelectorAll("[data-husgerd-spjald]")].find((e) => e.offsetParent);
      const r = d.getBoundingClientRect();
      return { lagir: [...d.querySelectorAll("button,select,input:not([type=checkbox])")].filter((e) => e.getBoundingClientRect().height < 36).map((e) => e.textContent || e.ariaLabel), ut: d.scrollWidth - d.clientWidth, inni: r.right <= innerWidth + 1, skrun: document.documentElement.scrollWidth - innerWidth };
    });
    check(N("spjaldið: takkar ≥ 36 px, ekkert klippt, ekkert lárétt skrun"), !m.lagir.length && m.ut <= 0 && m.inni && m.skrun <= 0, JSON.stringify(m));
    await mynd("spjald");

    // Brunahólfið: horn fyrir horn með fjölhyrningstólinu, L-laga, og efri hæð sem liggur yfir hluta þess
    const holf = [[0, 15], [60, 15], [60, 30], [30, 30], [30, 22], [0, 22]];
    const afmarka = async () => {
      await opnaSpjald();
      await page.locator('[data-husgerd-teikna="holf"]:visible').first().click();
      await page.waitForTimeout(250);
      for (const [x, y] of [...holf, holf[0]]) {
        const p = await pkt(x, y);
        await (simi ? page.touchscreen.tap(...p) : page.mouse.click(...p));
        await page.waitForTimeout(120);
      }
      await page.waitForTimeout(300);
    };
    await afmarka();
    await draga("haed", 45, 18, 60, 30);
    await page.evaluate(() => window.__tpStore.getState().setSelected([]));
    await opnaSpjald();
    const allir = await hlutir(page), hh = allir.find((o) => o.g.gerd === "holf");
    check(N("brunahólfið er hlutur hamsins, ekki 🏠 rými, og liggur undir veggnum"), hh && !hh.isRoom && allir.findIndex((o) => o.g.gerd === "holf") < allir.findIndex((o) => o.g.gerd === "veggur"), JSON.stringify(allir.map((o) => o.g.gerd)));
    const th = await spjaldTexti(page);
    const golf = Number((th.match(/Gólf ([\d.]+) m²/) || [])[1]), yfir = Number((th.match(/REI 90 ([\d.]+) m²/) || [])[1]);
    check(N("L-laga hólf mælist 660 m² og hæðin yfir því 180 m²"), Math.abs(golf - 660) <= 12 && Math.abs(yfir - 180) <= 8, `${golf} / ${yfir}`);
    check(N("hæðin yfir rýminu: 2,84 m undir henni"), /Undir efri hæð, 1\d\d m² 2,84 m/.test(th), th.slice(0, 260));
    // Innkeyrsluhurð og bílar: takkarnir velja staðinn sjálfir, og hlutirnir eru í réttri stærð
    const smella = async (val) => {
      await page.evaluate(() => window.__tpStore.getState().setSelected([]));
      await opnaSpjald();
      await page.locator(`${val}:visible`).first().click();
      await page.waitForTimeout(150);
    };
    await smella("[data-husgerd-innkeyrsla]");
    await smella("[data-husgerd-innkeyrsla]");
    await smella('[data-husgerd-bill="jeppi"]');
    await smella('[data-husgerd-bill="folksbill"]');
    await smella('[data-husgerd-bill="sendibill"]');
    const inn = await hlutir(page), nyjar = inn.filter((o) => o.g.gerd === "op" && o.g.stada === "nytt"), bilar = inn.filter((o) => o.g.gerd === "bill");
    check(N("tvær innkeyrsluhurðir og þrír bílar komnir"), nyjar.length === 2 && bilar.length === 3, JSON.stringify(inn.map((o) => [o.name, o.g.gerd])));
    const jeppi = bilar.find((o) => o.g.tegund === "jeppi");
    check(N("jeppinn er 2 × 5 m og stendur þvert á hurðina"), jeppi && Math.abs(Math.min(jeppi.w, jeppi.h) / PPM - 2) < 0.02 && Math.abs(Math.max(jeppi.w, jeppi.h) / PPM - 5) < 0.02, jeppi && `${jeppi.w} × ${jeppi.h}`);
    await page.getByRole("button", { name: "Snúa" }).locator("visible=true").first().click();
    await page.waitForTimeout(150);
    const snuinn = (await hlutir(page)).filter((o) => o.g.gerd === "bill").find((o) => o.g.tegund === "sendibill"), adur = bilar.find((o) => o.g.tegund === "sendibill");
    check(N("„Snúa“ snýr bílnum um 90° um eigin miðju"), Math.abs(snuinn.w - adur.h) < 0.5 && Math.abs(snuinn.x + snuinn.w / 2 - adur.x - adur.w / 2) < 0.5 && snuinn.g.stefna === (adur.g.stefna + 90) % 360, JSON.stringify([adur, snuinn]));
    await page.evaluate(() => { window.__tpStore.getState().undo(); window.__tpStore.getState().setSelected([]); });
    await opnaSpjald();
    const ti = await spjaldTexti(page);
    check(N("spjaldið telur hurðir og bíla"), /Innkeyrsluhurðir \d, þar af 2 nýjar/.test(ti) && /Bílar inni 3/.test(ti), (ti.match(/Innkeyrsla .{0,260}/) || [])[0]);
    await mynd("bilar");
    // Teikna aftur: ný útlína tekur við málum þeirrar gömlu
    await page.locator('[data-husgerd-spjald]:visible summary').first().click().catch(() => {});
    if (!(await page.locator('[data-husgerd-teikna="hus"]:visible').count())) await page.locator('[data-husgerd-spjald]:visible summary').first().click();
    await draga("hus", 0, 0, HUS.b, HUS.d);
    const eftirHus = (await hlutir(page)).filter((o) => o.g.gerd === "hus");
    check(N("„Teikna útlínuna aftur“: eitt hús og málin haldast"), eftirHus.length === 1 && eftirHus[0].id !== hus.id && eftirHus[0].g.vegghaed === 5.7 && eftirHus[0].g.maenir === 7, JSON.stringify(eftirHus.map((o) => o.g)));
    await page.evaluate(() => window.__tpStore.getState().setSelected([]));
    await opnaSpjald();
    await mynd("holf");

    // Þrívíddin
    await page.locator("[data-husgerd-3d]:visible").first().click();
    const g3 = page.locator("[data-husgerd3d]");
    await g3.waitFor({ timeout: 60000 });
    await page.waitForTimeout(700);
    const lesa = async () => JSON.parse(await g3.getAttribute("data-husgerd3d"));
    const e = await lesa();
    check(N("3D: veggur, milliloft, hurðir og bílar komin, sýnir stöðuna eftir breytingu"), e.veggir === 1 && e.loft === 2 && e.op === 3 && e.bilar === 3 && e.eftir === true, JSON.stringify(e));
    const litir = () => page.evaluate(() => {
      const c = document.querySelector("[data-husgerd3d] canvas"), k = document.createElement("canvas");
      k.width = 300; k.height = Math.round((300 * c.height) / c.width);
      const x = k.getContext("2d");
      x.drawImage(c, 0, 0, k.width, k.height);
      const d = x.getImageData(0, 0, k.width, k.height).data;
      let raud = 0, app = 0, graen = 0;
      for (let i = 0; i < d.length; i += 4) {
        const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
        if (r > 140 && g < 70 && b < 80) raud++;
        else if (r > 180 && g > 90 && g < 170 && b < 80) app++;
        else if (g > r + 40 && g > 90 && b > r && b < g) graen++;
      }
      return { raud, app, graen };
    });
    const L1 = await litir();
    await mynd("3d-eftir");
    await page.getByRole("button", { name: "Í dag", exact: true }).click();
    await page.waitForTimeout(900);
    const L0 = await litir();
    await mynd("3d-idag");
    check(N("3D: EI 90 rautt eftir breytingu, EI 60 appelsínugult í dag, nýja milliloftið aðeins eftir breytingu"), L1.raud > 100 && L1.app < L1.raud / 4 && L0.app > 100 && L0.raud < L0.app / 4 && L1.graen > 20 && L0.graen < L1.graen / 4, JSON.stringify({ L1, L0 }));
    await page.getByRole("button", { name: "Þak", exact: true }).click();
    await page.getByRole("button", { name: "Ofan frá", exact: true }).click();
    await page.waitForTimeout(600);
    const [skra] = await Promise.all([page.waitForEvent("download", { timeout: 10000 }), page.getByRole("button", { name: "Vista mynd" }).click()]);
    check(N("3D: „Vista mynd“ skilar PNG"), /3D í dag\.png$/.test(skra.suggestedFilename()), skra.suggestedFilename());
    await page.keyboard.press("Delete");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    check(N("3D lokast með Esc og Delete eyddi engu á borðinu undir"), !(await g3.count()) && (await hlutir(page)).length === 11);

    // Hætta við: tólið fer til baka og næsti kassi er venjulegur
    await opnaSpjald();
    await page.locator('[data-husgerd-teikna="milliloft"]:visible').first().click();
    await page.evaluate(() => window.__tpStore.getState().setTool("select"));
    await page.waitForTimeout(150);
    await opnaSpjald();
    check(N("skipt um tól = hætt við teikningu"), !/Dragðu kassa/.test(await spjaldTexti(page)));
    await page.evaluate(() => { for (let i = 0; i < 40; i++) window.__tpStore.getState().undo(); });
    check(N("afturköllun tekur allt til baka"), (await hlutir(page)).length === 0);
    check(N("engar villur í vafra"), !villur.length, villur.join(" | "));
    check(N("skrif aðeins á borðið sjálft og öll gripin"), gripid.every((g) => /turbopaint_boards|turbopaint\//.test(g)), [...new Set(gripid)].join(" "));
    await ctx.close();

    // Hlekkur beint á þrívíddina (`&syn=3d`): sími sýnir húsið strax og alla teikninguna undir.
    const beint = await opna(b, taeki, BORD, "&syn=3d");
    check(N("&syn=3d opnar þrívíddina beint"), await beint.page.getByRole("button", { name: "Vista mynd" }).waitFor({ timeout: 15000 }).then(() => true, () => false));
    await beint.page.keyboard.press("Escape");
    await beint.page.waitForTimeout(300);
    const sest = await beint.page.evaluate(() => { const s = window.__tpStore.getState(), sv = document.querySelector(".tp-drawing-surface").getBoundingClientRect(), o = s.objects.find((x) => x.husgerd), c = s.camera; return { v: o.x * c.scale + c.x, h: (o.x + o.width) * c.scale + c.x, breidd: sv.width, slod: location.search }; });
    check(N("húsið sést allt á skjánum þegar þrívíddinni er lokað"), sest.v >= 0 && sest.h <= sest.breidd && !sest.slod, JSON.stringify(sest));
    check(N("&syn=3d skrifar ekkert og engar villur"), !beint.gripid.length && !beint.villur.length, [...beint.gripid, ...beint.villur].join(" | "));
    await beint.ctx.close();
  }
  if (TAEKI.includes("tolva")) {
    const { ctx, page, villur } = await opna(b, "tolva", "nErEkkiTil0001");
    check("slóð á borð sem er ekki til: skilaboð og appið opnast samt", await page.getByText("Borðið fannst ekki").first().waitFor({ timeout: 8000 }).then(() => true, () => false) && !villur.length, villur.join(" | "));
    await ctx.close();
  }
  await b.close();
  console.log(`\n${ok.length} í lagi, ${bad.length} féllu`);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
