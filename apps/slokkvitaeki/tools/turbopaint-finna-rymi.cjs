/* „Finna rými" í alvöru vafra (Rými V3, verk 7cb59dcb): takkinn → tillaga á teikningunni → Samþykkja → Magntafla →
 * EITT Afturkalla. Líka: ekkert kvarðamál → engin tala, rými notandans ósnert, Hætta við skilar ósnertu borði.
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
