#!/usr/bin/env node
// Gatakort Heklureitur (11.12.2026, Jackie Chan) — afrit af skraning-gatakort-log.cjs (NLSH) fyrir greiningarverkið „Heklureitur · gatakort".
// Setur flokkunarlög aðallotunnar inn sem LÖG (skr_log) á Ajour-blöðin sjálf (tegund 'teikning'; engin yfirlitsblöð í Heklureit).
// Lagmyndirnar eru RGBA PNG í sama hnitakerfi og Ajour quality-myndin (3763×2658 px), svo vörpunin er {a:1,e:0,f:0}.
// Rautt = lettur (léttur skilveggur/framveggur geymslu), bleikt = lettur_hurd (við dyraop í léttum vegg), appelsínugult = vafi.
// Heimild: flokkun aðallotunnar 11.12.2026 (vinnuskjöl utan repós; lagmyndirnar og flokkunin fara EKKI í repó).
//
//   node tools/skraning-gatakort-log-heklureitur.cjs <mappa með lag_*.png>            → DRY
//   node tools/skraning-gatakort-log-heklureitur.cjs <mappa með lag_*.png> --write    → hleður upp og skráir (sleppir því sem er til)
//   … <mappa> --manifest   → les <mappa>/manifest.json: [{ skra, fileId, heiti, rod, synilegt, tag }] (eitt lag per flokk, 11.12.2026 síðar).
//      tag fer fremst í uppruna (t.d. „flokkun:thungur“); lag með sama tag á sama blaði er ekki skráð aftur.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const ARGS = process.argv.slice(2), WRITE = ARGS.includes('--write'), DIR = ARGS.find((a) => !a.startsWith('--'));
const ENVF = process.env.LUNA_ENV || 'C:/projects/luna-bridge/.env';
const env = {}; try { for (const l of fs.readFileSync(ENVF, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/); if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, ''); } } catch {}
const URL_ = process.env.SUPABASE_URL || env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
if (!DIR || !URL_ || !KEY) { console.error('Notkun: skraning-gatakort-log-heklureitur.cjs <mappa> [--write]'); process.exit(1); }
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
async function rest(method, p, body) { if (method !== 'GET' && !WRITE) throw new Error('DRY: ' + method); const r = await fetch(`${URL_}/rest/v1/${p}`, { method, headers: { ...H, Prefer: 'return=representation' }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); if (!r.ok) throw new Error(`${method} ${p.slice(0, 60)} → ${r.status} ${t.slice(0, 300)}`); return t ? JSON.parse(t) : null; }
async function upload(sp, buf) { const r = await fetch(`${URL_}/storage/v1/object/skraning/${sp}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'image/png' }, body: buf }); if (!r.ok) throw new Error(`upload ${sp} → ${r.status} ${(await r.text()).slice(0, 200)}`); }
const pngDims = (b) => ({ w: b.readUInt32BE(16), h: b.readUInt32BE(20) });

const VERK = 'Heklureitur · gatakort';
const HEITI = 'Ekki brunaveggur — geymslur (flokkun 11.12.2026)';
const UPPRUNI = 'flokkun:ekki-brunaveggur · aðallota 11.12.2026 · punktar-flokkun.csv · rautt lettur, bleikt lettur_hurd, appelsínugult vafi';
const MANIFEST = ARGS.includes('--manifest');
const LOG0 = [
  { skra: 'lag_Laugavegur170_K-1_c442e58c-4a11-412a-b5fe-9f7273cbbcae.png', fileId: 'c442e58c-4a11-412a-b5fe-9f7273cbbcae', hringir: 523 },
  { skra: 'lag_Laugavegur168_kjallari-1_3f5cf0f7-8724-4b6b-8440-3d7513df1218.png', fileId: '3f5cf0f7-8724-4b6b-8440-3d7513df1218', hringir: 188 },
];
const LOG = MANIFEST ? JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8')) : LOG0.map((l) => ({ ...l, heiti: HEITI, rod: 1, synilegt: true, tag: 'flokkun:ekki-brunaveggur', uppr: UPPRUNI }));
(async () => {
  const [verk] = await rest('GET', `skr_verk?heiti=eq.${encodeURIComponent(VERK)}&select=id,ajour_nafn`);
  if (!verk) throw new Error('greiningarverkið finnst ekki');
  if (verk.ajour_nafn != null) throw new Error('verkið hefur ajour_nafn — stöðva');
  const blod = await rest('GET', `skr_teikningar?verk_id=eq.${verk.id}&eytt=eq.false&select=id,heiti,ajour_file_id,breidd_px,haed_px`);
  const til = await rest('GET', `skr_log?verk_id=eq.${verk.id}&eytt=eq.false&select=id,teikning_id,uppruni`);
  for (const l of LOG) {
    const t = blod.find((b) => b.ajour_file_id === l.fileId); if (!t) throw new Error('blað finnst ekki ' + l.fileId);
    const f = path.join(DIR, l.skra); if (!fs.existsSync(f)) throw new Error('VANTAR ' + l.skra);
    const buf = fs.readFileSync(f), d = pngDims(buf);
    if (d.w !== t.breidd_px || d.h !== t.haed_px) throw new Error(`stærð ${d.w}×${d.h} ≠ blað ${t.breidd_px}×${t.haed_px}`);
    if (til.some((x) => x.teikning_id === t.id && ((x.uppruni || '') === l.tag || (x.uppruni || '').startsWith(l.tag + ' ')))) { console.log('til   ', t.heiti, l.heiti); continue; }
    const sp = `verk/${verk.id}/lag-${l.tag.replace(/^flokkun:/, '').replace(/[^a-z_-]/gi, '')}-${l.fileId.slice(0, 8)}-${crypto.randomBytes(6).toString('hex')}.png`;
    console.log(WRITE ? 'skrifa' : 'DRY   ', `teikning ${t.id} ${t.heiti} ← ${l.skra} ${d.w}×${d.h} ${(buf.length / 1024).toFixed(0)} kB „${l.heiti}“ ${l.synilegt ? 'kveikt' : 'slökkt'} → ${sp.replace(/-[0-9a-f]{12}\.png$/, '-….png')}`);
    if (!WRITE) continue;
    await upload(sp, buf);
    await rest('POST', 'skr_log', [{ verk_id: verk.id, teikning_id: t.id, heiti: l.heiti, fag: 'annad', mynd_path: sp, breidd_px: d.w, haed_px: d.h, vorpun: { a: 1, e: 0, f: 0 }, gegnsaei: 0.9, synilegt: l.synilegt, rod: l.rod, uppruni: l.uppr || `${l.tag} · flokkun aðallotu 11.12.2026 · aðeins Done-göt` }]);
  }
  console.log(WRITE ? 'BÚIÐ' : 'DRY — ekkert skrifað');
})().catch((e) => { console.error('VILLA', e.message); process.exit(1); });
