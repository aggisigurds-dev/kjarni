/**
 * Viðmótspróf án skrifa fyrir 3dwork í síma og tölvu (PR #389): símaútlitið,
 * Align to, fellanlega dokkin, Android Back, strok og þumalsvæðið.
 *
 *   NODE_PATH=/opt/node22/lib/node_modules node tools/3dwork-simi-vidmot.cjs http://localhost:3100 /tmp/skjaskot
 *
 * Keyrir á staðbundnum þjóni (next dev í apps/web, með NEXT_PUBLIC_SUPABASE_URL og
 * _PUBLISHABLE_KEY fyrirtækisins). ÖLL skrif (allt nema GET/HEAD/OPTIONS) eru gripin og
 * svarað með gervi-OK, og skrif-listinn er prentaður í lokin — hann sannar hvað HEFÐI farið
 * í skýið (sjálfvirk vistun einnota prófverkefna í work3d_projects + bucket work3d).
 * Beðið er á stöðu (waitForFunction / IndexedDB-stöður), ekki föstum tíma. Strok eru
 * alvöru snertiatburðir (CDP Input.dispatchTouchEvent) — músardráttur í farsímaham verður
 * pointercancel og prófar ekkert. Next-dev-merkið (nextjs-portal) er falið; það er ekki appið.
 *
 * Niðurstaða 25.12.2026 við c740537: 32/32 PASS, 0 pageerror, 15 skrif gripin.
 * Bætt við 25.12.2026 (Vercel-yfirferð #389): skipti Inspector → Parts + Back, dauðar færslur, fit-lína eftir Size.
 */
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:3100';
const OUT = process.argv[3] || require('os').tmpdir();
const results = []; const skrif = []; const errors = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`); };

async function setup(browser, opts) {
  const ctx = await browser.newContext(opts);
  await ctx.route('**/*', async (route) => {
    const req = route.request(); let url; try { url = new URL(req.url()); } catch { return route.continue(); }
    const m = req.method();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(m)) {
      skrif.push(`${m} ${url.hostname}${url.pathname}`);
      const body = /supabase\.co/.test(url.hostname) ? (/\/storage\//.test(url.pathname) ? '{"Key":"gripid"}' : '[]') : '{"ok":true}';
      return route.fulfill({ status: 200, contentType: 'application/json', body });
    }
    if (url.hostname === 'localhost') return route.continue();
    for (let i = 0; i < 3; i++) { try { const r = await route.fetch({ timeout: 60000 }); return route.fulfill({ response: r }); } catch { if (i === 2) return route.abort(); } }
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  // Ný síða → Nýtt verkefni → bekkurinn. Einu sinni (25.12.2026) birtist bekkurinn ekki á 60 s við
  // fyrstu hleðslu dev-þjónsins; þá er endurhlaðið einu sinni frekar en að kalla það bilun.
  for (let attempt = 1; ; attempt++) {
    await page.goto(BASE + '/3dwork', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' }); // dev-merki staðbundna þjónsins, ekki hluti appsins
    const fresh = page.getByText(/nýtt verkefni/i).first();
    await fresh.waitFor({ timeout: 60000 }).catch(() => {});
    if (await fresh.count()) await fresh.click();
    try {
      await page.getByRole('button', { name: /^insert/i }).first().waitFor({ timeout: 60000 });
      break;
    } catch (error) {
      if (attempt >= 2) throw error;
      console.log('(bekkurinn birtist ekki — endurhleð einu sinni)');
    }
  }
  await page.getByRole('button', { name: /^insert/i }).first().click().catch(() => {});
  for (const re of [/Pipe ⌀28/, /Pipe ⌀20/]) await page.getByRole('button', { name: re }).first().click();
  await page.waitForFunction(() => document.body.innerText.includes('Pipe ⌀20 × 2 wall'), null, { timeout: 30000 });
  return { ctx, page };
}

const readParts = (page) => page.evaluate(() => new Promise((res) => {
  const rq = indexedDB.open('kjarni-3dwork');
  rq.onsuccess = () => { const all = rq.result.transaction('projects', 'readonly').objectStore('projects').getAll();
    all.onsuccess = () => { const p = all.result.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
      res(p ? Object.fromEntries(p.parts.map((x) => [x.name.startsWith('Pipe ⌀28') ? 'p28' : 'p20', x.freePos || x.transform.position])) : null); }; };
}));
const waitPos = async (page, pred, ms = 8000) => { const t0 = Date.now(); let last; while (Date.now() - t0 < ms) { last = await readParts(page); if (last && pred(last)) return last; await page.waitForTimeout(250); } return last; };
const box = async (page, sel) => { const l = page.locator(sel).first(); return (await l.count()) ? l.boundingBox() : null; };

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

  // ───────────── SÍMI ─────────────
  const { ctx, page } = await setup(browser, { viewport: { width: 412, height: 892 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const cdp = await ctx.newCDPSession(page);
  const swipe = async (sel, dy) => { const b = await box(page, sel); const x = b.x - 60, y = b.y + b.height / 2; const tp = (yy) => [{ x, y: yy, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(y) });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(y + (dy * i) / 8) }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };

  // 1. haus ein lína, valmyndir undir ⋮
  const hdr = await page.evaluate(() => { const t = document.querySelector('input[aria-label="Project name"]'); const r = t.getBoundingClientRect(); const menus = [...document.querySelectorAll('button')].some((b) => /^Projects ·/.test(b.textContent.trim()) && b.getBoundingClientRect().height > 0); return { y: Math.round(r.top), menus }; });
  ok('Haus: valmyndir faldar undir ⋮', !hdr.menus);
  await page.getByTitle('Verkefni, útflutningur og vinnusvæði').click();
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /^Projects ·/.test(b.textContent.trim())), null, { timeout: 5000 }).then(() => ok('⋮ opnar Projects / Project / Export', true)).catch(() => ok('⋮ opnar Projects / Project / Export', false));
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => ![...document.querySelectorAll('button')].some((b) => /^Projects ·/.test(b.textContent.trim())), null, { timeout: 5000 }).then(() => ok('Back lokar ⋮-valmyndinni', true)).catch(() => ok('Back lokar ⋮-valmyndinni', false));

  // 2. ribbon fellur og opnast
  const canvasTop = () => page.evaluate(() => Math.round(document.querySelector('canvas').getBoundingClientRect().top));
  const t0 = await canvasTop();
  await page.getByRole('button', { name: /^insert/i }).first().click();
  await page.waitForFunction((t) => document.querySelector('canvas').getBoundingClientRect().top < t - 30, t0, { timeout: 5000 }).catch(() => {});
  const t1 = await canvasTop();
  ok('Ribbon: pikk á virka flipann fellir verkfærin', t1 < t0 - 30, `strigi ${t0} → ${t1} px`);
  await page.getByRole('button', { name: /^insert/i }).first().click();
  await page.waitForFunction((t) => document.querySelector('canvas').getBoundingClientRect().top >= t - 2, t0, { timeout: 5000 }).catch(() => {});

  // 3. þumalsvæði
  for (const [n, sel] of [['Parts', 'button[title="Show parts gallery"]'], ['Inspector', 'button[title="Show inspector"]'], ['Prufukeyrsla', 'button[title^="Prufukeyrsla"]']]) {
    const b = await box(page, sel); const cy = b ? (b.y + b.height / 2) / 892 : 0;
    ok(`Þumalsvæði: ${n} neðst og ≥48 px`, b && cy > 0.6 && b.height >= 48, b ? `${Math.round(cy * 100)} % niður, ${Math.round(b.width)}×${Math.round(b.height)}` : 'fannst ekki');
  }
  await page.screenshot({ path: `${OUT}/simi_1_bekkur.png` });

  // 4. sheets: hálf hæð, skipta beint, stækka, Back
  await page.locator('button[title="Show parts gallery"]').click();
  await page.getByText('Parts', { exact: true }).first().waitFor();
  const partsTop = await page.evaluate(() => { const el = [...document.querySelectorAll('span')].find((s) => s.textContent === 'Parts').closest('div.absolute'); return Math.round(el.getBoundingClientRect().top); });
  ok('Parts-spjald hálf hæð', partsTop > 892 * 0.4, `byrjar y=${partsTop}`);
  await page.locator('button[title="Show inspector"]').click({ timeout: 5000 });
  await page.getByText('Inspector', { exact: true }).first().waitFor({ timeout: 5000 }).then(() => ok('Skipta beint Parts → Inspector', true)).catch(() => ok('Skipta beint Parts → Inspector', false));
  await page.getByRole('button', { name: 'Stækka' }).click();
  const tall = await page.evaluate(() => Math.round([...document.querySelectorAll('span')].find((s) => s.textContent === 'Inspector').closest('div.absolute').getBoundingClientRect().top));
  const benchTop = await canvasTop();
  ok('Stækka fyllir bekkinn (efst á bekknum)', Math.abs(tall - benchTop) <= 10, `spjald y=${tall}, bekkur byrjar y=${benchTop}`);
  await page.getByRole('button', { name: 'Minnka' }).click();
  // Skipt beint Inspector → Parts (Inspector lokast og Parts opnast í SAMA tifi), svo Back:
  // Parts verður að lokast og engin dauð færsla má sitja eftir (Vercel-yfirferð #389).
  const wbState = () => page.evaluate(() => (history.state && history.state.wbBack) || null);
  const lenBefore = await page.evaluate(() => history.length);
  await page.locator('button[title="Show parts gallery"]').click();
  await page.getByText('Parts', { exact: true }).first().waitFor({ timeout: 5000 });
  await page.waitForTimeout(150);
  ok('Skipti Inspector → Parts endurnýtir færsluna', (await page.evaluate(() => history.length)) === lenBefore, `history ${lenBefore} → ${await page.evaluate(() => history.length)}`);
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => ![...document.querySelectorAll('span')].some((s) => s.textContent === 'Parts' && s.closest('div.absolute')), null, { timeout: 5000 })
    .then(() => ok('Back eftir skipti lokar Parts', new URL(page.url()).pathname === '/3dwork'))
    .catch(() => ok('Back eftir skipti lokar Parts', false));
  await page.waitForTimeout(300);
  ok('Engin dauð færsla eftir', (await wbState()) === null, `history.state.wbBack = ${await wbState()}`);
  // og spjald lokað með Close (ekki Back) tekur sína færslu af
  await page.locator('button[title="Show inspector"]').click();
  await page.getByText('Inspector', { exact: true }).first().waitFor();
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Close', exact: true }).first().click();
  await page.waitForTimeout(400);
  ok('Close tekur færslu spjaldsins af', (await wbState()) === null, `history.state.wbBack = ${await wbState()}`);
  await page.locator('button[title="Show inspector"]').click();
  await page.getByText('Inspector', { exact: true }).first().waitFor();
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => ![...document.querySelectorAll('span')].some((s) => s.textContent === 'Inspector'), null, { timeout: 5000 }).then(() => ok('Back lokar Inspector, síðan helst', new URL(page.url()).pathname === '/3dwork', new URL(page.url()).pathname)).catch(() => ok('Back lokar Inspector', false));

  // 5. Move-dokk: eitt lag, sjálffelling, hlutar, Align
  await page.locator('button[title="Show inspector"]').click();
  await page.getByText('Inspector', { exact: true }).first().waitFor();
  await page.getByRole('button', { name: /^Move$/ }).last().click();
  await page.locator('[data-manip-dock]').waitFor();
  const layers = await page.evaluate(() => ({ insp: [...document.querySelectorAll('span')].some((s) => s.textContent === 'Inspector'), toggles: !!document.querySelector('button[title="Show parts gallery"]') }));
  ok('Eitt lag: Move lokar Inspector og felur takkana', !layers.insp && !layers.toggles);
  ok('Ribbon fellur sjálf meðan fært er', (await page.getByRole('button', { name: 'Pipe ⌀28' }).count()) === 0);
  const dockKeys = await page.evaluate(() => [...document.querySelectorAll('[data-manip-dock] button, [data-manip-dock] select')].map((e) => Math.round(e.getBoundingClientRect().height)));
  ok('Dokk: takkar ≥48 px (flísar 40 + 4 px snertikantur)', dockKeys.every((h) => h >= 40) && dockKeys.filter((h) => h < 48).length <= 6, `${dockKeys.length} takkar, ${dockKeys.filter((h) => h < 48).length} á 40 px`);
  const fit = await page.locator('[data-manip-dock] [role="status"]').innerText();
  ok('Fit-lína', /⌀20 fits the ⌀25 bore · 2.5 mm gap each side/.test(fit), fit);
  await page.screenshot({ path: `${OUT}/simi_2_dokk.png` });

  // hnika frá, svo Coaxial / Inside / End to end
  await page.getByRole('button', { name: /^10mm$/ }).click();
  for (const [lab, n] of [['Y plus 10 mm', 3], ['Z plus 10 mm', 2], ['X minus 10 mm', 5]]) for (let i = 0; i < n; i++) await page.getByRole('button', { name: lab }).click();
  let pos = await waitPos(page, (p) => p.p20.x === -50 && p.p20.y === 230 && p.p20.z === 20);
  ok('Nudge 10 mm (Y+3, Z+2, X−5)', pos.p20.x === -50 && pos.p20.y === 230 && pos.p20.z === 20, JSON.stringify(pos.p20));
  await page.getByRole('button', { name: 'Coaxial' }).click();
  pos = await waitPos(page, (p) => p.p20.y === p.p28.y && p.p20.z === p.p28.z);
  ok('Coaxial: á miðlínu, rennur enn', pos.p20.y === pos.p28.y && pos.p20.z === pos.p28.z && pos.p20.x === -50, JSON.stringify(pos.p20));
  await page.getByRole('button', { name: 'Inside' }).click();
  pos = await waitPos(page, (p) => p.p20.x === p.p28.x && p.p20.y === p.p28.y && p.p20.z === p.p28.z);
  ok('Inside: miðjuð inni í hinni', pos.p20.x === pos.p28.x && pos.p20.y === pos.p28.y && pos.p20.z === pos.p28.z, JSON.stringify(pos.p20));
  // sá toast sem Inside sendi — ekki „fyrsti sem fannst" af mörgum; beðið á textanum sjálfum
  const insideToast = await page.waitForFunction(() => {
    const el = [...document.querySelectorAll('[data-sonner-toast]')].find((e) => /centred inside/.test(e.innerText));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: el.innerText.replace(/\n/g, ' '), y: Math.round(r.top) };
  }, null, { timeout: 5000 }).then((h) => h.jsonValue()).catch(() => null);
  const toast = insideToast ? insideToast.text : '';
  const toastBox = insideToast ? { y: insideToast.y } : null;
  ok('Staðfesting eftir Align, efst á skjá', /centred inside/.test(toast) && toastBox && toastBox.y < 200, `"${toast.replace(/\n/g, ' ')}" y=${toastBox ? Math.round(toastBox.y) : '?'}`);
  await page.getByRole('button', { name: 'End to end' }).click();
  pos = await waitPos(page, (p) => p.p20.x === p.p28.x + 300);
  ok('End to end: enda við enda', pos.p20.x === pos.p28.x + 300, JSON.stringify(pos.p20));

  // fit-línan fylgir Size: ⌀20 stækkuð 1,5× (keep proportions) er ⌀30 og passar ekki lengur
  await page.getByRole('button', { name: /^size and pipe/i }).click();
  const keep = page.getByLabel('keep proportions');
  if (!(await keep.isChecked())) await keep.check();
  const ySize = page.getByTitle('Y size (mm)');
  await ySize.fill('30');
  await ySize.press('Enter');
  const fitAfter = await page.waitForFunction(() => {
    const t = document.querySelector('[data-manip-dock] [role="status"]')?.textContent || '';
    return /does not fit/.test(t) ? t : null;
  }, null, { timeout: 5000 }).then((h) => h.jsonValue()).catch(() => null);
  ok('Fit-lína fylgir Size (1,5× → passar ekki)', !!fitAfter && /⌀28 does not fit the ⌀24 bore/.test(fitAfter), fitAfter || '(óbreytt)');
  await page.screenshot({ path: `${OUT}/simi_2b_size_fit.png` });
  await ySize.fill('20'); // aftur í rétta stærð fyrir næstu athuganir
  await ySize.press('Enter');
  const fitBack = await page.waitForFunction(() => {
    const t = document.querySelector('[data-manip-dock] [role="status"]')?.textContent || '';
    return /⌀20 fits the ⌀25 bore/.test(t) ? t : null;
  }, null, { timeout: 5000 }).then((h) => h.jsonValue()).catch(() => null);
  ok('Fit-lína aftur eftir að stærðin er sett til baka', !!fitBack, fitBack || '(óbreytt)');
  await page.getByRole('button', { name: /^size and pipe/i }).click();

  // hlutar fellanlegir
  const dockTop = () => page.evaluate(() => Math.round(document.querySelector('[data-manip-dock]').getBoundingClientRect().top));
  const d0 = await dockTop();
  await page.getByRole('button', { name: /^align to/i }).click();
  await page.getByRole('button', { name: /^nudge/i }).click();
  const d1 = await dockTop();
  const summary = await page.locator('[data-manip-dock]').innerText();
  ok('Hlutar fellanlegir: Align + Nudge felld', d1 > d0 + 120, `dokk y ${d0} → ${d1}`);
  ok('Felldir hlutar halda samantekt', /Pipe ⌀28 × 1\.5 wall — 300 mm · fits/.test(summary) && /10mm/.test(summary), summary.split('\n').filter((l) => /fits|mm$/.test(l)).join(' | '));
  await page.screenshot({ path: `${OUT}/simi_3_felldir_hlutar.png` });
  // strok
  await swipe('[data-manip-dock] [aria-label="Hide move controls"]', 90);
  await page.locator('[data-manip-dock] [aria-label="Show move controls"]').waitFor({ timeout: 5000 }).then(() => ok('Strok niður fellir dokkina', true)).catch(() => ok('Strok niður fellir dokkina', false));
  const d2 = await dockTop();
  await page.screenshot({ path: `${OUT}/simi_4_dokk_felld.png` });
  await swipe('[data-manip-dock] [aria-label="Show move controls"]', -90);
  await page.locator('[data-manip-dock] [aria-label="Hide move controls"]').waitFor({ timeout: 5000 }).then(() => ok('Strok upp opnar dokkina', true, `dokk felld y=${d2}`)).catch(() => ok('Strok upp opnar dokkina', false));
  // fellingar haldast milli Move-skipta
  await page.getByRole('button', { name: 'Done' }).click();
  await page.locator('[data-manip-dock]').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: /^Move$/ }).last().click();
  await page.locator('[data-manip-dock]').waitFor();
  ok('Fellingar haldast milli Move-skipta', (await page.getByRole('button', { name: 'Inside' }).count()) === 0);
  // Back lokar dokkinni
  await page.evaluate(() => history.back());
  await page.locator('[data-manip-dock]').waitFor({ state: 'detached', timeout: 5000 }).then(() => ok('Back lokar dokkinni, síðan helst', new URL(page.url()).pathname === '/3dwork')).catch(() => ok('Back lokar dokkinni', false));
  ok('Ribbon kemur aftur eftir Move', (await page.getByRole('button', { name: 'Pipe ⌀28' }).count()) > 0);
  await ctx.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {});
  await ctx.close();

  // ───────────── TÖLVA ─────────────
  const d = await setup(browser, { viewport: { width: 1400, height: 900 } });
  const dp = d.page;
  ok('Tölva: valmyndir sýnilegar í haus', (await dp.getByRole('button', { name: /^Projects ·/ }).count()) > 0);
  ok('Tölva: enginn ⋮-takki', (await dp.getByTitle('Verkefni, útflutningur og vinnusvæði').count()) === 0);
  const tg = await box(dp, 'button[title="Hide inspector"], button[title="Show inspector"]');
  ok('Tölva: spjaldtakkar efst eins og áður', tg && tg.y < 260, tg ? `y=${Math.round(tg.y)}` : '');
  await dp.getByRole('button', { name: /^Move$/ }).last().click();
  await dp.getByRole('button', { name: 'Inside' }).waitFor();
  ok('Tölva: Move-strimill með Align to', (await dp.locator('[data-manip-dock]').count()) === 0 && (await dp.getByText('keep proportions').count()) > 0);
  await dp.getByRole('button', { name: /^10mm$/ }).click();
  for (let i = 0; i < 3; i++) await dp.getByRole('button', { name: 'Y plus 10 mm' }).click();
  await dp.getByRole('button', { name: 'Inside' }).click();
  const dpos = await waitPos(dp, (p) => p.p20.x === p.p28.x && p.p20.y === p.p28.y && p.p20.z === p.p28.z);
  ok('Tölva: Inside', dpos.p20.y === dpos.p28.y && dpos.p20.x === dpos.p28.x, JSON.stringify(dpos.p20));
  await dp.screenshot({ path: `${OUT}/tolva_1.png` });
  await d.ctx.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {});
  await browser.close();

  const pass = results.filter((r) => r.pass).length;
  const byKind = skrif.reduce((a, s) => { const k = s.replace(/\/prj_[^/]+.*$/, '/prj_…'); a[k] = (a[k] || 0) + 1; return a; }, {});
  console.log(`\n${pass}/${results.length} PASS · pageerror: ${errors.length} · skrif gripin: ${skrif.length}`);
  console.log('skrif (hefðu farið út):', JSON.stringify(byKind));
  if (errors.length) console.log('villur:', JSON.stringify(errors));
  require('fs').writeFileSync(`${OUT}/nidurstada.json`, JSON.stringify({ results, skrif: byKind, errors }, null, 1));
  // Lokakóði fyrir sjálfvirka keyrslu: fallin athugun eða síðuvilla er ekki „staðist".
  if (pass !== results.length || errors.length) process.exitCode = 1;
})().catch((e) => { console.log('HRUN:', String(e).slice(0, 400)); process.exit(1); });
