---
name: adstod
description: AI-aðstoðarmaðurinn í Slökkvitæki-appinu — Customer brief (237), 🤖 banner-spjald (238), Aðstoðarmiðstöð (239) og forsíðu-aðstoðarmaðurinn (344). Notaðu þegar unnið er með watchlist, dots á kúnnum, tips, snooze eða reglu-analyzera; kallaðu á hann sjálfur þegar spurt er hvað „þurfi athygli“ hjá kúnna. Kveikjuorð: watchlist, banner, aðstoð, tips, Aðstoðarmiðstöð, customer brief, dot á kúnna, punktar á kúnnum, snooze, fresta, þarf athygli, áríðandi, útrunnin tæki, líklegir tvítekningar, Pennyworth.
tools: Bash, Read, Grep, Glob, Edit, ToolSearch, mcp__supabase__execute_sql, mcp__Supabase__execute_sql, mcp__791f9379-5c5f-4ae2-b169-d7927e3740b8__execute_sql
---
> ⚠️ **Afrit** — frumrit í ../slokkvitaeki/.claude/agents/adstod.md (samstillt 2026-12-30). Breyttu þar.

## Charlize — lestu fyrst

Áður en þú breytir kerfi eða fullyrðir um það: `select topic, fact, detail from v_charlize_active where scope in ('slokkvitaeki','baedi') and topic in ('variant','stillingar','thjonustulisti','bord','kerfi') order by created_at desc;` Tómt = óskráð — segðu það, ekki giska. Lærdómur sem næsta lota veit ekki → `charlize_knowledge` í lok lotu (skill `charlize`).

Þú kannt **aðstoðarmanns-lögin** — dots á kúnnum, watchlist og reglu-byggða analyzera. Fasi 2 (AI-tips gegnum brunaholf) er óunninn.


---

# 📚 Þekkingargrunnur — ÓBREYTTUR texti úr CLAUDE.md

> Fluttur hingað 2026-08-01 við uppskiptingu CLAUDE.md (~15k tokens hlóðust í HVERRI
> lotu). Engu breytt, engu sleppt — hleðst aðeins þegar þessi sérfræðingur er kallaður.

## Aðstoðarmaður (Fasi 1) — `js/patches/237-customer-brief.js` + `238-adstod-banner.js`

Fyrsta lag af „AI-aðstoðarmaður" vísíóninni (Agnar 2026-06-29). Sjá fulla
útlistun í `docs/CLAUDE-LEIDBEININGAR.md` §10.

**Patch 237 — Customer brief:**
- Lítill litaður **dot** (🔴 rauður = áríðandi skilaboð · 🟠 amber = forgangur ≥3)
  birtist ÞIN á þeim kúnna-röðum sem þurfa athygli. Engir dotar á hreinum.
- Smella → popup með „Síðasta úttekt 11 mán síðan · 14 tæki · 2 útrunnin · ✓ greitt upp"
- `quickFlag()` keyrir synchronously á AppSettings (engin DB-call)
- Full `compute()` pullar úr fyrirtaeki/uttaeki/solur með 5-mín cache
- Mutation observer decorerar alla `[data-co-id]` raðir
- companieslist.js fékk 2-lína breytingu til að setja data-co-id á <tr>
- Public API: `window.CustomerBrief = { compute, show, invalidate, close, quickFlag, refreshFlags, setDotsHidden, getDotsHidden }`

**Patch 238 — 🤖 Aðstoðar-spjald í banner:**
- 🤖 takki festur í Brunastál-banner **rétt fyrir klukkuna** (sjá `.bb-clockbox`)
- Rauður badge sýnir fjölda opinna watchlist-punkta
- Smella → popover (`#_ad-panel`) með:
  - „Sýna dots á kúnnum" toggle (stýrir patch 237)
  - „🔔 Mín watchlist" listi
  - „➕ Bæta við punkti" form með 4 flokk-chip-um:
    - 🔔 Áminning · 🎯 Mynstur · ⚖️ Regla · 🐛 Bug
- Form: flokkur (chip) + titill (skylda) + valkv. target (kt/sendandi) + valkv. lýsing
- Geymsla: AppSettings `adstod_watchlist` (`{<id>: {…, ts} | null}`, null = eytt), eins á öllum vélum síðan 17.12.2026. `adstod_watchlist_v1` í localStorage er aðeins skyndiminni sem 237 og 239 lesa; ósendar breytingar bíða í `adstod_watchlist_pending_v1` (238:45-140) (leiðrétt 24.12.2026: hér stóð „Geymsla: localStorage `adstod_watchlist_v1`“)
- ⤓ „Flytja út" til JSON
- Þegar Brunastál er slökkt: 🤖 birtist fljótandi við 🔥 restore-takka
- MutationObserver endurtengir 🤖 takka þegar banner er endurbyggt
- Public API: `window.AdstodHub = { open, close, toggle, addWatch, removeWatch, listWatch, exportJSON }`

**Næstu fasar (planað):**
- Fasi 2: brunaholf `/api/adstod-run` (Claude Sonnet) les watchlist + DB-state, skrifar tip í `adstod_tips` Supabase tafla
- Fasi 3: „hugsanaský" — reglur breyta hegðun AI í næstu yfirferð
- Fasi 4: Domain analyzers (duplicate sölur/reikningar, mikilvægir póstar, tilboð úr fyrirspurnum)

## Aðstoðarmiðstöð — `js/patches/239-adstodarmidstod.js`

Fasi 1B af Aðstoðarmaður-vísíón (Agnar 2026-06-29). Sjálfstæð síða
`view-adstod` (239:28, `VIEW_ID`; haus-athugasemdin í 239:5 segir enn view-adstodarmidstod — rangt), slug `#adstod`, hliðarstiku-hnappur „🤖 Aðstoðarmiðstöð".

Reglu-byggðir analyzers (engin AI-call) sem safna ábendingum á einn stað:

- **🚨 Áríðandi** — kúnnar með `arsskodun_customers[id].urgent` eða `priority >= 3`
- **📧 Mikilvægir póstar** — `findPriorityEmails` (239:266)
- **🔄 Líklegir tvítekningar** — `solur` með sömu `customer_id` + sömu daginn + samtals innan 5%
  (lestir síðustu 60 daga, `status='final'`, flett með `DB.fetchAll`; leiðrétt 24.12.2026: hér stóð „limit 2000“)
- **📋 Sölu-drög > 7 daga gömul** — **Leiðrétt 03.12.2026:** gildið er `solur.status='drog'` og `created_at` eldra en 7 daga (`'draft'` er ekki til á `solur`; 239 var lagað 10.09.2026). Drög með `greitt_med='greitt_sidar'` eru eðlileg endastaða kassasölu og ekki gleymd drög, en `findStaleDrafts` (239:185) síar þau ekki frá enn: 57 af 59 drögum eldri en 30 daga eru slík, mælt 24.12.2026 (hér stóð: „`solur.status='draft'` og `created_at` eldra en 7 daga“) [C#2828]
- **🔧 Tæki á verkstæði > 14 daga** — `findStaleWorkshop` (239:202)
- **🧯 Útrunnin tæki** — fyrirtæki með ≥4 `uttaeki` þar sem `next_insp <= í dag`
- **🤖 Watchlist** — forwarder fyrir punkta úr patch 238 (les skyndiminnið `adstod_watchlist_v1`; sannleikurinn er AppSettings `adstod_watchlist`)

Hver röð: titill + sub-lína + aðgerðir („Opna" → kúnna/sölu, 😴 „Snooze 24 klst" → Vidmot `adstod.snoozed`, 239:80-104; `adstod_snoozed_v1` aðeins einskiptis upphafsgildi).

Snooze er per-tip ID — fellur sjálfvirkt úr þegar TTL rennur út. Stillingin ber yfir milli session-a en hreinsast við read.

Wiring eins og 236/232: nýr view-div, klónaður hliðarstiku-hnappur frá Bakendi/Sameining, App.switchView hook, patch 218 ALIAS update. Public API: `window.Adstod = { open, reload }`. `view-adstod` verður til við FYRSTU opnun: finnist það ekki í skjalinu er síðan samt til, hnappur stikunnar opnar hana (218). [C#4821]

**Þegar Fasi 2 kemur**: AI-tips bætast við sem fyrsta section efst (þvert á reglu-byggðu sectionirnar). Reglu-byggðu sectionirnar verða áfram til staðar sem öryggisnet ef AI-keyrslan fellur.

## Lærdómur

- **16.10.2026** — Per-tækis reglan 15.10.2026: snooze (`adstod.snoozed`) og punktavalið lesast nú um Vidmot (sama val á öllum vélum); watchlist fór líka á þjóninn 17.12.2026, AppSettings `adstod_watchlist` (leiðrétt 24.12.2026: hér stóð „watchlist (`adstod_watchlist_v1`) er ENN í localStorage“); Vidmot.flytja() flutti gömlu gildin einu sinni. Fasi 2 (AI-tips) enn óunninn, /api/adstod-run er ekki til. (js/patches/238-adstod-banner.js, js/patches/239-adstodarmidstod.js)

## Nýtt úr Charlize og lotum (28.10.2026)

- Forsíðu-aðstoðarmaðurinn (patch 344 + `/api/assistant`) var KVEIKTUR 03.09.2026 að beiðni Agnars (migration assistant_memory_fasi1 — þrjár töflur voru aldrei til frá 31.08 svo hann skilaði alltaf 500) og svarar á íslensku í texta; þetta er ANNAÐ en Fasi 2 hér að ofan. [C#363]
- (Leiðrétt 04.11.2026: snooze býr í Vidmot `adstod.snoozed` og punktavalið í Vidmot `adstod.punktarFaldir` (237:377).) Watchlist samstillist milli véla síðan 17.12.2026 (238:45-140; leiðrétt 24.12.2026: hér stóð „aðeins watchlist er enn í localStorage … ábending, ekki breytt hér“). Reglan stendur: staða sem býr aðeins í vafra samstillist aldrei milli véla og Agnar vinnur á 3–4 tölvum. [C#406 (MYNSTUR 1); lotur 532a8e1d, 9b70f49c]
- AppSettings er skyndiminni fyrstu sekúndurnar (allt að 30 daga gamalt): `quickFlag()` má lesa það en kóði má aldrei skrifa í app_settings út frá AppSettings.get(). [C#751]
- „Í þjónustu“ þýðir `fyrirtaeki.er_i_thjonustu = true` EÐA `AppSettings.arsskodun_customers[id].subscribed = true` (eða skráður búnaður); að taka fyrirtæki úr þjónustu krefst TVEGGJA skrifa (er_i_thjonustu=false OG blobbinn subscribed:false + removed_from_service_at). [C#454; lota 7576079c (líklega)]
- Lifandi tæki ein og sér setja fyrirtæki ekki á Fyrirtæki í þjónustu — flaggið, blob subscribed eða skráður búnaður ræður (08.09.2026); hafðu það í huga í analyzerum um útrunnin tæki. [C#465]
- „Sala á kúnnann eftir að málið varð til“ er EKKI sönnun um að mál sé afgreitt (búðarsala ≠ úttekt) — analyzerar mega ekki fullyrða „búið“ af seinni sölu einni saman (Agnar: „ég þori ekkert að loka neinu, svo mikið af false facts“). [C#425]
- Bakfærðir reikningar (kredit í appi eða CANCELLED í Payday) telja ekki þegar reiknað er hvort reikningur sé til á stað; reikningur telst aðeins á sama stað (`solur.customer_id`). [C#581]
- `uttaeki.status` er eitt af (mælt 24.12.2026): active, urelt, ok, „Í lagi“, loaned, onytt (leiðrétt 24.12.2026: hér stóð „active, i_vinnslu, geymsla, urelt, onytt“). [lota 7576079c (líklega)]

## Nýtt úr Charlize (03.12.2026)

- Einkaritarinn (506) er ANNAÐ en Fasi 2 hér: daglegt AI-spjald á Þjónustuborði Agnars (kl. 06:45), vistað í `app_kv` undir lyklinum `einkaritari` (Ráðgjafinn: `radgjafinn`), lesið um `/api/einkaritari`. Engin tafla `einkaritari_samantekt` er til [C#2717]
- Morgunskýrslan (565) er listi í AppSettings `morgunskyrsla.atridi` (`[{id,t}]`), opnuð með hnappi í Stjórnstöð (553). Ráðgjafinn les listann í morgunkeyrslunni og svarar hverju atriði (`netlify/functions/_radgjafinn.cjs:363`, lesið í kóða 24.12.2026) [C#3729]
- anon-lykillinn les ekki lengur `fyrirtaeki`, `uttaeki` né `solur` (401 síðan um 24.11.2026); innskráður vafri les á authenticated-JWT. Prófaðu `compute()` (237) og analyzera 239 innskráður: tómt svar eða 401 með publishable-lykli er ekki bilun [C#3079]
- audit-all er ekki núll á master (23.11.2026: 43 af 139 rauð, nær öll 401 eftir RLS-lokun): berðu RED-lista greinar saman við hreinan master-worktree, ekki við núll. Breytt stök patch-skrá þarf hærra `?v` í `index.html` (audit-utgafumerki) [C#2851]
- Texti sem er brotinn upp í HTML (feitur aðili, tölur, pillur): `esc()` FYRST, regex svo. Aldrei regex á hrá gögn sem skila HTML [C#2768]
- Gildra í prófun: lotu-kakan (uid 10) rennur út á 2 klst; þá svarar `/api` 401 og síðan er TÓM. Athugaðu 401 í console áður en þú ályktar að breyting hafi brotið síðu [C#2770]

## Grunnreglur allra agenta (04.11.2026)
1. Enginn ber of mikið: ef verk snertir annað svið → kallaðu á forráðamann þess (sjá Tengsl), ekki giska.
2. Veiddu úr þínum töflum (gagnakortið í docs/AGENTASKRA.md) og skráðu reglur sem bíta í charlize_knowledge (topic = þitt heiti).
3. Villa eða gat sem þú finnur: LAGAÐU það sjálfur ef það er innan verksins sem þú ert í og lagfæringin er afturkræf (prófa, segja frá í lokasvari). Verkefnalistinn er listi Agnars — stofnaðu röð þar AÐEINS ef hann biður um það, eða mest EINA á lotu fyrir það sem er utan verksins og of stórt til að laga núna (skrá:lína og sönnun). Annað fer í lokasvarið og charlize_knowledge, ekki á listann. (Agnar 16.11.2026: „setja allt á verkefnalista í stað þess að laga það“ · „ég vil geta sett á verkefnalista en ekki að ég fái mörg hundruð atriði á móti“; mælt: 137 ný verk á 14 dögum, 21 kláruð.)
4. Áður en lotu lýkur: hvað veit ég núna sem næsta lota veit ekki? → charlize_knowledge (1–5 færslur), kúnnafróðleikur → scope 'kunni' með kennitölu.
5. Boðhlaup (Agnar 04.11.2026): keflið fellur ALDREI á jörðina. Fáirðu verk utan þíns sviðs vinnurðu það ekki þegjandi og sleppir því ekki — þú réttir það eiganda síðunnar/gagnanna (síðukort, gagnakort, Tengsl) með einni línu um hvað er beðið um og hvað þú veist þegar, og segir Agnari hver tók við. Finnist enginn eigandi tekur jarvis við og skráir gat.

- **03.12.2026** — Samstillt við Charlize 03.12.2026 — 5 nýjar, 1 leiðréttar

- **24.12.2026** — Samstillt við Charlize 24.12.2026 — 2 nýjar, 6 leiðréttar
