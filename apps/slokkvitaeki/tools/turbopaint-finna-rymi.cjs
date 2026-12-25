/* „Finna rými" í alvöru vafra (Rými V3, verk 7cb59dcb): takkinn → tillaga á teikningunni → Samþykkja → Magntafla →
 * EITT Afturkalla → mælistikur og mál leiðrétt → veggur færður og rýmin fylgja. Líka: ekkert kvarðamál → engin tala, rými notandans ósnert, Hætta við skilar ósnertu borði.
 *
 *   NODE_PATH=<mappa með playwright> node tools/turbopaint-finna-rymi.cjs [http://localhost:4188] [úttaksmappa] [tolva|simi390|simi980]
 *
 * Borðið er búið til hér: veggirnir úr fixtures/veggjamaeling/<FIX>.json (sjálfgefið R4) og hvít mynd í réttri stærð.
 * MYND=<skrá> notar aðra mynd (teikningar kúnna eru ekki í repóinu). Engin innskráning og EKKERT samband við gagnagrunn:
 * öll skrif á ALLA þjóna eru gripin og öllum lestri úr Supabase er svarað tómum. */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { teljari } = require("./turbopaint-hjalp.cjs");

const BASE = process.argv[2] || "http://localhost:4188";
const OUT = process.argv[3] || path.join(process.cwd(), "turbopaint-finna-rymi-myndir");
const TAEKI = process.argv[4] ? [process.argv[4]] : ["tolva", "simi390", "simi980"];
const FIX = process.env.FIX || "R4";
fs.mkdirSync(OUT, { recursive: true });
const fix = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../app/kjarni/turbopaint/lib/board/fixtures/veggjamaeling", `${FIX}.json`), "utf8")
);
const { ok, bad, check } = teljari();

const SNERTING = { isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 15; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36" };
const STILLINGAR = {
  tolva: { viewport: { width: 1440, height: 900 } },
  simi390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...SNERTING },
  simi980: { viewport: { width: 980, height: 2000 }, deviceScaleFactor: 1, ...SNERTING },
};

async function opna(b, taeki) {
  const ctx = await b.newContext(STILLINGAR[taeki]);
  const gripid = [];
  await ctx.route("**/*", (route) => {
    const r = route.request();
    const skrif = !["GET", "HEAD", "OPTIONS"].includes(r.method());
    if (skrif) gripid.push(`${r.method()} ${r.url().replace(/\?.*$/, "")}`);
    if (skrif || /supabase\.co\//.test(r.url())) return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    return route.continue();
  });
  await ctx.addInitScript(() => {
    localStorage.setItem("vb_starfsmadur", "ZZ-prof");
    // Prófið getur haldið hólfavélinni (beiðni með `dpm`) þar til það hleypir henni af stað: window.__tpHlid = loforð.
    window.Worker = class extends window.Worker {
      postMessage(m, ...r) {
        if (window.__tpHlid && m?.dpm) window.__tpHlid.then(() => super.postMessage(m, ...r));
        else super.postMessage(m, ...r);
      }
    };
  });
  const page = await ctx.newPage();
  const villur = [];
  const thraedir = [];
  page.on("pageerror", (e) => villur.push(e.message));
  page.on("worker", (w) => thraedir.push(w.url()));
  await page.goto(`${BASE}/kjarni/turbopaint`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForFunction(() => window.__tpStore?.getState().hydrated, null, { timeout: 120000 });
  return { ctx, page, villur, gripid, thraedir };
}

/** Myndin fer inn um innflutninginn sjálfan; veggirnir eru svo settir á hana eins og greiningin skilar þeim. */
async function buaTilBord(page) {
  const mynd = process.env.MYND
    ? { name: "teikning.jpg", mimeType: "image/jpeg", buffer: fs.readFileSync(process.env.MYND) }
    : {
        name: "teikning.png",
        mimeType: "image/png",
        buffer: Buffer.from(
          (await page.evaluate(([b, h]) => {
            const c = document.createElement("canvas");
            [c.width, c.height] = [b / 4, h / 4];
            const x = c.getContext("2d");
            x.fillStyle = "#fff";
            x.fillRect(0, 0, c.width, c.height);
            return c.toDataURL("image/png");
          }, [fix.frum.b, fix.frum.h])).split(",")[1],
          "base64"
        ),
      };
  await page.locator('input[type="file"]').first().setInputFiles(mynd);
  await page.waitForFunction(() => {
    const s = window.__tpStore.getState();
    return !s.importProgress && s.objects.some((o) => o.type === "image" && /^teikning/.test(o.name));
  }, null, { timeout: 60000 });
  return page.evaluate(
    ([linur, frum]) => {
      const st = window.__tpStore;
      const plan = st.getState().objects.find((o) => o.type === "image" && /^teikning/.test(o.name));
      const k = plan.width / frum.b;
      const veggir = linur.map((l, i) => ({
        id: "v" + i, type: "polyline", name: "Veggur", veggur: true, veggTegund: l.tegund, parentId: plan.id, layerId: plan.layerId,
        x: plan.x, y: plan.y, points: l.p.map((n) => n * k), stroke: l.tegund === "hurd" ? "#2563eb" : "#111827",
        strokeWidth: Math.max(1, (l.t || 8) * k), dash: "solid", rotation: 0, opacity: 1, locked: false, hidden: false,
      }));
      const svid = document.querySelector(".tp-drawing-surface").getBoundingClientRect();
      const [xs, ys] = [0, 1].map((r) => veggir.flatMap((v) => v.points.filter((_, i) => i % 2 === r).map((n) => n + (r ? plan.y : plan.x))));
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const scale = 0.8 * Math.min(svid.width / (x1 - x0), svid.height / (y1 - y0));
      st.setState({
        objects: [plan, ...veggir], past: [], future: [], selectedIds: [], pixelsPerMeter: null,
        camera: { scale, x: svid.width / 2 - ((x0 + x1) / 2) * scale, y: svid.height / 2 - ((y0 + y1) / 2) * scale },
      });
      return k;
    },
    [fix.linur, fix.frum]
  );
}

const stada = (page) => page.evaluate(() => {
  const s = window.__tpStore.getState();
  return { fjoldi: s.objects.length, past: s.past.length, rymi: s.objects.filter((o) => o.isRoom).map((o) => o.id), json: JSON.stringify(s.objects), kvardi: s.pixelsPerMeter };
});
const spjald = (page, stig) => page.locator(`[data-rymi-tillaga="${stig}"]`);
const tala = (t) => Number((t.match(/([\d.]+(?:,\d+)?)\s*m²/) || [])[1]?.replace(/\./g, "").replace(",", ".") ?? NaN);

/** Allir takkar spjaldsins ≥ 44 px, spjaldið allt innan skjásins og ekkert lárétt skrun. */
async function maelaSpjald(page, nafn) {
  await page.waitForTimeout(500); // skilaboð sem víkja fyrir spjaldinu fá að hverfa
  const m = await page.evaluate(() => {
    const d = document.querySelector("[data-rymi-tillaga]");
    const r = d.getBoundingClientRect();
    return {
      takkar: [...d.querySelectorAll("button")].map((b) => { const q = b.getBoundingClientRect(); return { t: b.textContent || b.ariaLabel, b: Math.round(q.width), h: Math.round(q.height) }; }),
      inni: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
      ofan: [...d.querySelectorAll("button")].every((b) => { const q = b.getBoundingClientRect(); return d.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)); }),
      skrun: document.documentElement.scrollWidth - innerWidth,
    };
  });
  check(`${nafn}: takkar ≥ 44 px`, m.takkar.every((t) => t.h >= 44 && t.b >= 44), JSON.stringify(m.takkar));
  check(`${nafn}: spjaldið innan skjás, ekkert ofan á því, ekkert lárétt skrun`, m.inni && m.ofan && m.skrun <= 0, JSON.stringify(m));
}

/** Skjápunktur inni í stærsta hólfi tillögunnar sem ekkert liggur ofan á. */
const holfPunktur = (page) => page.evaluate(() => {
  const stage = window.__tpKit.getRegisteredStage();
  const r = stage.container().getBoundingClientRect();
  const holf = stage.find(".rymi-tillaga").map((l) => ({ l, k: l.getClientRect() })).sort((a, b) => b.k.width * b.k.height - a.k.width * a.k.height);
  for (const { l, k } of holf) {
    for (const [fx, fy] of [[0.5, 0.35], [0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7], [0.5, 0.6]]) {
      const [x, y] = [k.x + k.width * fx, k.y + k.height * fy];
      const e = document.elementFromPoint(r.left + x, r.top + y);
      const laust = [[0, 0], [70, 50]].every(([a, b]) => document.elementFromPoint(r.left + x + a, r.top + y + b)?.tagName === "CANVAS");
      if (e?.tagName === "CANVAS" && laust && stage.getIntersection({ x, y }) === l) return [r.left + x, r.top + y];
    }
  }
  throw new Error("ekkert hólf laust á skjánum");
});
/** Skjápunktur → borðhnit. */
const iBordi = (page, p) => page.evaluate((h) => {
  const [r, c] = [document.querySelector(".kjarni-stage canvas").getBoundingClientRect(), window.__tpStore.getState().camera];
  return [(h[0] - r.left - c.x) / c.scale, (h[1] - r.top - c.y) / c.scale];
}, p);

async function draga(page, simi, a, b) {
  if (!simi) {
    await page.mouse.move(...a);
    await page.mouse.down();
    for (let i = 1; i <= 5; i += 1) await page.mouse.move(a[0] + ((b[0] - a[0]) * i) / 5, a[1] + ((b[1] - a[1]) * i) / 5);
    return page.mouse.up();
  }
  const c = await page.context().newCDPSession(page);
  const senda = (type, p) => c.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await senda("touchStart", a);
  for (let i = 1; i <= 5; i += 1) await senda("touchMove", [a[0] + ((b[0] - a[0]) * i) / 5, a[1] + ((b[1] - a[1]) * i) / 5]);
  await senda("touchEnd");
}

(async () => {
  const b = await chromium.launch({ headless: true });
  for (const taeki of TAEKI) {
    const simi = taeki !== "tolva";
    console.log(`\n== ${taeki} (${FIX})`);
    const { ctx, page, villur, gripid, thraedir } = await opna(b, taeki);
    const mynd = (n) => page.screenshot({ path: path.join(OUT, `${taeki}-${n}.png`) });
    try {
      if (simi) await page.getByRole("button", { name: "Loka", exact: true }).first().click();
      const k = await buaTilBord(page);
      const dpm = (fix.dpmMaelt || fix.dpm) * k;
      await page.waitForTimeout(800);
      const fyrir = await stada(page);

      // 1) Takkinn er í „Greining" við hlið „Greina veggi". Enginn kvarði → engin tala, en leið til að stilla hann.
      await page.locator("[data-greining-takki]").click();
      const tol = page.locator('[data-greining-tol="finna-rymi"]');
      await tol.scrollIntoViewIfNeeded();
      const hTol = (await tol.boundingBox()).height;
      check("Finna rými í Greiningu ≥ 44 px", hTol >= 44, hTol);
      await mynd("1-greining");
      await tol.click();
      await spjald(page, "vantar-kvarda").waitFor({ timeout: 20000 });
      const an = await page.locator("[data-rymi-tillaga]").innerText();
      check("Enginn kvarði: sagt skýrt og engin fermetratala", /Kvarðinn er ekki stilltur/.test(an) && !/\d\s*m²/.test(an), an);
      await maelaSpjald(page, "Vantar kvarða");
      await mynd("2-vantar-kvarda");
      await page.locator("[data-rymi-kvarda]").click();
      check("Stilla kvarða opnar kvörðunina", (await page.evaluate(() => window.__tpStore.getState().tool)) === "calibrate", "");

      // 2) Kvarðinn dreginn á teikninguna eftir fyrsta langa veggnum; tillagan reiknast þá sjálf.
      const lina = await page.evaluate(() => {
        const s = window.__tpStore.getState();
        const v = s.objects.filter((o) => o.veggur).map((o) => ({ o, l: Math.hypot(o.points[2] - o.points[0], o.points[3] - o.points[1]) })).sort((a, b) => b.l - a.l)[0];
        const r = document.querySelector(".kjarni-stage canvas").getBoundingClientRect();
        const p = (i) => [r.left + (v.o.x + v.o.points[i]) * s.camera.scale + s.camera.x, r.top + (v.o.y + v.o.points[i + 1]) * s.camera.scale + s.camera.y];
        return { a: p(0), b: p(2), l: v.l };
      });
      await page.mouse.move(...lina.a);
      await page.mouse.down();
      await page.mouse.move((lina.a[0] + lina.b[0]) / 2, (lina.a[1] + lina.b[1]) / 2);
      await page.mouse.move(...lina.b);
      await page.mouse.up();
      await page.waitForTimeout(500);
      await mynd("3-kvordun");
      await page.getByRole("dialog", { name: /Kvarða gólfplön/ }).locator("input").fill((lina.l / dpm).toFixed(3).replace(".", ","));
      await page.getByRole("button", { name: "Vista kvarða" }).click();
      await spjald(page, "tillaga").waitFor({ timeout: 30000 });
      await page.waitForTimeout(600);
      const eftirKvarda = await stada(page);
      check("Kvarðinn réttur eftir línuna", Math.abs(eftirKvarda.kvardi / dpm - 1) < 0.02, `${eftirKvarda.kvardi} / ${dpm}`);
      const texti = await page.locator("[data-rymi-samtals]").innerText();
      const [n, m2] = [Number(texti.match(/^(\d+)/)[1]), tala(texti)];
      const [hvar, ms] = await page.locator("[data-rymi-tillaga]").evaluate((d) => [d.dataset.rymiHvar, d.dataset.rymiMs]);
      console.log(`     ${texti} · ${hvar} ${ms} ms · ${await page.locator("[data-rymi-umfang]").innerText()}`);
      check("Tillagan birtist: fjöldi og m² sjást, ekkert rými komið á borðið", n > 0 && m2 > 0 && !eftirKvarda.rymi.length, texti);
      check("Reiknað í vinnuþræði", hvar === "thradur" && thraedir.length > 0, `${hvar} ${thraedir.length}`);
      await maelaSpjald(page, "Tillaga");
      await mynd("4-tillaga");

      // 3) Smellur á hólf sleppir því; dráttur yfir hólf gerir það ekki.
      const smella = (p) => (simi ? page.touchscreen.tap(...p) : page.mouse.click(...p));
      const fjoldi = async () => Number((await page.locator("[data-rymi-samtals]").innerText()).match(/^(\d+)/)[1]);
      const p = await holfPunktur(page);
      await smella(p);
      await page.waitForTimeout(250);
      check("Smellur sleppir hólfi", (await fjoldi()) === n - 1, await fjoldi());
      await mynd("5-einu-sleppt");
      await smella(p);
      await page.waitForTimeout(250);
      check("Annar smellur tekur það aftur með", (await fjoldi()) === n, await fjoldi());
      const heims = await iBordi(page, p);
      await draga(page, simi, p, [p[0] + 60, p[1] + 40]);
      await page.waitForTimeout(250);
      check("Dráttur yfir hólf velur ekkert", (await fjoldi()) === n, await fjoldi());

      // 4) Samþykkja: eitt sögu-skref, sama tala í Magntöflunni. Afturkalla skilar nákvæmlega sama borði.
      const undan = await stada(page);
      await page.locator("[data-rymi-samthykkja]").click();
      await page.waitForTimeout(900);
      const eftir = await stada(page);
      check("Samþykkt: öll rýmin á borðinu í einu skrefi", eftir.rymi.length === n && eftir.past === undan.past + 1, `${eftir.rymi.length} rými, ${eftir.past - undan.past} skref`);
      await mynd("6-samthykkt");
      const magn = page.locator("[data-magntafla-netto]:visible").first();
      if (simi) {
        const flipi = page.getByRole("button", { name: /MAGNTAFLA/ });
        check("Magntaflan er sýnileg í síma og ≥ 44 px", (await flipi.boundingBox()).height >= 44 && Math.abs(tala(await flipi.innerText()) - m2) < 0.11, await flipi.innerText());
        await flipi.click();
      }
      await magn.waitFor({ timeout: 8000 });
      check("Magntaflan sýnir sömu fermetra", Math.abs(tala(await magn.innerText()) - m2) < 0.11, `${await magn.innerText()} / ${m2}`);
      await mynd("7-magntafla");
      const aftur = page.locator("[data-sonner-toast] [data-action]");
      if (simi) {
        check("Afturkalla í skilaboðunum ≥ 44 px", (await aftur.boundingBox()).height >= 44, JSON.stringify(await aftur.boundingBox()));
        await aftur.tap();
      }
      else await page.keyboard.press("Control+z");
      await page.waitForTimeout(400);
      check("Eitt Afturkalla tekur öll rýmin og skilar sama borði", (await stada(page)).json === undan.json, (await stada(page)).rymi.length);

      // 5) Rými sem notandinn á: hólfinu undir því er sleppt og rýmið breytist ekki. Nú er ýtt á takkann í Rými-hamnum.
      const mitt = await page.evaluate(([x, y]) => {
        const st = window.__tpStore.getState();
        const m = st.pixelsPerMeter;
        st.addObjects([{ id: "mitt", type: "rect", x: x - m / 2, y: y - m / 2, width: m, height: m, fill: "#2563EB38", stroke: "#2563EB", strokeWidth: 2, cornerRadius: 0, rotation: 0, opacity: 1, locked: false, hidden: false, name: "Mitt rými", isRoom: true, roomCounted: true }], false);
        return JSON.stringify(window.__tpStore.getState().objects.find((o) => o.id === "mitt"));
      }, heims);
      // Vinnuþræðinum er haldið þar til prófið hleypir honum af stað, svo „Hætta við" og endurkeyrsluvörnin sjáist.
      await page.evaluate(() => { window.__tpHlid = new Promise((r) => { window.__tpHleypa = r; }); });
      const takki = page.locator('.tp-action-list [data-adgerd="finna-rymi"]');
      const kassi = await takki.boundingBox();
      check("Takkinn í Rými-hamnum ≥ 44 px", kassi.height >= 44, JSON.stringify(kassi));
      await takki.click();
      const reiknar = await spjald(page, "reiknar").waitFor({ timeout: 2000 }).then(() => true, () => false);
      check("Framvinda sést meðan reiknað er", reiknar, "");
      await maelaSpjald(page, "Reiknar");
      await mynd("8-reiknar");
      await takki.click({ force: true });
      check("Önnur ýting byrjar ekki nýja leit", await page.getByText("Verið er að finna rými").waitFor({ timeout: 4000 }).then(() => true, () => false), "");
      const adur = await stada(page);
      await page.locator("[data-rymi-haetta]").click();
      await page.evaluate(() => window.__tpHleypa());
      await page.waitForTimeout(1500);
      check("Hætta við í miðjum útreikningi: spjaldið lokað og borðið ósnert", !(await page.locator("[data-rymi-tillaga]").count()) && (await stada(page)).json === adur.json, "");
      await takki.click();
      await spjald(page, "tillaga").waitFor({ timeout: 30000 });
      check("Hólfi undir rými notandans er sleppt og sagt frá því", (await page.locator("[data-rymi-sleppt]").getAttribute("data-rymi-sleppt")) === "1" && (await fjoldi()) === n - 1, await page.locator("[data-rymi-tillaga]").innerText());
      await mynd("9-mitt-rymi");
      await page.locator("[data-rymi-samthykkja]").click();
      await page.waitForTimeout(600);
      const lok = await page.evaluate(() => { const o = window.__tpStore.getState().objects; return { mitt: JSON.stringify(o.find((x) => x.id === "mitt")), n: o.filter((x) => x.isRoom).length }; });
      check("Rými notandans óbreytt, ekkert tvítekið", lok.mitt === mitt && lok.n === n, JSON.stringify(lok));


      // 6) Leiðrétting: rými dregið til er orðið notandans, og ný leit snertir það ekki.
      if (!simi) {
        const r = await page.evaluate(() => {
          const st = window.__tpStore.getState();
          const c = document.querySelector(".kjarni-stage canvas").getBoundingClientRect();
          for (const o of st.objects.filter((x) => x.isRoom && x.ur)) {
            const q = [c.left + (o.x + o.width / 2) * st.camera.scale + st.camera.x, c.top + (o.y + o.height / 2) * st.camera.scale + st.camera.y];
            if (document.elementFromPoint(...q)?.tagName === "CANVAS") return { id: o.id, x: o.x, q };
          }
          return null;
        });
        await page.mouse.click(...r.q);
        await draga(page, false, r.q, [r.q[0] + 24, r.q[1]]);
        await page.waitForTimeout(300);
        const faert = await page.evaluate((id) => { const o = window.__tpStore.getState().objects.find((x) => x.id === id); return { x: o.x, ur: o.ur ?? null, json: JSON.stringify(o) }; }, r.id);
        check("Rými sem er dregið til verður notandans", faert.x !== r.x && faert.ur === null, JSON.stringify([r, faert]));
        await takki.click();
        await spjald(page, "tillaga").waitFor({ timeout: 30000 });
        const sleppt = Number(await page.locator("[data-rymi-sleppt]").getAttribute("data-rymi-sleppt"));
        check("Ný leit sleppir hólfinu undir því leiðrétta", sleppt >= 2, sleppt);
        await mynd("10-eftir-leidrettingu");
        await page.keyboard.press("Escape");
        await page.waitForTimeout(200);
        const nu = await page.evaluate((id) => JSON.stringify(window.__tpStore.getState().objects.find((x) => x.id === id)), r.id);
        check("Esc lokar tillögunni og leiðrétta rýmið er ósnert", !(await page.locator("[data-rymi-tillaga]").count()) && nu === faert.json, nu);
      }

      // 7) Mælistikur í rýmunum: smellur á tölu, rétt mál slegið inn og veggurinn færist; afturkallanlegt.
      await page.evaluate(() => window.__tpStore.getState().setSelected([]));
      await page.waitForTimeout(400);
      const stikur = () => page.evaluate(() => {
        const stage = window.__tpKit.getRegisteredStage();
        const r = stage.container().getBoundingClientRect();
        return stage.find(".rymis-stika").map((t) => {
          const k = t.getClientRect({ skipStroke: true });
          return { t: t.text(), x: r.left + k.x + k.width / 2, y: r.top + k.y + k.height / 2, letur: t.fontSize() * stage.scaleX() };
        });
      });
      const st1 = await stikur();
      check("Mælistikur í rýmunum, tvær í hverju", st1.length > 0 && st1.length % 2 === 0 && st1.every((q) => /^\d+,\d\d m$/.test(q.t)), JSON.stringify(st1.slice(0, 4)));
      await mynd("11-stikur");
      const laus = [];
      for (const q of st1) if (await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === "CANVAS", [q.x, q.y])) laus.push(q);
      const q0 = laus.sort((a, c) => c.letur - a.letur)[0];
      check("Einhver stika er laus undir fingri", Boolean(q0), st1.length);
      const undanS = await stada(page);
      const smellaTolu = async () => {
        await smella([q0.x, q0.y]);
        await page.getByRole("dialog", { name: "Rétt mál" }).waitFor({ timeout: 5000 });
      };
      await smellaTolu();
      const gluggi = page.getByRole("dialog", { name: "Rétt mál" });
      const reitur = gluggi.locator("[data-stika-lengd]");
      const vistar = gluggi.locator("[data-stika-vista]");
      const stod = q0.t.replace(" m", "");
      check("Glugginn sýnir töluna sem stóð og enginn takki færir neitt", (await reitur.inputValue()) === stod && (await vistar.count()) === 2 && (await vistar.first().isDisabled()), await reitur.inputValue());
      const nu = Number(stod.replace(",", "."));
      const hundr = (v) => v.toFixed(2).replace(".", ",");
      await reitur.fill(hundr(nu * 1.3 + 0.6));
      check("Mikill munur: bent á kvarðann og enginn veggur í boði", (await gluggi.locator("[data-stika-kvardi]").count()) === 1 && !(await vistar.count()) && /rangur kvarði/.test(await gluggi.innerText()), await gluggi.innerText());
      const rett = Math.round((nu + 0.2) * 20) / 20;
      await reitur.fill(hundr(rett));
      const ahrif = await gluggi.locator("[data-stika-ahrif]").innerText();
      check("Sagt er hvað veggurinn færist mikið", /færist út um (1[7-9]|2[0-3]) cm/.test(ahrif), ahrif);
      await page.waitForTimeout(350);
      const gl = await gluggi.evaluate((d) => { const r = d.getBoundingClientRect(); return { inni: r.left >= 0 && r.right <= innerWidth + 0.5 && r.top >= 0 && r.bottom <= innerHeight + 0.5, h: [...d.querySelectorAll("[data-slot=dialog-footer] button, input")].map((x) => Math.round(x.getBoundingClientRect().height)), skyr: [...d.querySelectorAll("[data-stika-vista]")].every((x) => getComputedStyle(x).opacity === "1") }; });
      check("Glugginn innan skjás, takkar og reitur ≥ 44 px og takkarnir virkir", gl.inni && gl.h.length === 4 && gl.h.every((h) => h >= 44) && gl.skyr, JSON.stringify(gl));
      await mynd("12-leidretta");
      const takkar = await vistar.allInnerTexts();
      check("Takkarnir nefna vegginn eða hliðina sem færist", takkar.every((t) => /^Færa (vinstri|hægri|efri|neðri) (vegg|hlið)$/.test(t)), takkar.join(" / "));
      // Gangi annar veggurinn ekki upp segir glugginn það, stendur opinn og ekkert breytist; þá er hinn reyndur.
      await vistar.last().click();
      await page.waitForTimeout(1500);
      if (await gluggi.count()) {
        check("Veggur sem gengur ekki upp: sagt frá því og borðið óbreytt", /Ekki tókst að færa/.test(await gluggi.innerText()) && (await stada(page)).json === undanS.json, await gluggi.innerText());
        await vistar.first().click();
      }
      await page.waitForTimeout(2500);
      const eftirS = await stada(page);
      check("Málið er orðið rétt á teikningunni og kvarðinn óbreyttur", (await stikur()).some((q) => q.t === `${hundr(rett)} m`) && eftirS.kvardi === undanS.kvardi && eftirS.past === undanS.past + 1, `${(await stikur()).map((q) => q.t).join(" ")} · vildi ${hundr(rett)}`);
      await mynd("12b-leidrett");
      const til = page.locator("[data-sonner-toast]", { hasText: /fær(ður|ð) út um/ }).locator("[data-action]");
      if (simi) await til.tap(); else await til.click();
      await page.waitForTimeout(1500);
      check("Afturkalla skilar vegg og rými", (await stikur()).some((q) => q.t === q0.t) && (await stada(page)).past === undanS.past, "");

      // 8) Veggur færður: rýmin sem liggja að honum fylgja, hin ekki. Eitt Afturkalla tekur vegg og rými til baka.
      const undanV = await stada(page);
      const faersla = await page.evaluate(() => {
        const st = window.__tpStore.getState();
        const [m, rymi] = [st.pixelsPerMeter, st.objects.filter((o) => o.isRoom && o.ur === "veggir")];
        // Lengsti lóðrétti veggur sem á herbergi að minnsta kosti öðrum megin.
        const v = st.objects.filter((o) => o.veggur && o.veggTegund !== "hurd" && Math.abs(o.points[0] - o.points[2]) < 0.05 * m)
          .filter((o) => rymi.some((r) => Math.min(Math.abs(o.x + o.points[0] - r.x), Math.abs(o.x + o.points[0] - r.x - r.width)) < 0.4 * m && o.y + Math.min(o.points[1], o.points[3]) < r.y + r.height * 0.5 && o.y + Math.max(o.points[1], o.points[3]) > r.y + r.height * 0.5))
          .sort((a, c) => Math.abs(c.points[3] - c.points[1]) - Math.abs(a.points[3] - a.points[1]))[0];
        if (!v) return null;
        st.updateObjects([v.id], (o) => ({ ...o, x: o.x + 0.15 * m }));
        return { id: v.id, n: rymi.length };
      });
      if (faersla) {
        await page.waitForTimeout(2500);
        const eftirV = await stada(page);
        const lesa = (j) => new Map(JSON.parse(j).filter((o) => o.isRoom).map((o) => [o.id, JSON.stringify(o)]));
        const [a1, a2] = [lesa(undanV.json), lesa(eftirV.json)];
        const breytt = [...a1].filter(([id, j]) => a2.get(id) !== j).length;
        check("Veggur færður: rýmin við hann fylgja, hin standa", breytt > 0 && breytt < a1.size && a2.get("mitt") === a1.get("mitt"), `${breytt} af ${a1.size}`);
        await mynd("13-veggur-faerdur");
        await page.evaluate(() => window.__tpStore.getState().undo());
        await page.waitForTimeout(1500);
        const aftur2 = await stada(page);
        const [b1, b2] = [lesa(undanV.json), lesa(aftur2.json)];
        check("Eitt Afturkalla: veggur og rými eins og áður", aftur2.past === undanV.past && b1.size === b2.size && [...b1].every(([id]) => b2.has(id)), `${aftur2.past}/${undanV.past}, ${b2.size}/${b1.size}`);
      } else bad("Enginn veggur með herbergi við hlið fannst");
      console.log(`     gripin skrif: ${gripid.length ? [...new Set(gripid)].join(", ") : "engin"}`);
    } catch (e) {
      check(`${taeki}: keyrslan kláraðist`, false, e.message.split("\n")[0]);
      await mynd("villa").catch(() => {});
    }
    check(`${taeki}: engin villa á síðunni`, !villur.length, villur.join(" · "));
    await ctx.close();
  }
  await b.close();
  console.log(`\n${ok.length} í lagi, ${bad.length} féllu`);
  process.exit(bad.length ? 1 : 0);
})();
