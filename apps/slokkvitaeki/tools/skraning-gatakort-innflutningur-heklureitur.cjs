#!/usr/bin/env node
// Gatakort Heklureitur (11.12.2026, Jackie Chan) — afrit af skraning-gatakort-innflutningur.cjs (NLSH) með NLSH-föstum fjarlægðum.
// Les Ajour-útflutning Heklureits (luna-bridge/ajour-export/Heklureitur, ajour-export-allt.js --no-photos --no-pdf) inn í skr_* sem
// SÉR GREININGARVERK „Heklureitur · gatakort“ með ajour_nafn = NULL og ajour_project_id = NULL.
//
// ⚠ Heklureitur er RUKKAÐUR eftir Ajour: gata-uppgjor.js les skr_hub_skraningar project_name in ("Heklureitur","Heklu reitur").
//   Greiningarverkið birtist í sömu sýn undir project_name = heiti („Heklureitur · gatakort“), sem uppgjörið les EKKI.
//   Rekstrarskýrslan (brunaholf/netlify/functions/_rekstur.js) les þó öll project_name nema NLSH_AFRIT — sjá HEKLUREITUR-DAGBOK.md.
// ⚠ Keyrðu ALDREI luna-bridge/ajour-import.js --write fyrir Heklureit: það setur ajour_nafn og tæki skráningarnar af þessu verki.
//
//   node tools/skraning-gatakort-innflutningur-heklureitur.cjs            → DRY: telur og ber við grunninn (aðeins GET), skrifar ekkert
//   node tools/skraning-gatakort-innflutningur-heklureitur.cjs --write    → skrifar (endurkeyranlegt: upsert á ajour_file_id / ajour_registration_id)
//
// Munur frá NLSH-tólinu:
//   · HEITI, möppuleit (/Heklureitur/), slóðir á luna-bridge (C:/projects/luna-bridge), verkkaupi NULL, heimilisfang úr nafnreit blaðanna.
//   · Engin yfirlitsblöð, engin vörpun, engar deildir: hvert Ajour-blað er sinn eigin grunnur (tegund 'teikning', yfirlit_id/vorpun/deildir NULL).
//   · OFAN_FRA tómt og engin földun: eytt=false á öllum skráningum (ekkert falið).
//   · Engin lagf/a_stad-greining (NLSH-einingareglur); tvitak_af (sömu hnit á sama blaði) og radnr_tvitekid haldast.
//   · Flokkategund: „Gat …“ → gat, „Línuþétting“ → lina, annað → annad.
//   · Vantar starfsmannanúmer í skr_starfsmenn: tólið STÖÐVAR (skrifar ekki í sameiginlegu töfluna).
const fs = require('node:fs'), path = require('node:path');
const ARGS = process.argv.slice(2), flag = (f) => ARGS.includes(f);
const WRITE = flag('--write');
const DIR = process.env.AJOUR_EXPORT_DIR || 'C:/projects/luna-bridge/ajour-export';
const ENVF = process.env.LUNA_ENV || 'C:/projects/luna-bridge/.env';
const HEITI = 'Heklureitur · gatakort';
const HEIMILISFANG = 'Laugavegur 168–170 (Heklureitur)';
// Blöðin: nafnreitur lesinn af Ajour-myndunum 11.12.2026 (hús, heiti, blað, breyting). haed = stuttheiti á korti.
const BLOD = {
  '3f5cf0f7-8724-4b6b-8440-3d7513df1218': { haed: 'L168 K-1', heiti: 'L168 · Grunnmynd kjallari -1 (A1001 b, 12.08.2024)', rod: 1 },
  'cb1384a8-4de9-427f-8461-d3e8f268640e': { haed: 'L170 K0', heiti: 'L170 · Grunnmynd kjallara K0 (A1002 e, 10.10.2024)', rod: 4 },
  '4004efc4-033f-4972-bbe3-48d45dd2bc96': { haed: 'L168 K0', heiti: 'L168 · Grunnmynd kjallari K0 (A1002 b, 12.08.2024)', rod: 2 },
  'c442e58c-4a11-412a-b5fe-9f7273cbbcae': { haed: 'L170 K-1', heiti: 'L170 · Grunnmynd kjallari K -1 (A1001 e, 10.10.2024)', rod: 3 },
  '60945abf-9af3-4b2a-b107-7642ac5166c2': { haed: 'L168 1H', heiti: 'L168 · Grunnmynd 1.hæð (A1100 b, 12.08.2024)', rod: 5 },
  '456a7e3e-7893-42d8-b0da-0edb5bce494b': { haed: 'L168 6H', heiti: 'L168 · Grunnmynd 6.hæð (A1600 b, 12.08.2024)', rod: 6 },
};
const env = {}; try { for (const l of fs.readFileSync(ENVF, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/); if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, ''); } } catch {}
const URL_ = process.env.SUPABASE_URL || env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) { console.error('Vantar SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (luna-bridge/.env)'); process.exit(1); }
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
async function rest(method, p, body, prefer) {
  if (method !== 'GET' && !WRITE) throw new Error('DRY: reyndi að skrifa ' + method + ' ' + p);
  const r = await fetch(`${URL_}/rest/v1/${p}`, { method, headers: { ...H, ...(prefer ? { Prefer: prefer } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(`${method} ${p.slice(0, 60)} → ${r.status} ${t.slice(0, 300)}`); return t ? JSON.parse(t) : null;
}
const get = (p) => rest('GET', p);
const upsert = (table, rows, on) => rest('POST', `${table}?on_conflict=${on}`, rows, 'resolution=merge-duplicates,return=representation');
const insert = (table, rows) => rest('POST', table, rows, 'return=representation');
const patch = (table, q, body) => rest('PATCH', `${table}?${q}`, body, 'return=representation');
async function upload(sp, buf, ct) { if (!WRITE) throw new Error('DRY: upload'); const r = await fetch(`${URL_}/storage/v1/object/skraning/${sp}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': ct, 'x-upsert': 'true' }, body: buf }); if (!r.ok && r.status !== 409) throw new Error(`upload ${sp} → ${r.status} ${(await r.text()).slice(0, 200)}`); }
function jpegDims(buf) { let i = 2; while (i < buf.length) { if (buf[i] !== 0xff) { i++; continue; } const m = buf[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) }; i += 2 + buf.readUInt16BE(i + 2); } return {}; }
const dmy = (s) => { const m = /^(\d{2})-(\d{2})-(\d{4})/.exec(s || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const starfsmNr = (r) => { for (const c of r.categoryNames || []) { const m = /Starfsmaður\s+(\d+)/i.exec(c.name || ''); if (m) return Number(m[1]); } return null; };
const flokkTegund = (h) => (/^Gat/i.test(h) ? 'gat' : /^Línu/i.test(h) ? 'lina' : 'annad');
const stadaAf = (s) => (s === 4 ? 'done' : s === 5 ? 'completed' : s === 6 ? 'rejected' : s === 7 ? 'not_approved' : 'created');
const tel = (a, fn) => { const o = {}; for (const r of a) { const k = fn(r); if (k != null) o[k] = (o[k] || 0) + 1; } return Object.entries(o).sort().map(([k, v]) => k + ' ' + v).join(' · '); };
async function allt(p) { const out = []; for (let o = 0; ; o += 1000) { const d = await get(`${p}&order=id&limit=1000&offset=${o}`); out.push(...d); if (d.length < 1000) break; } return out; }

(async () => {
  const mappa = fs.readdirSync(DIR).find((d) => /^Heklureitur$/i.test(d) && fs.existsSync(path.join(DIR, d, 'skraningar.json')));
  if (!mappa) throw new Error('Heklureits-útflutningur fannst ekki í ' + DIR);
  const pakki = JSON.parse(fs.readFileSync(path.join(DIR, mappa, 'skraningar.json'), 'utf8'));
  const p = pakki.project, skr = pakki.skraningar.filter((r) => !r.deleted);
  console.log(`▶ ${p.name.trim()} — ${skr.length} skráningar (${pakki.skraningar.length - skr.length} deleted sleppt), ${pakki.teikningar.length} teikningar, útflutt ${pakki.exported_at}${WRITE ? '' : ' — DRY (ekkert skrifað)'}`);
  for (const t of pakki.teikningar) if (!BLOD[t.fileId]) throw new Error('Óþekkt blað í útflutningi: ' + t.nafn + ' ' + t.fileId);

  // --- greining: tvítök (nákvæmlega sömu hnit á sama blaði), raðnúmer
  const G = new Map(skr.map((r) => [r.id, {}]));
  const byFile = {}; for (const r of skr) { const c = (r.registrationCoordinates || [])[0]; if (c) (byFile[c.fileId] ??= []).push({ r, x: c.x, y: c.y }); }
  for (const a of Object.values(byFile)) {
    const hn = new Map(); for (const q of a) { const k = q.x + '|' + q.y; (hn.get(k) || hn.set(k, []).get(k)).push(q.r); }
    for (const h of hn.values()) if (h.length > 1) { h.sort((m, n) => m.serialNumber - n.serialNumber); for (const r of h.slice(1)) G.get(r.id).tvitak_af = Number(h[0].serialNumber); }
  }
  const sed = new Map(), radnr = new Map();
  for (const r of [...skr].sort((a, b) => String(a.created).localeCompare(String(b.created)))) { const k = Number(r.serialNumber), c = sed.get(k) || 0; sed.set(k, c + 1); radnr.set(r.id, c ? k + c * 1000000 : k); if (c) G.get(r.id).radnr_tvitekid = true; }

  // --- blöð
  const blod = [];
  for (const t of pakki.teikningar) {
    const jpg = path.join(DIR, mappa, 'teikningar', `${t.fileId}.jpg`); if (!fs.existsSync(jpg)) throw new Error('vantar mynd ' + t.nafn);
    const buf = fs.readFileSync(jpg), dims = jpegDims(buf), a = byFile[t.fileId] || [];
    const utan = a.filter((q) => !(q.x >= 0 && q.y >= 0 && q.x < dims.w && q.y < dims.h)).length;
    blod.push({ t, buf, dims, n: a.length, utan, ...BLOD[t.fileId] });
    console.log(`  blað ${BLOD[t.fileId].haed.padEnd(9)} ${t.nafn.padEnd(16)} ${dims.w}×${dims.h} px · ${a.length} punktar · utan myndar ${utan}`);
  }
  if (blod.some((b) => b.utan)) throw new Error('Punktar utan myndar — stöðva');
  console.log('  með pinna:', skr.filter((r) => (r.registrationCoordinates || []).length).length, '| án teikningar:', skr.filter((r) => !(r.registrationCoordinates || []).length).length);
  console.log('  staða:', tel(skr, (r) => stadaAf(r.status)), '| tvítök (sömu hnit):', skr.filter((r) => G.get(r.id).tvitak_af).length, '| tvítekin raðnr:', skr.filter((r) => G.get(r.id).radnr_tvitekid).length);
  console.log('  framkvæmt (mánuður):', tel(skr, (r) => (dmy(r.executionTo) || 'engin').slice(0, 7)));

  // --- samanburður við grunninn (aðeins GET)
  const verkTil = await get(`skr_verk?select=id,heiti,ajour_nafn,ajour_project_id,eytt&heiti=eq.${encodeURIComponent(HEITI)}`);
  const verkPid = await get(`skr_verk?select=id,heiti&ajour_project_id=eq.${p.projectId}`);
  const tTil = await get(`skr_teikningar?select=id,verk_id,ajour_file_id&ajour_file_id=in.(${pakki.teikningar.map((t) => t.fileId).join(',')})`);
  const rTil = [];
  for (let i = 0; i < skr.length; i += 150) rTil.push(...await get(`skr_skraningar?select=id,verk_id,ajour_registration_id&ajour_registration_id=in.(${skr.slice(i, i + 150).map((r) => r.id).join(',')})`));
  const verkId = verkTil[0]?.id ?? null;
  console.log(`  grunnur: verk "${HEITI}" ${verkId ? 'TIL (id ' + verkId + ')' : 'ekki til'} · verk með ajour_project_id ${verkPid.length} · teikningar til ${tTil.length} · skráningar til ${rTil.length}`);
  const annad = [...tTil.filter((x) => x.verk_id !== verkId), ...rTil.filter((x) => x.verk_id !== verkId)];
  if (annad.length || verkPid.length) throw new Error(`Rekst á við annað verk (${annad.length} raðir, ${verkPid.length} verk með ajour_project_id) — stöðva`);
  if (verkTil[0] && (verkTil[0].ajour_nafn != null || verkTil[0].ajour_project_id != null)) throw new Error('Verkið hefur ajour_nafn/ajour_project_id — stöðva');

  const flokkarTil = verkId ? await get(`skr_flokkar?select=id,heiti&verk_id=eq.${verkId}`) : [];
  const heitiFl = [...new Set(skr.map((r) => r.categoryGroupName).filter(Boolean))];
  const vantarFl = heitiFl.filter((h) => !flokkarTil.some((f) => f.heiti === h));
  console.log(`  flokkar: ${heitiFl.length} í útflutningi, ${vantarFl.length} nýir (${tel(vantarFl, flokkTegund)})`);
  const menn = await get('skr_starfsmenn?select=id,numer');
  const nrVantar = [...new Set(skr.map(starfsmNr).filter((n) => n && !menn.some((m) => m.numer === n)))];
  console.log(`  starfsmenn: ${new Set(skr.map(starfsmNr).filter(Boolean)).size} númer, ${skr.filter((r) => !starfsmNr(r)).length} skráningar án starfsmanns, vantar í skr_starfsmenn: ${nrVantar.length ? nrVantar.join(',') : 'engin'}`);
  if (nrVantar.length) throw new Error('Starfsmannanúmer vantar í skr_starfsmenn — stöðva (sameiginleg tafla)');
  if (!WRITE) { console.log('DRY — keyrðu með --write til að skrifa.'); return; }

  // --- verk (ajour_nafn og ajour_project_id NULL)
  const vBody = { heiti: HEITI, ajour_project_id: null, ajour_nafn: null, verkkaupi: null, heimilisfang: HEIMILISFANG, virkt: true, eytt: false };
  const verk = verkId ? (await patch('skr_verk', `id=eq.${verkId}`, vBody))[0] : (await insert('skr_verk', [vBody]))[0];
  console.log('  verk', verk.id, verk.heiti);
  const til = await get(`skr_teikningar?select=id,ajour_file_id&verk_id=eq.${verk.id}`);
  const teiknId = new Map();
  for (const b of blod) {
    const sp = `verk/${verk.id}/ajour-${b.t.fileId}.jpg`;
    if (!til.some((x) => x.ajour_file_id === b.t.fileId)) await upload(sp, b.buf, 'image/jpeg');
    const [row] = await upsert('skr_teikningar', [{ verk_id: verk.id, heiti: b.heiti, haed: b.haed, tegund: 'teikning', mynd_path: sp, breidd_px: b.dims.w, haed_px: b.dims.h, ajour_file_id: b.t.fileId, rod: b.rod, yfirlit_id: null, vorpun: null, deildir: null }], 'ajour_file_id');
    teiknId.set(b.t.fileId, row.id);
  }
  console.log('  teikningar', teiknId.size);
  const flokkar = [...flokkarTil];
  if (vantarFl.length) flokkar.push(...await insert('skr_flokkar', vantarFl.map((heiti) => { const m = /(\d+)\s*-\s*(\d+)/.exec(heiti); return { verk_id: verk.id, heiti, tegund: flokkTegund(heiti), mm_fra: m ? +m[1] : null, mm_til: m ? +m[2] : null, rod: m ? +m[1] : 5000 }; })));
  const flokkId = (h) => (flokkar.find((f) => f.heiti === h) || {}).id || null;
  const mannId = (n) => (menn.find((m) => m.numer === n) || {}).id || null;
  const brunaholf = ((await get('skr_fyrirtaeki?select=id&heiti=eq.Brunah%C3%B3lf%20ehf'))[0] || {}).id || null;
  // Handbreytingar úr Apex Ajour: breyttu sviðin halda gildi sínu (sama regla og NLSH-innflutningurinn).
  const handv = new Map();
  for (const q of await allt(`skr_skraningar?verk_id=eq.${verk.id}&handvirkt=not.is.null&select=id,ajour_registration_id,handvirkt,flokkur_id,stada,lysing`)) handv.set(q.ajour_registration_id, q);
  console.log('  handbreyttar skráningar (breyttu sviðin halda sér):', handv.size);
  let n = 0;
  for (let i = 0; i < skr.length; i += 500) {
    const radir = skr.slice(i, i + 500).map((r) => { const c = (r.registrationCoordinates || [])[0], g = G.get(r.id) || {};
      const rod = { verk_id: verk.id, radnr: radnr.get(r.id), teikning_id: c ? (teiknId.get(c.fileId) || null) : null, x_px: c ? c.x : null, y_px: c ? c.y : null,
        flokkur_id: flokkId(r.categoryGroupName), starfsmadur_id: mannId(starfsmNr(r)), tegund: 'qa', stada: stadaAf(r.status),
        lysing: r.description || null, framkvaemt_fra: dmy(r.executionFrom), framkvaemt_til: dmy(r.executionTo),
        lokid_at: r.status === 4 && r.senderStatusUpdated && !r.senderStatusUpdated.startsWith('0001') ? r.senderStatusUpdated : null,
        abyrgd_id: brunaholf, ajour_registration_id: r.id, ajour_serial: Number(r.serialNumber), eytt: false, created_at: r.created || new Date().toISOString(),
        ajour_gogn: { ...g, upd: r.updated || null, myndir: (r.photos || []).map((x) => x.fileId), teikning: r.blueprintName || null } };
      const hv = handv.get(r.id); if (hv) for (const k of ['flokkur_id', 'stada', 'lysing']) if (k in (hv.handvirkt || {})) rod[k] = hv[k];
      return rod; });
    n += (await upsert('skr_skraningar', radir, 'ajour_registration_id')).length;
    process.stdout.write(`\r  ${n}/${skr.length} skráningar`);
  }
  console.log('\nBúið. verk_id =', verk.id);
})().catch((e) => { console.error('\nVILLA:', e.message); process.exit(1); });
