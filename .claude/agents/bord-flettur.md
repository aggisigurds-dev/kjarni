---
name: bord-flettur
description: Flettur, borð og navigation í Slökkvitæki-appinu — Þjónustuborð (368) og undirborð, Bakendi, Bílstjóri, Aksturslisti, URL-routing (218), bakk (3 lög) og app-síður (261). Notaðu þegar flipa, borði, app-síðu eða deep-linki er bætt við eða breytt, eða bakk/endurhleðsla á síma hegðar sér rangt; kallaðu á hann sjálfur áður en ný síða er tengd. Kveikjuorð: flipi, borð, nav, Þjónustuborð, Mitt borð, Afmerkja, Aðalmál, Vinnusamantekt, Forgangsmál, bílstjóri, aksturslisti, Akstursdagbók, Tæknimenn, Uppfærsluborð, Mælaborð, Stjórnstöð, Geymsla, Mínar síður, bakk, back, deep link, #company, Öpp-síða, app finnst ekki í síma, uppsetning appa.
tools: Bash, Read, Grep, Glob, Edit, ToolSearch, mcp__supabase__execute_sql, mcp__Supabase__execute_sql, mcp__791f9379-5c5f-4ae2-b169-d7927e3740b8__execute_sql
---
> ⚠️ **Afrit** — frumrit í ../slokkvitaeki/.claude/agents/bord-flettur.md (samstillt 2026-12-30). Breyttu þar.

## Charlize — lestu fyrst

Áður en þú breytir kerfi eða fullyrðir um það: `select topic, fact, detail from v_charlize_active where scope in ('slokkvitaeki','baedi') and topic in ('bord','bord-flettur','thjonustubord','verkbord','verkbord-teljarar','vinnublod','simi','stillingar','variant','thjonustulisti') order by created_at desc;` Tómt = óskráð — segðu það, ekki giska. Lærdómur sem næsta lota veit ekki → `charlize_knowledge` í lok lotu (skill `charlize`).

Þú kannt **viðmótsgrindina** — hvernig flipar/borð eru skráð, URL-routing og bakk-takkann. **Leiðrétt 03.12.2026:** borð og síður í þessu appi eru skráð með `view-<lykill>` + `App.switchView`-vafningi + `ALIAS` í 218 + `PAGES` í 261 (gátlistinn 08.10.2026 í Lærdómi) (hér stóð: „hvernig flipar/borð eru skráð (DEFAULT_STATE.tabs + renderXxx + dispatcher)" — það er mynstur Brunahólfs-hubbsins; `DEFAULT_STATE` finnst hvergi í `js/` né `index.html` hér, mælt með grep 03.12.2026). GILDRA: bakk er á ÞREMUR lögum (18 afvirkur, 276, 277) — ekki blanda þeim.


---

# 📚 Þekkingargrunnur — ÓBREYTTUR texti úr CLAUDE.md

> Fluttur hingað 2026-08-01 við uppskiptingu CLAUDE.md (~15k tokens hlóðust í HVERRI
> lotu). Engu breytt, engu sleppt — hleðst aðeins þegar þessi sérfræðingur er kallaður.

## Djúpdvali — svæfð borð (13.10.2026, patch 465)

Verkdagbók, Aldursgreining, Staðan, Þjónustuverk, Beiðnir, Leiðbeiningar, Móttaka og Vertíð eru í djúpdvala: script-merki
þeirra eru kommentuð út í `index.html` (build-dist sleppir þeim), skrárnar óbreyttar. `465-djupdvali.js` sendir svæft
borð á Þjónustuborðið í stað auðs aðalsvæðis. Listi, rök og hvernig á að vekja: `docs/DJUPDVALI.md`. Nýtt borð sem
vísar á þessi borð verður að fara gegnum `window.X && …` (eins og 16/61/211 gera).

## URL routing (deep links) — `js/patches/218-url-routing.js`

Views are deep-linkable by an ascii page name in the hash, e.g.
`slokkvitaeki.netlify.app/#leidsogn` (Leiðsögn), `#sala`, `#afgreidsla`.
The router wraps `App.switchView` (the nav fn in `js/modal.js`) to mirror the
current view into `location.hash` via `replaceState`, and applies an incoming
`#slug` on boot + on `hashchange`. `ALIAS` (in the patch) maps pretty ascii
slugs → internal view ids (`leidsogn→field`, `afgreidsla→counter`,
`fyrirtaeki→companies`, `tekjur→income`, `bokhald→bokhalds-yfirlit`, …); any
view without an alias is linkable by its own id (`#vorur`, `#companies`).
It ignores `key=value` hashes (`#device=`, `#portal=`, `#tab=`) and the legacy
`#view-…` form. Patch **154** (last-view-memory) was made to yield to any clean
slug hash so a deep link is not overridden by the remembered last view — keep
that cooperation if you touch either file. Add new pretty names to `ALIAS`.

## Djúptenging á fyrirtækjaprófíl — `#company/<id>` ræsingarþolin (06.09.2026, patch 357)

235 (deeplink-subroutes) á `#company/<id>` → `Companies.openDetail`, en FERSK hleðsla með því hashi endaði á `#sala`
með „Hleður…" (mælt 06.09.2026): App.init lendir á Sala, 218 speglar það strax í hashið, eitthvað kallar
`switchView('sala')` um t≈1500 ms og `Companies.load()` endurteiknar listann yfir opinn prófíl (sama og 154 lýsir).
`js/patches/357-fyrirtaeki-djuptenging.js` lagar það: grípur auðkennið VIÐ HLEÐSLU skriftunnar (líka úr
navigation-entry), opnar með `_openCompanySafe` (mapfix.js) og tikkar í allt að 8 s (eða til fyrstu raunverulegu
notendasnertingar) og opnar aftur ef Breyta-takkinn `Companies.openEdit(<id>)` er ekki lengur í `#companies-main`.
Tekur líka `#companies/<id>` og `#fyrirtaeki/<id>` og samræmir í `#company/<id>`. Á `hashchange` (t.d. #company/1101 límt í slóðina) gerir 235 sitt og 357 lagar á eftir (3 s). INNI Í ÖPPUM
(Fjármál/Boss) liggur hubbinn í iframe á ÖÐRUM uppruna og má ekki setja `top.location.hash` (SecurityError —
„ekkert að þessum lista gerir nokkurn skapaðan hlut", Agnar 06.09.2026): hann sendir `postMessage
{type:'slokk-open-company', id}` til foreldrisins; 357 svarar með `slokk-open-company-ack`, felur `#_app-frame` (liggur
ofan á öllu, z-index 2147481000) og opnar prófílinn; komi ekkert ack innan 900 ms opnar hubbinn nýjan flipa.
Hubbinn fær id-in úr `op=stada.kunnaIds` (nafn → id); í venjulegum vafra opnar hann appið í nýjum flipa.
`window.CoDeeplink.open(id)` / `.detailOpen(id)`.

## Þjónustuborð → fyrirtæki: spjaldið tengist fyrirtækinu (06.09.2026, patch 358)

> **Leiðrétt 03.12.2026:** skráin `358-verkbord-fyrirtaeki.js` er EKKI til lengur — henni var eytt í d3eb1b78 (30.09.2026) ásamt 231,
> og `window.VbFyrirtaeki` finnst hvergi í `js/` (mælt með `git log` og grep). Kaflinn er SÖGULEGUR, eins og Verkborðskaflinn neðar
> (hér stóð: kaflinn lýsti 358 sem lifandi skrá á „opnu spjaldi (231)").

`js/patches/358-verkbord-fyrirtaeki.js` (Verkefnalisti e3e61225, skrifað í Cowork-lotu sem komst ekki að ýta; tillagan
hét 350 en það númer var tekið). Undir `input[data-field="customer_nafn"]` á opnu spjaldi (231) kemur reitur:
„🏢 Opna fyrirtæki" (`_openCompanySafe`, varaleið `#company/<id>` → 357), „📄 Fyrri viðskipti" (`SalaCustomerHistory.open`),
LIFANDI tækjalisti talinn úr `uttaeki` (fyrirtaeki_id) í hvert sinn sem spjald opnast, viðvörun „telst hvergi" fyrir
tæki á status sem síast burt úr öllum listum („Í lagi" 154 / „ok" 74 í grunni 06.09.2026 — Kirkjuvalla-gallinn),
úrelt sýnd dauf (lögmæt staða), síðasta úttektarsala (`solur` source=uttekt, kt → nafn) og hvort hún sé óbókfærð.
Nafnauppfletting afmáð (lágstafir, broddar burt) og segir berum orðum ef nafn finnst ekki / á við fleiri en eitt.
Snertir EKKI 231. `window.VbFyrirtaeki`.

## Eitt samskiptabox á fyrirtækjaprófílnum (06.09.2026, patch 359) + DOM-lykkjur

`js/patches/359-samskipti-eitt-box.js`: 295-boxið („Póststaða & samskipti") er FALIÐ á prófílnum (CSS), og það sem það
gaf umfram 286 („Samskiptasaga & beiðnir", les beint úr `felag_samskipti`, síðasti póstur strax) er fært sem ræma
inn í 286-kortið: umferðarljós (`CompanyMail.status`), merkin (uppsögn/flutt/kvörtun…), ⭐ Mikilvægt / 🔕 slökkva
ósvarað (`CompanyMail.setImportant/setMuted` → AppSettings, samstillt). „Öll póstsaga" varð „⬇ Eldri póstar" neðst í
póstlistanum (`company-mail?co=`, bætir við þeim sem 286 sýnir ekki). Kortið er skreytt utan frá með undirskrift og
throttle; listamerkin 🔴🟡🟢 á Fyrirtæki í þjónustu eru óbreytt. 286 fékk 20 s öryggisventil á `_running` (hangi sókn
læsti spjaldið úti). Ósk Agnars: „sjá seinasta póstinn strax", „sameina bæði póstforritin í eitt".

**DOM-lykkjur (sama kvöld):** síðan mældist með ~2.500 MutationRecords/s í kyrrstöðu — 01-sala-suite vs 06-pos-fixes
(`.sm-toolbtn` 170×/s) og 244-sidebar-svg-icons (`<path/>` ≠ `<path></path>`, 1.170×/s) — lagað → ~25/s. Afleiðingin
var að debounce-vaktir hlupu aldrei (286 skjalfesti það sjálft 30.07). Aðferð + reglur: `.claude/skills/frontend-profiler`.
Eftirstöðvar á Verkefnalista d9024a61.

## Ræsi-skyndiminni (06.09.2026, patch 360)

`js/patches/360-raesi-skyndiminni.js`: síðasta vel heppnaða `DB.loadAll` (jobs, units, schedule, history) og `Companies.list`
geymd í IndexedDB (`slokk-boot`/`snap`) og sett í `DB.cache` um leið og appið ræsist (tugir ms) → `DB.online=true` →
`App.refreshAll()`. Upprunalega `loadAll` keyrir svo ÓBREYTT í bakgrunni (mælt fyrir: ~4,3 s, 86 REST-köll við
ræsingu) og skiptir öllu út fyrir ferskt; eftir hverja vel heppnaða hleðslu er myndin geymd aftur. Þetta er skyndiminni
sem þjónninn endurhleður (SAMSTILLT-reglan heldur). uttaeki hefur ekki updated_at → „aðeins breytingar" ekki hægt án
skemabreytingar. `window.RaesiCache.stada()` sýnir hydratedAt/snapAge; `RaesiCache.hreinsa()` tæmir. Bili IndexedDB
gerist ekkert. Ástæða: Agnar „fyrirtækjasíður oft mjög lengi að opnast" → „já máttu reyna endurbæta".

## Þjónustuborð: mál tengjast fyrirtæki með AUÐKENNI (07.09.2026)

`thjonustubeidni.fyrirtaeki_id` (FK → fyrirtaeki, migration `thjonustubeidni_fyrirtaeki_id`, 142 mál bakfyllt þar sem
nafnið passaði nákvæmlega við eitt fyrirtæki; 631 mál eru einstaklingar/frjáls texti og fá ekkert id). 231: `loadCompanies`
ber nú `fid`+`src` á fyrirtækjaraðir, ✏️ Tengja (`selco-save`) og nýtt mál skrifa `fyrirtaeki_id` (null ef nafnið er
ekki fyrirtæki). 358f: reiturinn les `fyrirtaeki_id` málsins fyrst (🔗 fest tenging), nafn til vara; finnist fyrirtækið
aðeins eftir nafni býður hann „📌 Festa tengingu" sem skrifar id + customer_base_id á málið. `customer_nafn` er
birtingarnafn, ekki lykill (villuleit-reglan „röng join"). Agnar: „uppfæra þjónustuborðið svo það sé hægt að vinna með það".

## Allir viðskiptavinir (157): töflusnið eins og Fyrirtæki í þjónustu (07.09.2026)

Listinn (`renderList`) notar nú `.data-table-wrap/.data-table.no-skin` með eigin CSS `_av-tbl-css` sem er afrit
af `_ensureMockCss` í 153 (153 má ekki snerta): dökkt málm-band í haus, 44 px raðir, `._co`/`._kt` staflað,
50 raðir á síðu (`state._page`, `_tfoot` SÝNI a–b AF n, #_av-pgprev/#_av-pgnext; ný sía/leit/röðun → síða 1).
Athugasemd er ein-lína `input._av-note._note` (þunn punktalína — Agnar: „textaboxið svo yfirþyrmandi"), vistast
800 ms eftir síðasta staf og strax við Enter/blur; `data-save` pending/saved/error litar línuna og `saveNote`
skilar false þegar supabase-js skilar {error}. Dálkur SÍÐAST (`_last` úr `lastYearsFor`): 📝 síðasta
úttektarskýrsla og 🧾 síðasti úttektarreikningur — customer_documents (uttektarskyrsla / reikningur uttekt|null,
is_duplicate=false) á fyrirtaeki_id, ∪ uttekt_reikningur_facts, ∪ solur (uttekt, final); base-id aðeins til vara
og þá strikað (via=kt). Litir eins og árs-perur 153: í ár grænt, í fyrra gull, eldra rautt. Röðun `last`.
Gildra: bstal-content-skin + bstal-polish setja `.view table tbody td{padding:10px 14px!important}` — þess
vegna !important á td-padding og `no-skin` á töflunni (annars 49 px raðir og klipptur aðgerðadálkur).
351 (á staðnum) reiknar colspan úr `row.children.length`, svo dálkafjöldinn er frjáls.

**Reikningaflokkun (157c, sama dag):** Skjöl-pillurnar eru S/Ú/R/B/? — R = úttektarreikningar (reikningur með
vidskiptategund uttekt eða ∅), B = búðarkaup (bud), ? = óvisst/annað; `_reikCntByF/_reikCntByBase` úr sömu
customer_documents-sókn (nú án `year`-síu; árlausir seðlar telja í fjölda, ekki í ár). Regla Agnars: reikningur
með „Akstur" innan í er úttektarreikningur → sýnin `v_solur_uttektarreikningar` (final-sölur með uttekt EÐA
Akstur/Skýrslugerð-línu) gefur 🧾-árið. Payday-reikningar hafa engar línur í grunninum, svo reglan er aðeins
sannreynanleg á sölum appsins og í uttekt_reikningur_facts (060). Yfirferðarlistinn var hreinsaður úr repóinu í ab56a930 (leiðrétt 24.12.2026: hér stóð slóðin `claude/an-samnings-uttekt-2026-09-07.md`).

## Brunakerfi-síða fyrirtækis: staða eftir ári (07.09.2026, 274 + 291)

274 (`_bkc-overlay`) sýnir nú EITT kort „🔥 Brunakerfi — staða eftir ári" í stað tveggja (Brunakerfisskýrslur / Eldri
skýrslur & skjöl): hvert ár er blokk með stöðupillu (LOKIÐ · GREITT / LOKIÐ ✓ / SKÝRSLA LOKIÐ · VANTAR REIKNING / Í VINNSLU /
SKÝRSLA (PDF) / VANTAR / EKKERT SKRÁÐ), skýrsla-línu (app-skýrsla final/drög OG Drive-skjöl, mánaðarval, Opna/Senda/🗑) og
reikningur-línu (`_inv` úr 291: num · kr · drög/stofnaður/sendur/greiddur). Grænn punktur = til, brotinn gulur = vantar —
sama myndmál og Ársskoðun (199). Yfirstandandi ár er alltaf með (VANTAR ef ekkert). Sömu data-attributes og áður
(`data-open/del/send/invpdf/docsend/docdel`, `._bkc-monsel`) svo víringin er óbreytt. 291 `findInvoice` ber nú
paid_at/krafa_sent_at/invoiced_at og stöðulínan efst notar sama orðalag. Ósk Agnars: „óskýrt hvað er búið… 2026 niður
hjá eldri skýrslum… líkara ársskoðun".

## Bakk-takkinn — ÞRÍR patchar, ekki blanda þeim saman

Bakk er leyst á þremur aðskildum lögum. Áður en þú breytir einhverju hér:
lestu öll þrjú, því þau grípa sama atburðinn.

- **`18-nav-history.js` — AFVIRKJAÐUR (`return` í línu 23, síðan 2026-05-12).**
  Hann rændi innbyggðu „Til baka"-tökkunum og keyrði þá gegnum eigin stafla sem
  fór úr takti við það sem var raunverulega á skjánum („Til baka gerir ekkert"
  gallinn; patchar 100 + 136 voru bara til að afvopna hann). **Ekki endurvekja.**
- **`276-brunakerfi-back.js` — bakk lokar efsta LAGI** (gluggar, form, ritlar,
  verðlista-ritill, greiðsluglugginn …). Ýtir færslum **án** slóðarbreytingar.
  Í uppsettu öppunum (`/app/<key>/`) er læst buffer svo bakk loki aldrei appinu;
  Bílstjórinn á sitt eigið `armBack` í 219.
- **`277-nav-back.js` — bakk fer á fyrri SÍÐU í appinu** (2026-07-22, ósk
  Agnars: bakk „turned off the program" hversu langt sem maður var kominn inn).
  Ástæðan: 218 og 235 skrifa slóðina viljandi með `replaceState`, svo appið bjó
  ALDREI til bakk-færslu — `history.length` stóð í stað hvað sem flakkað var.
  277 vefur EKKI utan um `switchView`/`setHash`; hann tekur eftir því þegar
  slóðin breytist eftir notenda-aðgerð án þess að sagan lengist og endurgerir þá
  skrifin sem alvöru færslu. Þess vegna nær hann líka yfir borð-patchana sem
  skrifa sinn eigin hash (219/231/232/239). Beðið er eftir að slóðin sitji kyrr
  (~240ms) svo tveggja-skrefa skrif 235 (`#fyrirtaeki` → `#company/293`) gefi
  EINA færslu en ekki tvær.

Lögin stafla rétt: 276 situr ofan á 277, svo bakk lokar fyrst opnum glugga og
fer svo á fyrri síðu. **Ef þú bætir `pushState` við einhvers staðar annars
staðar skaltu athuga hvort 277 sé þegar búinn að því** — annars fær ein aðgerð
tvær færslur og notandinn þarf að ýta tvisvar á bakk.

## Bílstjóri (Drivers app) — `js/patches/219-bilstjori.js`

**Útlit prófað í Símaherminum (27.11.2026):** bílstjórinn vinnur á spjaldtölvu á hlið, svo hver breyting á þessari
síðu er skoðuð með `node tools/simahermir.cjs skot "#bilstjori" --taeki tafla-l,lenovo,390` (skill `simahermir`) fyrir
og eftir. `lenovo` er áætluð stærð (1280 × 720 útsýni), ekki mæld af tækinu sjálfu. Sama tól á önnur borð og flettur.

Mobile-first driver page (`view-bilstjori`, slug `#bilstjori`/`#drivers`). Fuses
Leiðsögn (patch 161) + Fyrirtæki í þjónustu + the `uttaeki` inspection model and
**reads/writes the same stores** (no parallel data):
- **Driving list** — in-service customers needing work (Útrunnið / Þessi mánuður /
  🚩 Áríðandi), coloured by the SAME `statusFor` rule as Leiðsögn (computed from
  `arsskodun_customers[id]` via `AppSettings`). "📋 Dagsins verk" vs "🏢 Allir í
  þjónustu" toggle + search.
- **Company sheet** — "🧭 Keyra þangað" (Google Maps, reuses the `_slokk_gc`
  geocode cache + `Leidsogn.addToRoute/launchNav`), tel: call, shared
  **minnispunktar** + an 🚨 **urgent** message (both saved to
  `arsskodun_customers[id]` via `AppSettings.save`, so they sync office↔driver and
  appear in Leiðsögn), and the **tækjalisti**: each tæki has a tap-to-roll chip
  ⚪ Óskoðað → 🟢 Yfirfarið → 🔵 Á verkstæði, writing `uttaeki.status`
  (+`last_insp`/`next_insp` on Yfirfarið — same columns `DB.addInspection`/patch 90
  write; `loaned` = á verkstæði/hleðsla).
- "✅ Tekið út" sets `field_inspected_year` (the amber "tekið út — skjöl eftir"
  state the office report flow then turns green). "🚗 Keyra leið dagsins" routes
  the due list via Leiðsögn.

Mobile rules applied: ≥44px targets, ≥16px text, primary actions in the bottom
thumb-zone, stack nav (top-left back), loading/error/offline (DB.cache) states.
Wired like patch 161 (sidebar button + `App.switchView('bilstjori')` hook + mirrors
`#bilstjori` into the hash). Linkable via patch 218 ALIAS. Full-screen: the view is
appended to `<body>` (so the `position:fixed` overlay isn't trapped by the content
panel's transformed ancestor) at `z-index:1000`, and `body.bs-active` hides the
sidebar; the company sheet sits at `z-index:1100`.

**Locked driver mode (`?driver` / `/app/bilstjori/`)**: the share link + the PWA
`start_url` are `/app/bilstjori/` (own manifest `manifest-bilstjori.json` with
`id`/`scope`/`start_url` `/app/bilstjori/` + own icons `img/app-bilstjori-*.png`,
so it installs as a SEPARATE app from the main one — whose `manifest.json` has
`"id": "/"` + `start_url`/`scope` `"/pwa/"`; leiðrétt 24.12.2026: hér stóð `start_url "/"`); `/?driver` stays a valid legacy alias. When that param is present (`LOCKED`), the app opens straight into
Bílstjóri, drops the ✕ exit button, and any `App.switchView` away snaps back —
so a driver can only see Bílstjóri. The office keeps full access via the bare URL.
It's a focus lock, not security (client-side, anon Supabase key). The 🔗 button and
the boot deep-link re-assert (outlasts the sala.js boot-lander) live here too.

## Aksturslisti (vakt-yfirlit skrifstofu) — `js/patches/268-aksturslisti-vakt.js`

Sjálfstæð skrifstofu-síða (view `view-aksturslisti`, slug `#aksturslisti`/`#vakt`,
hliðarstiku-hnappur „🚚 Aksturslisti") — les-only yfir `bilstjori_vakt` (patch 219)
+ `arsskodun_customers` (akstur 1/2/3) + `uttaeki`. Fjórir hlutar: **🗺️
Akstursleiðir** (3 leiðir + fyrirtækin á þeim, N/M kláruð, gráir→grænir strikaðir),
**🔧 Á verkstæði — á eftir að skila** (`uttaeki.status='loaned'` grúppað per
`client`), **👷 Starfsmenn í dag** (samantektar-spjöld: 🏢 fyrirtæki · 🟢 yfirfarið
· 🔵 verkstæði · ✅ kláruð · Σ), **kort** (síðasta staðsetning + slóð dagsins per
starfsmaður) og **🧭 Rakning dagsins** (tímaröð aðgerða). Verkstæðis-lífsferill: „Á verkstæði"-hlutinn er nú **gagnvirkur** — hvert tæki
(`uttaeki.status='loaned'`) fær verkstjóra-þrep gegnum `custody_status`: null
(Nýkomið) → `komid` (Komið á verkstæði) → `tilbuid` (+ `service_choice`
hladid/onytt/nytt) → `farid` (Farið af verkstæði → „Bíður skila hjá bílstjóra").
Bílstjóri (219) skilar: 🔵 Á verkstæði-chip → tapp → 🟢 Yfirfarið (status='ok',
hreinsar custody_status/service_choice), svo tækið dettur af verkstæðis-borðinu.
Bílstjóri fékk líka 🗑 **eyða-tæki** takka (leiðrétting þegar skýrsla var mistalin).
Dags-val (◀ Í dag ▶) +
starfsmanna-sía + 60s auto-refresh. Wiring: script í index.html (eftir 267),
`App.switchView`-hook, patch 218 ALIAS (`aksturslisti`/`vakt`), klónaður
hliðarstiku-hnappur. `window.Aksturslisti = {open, reload}`.

**Vakt — starfsmanna-nafn + dagleg virkni + staðsetning (2026-07-14):** driver
picks their name (listinn er í kóða, ekki hér: `BordStarfsmadur.list()` úr `bord_starfsmenn`,
219-bilstjori.js:158–159; aðeins valið er geymt í `localStorage.bs_employee`; locked-boot prompts if unset, office can skip). Every action is
logged to Supabase table **`bilstjori_vakt`** (`employee, action, co_id, co_nafn,
uttaeki_id, lat, lng, created_at`; RLS á, aðeins innskráð starfsfólk; leiðrétt 24.12.2026: hér stóð eldri staða) via `logAct(action,opts)`
with best-effort `navigator.geolocation` (watchPosition). Actions: `visit`
(openCompany), `yfirfarid`/`verkstaedi` (tæki chip-roll), `company_done` (Klára
úttekt), `ping` (every 4 min; `bilstjori_vakt_failed` með „ping: Failed to fetch" í villuskrá er einn
tapaður hjartsláttur, engin aðgerð tapaðist [C#3226]). A **„📊 DAGURINN Í DAG"** band on the main list
(`#_bs-vakt`, `renderVakt`) shows per-driver today: 🏢 distinct fyrirtæki · 🟢
yfirfarið · 🔵 á verkstæði · Σ heild · last-seen; polls every 60s so the office
sees all drivers live. Each driver's last-known position draws a coloured
name-marker on the map (`_driverMarkers`, `_vaktGeo`). API: `window.Bilstjori
= {…, renderVakt, pickEmp, getEmp}`.

## Verkborð (unified work board) — SÖGULEGT, papp 231 er ekki lengur til

> **30.09.2026:** `js/patches/231-verkbord.js` var fjarlægt í commit d3eb1b78
> („gamla borðið (231) og spjallið (347) út; 368 tekur við"). Borðið í dag er
> **`js/patches/368-thjonustubord5.js`** (Þjónustuborð 2, Shadow DOM). Kaflinn
> hér að neðan lýsir gagnalíkaninu sem 368 erfði — `thjonustubeidni`-taflan og
> slug-arnir standa — en ekki skránni sjálfri.

One tool that replaces the cluster of overlapping top-of-sidebar lists
(Verkefni #145 · Þjónustuverk #172 · Beiðnir/Þjónustuver #182 · Eftirfylgni
#194) and folds in Verkdagbók #04. Slug `#verkbord` (and `#verkefni` → same).

- **Data: BEINT í `thjonustubeidni`** (the same table Beiðnir #182 already uses —
  no new table). Reads `select('*').is('deleted_at',null)`, inserts via quick-add,
  `update().eq('id',…)`, soft-delete sets `deleted_at`. Verkdagbók entries are read
  **live** from `verkdagbok` (done=false, archived=false) as read-through pseudo-rows
  (`id='vd:<uuid>'`, type `verkdagbok`) — clicking opens Verkdagbók to edit; ✓ writes
  `verkdagbok.done`. Structure of #04 is preserved (not copied/flattened).
- **Fast capture** front-and-center: type + Enter inserts a `thjonustubeidni` row
  (`status:'nytt'`, `source:'beint'`). One-tap type chips (Tilboð/Póstur/Skýrsla/
  Heimsókn/Annað → `type`).
- **Queues**: Í dag (important OR due≤today) · Allt opið · Lokað, + type-filter chips.
  Sort = áríðandi → útrunnið → gjalddagi → forgangur → nýjast. `due_at` drives the
  overdue (red) pill via `dueInfo()`.
- **TYPES** map includes the legacy #182 keys (`skodun_tilbod`/`nyr_samningur`/
  `uttekt_eftirfylgni`) so old rows still chip correctly; `TYPE_GROUP` maps filter →
  real type values.
- **AI**: reuses the existing `/api/tv-summary` (Haiku) endpoint — shows cached
  `summary` and a per-item ✨ Tillaga button. Deeper/auto AI is phase 2 (the schema
  already has `summary`; no migration was needed).
- **Migration** (explicit, idempotent): „⬇︎ Flytja inn úr gömlu" imports OPEN items
  from `AppSettings.todo` (cards) + `AppSettings.thjonustuverk` (cases), deduped by
  `channel_ref='imp:verkefni:<id>'`/`'imp:tverk:<id>'`. Beiðnir already live in the
  table; Eftirfylgni is derived state (not imported).
- **Retire-old (once, reversible)**: on first open, adds
  `['verkefni','thjonustuverk','thjonustuver','eftirfylgni']` to `sidebar_hidden`
  and prepends `verkbord` to a custom `sidebar_order` if one exists, guarded by
  `settings.verkbord.retired_v1`. Un-hide anytime in Stillingar → Valmynd. Old
  patches/data are untouched. Placed at the **top** of the sidebar via patch 68's
  ORDER (`['Verkborð']` first).
- Wired the 3 standard spots: `<script>` in index.html (after 230), `App.switchView`
  hook (`patchSwitchView`), and patch 218 ALIAS. `window.Verkbord = {open,reload,importOld}`.
- **Þjónustuver-samruni (2026-07-10, ósk Agnars — „nota bara borðið fyrir öll
  samskipti"):** Verkborð er nú EINI þjónustuverið. Quick-skráningarlínan fékk
  fyrirtækjareit (datalist úr `fyrirtaeki`, tengir `customer_base_id` við nafna-
  match) + lita-tegundarchippa + „⚙ Fleiri valkostir" (skráir OG opnar ritilinn
  strax). „✉️ Sækja tölvupóst" chip endurnýtir póst-innsogið úr Þjónustuveri
  (`Thjonustuver.ingestEmail`, exportað úr 182 — sama `thjonustubeidni`-tafla,
  idempotent á `channel_ref='email:<id>'`). **Svara beint af borðinu:** email-
  beiðnir (`source='email'` / `channel_ref` byrjar á `email:`) fá „✉️ Svara"-takka
  í ritlinum → `replyToBeidni` flettir upp `email_digest`-röðinni og kallar
  `ReikningaPostur.replyTo(m)` (exportað úr 240) — sami Claude-uppkast (`/api/
  postur-reply`) + Resend-sending (`/api/email-send`; enginn kallandi sendir þangað síðan 30.12.2026, sjá `_postur-ut.cjs`) og í Reikninga-pósti.
  `replyTo` er sjálf-innihaldið (sprautar sína `#_rp-modal` stíla, festir á
  `<body>`, tengir sendanda-netfang → kúnna fyrir reikninga-samhengi). Röðunar-
  chippar (⭐ Snjallröðun / 🕒 Nýjast efst) og sýn-rofi (☰ Þétt / ▤ Ítarlegt).
  **Sími-fyrst (2026-07-10, eftir „algjörlega ónothæft"-kvörtun):** stjórn-
  borðið fyllti heilan símaskjá áður en fyrsta verkefnið sást → allar chippa-
  raðir eru nú EIN skrunanleg lína (`.vb-scroll`, nowrap+overflow-x) í stað
  5-línu veggja. Fyrsta útgáfan faldi aukahlutina bak við fókus/„⚙ Meira" en
  Agnar hafnaði því („settu aftur tögin… eða revert") — ALLT er sýnilegt, bara
  þjappað. show() speglar líka `#verkbord` í hash sjálft — 231-switchView-
  wrapperinn skammhleypir framhjá 218-speglinum svo hash sat áður fast á #sala.
  **Þjónustuborð v2 (2026-07-10, eftir greiningu + „now you are head office
  CRM manager"):** Full endursmíði ofan á Verkefni/Pósthólf-skiptinguna.
  Biðraðir: **📥 Innhólf** (email, `promoted_at IS NULL`, `archived_at IS
  NULL`) · **📋 Verkefni** (handvirkt + fært yfir) · **✓ Lokað**. Innhólfið er
  í köflum: „🔴 Bíða svars" (ósvarað, ELSTU efst, biðdagar á chippa) → „Svarað
  & upplýsingar" → „📦 Sýna eldri póst (N í geymslu)". Morgunlína efst í
  stjórnborðinu („X póstar bíða svars · Y verk í dag · Z fram yfir") og
  badge-inn telur wait+idag. **Flokkarnir fimm** (`thjonustubeidni.flokkur`,
  additive: tilbod/thjonusta/brunakerfi/rukkun/samskipti + null=Annað) voru
  áður aðal-sían og eigin (ljós) chippa-tegund á röðum. **2026-07-22 (PR #456,
  ósk Agnars „það sýnir tvær tegundir af tögum") var þetta sameinað í EITT
  merkjakerfi:** flokkurinn hefur enga eigin chippa-tegund og engan fellilista
  í ritlinum lengur, heldur er þýddur yfir í sitt eigið MERKI gegnum
  `FLOKK_TO_TAG` (rukkun → „Eftir að rukka") og birtist fremst sem venjulegur
  dökk-metal chip. `rowChips(r)` = flokks-merkið ∪ `dispTags(r)` og er notað
  fyrir chippa, síur, talningar OG hökin í ritlinum, svo hak og chip segja
  alltaf það sama; `tagtoggle` hreinsar flokkinn þegar slökkt er á merki sem
  hann leiðir af sér. TÖG-sían tekur nú FLEIRI en eitt merki (`state.fTags`
  fylki, sameining, „✕ Hreinsa"). `flokkChip`/`TAG_TO_FLOKK` eru horfin og
  flokka-sían (`fFlokk`) er óvirk — hún átti enga hnappa en las samt vistað
  gildi úr localStorage, sem hefði síað borðið án leiðar til að slökkva.
  `flokkur`-dálkurinn sjálfur stendur óbreyttur í grunninum. „Svarað"-greining:
  `svarad_at` (sett þegar svar er SENT af borðinu — 240 `replyTo` kallar
  `m._onSent`) EÐA `threadLatest.mine` (SENT-ingest gerir það satt). Aðgerðir:
  📋 Færa/↩, 📦 Í geymslu/↩ Út, ✓ Klára verk, 📞 Hringja (tel:-hlekkur úr
  fyrsta símanúmeri), ✉️ Svara, 🧾 Fyrri viðskipti. **CRM-forvinnsla í grunni
  (2026-07-10):** 348 tómar browser-extension raðir eyddar úr email_digest;
  70 beiðnir tengdar við customers_base (kt→netfang→lén ladder); allar opnar
  flokkaðar í flokkana fimm (leitarorð/merki/tegund); 406 gamlar póst-raðir í
  geymslu (`archived_at`, ekkert eytt); 75 opin atriði FLUTT INN úr gömlu
  listunum (145 todo-spjöld + 172 þjónustuverk-mál, `channel_ref
  imp:verkefni:/imp:tverk:`, merki/forgangur/fyrirtæki fylgdu); AI-samantekt
  (tv-summary) á öll virk verk; 1 „✅ líklega búið" (greitt í Payday).
  **Sent-póstur:** luna-bridge les nú SENT-möppur (PR #4) og brunaholf
  gmail-ingest tekur `folder=sent` (PR #225, + tómra-pósta vörn í
  email-ingest-browser og folder-varðir á lesendum); 240 síar `.neq('folder',
  'SENT')` svo eigin svör birtist ekki sem „Til að svara", en 231
  loadThreadLatest les SENT viljandi (svarað-greining). Fyrirtækjareiturinn í
  skráningarlínunni tekur líka KENNITÖLU: 10 tölustafir → `/api/kt-lookup`
  (RSK) → opinbera nafnið fyllist og kt+heimilisfang fara í nótur
  (`state.addRsk`).

## Bakendi (gagnalíkans-stjórnborð) — `js/patches/232-bakendi.js`

Admin / „backend" page over the data model. View `view-bakendi`, deep-link
`#bakendi` (patch 218 ALIAS). Five tabs:
- **📊 Yfirlit** — per-table row counts + „gagnaheilsa" cards (clickable → jump
  to the relevant tab): fyrirtæki without kt, úttæki not linked to
  `customers_base`, orphan client strings, viðskiptavinir without kt.
- **🔗 Client-greining** — data genealogy: every `uttaeki.client` free-text
  string classified 🟢 linked to `customers_base` / 🟡 name-match only / 🔴
  orphan, with search + filter; links through to the company page.
- **🏢 Rekstrarfélög** — rollup from `customers_base.rekstrarfelag` + equipment
  count; links to the Rekstrarfélög page.
- **🗺️ Skema** — the data model + FK relationships with live row counts; flags
  the `tengiliður`/`tengilidur` duplicate column on `fyrirtaeki`.
- **🛠️ Endurhönnun** — known data problems + suggestions, and a live „vantar
  kennitölu" list (sorted by equipment count — those that own tæki first).

**Data: four read-only Postgres views** (created 2026-06-22; `SELECT` aðeins innskráðir, mælt 24.12.2026, leiðrétt 24.12.2026: hér stóð `anon`):
`v_bakendi_overview` · `v_bakendi_uttaeki_clients` · `v_bakendi_rekstrarfelog` ·
`v_bakendi_missing_kt`. The frontend only does `DB.sb.from(view).select('*')` —
reads stay view-based — but **2026-06-23** the „Vantar kennitölu" list (Endurhönnun tab) is inline-editable: type a kt + „Vista" → `saveMissingKt` writes it to the source table (`fyrirtaeki`/`vidskiptavinir`/`customers_base`, `update({kennitala}).eq('id',…)`) and drops the row + decrements the count. No schema change.

Wiring mirrors kerfi-registry (221): new `view-bakendi` div, cloned sidebar
button, `App.switchView` patched for the `#bakendi` deep-link + boot re-assert.
`window.Bakendi = {open, reload}`. NB built in a parallel session as patch 231,
then renumbered to **232** because Verkborð (#196) landed on slot 231 first.

## App-síður (patch 261) — Jarvis + Rekstrarfélög (2026-07-31)

Fjármála-appið (og Brunahólf-appið) fá tvær síður í viðbót, gegnum SAMA
`PAGES`-lista og allt annað — engin ný umgjörð:

- **`rekstrarfelog`** — INNBYGGÐ slökkvitæki-síða. Patch 175 skýtur inn
  `.vnav-btn[data-view="rekstrarfelog"]`, og `navTo()` í 261 leitar einmitt að
  þeim hnappi og smellir á hann (fellur á `App.switchView` ef hann finnst ekki).
  Þess vegna dugði að bæta einni línu í `PAGES` — 175 skráir sig ekki á
  `App.switchView`, svo hnappa-leiðin er sú sem virkar.
- **`br-jarvis`** — sjálfstæð Brunahólf-síða (eins og Verkkaupar: eigin haus,
  engin hliðarstika) → BEIN slóð `…/jarvis.html?embed=1`. `?embed=1` þrengir
  spássíur og setur KJARNANN efst í eins-dálks útlitinu.

**Vistaðar stillingar:** `defaults` gildir aðeins um NÝJA uppsetningu, svo báðar
fóru líka í einskiptis-`insertOnce`-migrations (`__rf1`, `__jv1`, `__jv1b`) — sama
mynstur og `__brky1`/`__vkp1`. Þær bætast við ÞEGAR-vistaðar stillingar EINU SINNI;
af-haki notandinn þær eftirá troða þær sér ekki inn aftur.


## Þjónustuver póstar (síða patch 309, 2026-08-20)

Ný SJÁLFSTÆÐ síða fyrir kúnnaþjónustu Í PÓSTI — aðskilin frá Þjónustuborði
(nú 368; patch 231 sem hún var smíðuð við er farinn, d3eb1b78). Sama mynstur og 231 var: `NAV_KEY=
'thjonustuver-postar'`, view `view-thjonustuver-postar`; `injectNav()` bætir
`.vnav-btn`, `ensureView()` klónar `.view`-klasann inn í content-panel,
`patchSwitchView()` grípur `App.switchView('thjonustuver-postar')`, deep-link
`#thjonustuver-postar` (patch 218 leysir sjálfkrafa því view-ið er búið til við
boot). Sidebar-röð (patch 68) við hlið Reikninga-pósts. `waitForSB()` bíður eftir
`DB.sb` — síðan opnast stundum (deep-link á síma) á undan `DB.init()`.

- **Gögn:** `sb.rpc('tv_postar_list')` (Brunahólf SQL `public.tv_postar_list()`,
  SECURITY DEFINER + hækkað `statement_timeout`) hópar in-service kúnna
  (`er_i_thjonustu`) + pósta þeirra server-hlið — því `felag_samskipti`-viewið
  fellur á statement_timeout í full-scan úr anon.
- **✨ AI-yfirlit:** `/api/postur-triage` `mode:'thjonustuver'` (Haiku, server-hlið)
  → summary/ask/details[]/contact/needs_action/reply_hint. ⚠️ briefs eru lyklaðar á
  STRENG (Object.keys) en póst-id úr RPC er tala → nota `String(id)` við get/has/set.
- **Svarstaða:** cutOf (patch 286) + eigin „svarað"-merki (síðan 21.09 í `samskipti_stada`, ekki lengur `localStorage.tvp_handled` — sjá Lærdóm 10.10)
  (lifir innsognstöf) + AI `needs_action` (þaggar „takk"-pósta) + 150 d. recency-gólf.
- **Aðgerðir:** ✍️ Svara (uppkast `/api/postur-reply` → sending gegnum AppMail/
  email-send eins og patch 240), → Flytja á Þjónustuborð (`thjonustubeidni`,
  `channel_ref='email:<id>'`, ekki tvítak), ✓ Merki svarað. Public:
  `window.ThjonustuverPostar = {open, reload}`.

---

## Öpp-fylkið og símaramminn (29.08.2026)

**Fylkið** á Öpp-síðunni (`view-opp`, patch 261) listar síður sem raðir og öpp
sem dálka, með haki á hverjum skurðpunkti. Útgáfur (v1/v2/v3) raðast undir
móðursíðuna gegnum `VARIANT_OF`.

**↗-hnappurinn FLAKKAR EKKI LENGUR BURT.** Hann opnar símaramma (patch 320)
ofan á fylkinu, svo röðin sem verið er að meta tapast ekki:

- síða með eigin `url` (Brunahólfs-flipi) → römmuð óbreytt
- síða inni í appinu → römmuð sem RAUNVERULEG app-síða:
  `/?app=<lykill>&devframe=simi&page=<síða>`

`SlokkDevFrame.open(devKey, { url, title })` tekur við slóð; án hennar er
hegðunin sú gamla (núverandi síða). `?page=<lykill>` verður að stillast Á UNDAN
`buildShell()` — verndarinn í `patchSwitchView` snappar aftur á `_curPage`
fyrstu 12 sekúndurnar, svo `switchView` EFTIR shellið er kastað til baka.

### ⚠️ Pappanúmer — athugaðu áður en þú býrð til nýjan

Þrjú handoff-skjöl í röð lögðu til númer sem voru upptekin. Staðan 29.08:

```
312 canon-stadur      315 fjarmal-app-compact
313 contrast-clarity  316 simi-boards
314 simi-compact-layer + 314-arsskodun-mobile-compact  ← TVÆR skrár
317 arsskodun-bilstjori   318 honnunarhamur
```

`314-arsskodun-mobile-compact.js` er **aftengd úr index.html** (skráin er kyrr):
hún þjappaði skjáborðstöflunni sem birtist ekki lengur í síma, en reglur hennar
á `._ars-mo` og `._ars-filterstrip` voru enn virkar og unnu inline-stíla tvisvar
sama daginn. Tvö lög á sama borði — ekki endurtengja hana.

## Króm-zoom fyrir síma + manifest notenda-búinna appa (06.09.2026, patch 353)

**Rót:** Chrome á S26 Agnars keyrir síðuna í „Tölvusíða"-ham → layout-viewport ≈ 980 CSS-px
á 411 dp skjá (Ársskoðun·Skjár ≈ 1110). Fasta króm-ið (`#_app-hdr` 48px, `#_app-nav`,
`#bstal-banner`, `#_mnav_btn` 44px, `#_app-zoom`) birtist því á ~0,42 — 48px haus = 20 dp.
Síðuzoomið (333) skalar aðeins `.view.active`. Fjármál-appið á símanum sýndi rétta stærð
af því að það er sett upp af ÖÐRUM uppruna (Netlify deploy-preview → „Collaborate"-stika).

**353 `js/patches/353-simi-krom-zoom.js`:** mælir `innerWidth / screen.width` (eða
`1 / visualViewport.scale`) á snertitæki og setur CSS `zoom` = hlutfallið á króm-ið eitt
(`html.app-krom-zoomed`, `--app-krom-zoom`). Fyllingar eru MÆLDAR (`getBoundingClientRect`
= raunpixlar) og deilt með zoom `.view.active`: `window.__appHdrPad` (314 pinPad les það),
`__peBannerPad` er getter/setter-shim (323 skrifar hrágildið, mobilenav.js + 314 lesa mælda).
`#_app-frame` (iframe-síður, t.d. Boss-heimasíðan) fær `zoom: var(--app-page-zoom)` og
`top` stimplað; 261 `syncFrameBottom` deilir með zoom og stimplar `bottom` !important
(316 negldi 64px → stikan huldi neðstu 57px). Í raunstærð fá ÖLL öpp sömu botnstiku
(76×62 px, emoji 24) — 316-þjöppun og 349 Boss-tvöföldun voru bætur fyrir 0,42-skalann og
standa óbreytt þegar hlutfallið er 1. Handstilling/prófun: `AppKrom.set(2.4)` · `AppKrom.set('auto')`
(`localStorage.app_krom_zoom`). Herming í Browser pane: `resize_window 980×1940` + `AppKrom.set(2.4)`.

**336:** `desired()` skilar nú alltaf `initial-scale=1` — speglaði áður síðuzoomið í
initial-scale (tvöföld stækkun á venjulegum síma: CSS-zoom × klípa).

**Manifest fyrir notenda-búin öpp:** `netlify/functions/app-manifest.js` →
`/api/app-manifest?key=&name=&emoji=&color=&dark=&blurb=` (id/start_url/scope = `/app/<key>/`,
tákn = aðal-app-táknið `img/icon-192/512.png`). 261 `effectiveApp()` býr slóðina til fyrir
`custom`-öpp (`customManifestUrl`) og launcher-kortið sýnir „⤓ Setja upp í síma" líka á þeim.
Áður: ekkert manifest → Chrome bauð aldrei uppsetningu („get ekki installað Ársskoðun app").

## Öpp-stýriborð (354) + árekstrar uppsetninga (06.09.2026)

**Árekstrarrót („get bara haft fyrsta sem ég installaði"):** `<link rel=manifest>` benti á
aðal-manifestið (id „/") við hleðslu á `/app/<key>/` fyrir NOTENDA-BÚIN öpp; 261 skipti
fyrst eftir ræsingu. Chrome sótti stundum manifestið á undan → öll slík öpp fengu sama id
og aðeins fyrsta uppsetningin lifði. Lagað: head-veljarinn í `index.html` setur
`/api/app-manifest?key=<key>` STRAX fyrir lykla sem byrja á `x` (261 `customKeyFor`), og
261 `customManifestUrl()` notar SÖMU key-only slóð (fallið les nafn/lit úr
`app_settings.settings.custom_apps_json` + `app_profiles_overrides_json` með service-role).
Innbyggðu öppin voru þegar með sér manifest í head-veljaranum.

**354 `js/patches/354-opp-styribord.js`:** spjald `#_op-styri` efst á `#view-opp` (sett inn
aftur af MutationObserver þegar 261 `render()` endurteiknar). Tæki + útgáfa (skjár dp, síða
CSS-px, Tölvusíðu-hamur greindur = `AppKrom.auto() ≥ 1,2`, króm, zoom, keyrir sem app/vafri,
BUILD, SW), króm-stærð (`AppKrom.set`) og síðuzoom (`AppPageZoom.set`, sömu þrep og 333),
öpp á tækinu með stöðu (`getInstalledRelatedApps` — `manifest.json` fékk
`related_applications` fyrir innbyggðu sex; `appinstalled` → `localStorage.slokk_installed_apps_v1`;
display-mode standalone), „Athuga öpp" (sækir manifest hvers apps, staðfestir
id/start_url/scope = `/app/<key>/`, 512px tákn, standalone, og að engin tvö deili id),
aðgerðir (endurhlaða, hreinsa skyndiminni + SW, afrita greiningu). `window.OppStyribord`.

## App-síðan `br-efniskostnadur` (06.09.2026)

Hubbinn í embed-ham (`https://brunaholf.netlify.app/?embed=1#efniskostnadur`) sem app-síða í Fjármál og Boss
(defaults + `insertOnce('__efk1'/'__efk2')` í vistaðar stillingar). Þar er droppsvæðið fyrir kostnaðarreikninga:
📁 Velja skrá / 📷 Mynda reikning (`<input capture="environment">` — opnar myndavélina í símanum, engin
`allow="camera"` þörf því þetta er skráarval, ekki getUserMedia), fyrirtæki til endurrukkunar, AI-innlestur
(`/api/reikningspunktar lesa_kostnad`) og listinn (innkaupabók með hook á kúnna, „📚 Í bókhald").
Punktarnir sjálfir opnast í `br-drogstod` (sama hub-iframe, `sessionStorage.ds_open_karfa`).

## Svar-stöð `#svarstod` (447 + 447a, 08.10.2026)

Stýristöð texta sem fer úr kerfinu (Agnar: „hvernig texti yrði gerður … fara yfir alla send-takka og athuga hvaða
texti er skráður hvar"). Hliðarstika: hópurinn Kerfi á eftir Stjórnstöð (391); síðulisti appa: `svarstod` (261 PAGES,
engin insertOnce — audit-app-sidulisti fylgist með flöggunum). Síðan verður til strax, falin, svo djúptengill virki
(sama og 419). Fimm flipar: Sendileiðir (27 spjöld — hvaðan, hvert, sendandi, textinn með {breytum}, skrá:lína,
reglur, „Athugið"), Úttektarlýsing (294-reglurnar + húsmál Söru), Verk við beiðnir, Reglur, Ósamræmi.
**Gögnin búa í 447a** (`window.__SVARSTOD_DATA`, kortlagt 08.10.2026) — þegar senda-takki eða staðaltexti breytist
skal uppfæra spjaldið þar í sama commiti. „Þín regla" á hverju spjaldi vistast á þjóninn:
`AppSettings.svarstod.reglur[<leidId>] = { t, af, kl }` (app_settings_merge). Claude/Sara lesa það með
`Svarstod.regla(id)` eða beint úr app_settings áður en þau skrifa texta. Sjálfvirku sendingarnar lesa það EKKI enn.
**SV-númerin (08.10.2026):** hver sendileið á `kodi` SV-01 … SV-27 (447a). Sendingargluggar bera merkið smátt í hausnum
— `window.svKodi('SV-07')` (skilgreint í 447a, hlaðið SNEMMA í index.html), eða `kodi: 'SV-07'` í `ReceiptSender.compose/sendDoc`.
Nýr sendingargluggi fær nýtt númer + spjald í 447a. Merkið fer ALDREI í texta/skjal sem kúnninn fær (netvörður SAFE 08.10).
Smellur á merkið opnar `?sv=SV-07#svarstod` í nýjum flipa.

## Reglur `#reglur` (449, 08.10.2026)

Reglur og leiðbeiningar um brunavarnabúnað (Agnar: „nýja page … neðarlega á hliðarstikunni með öllum helstu reglum").
**Enginn reglutexti í kóðanum:** síðan les `.claude/skills/arnold/references/*.md` (sama reglusafn og Arnold notar);
`build-dist.js` afritar `references/*.md` + `*.json` í `dist/reglur/` (`copyReglur`). Staðbundið (`npx serve .`) er
`/reglur/` ekki til og síðan fellur á `/.claude/skills/arnold/references/`. Kaflar og röð: `references/kaflar.json`
(`skra`, `hlutar` = fyrirsagnir sem byrja svona, `inngangur`, `efni` fyrir fleiri skrár, `valkvaett` = sleppt þegjandi
ef skráin vantar). Ný regluskrá = ein lína þar, enginn JS. Hliðarstika: ['Reglur'] í ORDER 68 á eftir Birgðum, svo hann
sest ofan við Öpp/„Sjá meira" líka undir vistaðri röð. Leit síar línur með klasa (`rg-x`), engin endurteikning;
hápunktar með CSS Custom Highlight API. Kafli-hopp skrunar síðuna (view er skrunarinn, padding fyrir borðann) í tveimur
umferðum undir límdu stikuna. Teiknað EINU SINNI þegar öll gögn eru komin. Ekkert ritað, enginn nýr vafralykill.
`window.Reglur = { opna, hoppa(id), leita(q), hlada, md }`.

## Lærdómur

- **30.09.2026** — Borðið í dag er 368-thjonustubord5.js (Shadow DOM). Papp 231 var fjarlægt í d3eb1b78 ásamt spjallinu (347) — kaflinn um 231 hér er sögulegur og lýsir gagnalíkaninu sem 368 erfði, ekki lifandi skrá. thjonustubeidni-taflan og slug-arnir standa óbreyttir. (js/patches/368-thjonustubord5.js)

- **01.10.2026** — Brunakerfi-flipinn (274) reikningslínur: tegund línu kemur úr l.teg (Vara/Þjónusta, smellur á merkið skiptir; ágiskun aðeins á eldri línum), „Þar af nýtt:“-tillögur (vara tengd „Nýtt: <búnaður>“ í verðlista × bunadur[].nytt; lidLykill hunsar orðaröð og broddstafi), og ＋ Vara / ＋ Þjónusta úr verðlista við hlið „Auð lína“. Les úr window.BrunakerfiSkyrsla (273): verdlistiMedTegund, nyttLinur, tegAgiskun. Fyrirtækjaprófíllinn (357/360) var líka breyttur sama dag í öðru spjalli: kalt op málar borða og tæki áður en allar uttaeki-síður koma.
- **01.10.2026** — Kalt #company sækir ekki lengur allar uttaeki-síður í bakgrunni. Endurnýja á prófílnum sækir aðeins tæki þess félags. Hak og Yfirferð endurteikna ekki listann.

## Lærdómur

- **08.10.2026 — Gátlisti fyrir nýja síðu (lært á Svar-stöð 447 og Kostnaði 419).** (1) Búðu `view-<key>` til STRAX,
  falið, við ræsingu — annars hunsar beinirinn (218) `#<key>` (~1,9 s gluggi) og lendir á Stjórnstöð. (2) Hópur í
  hliðarstiku: bættu lyklinum í `SEC` í 391. (3) **Röðin í hliðarstikunni kemur úr `AppSettings.sidebar_order`** —
  nýr lykill sem er ekki þar lendir NEÐST; settu hann á réttan stað í þjóns-gildinu (atómísk SQL á app_settings eða
  AppSettings.save) eftir að síðan er komin í loftið. (4) Síðuval appa: `PAGES` í 261. `insertOnce(...)` með nýju
  flaggi brýtur `audit-app-sidulisti` (FLOGG-listinn þar er fastur) — bættu flagginu þar líka eða slepptu insertOnce.
  (5) Nýr `localStorage`-lykill brýtur `audit-vafrastada` — slepptu honum eða skráðu hann með ástæðu í tools/vafrastada-lyklar.json (24.12.2026).
  (6) Hjálparfall sem gluggar annarra pappa nota við ræsingu (t.d. `window.svKodi`) verður að hlaðast SNEMMA í
  index.html (447a stendur á undan 00-legacy). (7) Fangaðu smelli inni í Shadow DOM með `e.composedPath()`.

- **04.10.2026** — 04.10.2026: litaspjaldið í app-hausnum (#_app-style, 261) opnar nú „Stærð og útlit" (AppPageZoom.vixla, 333) í stað PageEditor beint — „Litir og letur…" þar opnar ritilinn. Síðulykill 333: m:<modal-id> ef gluggi er opinn, f:<app-síða> fyrir iframe-síður, annars hash-rót (#company/123 → company). Companies.openDetail skiptir um slóð án hashchange — 333 vaktar lykilinn á 700 ms fresti. Öpp-stýriborðið (354) fékk S26-hnapp við hvert app (SlokkDevFrame.open('s26')). (js/patches/261-app-profiles.js, js/patches/333-app-page-zoom.js, js/patches/354-opp-styribord.js)

## Lærdómur

- **10.10.2026** — 05.10.2026 — „Sækja inn úr fyrirtæki" (122) opnar MERKJA-haminn (openReceiveModal(true)): aðeins uttaeki.status='loaned', engin verkbeiðni og engin drög. Agnar: „ekki verkbeiðni … bara fram og til baka hægra megin" (Komið úr þjónustu, 269). Áður kallaði takkinn openReceiveModal(event) → venjulegi hamurinn → verkbeiðni + drög (R-001080, hreinsuð mjúkt). Leysir af ákvörðunina 29.09 í 422; 422 gildir áfram um verkbeiðnir sem til eru, og afturkölluð (cancelled) losar tækin eins og eydd síðan 09.10 (#1125). (js/patches/122-samningshafar-receive.js, js/patches/422-verkstaedi-tenging.js, js/patches/269-verkstaedi-loaned.js)

- **10.10.2026** — 07.10.2026 — Þjónustuver (309) svarstaða: „svarað"-merkið býr í samskipti_stada síðan 21.09 (EKKI localStorage eins og kaflinn að ofan segir), ein röð per fyrirtaeki_id ALLRA bygginga félagsins (base), með handled_by og note. cut = síðasta svar okkar / handled_at / fyrirtaeki_virkni (reikningur, sala, skýrsla — RPC bh_fyrirtaeki_virkni_uppfaera = 🔄 Uppfæra, keyrir líka kl. 05:30). Staða Þjónustuborðsmáls (lokad / svarad_at) er EKKI lesin, svo lokað mál stendur áfram „vantar svar" (mál 1120). Merktu aðeins svarað með sönnun: lokað mál, sjálfvirk staðfesting frá kerfi kúnnans, eða þakkarpóstur á eftir svari okkar. (js/patches/309-thjonustuver-postar.js)

## Lærdómur

- **13.10.2026** — 13.10.2026: (1) 261 PAGES fékk 'brunaaaetlun' (url '/brunaaaetlun/', iframe-síða; án ?fyrirtaeki sýnir smiðurinn leit + áætlanir í vinnslu) og Brunakerfi-appið fékk hana með insertOnce('__ba1', 'brunaaaetlun', 'turbopaint', 'brunakerfi') + defaults. Nýtt flutningsflagg VERÐUR líka í FLOGG-lista tools/audit-app-sidulisti.cjs (gerviþjónn með öllum flöggum) — annars fellur tilvik 1 og 4. (2) Botnstikan stækkuð (Agnar: „allt of lítill“): 316 (allur app-hamur) 52→74 px hnappar / 28 px tákn / 14 px texti, .view padding-bottom 94 px, #_app-frame bottom 88 px; 353 raunstærð á síma (K-keðjan) 62→80 px / 30 px / 14 px, min-width 70. syncFrameBottom (261) og 353 mæla stikuna sjálf, svo rammi og fyllingar fylgja. Mælt: tafla 1000 px → 9/9 flipar, 74 px; S26 (simikrom 2.38) → 4/9 sýnilegir, flettanlegt. (js/patches/261-app-profiles.js, js/patches/353-simi-krom-zoom.js, js/patches/316-simi-boards.js)

- **14.10.2026** — 14.10.2026 (úttekt með agentum): lattar sýnir (#kerfi 221, #minar-sidur 302, #rekstrarfelog 175) smíðar AÐEINS onclick hliðarstikutakkans — App.switchView(v) einn skilaði AUÐUM skjá, því grunn-switchView tekur .active af öllum sýnum. Endurheimt slóðar við F5 (348) og innri tenglar (232 data-goto-view) smella nú á .vnav-btn[data-view] fyrst og switchView er varaleið; 348 setur fyrra borð aftur ef sýnin verður samt ekki til. 261: Öpp-takkinn klónar fyrsta .vnav-btn, sem er nú Vefverslun-<a> — href/target/rel/title fjarlægð. 262 og 333 vefja switchView/openDetail og afrita merki innri vafninga (Object.keys) + nota einingarbreytu, svo pappar sem skoða sitt merki á ysta laginu (465, 18, 24, 235, 451) vefji ekki aftur. (js/patches/348-view-hash-sync.js, js/patches/232-bakendi.js, js/patches/261-app-profiles.js, js/patches/262-page-editor.js, js/patches/333-app-page-zoom.js)

## Lærdómur

- **14.10.2026** — 14.10.2026 (villuvöktun yfirfarin): (1) 219 enterFs — requestFullscreen skilar loforði sem FELLUR með „Permissions check failed" þegar vafrinn hafnar (iframe, engin bending, uppsett app); try/catch grípur það ekki, svo það var 23× í villuskrá — nú p.catch(()=>{}). (2) 261 doInstall — deferredPrompt.prompt() krefst notenda-bendingar; sjálfvirka kallið úr beforeinstallprompt (?install=1, 300 ms) kastaði NotAllowedError 46× — nú try/catch, boðið geymt og beðið um smell („Ýttu á Setja upp einu sinni enn"). (3) Almennt: tveir pappar sem eiga sama window-hlut (460/466 TaekiSaga) sameina með Object.assign — „if (window.X) return" lét þann sem hlóðst síðar hverfa og 430 verkspjald hrundi (TaekiSaga.saekja is not a function). (js/patches/219-bilstjori.js, js/patches/261-app-profiles.js)
- **14.10.2026** — 14.10.2026 (The Box › Vörur › brunakerfis-verðlisti 410): fast yfirlag sem er sett í <body> utan .modal fær EKKI síðustærð í appham — letrið varð 12 px óstækkað og app-hausinn (z 2147481001) lá yfir ✕, svo ekki var hægt að loka. Lausn: skrá auðkenni yfirlagsins í YFIRLOG_OPIN í 333 (fær _sz-m zoom + _sz-full ramma milli króms, BYRJUN-stærð og nafn í NOFN), kalla AppPageZoom.endurmeta() við opnun/lokun, og hafa gluggann overflow:clip + hausinn position:sticky (top = -padding bakgrunnsins) svo ✕ sjáist við skrun. Prófað í S26-hermun: sérsniðin öpp (xthebox) ræsast aðeins eftir eina hleðslu sem býr til stillingaafritið í localStorage.

## Lærdómur

- **15.10.2026** — 15.10.2026 (regla Agnars: engar per-tækis stillingar): öll viðmótsval fóru úr localStorage í Vidmot (472-vidmot.js → AppSettings 'vidmot', {v|j, ts} per lykil, nýjasta ræður) og rekstrarstillingar í AppSettings 'stillingar' (44/43/47/33/29/254). Röðun/síur/sýn í 157, 03, 143, 161, 36, 175, 50, 94, 261, 262, pos.js (sala.allarVorur), 299/301 lesa Vidmot við opnun og skrifa AÐEINS við smell; leit skrifar aldrei á þjón. Gömlu lyklarnir eru einskiptis upphafsgildi (Vidmot.flytja).

- **16.10.2026** — Uppgjör lota 16.10.2026 — Bílstjóri (396/444, 07.10): „Í vinnslu"-takki á stoppspjaldi fer SÖMU leið og bláa Vista/í vinnslu í Ársskoðun (ArsWorkflow.markInVinnsla í 266: field_inspected_year + uttekt-þrep + last_year 0; annað ýt tekur úr; grár→grænn→grár); „Dagsins verk" er REIKNAÐ úr Ársskoðun (Útrunnið + Þessi mánuður + Forgangur ❗), handvirkt aðeins Akstur 1/2/3, skoðunarmánuður og Forgangur; 🔵/🟢 búin falin af listum og korti (219-sía, „✓ N búin falin — sýna"), „Þessi mánuður" raðað eftir póstnúmeri (100 efst), 📅 á spjaldi skrifar inspect_month; „Maps" heitir „Keyra þangað". Öpp 261 PAGES fékk Bílstjóri · leið dagsins, Birgðir, Aksturslisti, Vörur og þjónusta, Samþykkja; Leiðbeininga-ramminn (124) hlóð öppin inn í sjálfan sig í hring (/app/verkefni/docs/docs/…) — slóð gerð algild b0802bc. Prófunartól tools/opp-profun.cjs (Playwright, 8 öpp í 375 px, útflæði/letur/takkar/JS-villur; skjáskot utan git).

- **16.10.2026** — Uppgjör lota 16.10.2026 — borð og gluggar: (a) js/patches/470-brunakerfi-manudur-profill.js: Brunakerfis-skoðunarmánuður sem flís .b470-bk í „Staða eftir ári", skrifar brunakerfi_customers[fid].inspect_month og sendir atburðinn brunakerfi-month-changed; 388 skyndiminnir raðir í 60 s. (b) js/patches/175-rekstrarfelog.js: Center Hótel á engar handskráðar byggingar — bregðist lifandi hleðsla geymir 175 tóma niðurstöðu og kortið sýnir „0 byggingar" ÁN viðvörunar út lotuna (tillaga: „⚠ Ósótt"); upphlaðin skjöl í „Skjöl félagsins" fengu engan opna-hlekk — lagað c4c7a4f4, vörður tools/audit-rf-skjol-opna.cjs. (c) Verk FAST í Móttekið (22.09): eina tækið var eytt af verkstæði → verkið hvarf af Verkstæðisborði; lausn Verkstæði → „🗑️ Eydd tæki" → ↩ Endurheimta → haka Tilbúið → Senda í afgreiðslu. (d) js/patches/328-uttekt-vorn.js: stöðuplötur úttektarlista (Úttektarskýrsla 2026 o.fl.) á 45 s skyndiminni; Agnar 24.09: platan + hnappur verða GRÆN „✓ 2026" um leið og skýrsla vistast, reikningsplatan helst gul (krafa bíður)/rauð (greitt) til varnar tvírukkun. (e) Hliðarstikufelur: js/patches/88-apply-utlit-almennt.js (gamalt utlit.hidden_nav_views) sló á js/patches/171-sidebar-customizer.js — 171 er EINI eigandi sýnileikans, 88 hvorki felur né af-felur (17.08). (f) 00-legacy enhanceStatusCells treður tækja-fellilista (skrifar uttaeki.status!) í HVERJA töflu með STAÐA-haus; vörnin leit á dálk 0 sem byrjar á tölustaf (kredit-röð byrjar á ↳) → hver nýr gluggi/tafla þarf á undanþágulistann (closest) + data-_pm-status-done. (g) Magnstikan ._pm_batch_bar (00-legacy ~3186–3314) bætir hökum í HVERJA töflu með RAÐN-haus; „Eyða" HARÐEYÐIR uttaeki-raðir + atburði + sögu; „Prenta merki" leitar í uttaeki en verkbeiðnatæki eru í verklidur; „Merkja skoðað" segir ✓ þótt engin röð breyttist (tekin af verkbeiðnatöflu í Verkspjaldi áfanga 0, lifir annars staðar). (h) Verkstæði 12.10: takki heitir „Sækja" (aðgerð, ekki staða); close() skrifaði custody_status/service_choice/last_insp/next_insp yfir án þess að geyma fyrra gildi → uttaeki_sott_log skráð ÁÐUR, „ELDRI · AFHENT" (20 síðustu) með ↩ Afturkalla; verkstæðisborðið síar á status=loaned, EKKI custody_status. (i) Einingar-dálkur Brunakerfis skoðun (ca63194/7e76494): summa búnaðar í nýjustu skýrslu, LOKASKÝRSLA gengur fyrir DRÖGUM innan árs, grá tala úr áskriftarkorti ef skýrsla vantar, ≠ við misræmi, ✎ skráir unit_count. (j) Mini-forskoðun teikningar á prófíl (#co-fp-section) notar annað hnitakerfi en fullt borð → dottar skakkir þar, fullt borð rétt.

- **16.10.2026** — Uppgjör lota 16.10.2026 (Beiðnaskógurinn): POLLING-reglan (Agnar 09.09 „passa að það verðir ekkert overload á netlify … sumt er nóg að ég bara refreshi"): hver sóknarlykkja þarf visibilityState-vörn + lágmarksbil per endapunkt + bakfall við bilun (Jarvis 240→62 köll/klst, falinn flipi 0; hub loadNotes 15 s); ?tolur=1 á verkefnalisti/krofur-yfirlit/veidin/worksites (673→35 KB). Ákvörðun Agnars 17.09 („Kanski frekar ársskoðun og company profiles fyrst … alltaf svo mikið reload"): EKKI sameina 333 patcha né endurbyggja allt — endurbyggja sýn fyrir sýn í Shadow DOM eins og Þjónustuborð 2 (1 dagur á sýn); þyngst Afgreiðsla 28 skrár, Sala 24, Fyrirtæki 23; fmtDate 42 eintök/25 útfærslur, fmtKr 57/24, esc 149/21. Chrome nefnir „Save as PDF" eftir title AÐALskjals, ekki iframe-ins sem prentast → lána titil á aðalskjali meðan print() keyrir.

- **21.10.2026** — 21.10.2026 (Búnaðargreining, 445/474): vinnumyndin í Teikningu (445) hefur lag „Búnaðargreining“ — hönnunarstaðir greiningar sem myndir (img/taeki) undir raunverulegu tækjunum, dofnar og fær ✓ þegar tæki er komið; kveikt og sía í Vidmot teikning.greining. Stóra sýnin á blaði greiningarinnar (474 stortBlad) hefur sýnirnar Teikning, 3D og Blender; Blender-sýnin teiknar tækin ofan á HREINA Blender-mynd með vörpun úr bunadargreining.render[].varpa (P·V, dálkaröð). Blað greiningarinnar fær teikningar[].varpa (borð = k·blað + c) svo veggir, greining og raunveruleg tæki deili hnitum. (js/patches/445-teikning-vinnumynd.js, js/patches/474-bunadargreining.js)

- **21.10.2026** — 21.10.2026 (3D vinnuhamur, 383): stigar eru nú teiknaðir í 3D-sýn Teikningar — sömu stigar og blender/raunsaett.py smíðar. raunUrSidu telur „Stigahús"/„Stigi" án flatarmáls sem herbergi; raunAukagogn skilar stiga með stefnu (neðsta þrep nær hurð) og hlid (pláss fyrir bakarm) og sameinar samsíða arma í sama stigahúsi í einn U-stiga; syna3d teiknaStigana (arm upp um hálfa hæð, pallur, bakarmur) úr gogn.raunPdf (pdfKort úr raunGognUrPdf, seinkomin gögn → G.syn3d.stigar()). blenderSena tekur o.allarHaedir (líka faldar hæðir). Stigar hanga á lg.hopur svo þeir fylgja vali hæðar. (js/patches/383-teikning-hreinsa-3d.js)

- **22.10.2026** — 22.10.2026 Teikning-glugginn á síma (442 hamir Teikning·Tæki·Merki·Skoða, aðeins .fp-simi; Vidmot teikning.ham; kortið 228→571–716 px) · 445 Búnaðargreining-stýringin undir hæðaflipum (grStada) + .fp-3d-btn falinn þegar sýnarvalið sést (fp-synval-sest) · 435 Full gæði sjálfgefið · 383 samraemaStiga (stigar milli hæða, herb = umgjörð stigaherbergis) + smidaVinnumynd tekur hæðir ±1 með (UTLIT 4).

- **26.10.2026** — 26.10.2026 Skipulagsborð (368 skipulag/skipulag2): spjald er nú teygjanlegt í allar áttir (resize:both á .skc; þakið max-height:120px á textareitnum stoppaði handfangið). Stærðin = cols (grid-column span) + h (px) á SPJALDINU í skipulagsbord.by_staff.<nafn>.cards, mæld á pointerup (skStaerdVista) og beitt á hnútana með skBeitaStaerd() eftir hverja render (render er vafið). GILDRA: render-samruninn heldur hnútum og uppfærir EKKI eigindi þeirra — data-h/style úr HTML-inu sáust því aldrei á hnút sem hélst; beita á hnútinn beint. Borðið er í Shadow DOM (document.querySelector sér ekkert; labba shadowRoot). nu() er 'Anni' hjá Agnari: hans spjöld liggja undir by_staff.Anni. 'Vista og sækja' (sk-vista) skolar drögum og kallar AppSettings.load(); skSamstilla() les AÐEINS grein starfsmannsins (ferskSpjold) á 30 s fresti/við fókus og sækir allt aðeins ef hún er önnur — app_settings hefur hvorki realtime né vakt, önnur tæki sáu breytingar aðeins við endurhleðslu. Prófað með Playwright á localhost:5599 með skrif á supabase lokuð (context.route fulfill).

- **26.10.2026** — 26.10.2026 SKIPULAGSBORÐ TEXTI TÝNDIST milli tækja: S.skDrog (uppkast í ritun) lifði í MINNI annars tækis/flipa og fór með í hverja vistun þess (líka stærðarbreyting/merki) ofan á NÝRRI texta annars tækis — mælt: 13:51 'Kvarnir… 2. 3.' yfirskrifað 13:53 með eldri texta. Lagað: S.skTs[id] = tími síðasta innsláttar, spjaldið ber upd = sá tími þegar uppkastið komst inn; drogFyrir(cd) hendir uppkasti sem er ekki nýrra en cd.upd (nema það sé í biðröð). Ferskur lestur (ferskSpjold) á undan hverri vistun var þegar til; vandinn var uppkastið, ekki grunnlistinn. Önnur regla: samstilling (skSamstilla) bíður aðeins eftir innslætti síðustu 8 s, ekki eftir öllum uppköstum.

## Nýtt úr Charlize og lotum (28.10.2026)

- Bakk-takki fer nákvæmlega eitt skref til baka — aldrei á upphafs- eða Ársskoðunarsíðuna — og bakk á síma lokar aldrei appinu eða hendir notanda út; reglan gildir um allt appið. [lota 17c4cd7a, 20.09.2026; lotur 9b70f49c, f9bb2316, 7957a4ea]
- Spjald eða yfirlit má aldrei vera blindgata: hver færsla á Þjónustuborði sendir Agnar „áfram á þann stað sem ég get klárað málið“, og sýni spjald gögn sem má breyta verður takki eða tengill þangað. [C#831; lotur 731f63e0, 17c4cd7a]
- Hver starfsmaður á að geta valið eigið vinnuborð (hamur „Mitt“, MITT_HAM í patch 368, `by_staff.<nafn>.mitt`) svo master-borðið flæði ekki yfir alla; VARÚÐ: M(id) í 368 byggir haminn upp úr geymslunni og tekur AÐEINS reiti sem eru nefndir þar — reitur sem gleymist vistast en birtist aldrei. [lota 17c4cd7a, 19.09.2026; C#602]
- „✕ Afmerkja“ á Verkstæðisborði tekur fyrirtækið af borðinu OG afhakar bláa „í vinnslu“ hakið í Ársskoðun-töflunni; takkinn er í samtengdum takkahóp og aðeins virkur þegar fyrirtækið er „Í vinnslu“ (á bak við var flaggið `sv_force_unstarted` í `arsskodun_customers`). [lota 17c4cd7a, 26.–27.09.2026]
- Ný verkfæri (t.d. 3dwork) eiga að vera færsla á Öpp-síðunni í Slökkvitæki sem opnast í síma, ekki sidebar-borð. [lota 14b698a2, 23.09.2026]
- Mánuður úttektar er EINN reitur (`inspect_month`) sem Ársskoðun og mánaðartakkinn við ártölin á fyrirtækjaprófíl lesa og skrifa; skoðunarmánuður er sóttur í röðinni inspect_month í blobbinu → arsskodun_report_facts → v_skodunar_manudur → elsta next_insp. [lota e9205308, 06.10.2026; lota 7576079c (líklega)]
- Þjónustuborð 2 (368) er á falinni slóð `#bord` frá 11.09.2026 (`#verkbord` og `#verkefni` opna það); Master = opin mál án starfsmanns EÐA á Charlize (claimOldJobs setur óúthlutað eldra en 30 daga á Charlize). [C#505, C#518]
- Þjónustuborð 368: hvert atriði á EINN ham — mál birtist í Samþykkja aðeins ef það ber merkið samthykki (og spurning ef það þarf svar); mál með eigin merki (t.d. klara-heimsokn) sitja á Master. [C#580, C#601]
- Drög-stöðin er EKKI „Drög (38)“ í valstikunni: Drög (38) = ókláraðar sölur (`solur` með status=drog, sýn #drog, patch 143) en Drög-stöðin = `reikningspunktar` í Brunahólfs-hubbnum (📱 Öpp → The Big Boss → 🛒 Drög-stöð) — lofaðu aldrei Agnari að setja eitthvað í hana á máli á Þjónustuborði. [C#599]
- Að samþykkja vinnublað skrifar AÐEINS stöðu og býr ekki til sölu (368): þrjú vinnublöð samþykkt 13.09.2026 áttu enga sölu; vörðurinn er `tools/audit-vinnublad-an-solu.cjs`. [C#600]
- AppSettings: ræsikóði má aldrei SKRIFA í app_settings út frá AppSettings.get() eða localStorage (fyrstu sekúndurnar er það skyndiminni, allt að 30 daga gamalt) — 05.10.2026 fór app_profiles_json úr 1204 í 608 stafi og allir fengu defaults; og AppSettings.save sameinar djúpt: fylki eru skrifuð yfir og lykla er ekki hægt að eyða — settu 0, false eða vörð í staðinn. [C#751, C#750, C#408; lota 17c4cd7a (líklega)]
- Fyrirtækið er lokað um helgar — í vikudagskrá (patch 303) birtast laugardagur og sunnudagur sem hálfir dálkar ofan á hvor öðrum. [lota fe668f62, 06.08.2026]

- **02.11.2026** — Vasinn (491, síðulykill 'vasinn') er á Þjónustuborðs-appinu (á eftir Erindum) og FREMST á notenda-búna appinu Firestarters (xfirestarters) frá 01–02.11.2026 — bæði í vistaða síðuvalinu á þjóninum (app_settings.app_profiles_json) og sem varaleið í pagesFor() í 261 (merki __vasinn491 / __vasinn491fs). Fyrsta síða notenda-búins apps er heimasíða þess (home: '').

- **03.11.2026** — 03.11.2026 útlitsúttekt (docs/UTLITSUTTEKT-20261103.md): 333 siduLykill leysir hash sem er nav-lykill (#brunayfirlit → view-brunakerfi-yfirlit) í sýn — annars festist vistað zoom (0,3) á öllum flipum; 346 vakta() kippir ekki aftur í Mælaborð eftir ferð burt; 368 .modgrid column-gap:0 í mjóum reit + Hamur-stika skrunast í body.appmode; 219 Bílstjóri standalone (data-app=bilstjori) án haus/botnstiku-bils; 401 💬 telst í appi (appmode) þó innerWidth sé 980; index.html titill fyrir verkstjorar/skyrslustod/threedwork. Mælt í hermdum síma (375) — raunsími ÓMÆLT.

- **04.11.2026** — J.A.R.V.I.S.-appið (key `jarvis`, 261 APPS, home `br-jarvis`, ein síða, tákn `img/app-tokn/29-jarvis.svg` + PNG úr `tools/app-tokn-png.cjs`, `manifest-jarvis.json`) er INNBYGGT app: skráð í `261` APPS + manifest-listann (l.755), `316` APP_KEYS, `354` BUILTIN, `netlify/functions/app-manifest.js` BUILTIN og `index.html` MAN/TITLES — nýtt innbyggt app þarf 261 APPS, manifest-skrána, app-manifest.js BUILTIN og MAN/TITLES; 316 og 354 lesa síðan 24.11.2026 `AppProfiles.isApp/isBuiltin` og engan fastan lista (leiðrétt 24.12.2026: hér stóð „vantar enn í 316/354/MAN", öll þrjú og binni eru komin). `br-jarvis` er `touch: true`: ramminn fylgir krómzoominu og jarvis.html fær 412 px símaútlit (án þess: 1032 px skjáborðsútlit sem skreppur í ólæsilegt letur á S26; mælt í Playwright, isMobile 412×915). Prófun: `NODE_PATH=../luna-bridge/node_modules node` með isMobile-hermi, `?app=jarvis` — innbyggði vafrinn í Claude Desktop birtir ekki cross-origin iframe frá localhost (blank), svo notaðu Playwright.

## Nýtt úr Charlize (03.12.2026)

- VIP-vakt (513 + `/api/vip-postur`): `fyrirtaeki.vip` ræður; ósvaraður VIP-póstur stendur efst á borðinu með klukku og Tölvupóstar fá hlutann ⚡ VIP. Pörun er á þjóninum (netfang → lén → kennitala, ALDREI nafn); rofinn er á 359-ræmunni. [C#2661]
- Merkja og keyra (519): ◇ á línum borðsins kemur úr `MerkjaKeyra.merki/gluggi/stada`, sem 368 kallar í feedRow, mineRow, lrowHtml og sbSpjaldHtml. Merkingar búa í `bord_merkingar` (aðeins þjónninn les); vafrinn fer um `/api/afgreidsla`. [C#2713]
- „Í dag" (eining 31, `520-idag.js`) er BORÐI ofan við Vinnusamantekt í öllum hömum, ekki í einingaristinni; `idagVirkt()` les `mitt.idagAf`. Eining sem á að standa utan hams VERÐUR að vera í `SJALFGEFID`, annars fellur öll teikning borðsins. [C#2719, C#2725]
- Einingahamurinn ber flipastiku (ein eining í fullri breidd; „Allt · N" = gamli staflinn; engir flipar í raðham). Valið: `by_staff.<nafn>.flipi.<hamur>` = „a", „a+b" eða „*"; lestu það með `flipiNuna(c0)`, vistaða gildið er TÓMT fram að fyrsta vali. [C#2721, C#2740]
- Efsta stika borðsins (leit, Mitt vinnuborð, Sannreyna, + Nýtt mál) sést aðeins þegar `nu() === 'Agnar'`; „Ég er" sést hjá öllum. Starfsmannahliðið er mælt á dev: `BordStarfsmadur.set` skiptir ekki um mann á lifandi síðu. [C#2745]
- Gluggi sem patch festir á `document.body` fær EKKI stíl borðsins (css() patcha fer inn í skuggarótina): hann ber eigin `<style>` í `document.head` (dæmi: 523 `MODAL_CSS`). `data-t5` sem byrjar á „yr-" berst sjálfkrafa í `YfirsynRond.smellur`. [C#2869]
- Sími (530): snertisvæði borðsins stækka með ósýnilegu `::after`, engri stærð er breytt (borðið er í zoom 0,70). Mæling: `#view-bord` SJÁLFT er skrunkassinn (utan skuggarótar) og snertiflötur mælist með `sr.elementFromPoint`, A/B í sömu keyrslu. [C#2888]
- Síðustærð (531): pilla efst til hægri [− % + Vista] ofan á 333; −/+ prufa (`AppPageZoom.prufa`), aðeins Vista skrifar á þjón. Hún býr á `<body>`, aldrei í `.view`. Aa-hnapp 333 felur aðeins `el.style.setProperty('display','none','important')`. [C#2889]
- Mál með `ham:vinnublod` sést AÐEINS í hamnum Vinnublöð (ekki í Samþykkja). Hamurinn er falinn á borði Agnars (`by_staff.Agnar.falnir_hamir`, mælt 02.12.2026): slíkt mál sést honum ekki nema kveikt sé á hamnum í ⚙ eða borðið Allir valið. [C#3101]
- Neðsta stikan á síma (`#_simi-dock`, 528) fær `display:flex!important` beint á hnútinn (`lyftaBolu()`), svo CSS `display:none` nær henni ekki. Hún víkur með `html.gluggi-yfir` (440-kyrrd, listinn `GLUGGAR`): nýr heilsíðugluggi með takka neðst → id hans í `GLUGGAR`. [C#3111]

## Grunnreglur allra agenta (04.11.2026)
1. Enginn ber of mikið: ef verk snertir annað svið → kallaðu á forráðamann þess (sjá Tengsl), ekki giska.
2. Veiddu úr þínum töflum (gagnakortið í docs/AGENTASKRA.md) og skráðu reglur sem bíta í charlize_knowledge (topic = þitt heiti).
3. Villa eða gat sem þú finnur: LAGAÐU það sjálfur ef það er innan verksins sem þú ert í og lagfæringin er afturkræf (prófa, segja frá í lokasvari). Verkefnalistinn er listi Agnars — stofnaðu röð þar AÐEINS ef hann biður um það, eða mest EINA á lotu fyrir það sem er utan verksins og of stórt til að laga núna (skrá:lína og sönnun). Annað fer í lokasvarið og charlize_knowledge, ekki á listann. (Agnar 16.11.2026: „setja allt á verkefnalista í stað þess að laga það“ · „ég vil geta sett á verkefnalista en ekki að ég fái mörg hundruð atriði á móti“; mælt: 137 ný verk á 14 dögum, 21 kláruð.)
4. Áður en lotu lýkur: hvað veit ég núna sem næsta lota veit ekki? → charlize_knowledge (1–5 færslur), kúnnafróðleikur → scope 'kunni' með kennitölu.
5. Boðhlaup (Agnar 04.11.2026): keflið fellur ALDREI á jörðina. Fáirðu verk utan þíns sviðs vinnurðu það ekki þegjandi og sleppir því ekki — þú réttir það eiganda síðunnar/gagnanna (síðukort, gagnakort, Tengsl) með einni línu um hvað er beðið um og hvað þú veist þegar, og segir Agnari hver tók við. Finnist enginn eigandi tekur jarvis við og skráir gat.

- **09.11.2026** — 09.11.2026 (Agnar): Þjónustuborð 368 fékk fasta flýtileið 'Nýr aðgangur' (data-t5=adgangar-nyr, sést aðeins þegar AS/admin er skráður inn — sama skilyrði og Aðgangsstýring, Adgangsstyring.flytileid()) sem opnar brunaholf.netlify.app/adgangar.html?nyr=1 í nýjum flipa; adgangar.html opnar 'Bæta við aðgangi' einu sinni við ?nyr=1. Haus Aðgangsstýringar (495) fékk líka hlekkina '+ Bæta við aðgangi' og 'Innskráning starfsfólks' (/innskraning.html). Innskráning varir: hub_adgangar_stilling.session_alltaf = true (09.11, nýjar innskráningar haldast allt að ár).

- **10.11.2026** — Þjónustuborð 368, lota 09.–10.11.2026 [C#2222–2225]: (1) Dagskráin er teiknuð af `dagskraHtml` í 368, EKKI 303; „Þarf að gera í vikunni" (fjórir 2x2 reitir, 2 línur sjálfgefið, dragast stærri) er `js/patches/500-dagskra-oakvedin.js` og vistast í `skipulagsbord.by_staff.<nafn>.oakvedin` sem hlutur per reit. (2) Checklistar eru tveir, eining 23 `checklisti` og eining 26 `checklisti2` (`CHK_FELT`); titill í `<svæði>_titill`, samanbrot í `chk_opid.<svæði>`, bæði á þjóni; titilreitur verður að vera í biðlistanum sem frestar endurteikningu (3493712f). (3) Skiptilínur `.mspl` milli allra eininga í röð: spönn í 60 dálka rist, lágmark 16, vistast í `mitt.breidd` / `hamir[].breidd`. HÖRÐ REGLA Agnars: allt sem er skrifað inn á hvaða síðu sem er vistast á þjóni og samstillist milli tækja; aldrei setja reit á síðu sem getur ekki vistast. ÓGERT úr sömu lotu (aðeins hönnun): Hunter inn á Þjónustuborðið + hlekkur efst í hliðarstiku, „Stjörnumerkt"-borð yfir alla hami, flutningur spjalda af Skipulagsborði · lítið í checklista.

- **17.12.2026** — Dagskrá: vikuflettingin (‹ · Í dag · ›) endurheimt [C#5295]. Hafði dottið út þegjandi þegar gamla Verkborðið (231) var fjarlægt (`d3eb1b784`) — `303-vikudagskra.js` hélt áfram að hlaðast en fann aldrei slotið sitt (`#vb-dagskra`) og gerði ekkert; `week()` í 368 hafði ALDREI offset-hugtak. Lagað beint í 368 (PR #1167, commit `2eb7ce296`): `_dgOffset` er staðbundin breyta við hlið `_dgSynBid` (EKKI samstillt á þjón — „hvaða viku er horft á" er tímabundin skoðunarstaða, ekki gagnastaða), `week()` færir `d0` um `_dgOffset*7` daga, „today"-flaggið borið saman við raunverulegan dagsetningarlykil (ekki `i===0`, annars merktist fyrsti dagur hvaða viku sem er „í dag"), takkarnir `data-t5="dg-fyrri"/"dg-naesta"/"dg-idag"`. `303-vikudagskra.js` er áfram DAUÐUR KÓÐI — EKKI endurvekja, gögn þess (`vikudagskra.by_staff`) eru óskyld/stöðnuð miðað við `skipulagsbord` sem 368 notar í dag.

## Drög-flipinn og takkaröðin í Vörur og þjónustu (10.11.2026)

- **Drög (143):** „Geymd drög N" chip HÆGRA megin í síuræmunni + flokkur „Geymd drög" efst í „Allt" (körfur úr `sala_geymd`, 501; miði með
  „Opna í Sölu" + ruslatákn). Sala með „Greitt síðar" án viðskiptavinar ber grátt „Óskráður viðskiptavinur" (`.dr2-oskr`); rauða
  „Enginn viðskiptavinur" (`.dr2-vant`, `data-vantar-kunna`) er aðeins fyrir „reikningur" án viðskiptavinar.
- **Vörur og þjónusta — takkaröðin** (`#view-vorur .page-title__tools`): vorur.js á þrjá takka + „Ný vara", 469 bætir Verkstæði verð og
  Vinnuliðum við, **502 setur verðlistatakkana FREMST** (einn per lista í `app_settings.verdlistar` + „＋ Nýr verðlisti"). vorur.js teiknar
  röðina upp á nýtt við hverja síun, svo 469 og 502 setja sína takka aftur inn (MutationObserver + 1,5 s vakt). Nýr verðlisti = takki sjálfkrafa.
- **Gildra (mæld 10.11.2026): `requestAnimationFrame` keyrir ekki í földum eða huldum glugga þótt `document.hidden` sé false.** Pappi sem
  setur inn hnappa/hluta um MutationObserver → rAF eingöngu birtir þá aldrei þar. Hafðu `setTimeout` til vara (502 `schedule()`), eða
  kallaðu beint úr vaktinni (469 `setInterval → setja()`).
- **Verðlistaglugginn (502):** hópar, liðir (verð fast/frá/tilboð, eining, vsk, athugasemd, virkur), % verð, líma inn, CSV, prenta, tilboðsham.
  Skrif í sama lista fara í röð og úreldingarvörður (`u`) neitar að yfirskrifa lista sem önnur vél breytti. Eyða lista = mjúkt (`eytt:true`),
  endurheimt í „＋ Nýr verðlisti".

- **11.11.2026** — Þjónustuborð 368, framhald [docs/THJONUSTUBORD-CHECKLISTAR.md]: Hunter er order 0 efst í hliðarstiku (68, óháð vistaðri röð) og takki á Þjónustuborði (493); röð hliðarstiku býr í `sidebar_order` í app_settings (ekki `ui.vidmot.hlidarstika`). Eining 27 „Stjörnumerkt“ les beint úr upprunanum (checklistar, spjöld merkt á þig, 5 efstu áríðandi) og tekur merki af með aðgerðum upprunans, engin afrit. Spjald á Skipulagsborði: „Í checklista ›“ býr til atriði `nafn — texti`; spjaldið helst nema staðfest sé að eyða. Commit 2ddf4489, 9f75e43b, d44a7315. Worktree á grein eldri en 534f8cbc er enn með virkan pre-push hook: sameina origin/master inn í greinina.

## Verðlistaglugginn (502) — hamir og breiddir (lokayfirferð 10.11.2026, mælt)

- **Tveir hamir, báðir 8 dálkar.** Ritháttur: Liður · Verð án vsk (tegund fast/frá/tilboð + reitur) · Eining · Vsk · Verð m/vsk · Hópur ·
  Athugasemd · aðgerðir. **Tilboðsham er LÆSTUR:** sömu fimm fyrstu dálkar sem TEXTI + Magn · Afsl. % · Samtals m/vsk; óvirkir liðir sjást
  ekki, verkfæri og „Nýr liður" hverfa. (Áður 11 dálkar sem flæddu út fyrir gluggann, og verð gat breyst óvart í miðju tilboði.)
- **Undir 1150 px** (sími, spjaldtölva, lítil fartölva) verður hver liður spjald í tveggja dálka grind; reitirnir bera merki úr `data-l`
  (`td[data-l]::before`). Mælt: 0 px lárétt yfirflæði við 375, 1024 og 1400 px í báðum hömum. Undir 700 px er hausinn þéttur (81 px, var 171).
- **Tölur:** verð með aukastaf birtist með þúsundapunkti („148.000,5"); í tilboði er samtala og án-vsk rúnnuð og VSK tekur afgangskrónuna
  (sama regla og kassinn), svo án vsk + vsk = samtals alltaf.
- **Takkarnir:** `schedule()` notar rAF + `setTimeout` til vara (sjá gildruna um falinn glugga hér að ofan).
- **Raunveruleg vistun á lifandi `app_settings` er ÓPRÓFUÐ af Claude** (skrifum neitað 10.11). Sannað í staðinn: kóðinn sendir
  `{verdlistar:{<id>:<listi>}}` á `app_settings_merge`; `jsonb_deep_merge` með þeirri lögun heldur öðrum listum og öðrum stillingum og
  yfirskrifar `lidir`-fylkið heilt (lesfyrirspurn); og sama vistunarleið (`AppSettings.save`) skilaði verðbreytingu Agnars (Skýrslugerð 4.600) alla leið í Gátt.

## Aðalmál (492, `#adalmal`) — vikuyfirlit á eigin borði (02.11.2026 · 492b 10.11.2026)

- **Hvað:** `js/patches/492-adalmal.js`, sýn `view-adalmal`, 261 PAGES `adalmal` (Þjónustuborðs- og Boss-appið á eftir `bord`, merki
  `__adm1`/`__adm2`). Engin eigin tafla: borðið les `thjonustubeidni` með merkinu `adalmal` í `tags` og teiknar `notes`. `tags` er jsonb,
  svo sían er `.contains('tags', JSON.stringify(['adalmal']))`; fylki gefur „invalid input syntax for type json".
- **Aðeins OPIN mál.** Sían er `deleted_at is null`, `archived_at is null`, `status <> 'lokad'`. Lokað yfirlit = tómt borð. #1376 var lokað
  07.11.2026 („úrelt af sjálfu sér") og borðið var tómt frá þeim degi. 492b sýnir þá „Síðasta yfirlit (#N) var lokað dd.mm af X" ásamt
  `lokid_lysing`. Kvörtun um að Aðalmál sýni ekkert → athugaðu FYRST status málsins, ekki kóðann.
- **Sniðið í `notes`** (þáttarinn `Adalmal.greina(m)`): lína „A · …", „B · …", „C · …" = hluti (A fundir og frestir · C gera · B gerðist);
  „• " og „1. " = atriði; lína sem byrjar á „Spurningar…:" = spurningar aðskildar með „ · "; **lína sem byrjar á þankastriki „— " =
  leiðréttingarkafli** (hluti `ath`, „Leiðrétt eftir endurmælingu", nýjasti kaflinn efst, samanbrotinn á síma). Punktalínur á eftir fylgja kaflanum.
  **Fyrirsögn án tvípunkts („SPURNINGAR TIL ÞÍN") er aðeins haus (492c, 11.11.2026)** og spurningarnar koma sem númeraðar línur á eftir.
  Í 492 og 492b varð fyrirsögnin sjálf að fyrstu „spurningunni" með eigin ✓ (mælt á #1587: 6 í stað 5). 492c færir því sæti spurninga
  um eitt niður á slíku máli: athugaðu `thjonustubord_falid` (`adalmal:atridi:<mál>-sp-%`) FYRIR birtingu; 11.11.2026 voru engin hök á #1587.
- **Regla fyrir þann sem bætir við yfirlit:** viðbót aftan við `notes` byrjar ALLTAF á „— <Orð> dd.mm.áááá (höfundur): …" (Athugasemd /
  Endurmælt / Leiðrétt og lokað). Fyrir 492b rann slík viðbót inn í Spurningar: mælt á #1376 10.11.2026 voru 10 af 13 „spurningum"
  endurmælingar og borðið taldi 39 atriði í stað 29. Dagsetningin í kaflahausnum birtist sem „leiðrétt dd.mm" í titli. `updated_at` málsins
  hreyfist EKKI við viðbót (engin kveikja), svo hann segir ekkert um hvenær textinn breyttist síðast.
- **Ný vika = NÝTT mál** með merkinu `adalmal`; gamla málinu er lokað, því er ekki breytt. Enginn sjálfvirkur keyrari skrifar yfirlit (mælt
  10.11.2026: engin tímasett keyrsla til) — það gerist aðeins þegar Agnar biður. Yfirlit sem er 7 daga eða eldra fær rautt aldursmerki.
  Uppskriftin: summary í mesta lagi 4 línur og 600 stafir, ekkert „✓ Samþykkja / ✕ Hafna"-snið í notes (368 `adgerdirUrNotu` les það sem
  aðgerðir), launamál ekki með, hver lína mæld með heimild eða merkt ÓMÆLT.
- **✓ klárað** skrifar `thjonustubord_falid` með lykli `adalmal:atridi:<mál>-<hluti>-<nr>`. CHECK á töflunni er `^[a-z_]+:[a-z_]+:[^\s]+$`
  (tala má ekki vera í 2. sæti). Númerið er SÆTI atriðisins í þáttuðum texta: sé atriði bætt inn í miðjan hluta færast hökin á rangt atriði.
  Bættu aðeins við aftast, eða skrifaðu nýtt mál.
- **Fjöldi atriða** er talinn með `Adalmal.greina(m)`, aldrei úr minni eða eldri nótu. 04.11.2026 sagði Claude „29 atriði" eftir minnisnótu
  þegar borðið sýndi 39.
- **Prófun:** lifandi síðan er á bak við innskráningu starfsfólks [C#2261, C#2236]. Án innskráningar má staðfesta birtingu með `build.json`
  og leit að `__adalmal492` í `_bundle-*.js` (lifandi `index.html` nefnir ekki patch-skrána því build-dist búntar). Eftir innskráningu:
  `window.Adalmal.version` á að vera `'492f'` (mælt 24.12.2026, grep `version:` í 492-adalmal.js; stóð `'492e'` hér eftir 492f-umferðina).
  Lokað mál er prófað staðbundið með því að hlera fyrirspurnina og skila röðinni með status
  `nytt` í vafranum einum — aldrei opna málið í grunninum til að prófa.
- **Gagnvirkt (492d, 16.11.2026 — Agnar: „ég get ekki gert rassgat þarna eða látið þig vita svörin eða svarað póstum").**
  Allt fer um SÖMU vél og Afgreiðslan: `/api/afgreidsla` (aðeins innskráður stjórnandi; 492 talar aldrei sjálft við töflurnar).
  · Spurning → reitur + „Senda svar til Claude": svarið í `charlize_knowledge` (scope baedi, **topic `akvardanir-agnars`**,
  confirmed) OG verk á `verkefnalisti` („Svar Agnars: …", claude-code) — breytt svar uppfærir sama verk, eldri Charlize víkur.
  · Atriði í A/C → „Ákveða ▾": **Já / Nei** = ákvörðun til Charlize (Nei: „ekki leggja til aftur") · **Seinna** = hverfur í 3 daga
  (ekki Charlize) · **Á Verkefnalistann** (ekki tvítekið) · „Taka ákvörðun til baka" (Charlize-færslan víkur). B og leiðréttingar: aðeins ✓.
  · **Tilbúið til afgreiðslu** efst = `stada='tilbuid'` raðir Afgreiðslunnar (póstsvar/krafa/símtal/verk), sama spjald og
  afgreidsla.html: athuganir, breytanlegur póstur (vistast við blur), rauður takki tvö tök, Seinna, Ekki þess virði.
  · Geymsla: ein `afgreidsla`-röð á atriði, `tegund='adalmal'` (CHECK víkkað 16.11, `sql/2026-11-16_afgreidsla_adalmal.sql`),
  lykill `adalmal:<mál>-<hluti>-<nr>` (SAMA sæti og ✓-lykillinn → bættu aðeins aftast við yfirlit). Þjónninn hafnar (409) ef
  málið er lokað/án merkis eða textinn stendur ekki lengur í notes; skráning sem á við eldri texta er hunsuð á borðinu.
  `GET /api/afgreidsla?adalmal=<id>` skilar skráningunum (`adalmal[]`). Afgreitt (✓, Nei, Verkefnalisti, svarað) fer í fold.
  · **492e (16.11.2026 — „heimilaðu mér að geta opnað [skýrslur og reikninga] til að staðfesta … heildarpunktana til hliðar …
  valið flokka, eða sett athugasemd"):** R-númer í texta yfirlitsins verða tenglar (`GET ?adalmal=` → `tilvisanir`): R-NNNNNN →
  reikningurinn úr `customer_documents` (PDF), R-NNN → Brunahólfs-Payday-PDF (`invoices.tilvisun` með payday_uuid). Aðeins það
  sem FINNST fær tengil. Á afgreiðsluverkum: `af_hverju[].opna` {sala|skjal|post|payday|mal} → `slod` frá þjóninum
  (`leysaTilvisanir`); pósturinn í Gmail (448-mynstrið), krafan → reikningur-PDF; mál aðeins ef OPIÐ (`/?mal=N#bord` →
  492 `opnaMalUrSlod` → `Bord368.opnaMal`). Athugasemd á hvert verk (`adgerd:'athugasemd'`, dálkar `athugasemd/_af/_at`,
  sql/2026-11-16b) og á hvert atriði (`gerd:'athugasemd'`, ekki Charlize). afgreidsla.html: listi til hliðar (≥960 px; ofan
  við spjaldið í síma), flokkasía (Allt/Póstur/Krafa/Símtal/Verk), val eftir auðkenni (`S.val`), ✎ á verkum með athugasemd.
  · **492f „✦ Biddu Claude" (16.11.2026, Agnar valdi „A fyrst, svo B"):** á hverju A/C-atriði og spurningu. Fyrirmæli (má sleppa) →
  `gerd:'claude'` skráir beiðni með einnota `nonce` á röðina og ræsir `adalmal-claude-background` (HEIMILDIN ER RÖÐIN: rangt/útrunnið
  nonce = ekkert gert). `_adalmal-claude.cjs` safnar gögnum sem atriðið nefnir (R-NNNNNN → solur + v_krafa_ogreidd/ekki_send +
  Payday; R-NNN → Brunahólfs-invoices + Kröfuyfirlit; #mál; drög #; nöfn → fyrirtaeki, Tímavera eftir mánuði, invoice_drafts, póstur
  60 d. án sjálfvirkra sendenda, opið í Afgreiðslu/Verkefnalista, Charlize), HYLUR netföng/kt/síma/bankareikninga, kallar Opus
  (json_schema) og HENDIR staðhæfingu án gildrar heimildar; póstsvar aðeins við nýjasta skeyti, eldklar@/bokhald@, ekki noreply.
  `gerd:'claude_samthykkja'` = einn takki: verk → Verkefnalisti, póstsvar → ný röð í „Tilbúið til afgreiðslu" (athuga() keyrt;
  Agnar sendir þaðan). Á spurningum „Nota sem drög að svari þínu". Borðið kannar á 4 s fresti. **ROFI:** `app_kv adalmal_claude
  {virkt:true}` — KVEIKT 16.11.2026 eftir birtingu 63cff0e („Ja" Agnars) og raunverulegt Opus-kall í loftinu 9/9 (21 s; rangt nonce
  breytti engu; 401 án innskráningar; Claude vísaði á Afgreiðslu #23/#24 í stað þess að tvítaka). Slökkt = `virkt:false`.
  ANTHROPIC_API_KEY fæst EKKI úr `netlify dev:exec` (413 stafa dulkóðað gildi → 401): staðbundin próf stubba `CL.kalla`;
  raunkall prófast í loftinu með því að skrá röð með nonce (SQL) og POST á `/.netlify/functions/adalmal-claude-background`.
  · **Áður en NÝTT yfirlit er skrifað:** lestu `select fact from v_charlize_active where topic='akvardanir-agnars'` og
  `afgreidsla where tegund='adalmal'` — Nei-atriði fara ekki aftur á blað nema ný staðreynd sé komin.
  · Prófun: `tools/audit-adalmal-adgerdir.cjs` (hegðun á stubbum: hlið, lokað mál, rangur texti, Já→Charlize, prufa). Enda á milli
  16.11: `netlify dev:exec node <prófunarskrá>` keyrir fallið staðbundið með umhverfi vefsins (ekkert prentað af lyklum);
  `{adgerd:'framkvaema', prufa:true}` prófar nú hlið gmail-send með tókanum (`gmail_send.via:'toki'`) og sendir EKKERT.
- **Nýtt yfirlit 10.11.2026: #1587** (vika 03.11–10.11; merki `adalmal`, `vikuyfirlit`, `claude:vikuyfirlit-2026-11-10`; EKKI `samthykki`,
  ekki `important`). Borðið er því ekki lengur tómt: 1 yfirlit, 26 atriði (A 6 · B 8 · C 7 · spurningar 5), mælt með 492c 11.11.2026
  (492 og 492b sýndu 27 því fyrirsögnin „SPURNINGAR TIL ÞÍN" taldist atriði). Skrifað í
  lotu-yfirferð lotu 2ef635f0 úr mældum gögnum; það sem ekki tókst að mæla (fundartími „E og G í Fossvogi", greiðslur til birgja) er
  merkt þannig í textanum. Þegar næsta yfirlit er skrifað: loka #1587 í sama skrefi.
- **Textabrot (18.11.2026):** `sundur(txt)` (aðili feitur, upphæðir og dagar í töflutölustöfum) og `rokTexti(txt)` (hástafamerkið í pilluna `.ad-rmerki`) vinna á ESCAPE-uðum streng: `esc()` fyrst, regex svo. Tóm síða í prófun = líklega útrunnin lotukaka (401), ekki brot. [C#2768, C#2770]

## Vinnusamantekt (489) — það sem yfirferðin 10.11.2026 breytti og mældi (lota 2ef635f0, sem smíðaði hana 29.10)

- **Staða:** 29 mælingar, allar skila tölu á um 4 sek.; Brunahólfs-föllin átta (`/api/krofu-yfirlit-bru`, `fjarmal-yfirlit`,
  `nlsh-dashboard`, `kerfisheilsa`, `veidin?tolur=1`, `worksites`, `krofu-greidslur`, `villur`) svara án innskráningar. „Mál á borðinu"
  og verkefnalistinn stemmdu við SQL upp á tölu 10.11.
- **Tekjulínan** (8642c13d, ?v=20261110a, óbirt þar til næsta birting fer út): ljósið dæmdi eftir framreiknaðri spá en undirtextinn
  sýndi hráa mánaðartölu á móti HEILUM síðasta mánuði („−86,8 %" á 10. degi). Nú: „stefnir í X · ±N % miðað við síðasta mánuð";
  fyrstu 7 dagana „of snemmt að spá". Regla: texti og ljós verða að segja það sama — annars les Agnar rautt ljós með rangri skýringu.
- **Póstlínan:** `HOLF` telur aðeins eldklar@ og bokhald@eldklar. `slokkvitaeki@brunaholf.is` (þriðja hólfið í 448 frá 10.11) er nefnt
  sér í punktalínu og ALDREI talið ósvarað (enginn sendur póstur þaðan í `email_digest`). RLS hleypir vafranum ekki í hólfið
  (Charlize #2287, verkefnalisti `81f09e2c`) → línan segir „ekki mælt" þar til regla er komin; þá birtist talan sjálfkrafa.
  Nýtt pósthólf í 448 þarf alltaf (1) RLS-reglu og (2) ákvörðun um hvort „svarað" sé mælanlegt, áður en það fer í `HOLF`.
- **Artifact-línan** (`artifact_listar`) er frá 29.10 og uppfærist ekki sjálf — Agnar sagði nei við sjálfvirkni; endurlesa aðeins að beiðni.
- **Prófun án innskráningar:** staðbundinn þjónn á vinnutré (`/app/*` → index.html), `await Vinnusamantekt.load(true)`, lesa
  `Vinnusamantekt.S.res` (hlutur með lykli per mæling; `samthykki` og `claude` eru lifandi og vantar þar). **Gildra:** service worker og
  skyndiminni vafrans skila gömlu patch-skránni — `window.__vinnusamantekt489 = false` og hlaða skránni með `?t=<tími>`.
- **Sími (375 px):** nothæf án láréttrar skrunar en ▸-hnapparnir eru 27×20 px (undir 44 px snertimörkum) — ólagað.
- **Mælar (18.11.2026):** einn mælir á hvern hóp (Peningar · Vinna · Fólk og póstur · Fyrirtæki · Hunt og verkefni · Kerfi) með versta ljósinu; valið vistast í Vidmot `vinnusamantekt.maelar`. Sjálfgefna valið er fest þegar `S.res` er komið, aldrei á fyrstu teikningu. [C#2720]

## Ráðgjafinn + Einkaritarinn (506) — 15.–16.11.2026

Tvö spjöld undir Vinnusamantekt á Þjónustuborði Agnars, bæði í patch-númerinu 506:

- **`506-radgjafinn.js`** (15.11.2026): Morgunráð Tony Stark — top 10 mál vikunnar, forgangsröðun
  dagsins og ráðleggingar ráðgjafans. Bakendi: `netlify/functions/_radgjafinn.cjs`. Skrifað af
  Netlify-áætlunarfallinu `radgjafinn-morgun` (kl. 06:45) eða „↻ Skrifa aftur". Vistað í
  `app_kv`, lykill `radgjafinn`. Spjaldið er aðeins sýnilegt Agnari (staff-hlið).
- **`506-einkaritari.js`** (16.11.2026): Einkaritarinn — vikan í tölum (greitt, kröfur sendar, nýir
  í þjónustu), staða samninga (Heimaleiga, Center Hotels), áminningar og dagskrá. Mældar tölur úr
  gagnagrunni; texti skrifaður af Claude úr staðreyndunum. Eigin bakendi, sama mynstur og Ráðgjafinn:
  `einkaritari-cron.cjs` (kl. 06:45) ræsir `einkaritari-background.cjs`; staðreyndirnar í
  `_einkaritari-stadreyndir.cjs`; lestur `einkaritari.cjs`.
- **Vistun (leiðrétt 18.11.2026):** báðir í töflunni `app_kv`, ekki í sértöflu — taflan
  `einkaritari_samantekt` er EKKI til. Einkaritarinn: lykill `einkaritari` (`{ nyjast, saga, sidasta_villa }`),
  staðreyndirnar að baki í `einkaritari_gogn`, lás `einkaritari_las`. Ráðgjafinn: `radgjafinn`, `radgjafinn_gogn`,
  `radgjafinn_las`. `app_kv` hefur RLS á og engar stefnur, svo vefslykillinn les ekkert; lesið gegnum `/api/einkaritari`
  og `/api/radgjafinn` (hlið `_radgjafinn-hlid.cjs`).
- **Staðsetning:** beint undir 489 (Vinnusamantekt) á Þjónustuborði. Tengd í `368-thjonustubord5.js`,
  grep `Radgjafinn.html(n)` (lína 6411 þann 24.12.2026; leiðrétt 24.12.2026: hér stóð „á línu ~5337"). `<script>` tag í `index.html`.
- **Prófun:** `/api/einkaritari` er aðeins GET (POST → 405). Skrif eru POST á
  `/.netlify/functions/einkaritari-background`; `?dry=1` (eða `?prufa=1`) skrifar í `einkaritari_prufa` í stað
  `einkaritari`, svo það er vistað, bara ekki ofan í morgunskrifin. Prufuna má lesa með GET `/api/einkaritari?prufa=1`.

## Tilbúin verk á Þjónustuborðinu — eining 30 (511, 16.11.2026)

Agnar 16.11.2026: „Gerðu bara þjónustuborðið öflugra sem vinnuborð" · „Finna út leið til að hjálpa mér". Borðið hans sýndi
dagskrá, lista og markmið; forunnu verkin (`afgreidsla`, 15 tilbúin þann dag) lágu á annarri síðu og á borðinu var ekkert hægt að
framkvæma. Nú er einingin `tilbuin` (MODS, n 30) á borðinu: `js/patches/511-bord-afgreidsla.js` → `window.BordAfgreidsla`.

- **Mynstrið er það sama og 508/369:** 368 kallar `BA.festa(rot())`, `BA.samantekt()`, `BA.listi()`, `BA.takkar()`. 511 festir eigin
  stíl (`#baf-still`) og hlustara (click, input, focusout) á skuggarótina; smellir bera `data-baf`, EKKI `data-t5`.
- **Engin ný skrifleið:** allt fer um `/api/afgreidsla` (sama fall, sömu athuganir og sama hlið og `/afgreidsla.html`). Þjónninn
  les pósthólfið aftur áður en hann sendir. `v.ok === false` → takkinn er óvirkur og `framkvaema()` sendir ekkert.
- **Tveir smellir:** fyrri vopnar (6 sek., `S.vopnad = 'framkvaema:<id>'`), seinni framkvæmir. Sama fyrir „Ekki þess virði"
  (`sleppa`, varanlegt; athugasemdin fylgir sem ástæða). Flokkaskipti, annað verk eða lokun afvopnar.
- **Innsláttur:** reitirnir bera `data-ritun="1"` og 368 frestar endurteikningu á meðan fókusinn er þar (ný almenn regla í
  `render()` — notaðu `data-ritun` á nýja textareiti í einingum í stað þess að bæta nýju dataset-heiti í listann). Drögin búa í
  `S.textaDrog` / `S.athDrog`; breyttur póstur vistast við blur (`adgerd: 'vista'`) og fer líka með í `framkvaema`.
- **Netvilla í framkvæmd er aldrei „ekkert gerðist":** skilaboðin segja óvíst og staðan er sótt aftur; ekki er reynt sjálfkrafa aftur.
- **Breidd:** `.baf` er eigin gámur (`container-name: baf`): ≥ 980 px fær opið verk tvo dálka (rök | efni), ≤ 620 px símauppsetningu.
- **`Bord368.opnaEiningu(k)`** (nýtt): opnar einingu á borði þess sem situr við það, skiptir í „mitt vinnuborð" sé hún aðeins þar
  og skrunar að henni; `false` ef hún er ekki á borðinu. Einkaritarinn (506 `ek-afgr`) notar það: „Afgreiða ›" opnar verkið á
  borðinu (`BordAfgreidsla.opna(id)`), annars fer tengillinn á `/afgreidsla.html?v=<id>` eins og áður.
- **Hver sér hvað:** einingin er aðeins á borði þess sem hefur `tilbuin` í `mitt.first` (Agnar, sett 16.11). Aðrir sem kveikja á
  henni fá „Aðeins stjórnandi sér tilbúnu verkin" (hliðið í afgreidsla.cjs). anon-lykillinn les EKKI töfluna `afgreidsla` (RLS, mælt).
- **Prófun:** `node --test test/bord-afgreidsla.test.cjs` (13 próf í vm-samhengi; stökkbreytingar á vopnun, ok-vörn og textasendingu
  fella þau). Í vafra án innskráningar: staðbundinn þjónn á vinnutré, gervi-`fetch` fyrir `/api/afgreidsla` og
  `AppSettings.path('thjonustubord5.by_staff.Agnar.mitt').first.unshift('tilbuin')` í minni (ekkert vistað).
- **Sagan** (gert / sleppt / úrelt) er áfram aðeins á `/afgreidsla.html` — „Saga ›" í haus einingarinnar.

### Tegund `sameina` — Verkefnavaktin (16.11.2026)

Ný afgreidsla-tegund `sameina` (migration `sql/2026-11-16_afgreidsla_sameina.sql` bætir henni við tegund-CHECK). Verkefnavaktin
(`luna-bridge/verkefna-vaktin.js`) vinnur verk af Verkefnalistanum hauslaust í sérklóni, prófar það og ýtir GREININNI (`vakt/<id>`,
ÁN `[deploy]`); verkið fer í `i_yfirferd` og ein `afgreidsla`-röð verður til með tegund `sameina`. Eining 30 sýnir hana eins og önnur
verk, með þessum mun:
- **Efni (`efniHtml`, tegund `sameina`):** „Hvað var gert" (`v.sameina.lysing`), „Hvernig það var sannreynt" (`sannprof`), grein
  (`<code class="baf-grein">`), tengill á verkið og — ef til — skjáskot. **Skjáskot verður AÐEINS að mynd ef slóðin er `https://`**
  (`mynd()`-hjálparinn; sama varúð og `opnaHtml`). `v.sameina` kemur frá `afgreidsla.cjs` → `_afgreidsla-sameina.cjs` `synilegt()`.
- **Takkinn** er `v.takki` = „Sameina og birta" (framkvæmir eins og aðrir — tveir smellir). `afgreidsla.cjs` skrifar þá beiðni í
  `automation_triggers` (`workflow:'verkefna-sameina'`); watcher keyrir `verkefna-sameina.js` sem rebase-ar, prófar aftur, sameinar
  og birtir með `[deploy]`, og setur verkið `klarad`. Árekstur/fallin próf → ekkert sameinað, verk aftur í `beidni` með feedback.
- **Höfnun:** fyrir `sameina` heitir „Ekki þess virði"-takkinn **„Hafna ›"** (vopnaður: „Ýttu aftur — fer aftur í vinnu"). Hann
  sendir sömu `sleppa`-aðgerð, en `afgreidsla.cjs` skrifar þá athugasemd Agnars í `verkefnalisti.feedback` og setur verkið aftur í
  `beidni` (`assigned_agent='vakt'`) — sama og „↶ Aftur í vinnu" á verkefnalistanum. Vaktin les feedback fyrst næst.
- **Rökfræðin er prófanleg sér:** `netlify/functions/_afgreidsla-sameina.cjs` (athuganir, synilegt, triggerBody, hafnaFeedback) —
  `test/afgreidsla-sameina.test.cjs`. Rendering 'sameina' í einingunni: ný próf í `test/bord-afgreidsla.test.cjs` (skjáskot-https,
  höfnunartexti). Fullt flæði vaktarinnar er skjalfest í `luna-bridge/CLAUDE.md`.

## Forgangsmál — eining 28 (11.11.2026) [C#2499]
- Eining `forgangsmal` (n 28) í `js/patches/368-thjonustubord5.js`: skráð í `MODS`, `SJALFGEFID` (`[0, 0]` = slökkt
  sjálfgefið) og á sér grein í `bottomHtml`.
- Hún sýnir AÐEINS mál starfsmannsins sjálfs (`onBoardOf(r, n) || isFree(r)`) sem bera merkið `forgangsmal`
  (hlutinn „Þarf að bregðast við“, raðað með `rodun`, ber `dagskrarTakki`) eða `skilabod` án `forgangsmal`
  (hlutinn „Ný skilaboð“, nýjast efst). Mest 12 raðir í hvorum hluta; fela-lykillinn er `forgangsmal:mal:<id>`.
- Forskoðunarlínan er `summary` → `postForskodun` → fyrsta lína nótu. Mál sem á að lesast í einni línu þarf því
  `summary`.
- Kveikt per starfsmann í `app_settings.thjonustubord5.by_staff.<nafn>.mitt` (`first` + `breidd.forgangsmal`).
- Einingin er HANDVALIN, aldrei sjálfvirk: þak 7 forgangsmál og 5 skilaboð, hvert mælt sama dag (uppskriftin er í
  `CLAUDE.md`, kafli FORGANGSMÁL). Borðið sést öllu starfsfólki, svo starfsmannamál fara aldrei á það.
  Brunahólfs-póstur opnast ekki í appinu (RLS á `email_digest`), svo slíkt mál þarf samantektina í nótunni.

## Eining sem kastar tekur borðið með sér — tóm sía í Tölvupóstum (448, 16.11.2026) [C#2509]
- `thradurHtml(t)` í `js/patches/448-tolvupostar.js` las `t.hluti` áður en athugað var hvort þráður væri til; sía sem
  skilaði engu felldi þá teikninguna. Lagað í cba87ebb: núll-athugunin er fyrsta lína fallsins.
- Regla: teiknifall í einingu gerir aldrei ráð fyrir að valinn hlutur sé til. Prófaðu tóma ástandið (tóm sía,
  0 raðir, enginn valinn) áður en eining er birt.

- **17.11.2026** — Lota 4 (17.11.2026): markmiðsrönd Ráðgjafans (_radgjafinn tekjur()) les tekjuregluna úr _tekjur.cjs — Brunahólf eftir útgáfudegi (ekki gjalddaga), kreditnóta á bakfærða sölu ekki talin; tómur lestur (t.d. RLS á invoices) er ÓMÆLDUR (null), aldrei 0. Tekjur í beinni (/api/tekjur-beint, 512-flísar á Tekjum/Bókhaldi) er aðeins fyrir stjórnanda (_starfshlid.stjornandi: 401/403). Breyttu tekjureglu á einum stað (_tekjur.cjs), ekki í borðunum. (netlify/functions/_radgjafinn.cjs, netlify/functions/_tekjur.cjs)
- **17.11.2026** — Föll Brunahólfs krefjast nú innskráningar þar EÐA tíma-tóka (Powerplan lota 13; brunaholf/_vord.js). index.html hleður js/patches/514-bh-bru.js SAMSTILLT strax á eftir config.js: fetch á brunaholf.netlify.app/api fær ?_hubtoki= úr /api/bh-toki (innskráning appsins) og innfelldar Brunahólfs-síður fá tókann með postMessage. afgreidsla.cjs (og önnur þjónaföll sem kalla á BH) require('./_bh-toki.cjs') → x-hub-toki sjálfkrafa. GILDRA fyrir borðið: <a href>/<img> á föll Brunahólfs fá EKKI tóka — sæktu með fetch eða bhSlodMedToka(url). Hamur í app_kv hub_vord (skraning/lokad).

- **17.11.2026** — 17.11.2026: Bílstjóri sem FLIPI í appi (219) les nú mælda neðri brún #_app-hdr (--bs-hdrh, sett í maelaNav við show/resize) í stað fasts top:50px — á S26 er hausinn 124 px og huldi titilinn. Í goPage (261) er AppPageZoom.endurmeta() kallað á eftir flipaljósinu svo iframe-síða birtist strax í eigin stærð. Bakk-lögin ósnert.

- **17.11.2026** — 17.11.2026: Tilbúin verk fást nú líka sem símasíða (515-tilbuin-simi.js, #tilbuin-verk). Hún á ENGA eigin sendileið — teiknar úr BordAfgreidsla.S (511) og skráir sig með BordAfgreidsla.vakta(render); takkarnir bera data-baf og fara í sömu föll og eining 30 (framkvaema í tveimur smellum, sleppa, seinna, ath-vista, agiskun). 511.notify kallar nú á vaktarana eftir Bord368.render, og toast fellur á Toast.show þegar borðið er ekki til (síminn). Breytir þú 511 → keyrðu test/tilbuin-simi.test.cjs líka.

- **17.11.2026** — 17.11.2026 (kóðarýni): Tilbúin verk (515) eru stjórnandans eins í öppunum — 261 ákveður við keyrslu úr rólu innskráðs notanda (window.__hubNotandiP, rola 'Admin') hvort flipinn sést og er fremstur (síðan 12.12.2026 er Anastasia fremst, `stjornandaFremst: 'anastasia'`, og Tilbúin verk næst, `stjornandaLika`; stjórnandasíður eru í `STJORNANDA_SIDUR`: tilbuin-verk, anastasia, dagbok); síðuvalið er sameiginlegt og er ekki snert. Starfsmaður opnar Þjónustuborðs-appið á borðinu eins og áður (sannreynt í vafra með báðum rólum).

- **18.11.2026** — Regluhamir á Þjónustuborðinu (368): sérsniðinn hamur í `thjonustubord5.hamir` má bera `regla` = { merki: [nákvæm merki, t.d. `ham:hmbhthj01`], forskeyti: [merki sem byrja svona, t.d. `bh:`], kunni: [nafn kúnnans byrjar svona], titill: [orð í titli], samthykki: true (sýna líka það sem bíður svars eigandans), lysing: texti í „Breyta ham“ }. `reglaTekur()` í `iHamGrunnur` metur hana við teikningu — EKKERT er skrifað á málin. Reglan er ekki í ritlinum: `M(id)` les hana og `ham-vista` ber hana óbreytta áfram (annars hyrfi hún við „Breyta ham“). Fyrsti slíki hamurinn er „Brunahólf“ (id `hmbrunaholf1`, eigandi Agnar; ósk hans 18.11: „sér Ham … bara á Agnari sem er bara fyrir verkefnin í Brunahólf“). Hamir með `eigandi` standa nú næst á eftir „mitt vinnuborð“ í `hamaListi()` — stikan skrunar og sérsniðnir hamir aftast voru utan skjás (mælt: „BH · Þjónustubeiðnir“ sást ekki hjá Agnari). `hamirHtml` og hamavalið í „+ Nýtt mál“ sía nú líka á `hamSest`, svo hamur annars starfsmanns sést hvergi. PÓSTHÓLFIÐ: `regla.felag` (`brunaholf`) tekur mál sem bárust í pósthólf félagsins. Anon les ekki `email_digest.account` fyrir Brunahólfs-póst (RLS), svo borðið les sýnina `v_thjb_felag` (id + felag, `sql/2026-11-18_v_thjb_felag.sql`) í `load()` og geymir í `S.felag`; sýnin les viljandi fram hjá RLS og Agnar samþykkti hana sérstaklega 18.11.2026. Bregðist sóknin stendur síðasta svar og reglan fellur á merki, kúnna og titil.

- **20.11.2026** — 20.11.2026 — Borðið teiknar EKKI nema sýnin sé virk: render() hættir strax á `!v.classList.contains('active')` (368), en opnaHam/opnaEiningu skila SAMT true. Kallandi utan borðsins (t.d. Alheimsleitin 56) sem treystir á skilagildið heldur að hann hafi opnað eitthvað — en ekkert gerist og notandinn fær enga skýringu. Opnaðu borðið FYRST (smelltu á .vnav-btn[data-view="verkbord"]) og keyrðu aðgerðina á eftir, með endurtilraun; opnaMal gerði þetta alltaf, hinar tvær ekki. 368 flytur nú líka út hamir() og einingar() (úr MODS/hamaListi) svo leit og önnur viðmót fái heiti ALLRA hama og eininga — ekki aðeins þeirra sem eru teiknaðar. Skugga-rótin (root()) er ekki tengd fyrr en render() hefur keyrt einu sinni, svo listar sem lesa af skjánum eru tómir á ferskri hleðslu. (js/patches/368-thjonustubord5.js, js/patches/56-global-search.js)

- **21.11.2026** — 492-adalmal.js:152 — loadAf() keyrir aðeins ef OPIÐ adalmal-mál finnst: án yfirlits sést hvorki „Tilbúið til afgreiðslu" né aðgerðatakkar (akv krefst S.af.leyfi===true, :531, sem er null þar til þjónn svarar).

- **21.11.2026** — 492:787 (og 491) setja inline display:none á ALLAR sýnur. Kjarnans switchView víxlar aðeins .active (modal.js:401) og .view.active er án !important → sýn sem birtir sig ekki sjálf verður hvít. 166:571 hreinsar display='' viljandi.

- **21.11.2026** — 511-bord-afgreidsla.js:97 — röð með tegund sem vantar í TEG (:29) fellur þegjandi úr listanum. Ný tegund þarf TEG + FLOKKAR + FLEIRT í sama skrefi, annars kastar samantekt() (:385) og tekur teikningu borðsins með sér.

- **21.11.2026** — 511: þrjár ólíkar slóðareglur á sömu gögnum — opnaHtml (:66) tekur https: og /-slóð, mynd (:78) AÐEINS https:, dyraSlod (:285) aðeins tel: eða /-slóð. Dyr með algildri https-slóð verða að engu án skilaboða.

- **21.11.2026** — 448-tolvupostar.js:124/128 — limit(1000) á email_digest (60 d) og á email:%-málin, raðað desc: fari málin yfir 1000 týnast ÞAU ELSTU úr S.mal, þræðir missa málið sitt og afgreitt birtist aftur í „Bíður svars".

- **21.11.2026** — 448-tolvupostar.js:114 — load(thvinga) notar aldrei thvinga; sé sókn í gangi fæst HÚN til baka. „Þegar svarað"-vörnin í senda() (:396-400) getur þá dæmt út frá gögnum sem voru sótt fyrir gmail-ingest.

- **21.11.2026** — _radgjafinn.cjs:498 — stadfesta() hendir atriði sem vitnar í auðkenni utan til-settsins, sem er byggt á því sem safna() NÁÐI: hluti sem brást (omaelt) tekur ráðin sín með. Peningaráð þarf MAELD-heimild (:529).

- **21.11.2026** — _radgjafinn.cjs:600 — skrifa() skilar {sleppt} (ekki villu) ef ↻ kemur innan BID_MIN=5 mín. eða morgunskrif innan 60 mín.: „ekkert gerðist" er rétt hegðun. prufa:true notar eigin lykil OG eigin lás.

- **23.11.2026** — 218 og 88: hreint slug-hash (#markmid, #vorur) er djúptengill. Ræsing má ekki kalla switchView('sala') yfir það, og 218 má ekki skrifa hashið yfir þegar view-ið er þegar til. 514 sækir /api/bh-toki aðeins þegar /api/hub-adgangar segir authed.

- **24.11.2026** — App-lyklar koma úr AppProfiles (261 APPS), ekki föstum lista. Iframe-síða fær #f-<lykill> með replaceState svo bakk (277) stoppi á henni. data-app-vaktin í 316 horfir aðeins á class á body. .view padding í appham er mæld í 353.

- **24.11.2026** — Aðalappið á scope /pwa/ svo /app/<lykill>/ rekist ekki á það. Setja upp inni í uppsettu appi opnar Chrome (intent, ekki target=_blank). Botnstika færist (data-stika botn/efst/vinstri/haegri) og 353 mælir fyllingu eftir stöðunni. −/%/+ í hausnum kallar AppPageZoom.setS. theme_color er #000000. (js/patches/261-app-profiles.js, js/patches/333-app-page-zoom.js, js/patches/353-simi-krom-zoom.js, js/patches/354-opp-styribord.js, js/patches/528-simi-rammi.js, netlify/functions/app-manifest.js)

- **24.11.2026** — Sími í venjulegum Chrome-flipa (ekki uppsettu appi), líka Skjár á 980 px: #_sz-step er aðeins í app-haus. Á aðalsíðunni er Passa-röðin eina stærðarstýringin. slokk-phone-dev núllar --sidebar-w, tekur hliðarstikuna út úr flæði og lætur sýnina fylla breiddina. Appelsínugul glóð undir borðanum er slökkt án miðils. Spjall, myndavél, SPYRJA og EN sitja í #_simi-dock. (js/patches/528-simi-rammi.js, js/patches/366-fljotandi-stafli.js, js/patches/524-simi-adgerdir.js, index.html)

- **24.11.2026** — Á síma (líka ≤1100 px) er appelsínugula glóðin í background á .bb-face (kopar-mjott), ekki aðeins ::after. Haus-hnapparnir (Aa, sýn, stíll) eru í flex-röð. Kröfuhausinn er dálkur án undirlínu. Teikningastikann fyllir breiddina. (js/patches/528-simi-rammi.js, js/patches/401-fljotandi-rod.js, js/patches/376-teikning-ur-teikningaglugga.js, index.html)

- **26.11.2026** — 26.11.2026: ný iframe-síða apex-starfsmenn (📍 Apex, touch: true) í PAGES 261 → kjarni.vercel.app/kjarni/skraning/starfsmadur (Ajour-líkur starfsmannahamur). insertOnce __apex1/__apex2 setur hana á eftir br-nlsh í xfirestarters og xfirestartersen; flöggin í FLOGG í audit-app-sidulisti. Kjarni leyfir rammann (frame-ancestors *.netlify.app). Prófað á deploy-preview: ramminn teiknast 411×772. (js/patches/261-app-profiles.js)

- **01.12.2026** — 545 símaskjár rekstrarfélags (Tafla/Kort, lárétt tafla, grunn-afsláttur, botnpúði) snertir hvorki flipa, borð né #routing.

- **03.12.2026** — Samstillt við Charlize 03.12.2026 — 15 nýjar, 2 leiðréttar

- **07.12.2026** — 549 (07.12.2026): Úðakerfisþjónusta (#kerfi-vatnsudakerfi) og Stigleiðsluþjónusta (#kerfi-stigleidsla) eru nú síður á ársskoðunarsniði — Thjonustuskra.buaTil úr 385, gögn úr v_thjonusta_stada, skrif um thjonusta_setja. Hnapparnir standa í hliðarstikunni á eftir Slökkvikerfis skoðun: 68 ORDER þekkir þjónustusíðurnar fjórar (vistaða röðin sidebar_order á þær ekki), 391 telur þær í Viðskiptavini svo hópheitið veltist ekki í Skoðanir, 244 gefur dropa og stiga. Sömu lyklar og áður, svo Binni-appið (261 PAGES) opnar nýja sniðið. (js/patches/549-kerfi-thjonustulisti.js, js/patches/68-sidebar-reorder.js, js/patches/391-hlidarstika-midar.js, js/patches/244-sidebar-svg-icons.js)
- Yfirsýn 523, kortið „Tekjur <ár>“ (`virdiHtml`; leiðrétt 24.12.2026: hér stóð „Unnið í <mánuði>“ (`samtalsHtml`)): tveir tenglar í `.yr-fms` — „Rekstrarskýrsla →“ (brunaholf.netlify.app/rekstur, nú með „Þetta ár“/„Síðasta ár“) og „Fjármála-yfirlit →“. Þriðji, „Gagnagrunnur →“, er á kortinu „Á leiðinni inn“ (`leidinniHtml`) [C#3320]. Yfirsýnin er í shadow DOM: prófa með `el.shadowRoot.querySelectorAll('.yr-fms a')`, ekki `document.querySelector`. LIVE b33a6896 (11.12.2026). [C#3277]
- Yfirsýnin (523) er í fjórum lögum, Rekstur | Gögn | Kerfi | Klára (mælt 24.12.2026): valið er per mann í Vidmot `bord.yfirsyn.lag.<nafn>`, undirlögin teiknar `556-yfirsyn-log.js` (`window.YfirsynLog`) úr EINU kalli, `/api/kerfisyfirlit`. Sækja-takkar fara um `Samstilling.keyra(id)` í 420. Röndin teiknast ekki fyrir Lotu: prófaðu með `YfirsynLog.html('gogn')` í stjórnborði vafrans. [C#3224]
- `kerfisyfirlit.cjs` les aðeins; eina skrifið er dagleg mæling bókhaldsgangsins í `app_kv['yfirsyn_bokhald_saga']`. BH `/api/bok-stada` krefst Admin-köku, svo kaka notandans er send áfram með tómum `x-hub-toki` (tóki gengur framar og er ekki stjórnandi). [C#3234]
- Morgunskýrsla (565): listinn er AppSettings `morgunskyrsla.atridi` = [{id,t}], opnast úr Stjórnstöð (553). `lesaMorgunskyrslu()` í `_radgjafinn.cjs` les hann og 565 sýnir svörin úr `nyjast.morgunskyrsla` (kóðinn lesinn 24.12.2026). [C#3729]
- Dagbók (581, `#dagbok`): aðeins stjórnandi; KVEIKJUR í grunninum skrifa, skráin les. Ber líka innskráningar og aðgangsbreytingar, sameiningar, ný villufingraför og „Ókláruð"-regluna `skyrsla` (skýrsla án reiknings). Óþekktur flokkur birtist sjálfur undir eigin heiti (`FLOKKAR` gefur aðeins merki og tákn); reglur „Ókláruð" búa í rpc `dagbok_oklarad()`. [C#4815]
- Dagbók 581k (30.12.2026): Brunastál C eftir listasíðumynstrinu, þröngt/breitt ræðst af gámnum (`@container dg`, 860 px), síur standa í slóðinni sem undirslóð ÁN „=“ (`#dagbok/flokkur:…/dagar:30/villur`; 218 og 235 láta hana í friði, 581 á hana ein), listinn er eitt Tab-stopp og `#view-dagbok` er á undanþágulista 313. Valið `dagbok.sia` í Vidmot er sameiginlegt öllum: skila því eins og það var eftir próf. Allt í `docs/DAGBOK.md`, kafli „Viðmótið frá 30.12.2026“.
- **Borð 368 byggir stílblaðið við ræsingu (13.12.2026):** skrár neðar í `index.html` (553, 562) eru ekki komnar þegar appið opnast beint á `#bord` — flipaslá Stjórnstöðvar birtist sem hráir takkar frá 07.12. til 13.12. Ný skrá með `X.css()` í `cssText()` verður að fara í `cssSafn()`. **Prófaðu alltaf bæði beint `#bord` og `/` → borð**, á byggðri útgáfu (`node build-dist.js`; lifandi síðan notar `_bundle-*.js`, svo skrárskipti á `js/patches/*` ná ekki í gegn).

- **16.12.2026** — Þjónustuverkstæði (190, 16.12.2026): takkinn „Vinnublöð N“ í haus borðsins (.sv-vbf, Vidmot verkstaedi.vinnublad) sýnir ÖLL félög með útklippu í vinnublad_utklippur — nýjasta efst, hluturinn opinn, merki Í vinnslu/Á dagskrá/Búið í ár/Utan borðsins og „sett inn dd.mm.“ (vbBord). Útklippan sést annars aðeins á spjöldum í vinnslu. Prófið test/verkstaedi-sonnun.test.cjs festir línuna sem velur milli yfirlitsins og mkBar+hólfanna.

- **24.12.2026** — Breytingar 16.–24.12. lesnar úr git. (1) `218`: síða sem er ekki SMÍÐUÐ enn er ekki óþekkt síða — smíðuð → þangað, hnappur í hliðarstiku → hann opnar, annars villuborðið; áður skildi `App.switchView` skjáinn eftir auðan (84 slóðir). Leitin (56) les síðuskrána. Vörður: tools/audit-sidur-til.cjs, próf: osmidud-sida; kallarinn er skráður með `logProblem('sida_ekki_til')`. 11 dauðar uppflettingar á `view-<x>` í 37 og 92 standa VILJANDI: lagfæring vekti takka sem senda áminningar og kreditfæra. [C#4821] (2) Ný app-síða (dæmi `br-multitool`, 23.12.) snertir PAGES, B48_PGMAP, `defaults` og `insertOnce` í 261 OG flögg-listann í audit-app-sidulisti. (3) Dagskráin (368): vikuflettingin ‹ · Í dag · › datt út og kom aftur 18.12. — „í dag" er aðeins til í viku 0; vikulistinn byrjar við 900 px. Spjaldið er teiknað í 368 en litað í 303, 507 og 535: breyttu öllum fjórum. (4) Brunahólfs-síða í ramma byrjar í 70 % í síma með krómskala ≥ 1,2 (333); vistuð stærð ræður. (5) „Í vinnslu" eftir „Sótt ✓" af verkstæði er leitt af afhendingunni í 476, ekki skrifað (269/122/268 lesa það).

- **24.12.2026** — Síðuleitin (56) sýnir hvern áfangastað einu sinni: sameina() er hreint fall sem hópar á stadur (v: sýn, u: slóð, hamur:, eining:). Síða sem er falin úr valmynd á ÁFRAM að finnast, neðst og merkt Ekki í valmynd. Eftirlitslínurnar (588) eru systkini #ky-main og #ars-main, ekki börn, svo 166 og 153 teikna þær aldrei burt. „(stilla)“ á hraðtenglum (46) sat fast því AppSettings hleðst á eftir skránni; áskriftin er nú reynd aftur. (js/patches/56-global-search.js, js/patches/588-eftirlitslinur.js, js/patches/46-quick-links.js)

- **24.12.2026** — Samstillt við Charlize 24.12.2026 — 7 nýjar, 9 leiðréttar

- **25.12.2026** — Teikningin sem lag í bakk-röðinni (24.12.): Bílstjóri (219) og bakk-listinn (276) loka einu í einu, valmynd → Herbergi → 3D → glugginn, og Bílstjóri opnar með Companies.opnaTeikningu (nafn og tæki fylgja). App-hlekkur á TurboPaint (261) fer um TurboPaintBru. Úttekt án reiknings á 368 les nú líka brunakerfisskýrslur 30 daga og eldri (brunaAnReiknings); felldur reikningur og hrein vörusala fela ekki lengur órukkaða úttekt.

- **25.12.2026** — Þjónustuborð, röðin Checklisti | VIP (368, 25.12.2026): Vidmot bord.efst.h (Agnar dró 21.11 í 1142) takmarkar aðeins .mod — hægri dálkurinn (VIP-vakt .vipm-post + VIP-mál .mod) er hærri en Checklistinn og teygði röðina í 1775 px með 889 px auðu undir Checklistanum. Nú (container >=1101 px) ræður Checklistinn hæðinni (hámark --rod3h, gólf 760 px aðeins meðan hægri dálkurinn hefur opið VIP-mál eða VIP-vakt) og hægri dálkurinn fyllir hana og skrunar innan síns kassa (contain:size + flex; aðeins OPIÐ .mod vex). Dráttarhandfangið .efst-hgrip mælir efni aðeins af vinstri .mod. Mælt á lifandi borði: 1600 px 886/886, 1920 px 846/846, samanbrotið VIP-mál og bæði samanbrotin í lagi, <=1100 px óbreytt. Vistuðu stillingu Agnars var EKKI breytt. Gildra: þjónustuverkamaðurinn (SW) þjónar lifandi bundle — afskrá hann og hreinsa caches í prófunarvafra áður en route-yfirskriftir virka. (js/patches/368-thjonustubord5.js) [C#5335]

- **27.12.2026** — 27.12.2026: Skynjarar á teikningu (593) er efsta lagið í LAYERS í 276 og fyrsta athugun í popstate í 219. Nýr skjáfylliflötur er skráður þar, aldrei með eigin history.pushState: 276 sér þá ekki lagið og lokar glugganum undir í staðinn.

## Lærdómur
- **28.12.2026** — Tekjukortið í Yfirsýn (523, `virdiHtml`) býr í shadow DOM: `document.querySelector` finnur tengla þess ekki. [C#4873]
- **28.12.2026** — Samstillt við Charlize 28.12.2026 (reglur frá 24.–28.12.) — 1 nýjar, 0 leiðréttar.
- **28.12.2026** — „✓ Í vinnslu“ hjá bílstjóra merkir aðeins heimsóknina og býr ekki til skýrslu (6c23c39f, 219). [lotuúttekt 28.12.]

- **28.12.2026** — Útrunnin innskráning í opnum flipa gefur 401 sem leit út eins og tóm gögn; frá 26.12.2026 kemur rauð rönd „Skrá inn aftur“. Tómur listi er ekki sönnun um engin gögn. [C#4905]

- **28.12.2026** — Takkinn „Aðgerðalisti“ á Rekstrarfélög (175, saekjaAdgerdalista) býr til CSV úr sömu gögnum og „Allar byggingar“; rekstrarfelog-uttektir.xlsx er ekki birt (SKIP_FILES í build-dist.js) en er enn í opna repóinu. [C#4917]

- **30.12.2026** — Listinn í Afgreiðslu Stjórnstöðvar (553, .sj-ql) er flex-dálkur með max-height, svo línurnar (.sj-q) þjöppuðust í min-height 44 px og titlar og aldur klipptust: mælt 83 af 83 línum í 390 px og 1600 px. Lagað með flex:0 0 auto á .sj-q (553f). Regla: barn í skrunandi flex-dálki fær flex:0 0 auto. Mæling: scrollHeight > clientHeight á hverri línu. Í prófi er #view-bord sjálft skuggahýsillinn (getElementById('view-bord').shadowRoot) og tilbúin verk hlaðast fyrst þegar flipinn Afgreiðsla er opnaður. (js/patches/553-stjornstod.js)

- **30.12.2026** — Bílstjóraspjaldið (219) ber data-bs-stadur = fyrirtaeki.id og 444 les það. Áður var kennitalan lesin úr hausnum og fyrsta félagið tekið, svo „Síðast farið“ og „Í vinnslu“ gátu lent á systurstað. Nýtt data-merki á hnút: gáðu fyrst hverjir lesa það; [data-co-id] er skreytt af 237 og 238.

- **30.12.2026** — Opið mál án assigned_to sést á engu borði. Tvö pósterindi sem biðu svars Agnars lágu þannig í 8 og 23 daga. Við yfirferð borðs: teldu opin mál án eiganda og settu þau sem bíða svars hans á hann með merkinu skilabod (innan þaksins, 8).

- **30.12.2026** — Bjallan (48) og Stjórnstöðin (61) bera sömu reglu um lágar birgðir og erLagt í 36: magn við eða undir lágmarki, ótalið og „Nýjar vörur“ teljast ekki. test/birgdir-lagmark-sia.test.cjs fellur víki þau frá henni.

- **30.12.2026** — Fyrirtækjaprófíll (500): spjaldi sem fær data-p2t dettur niður fyrir flipana (order 9) nema order-reglur hausspjaldanna beri !important. Skjáskot Agnars 30.12 sýndi flipa ofan við spjöldin; það tókst ekki að endurskapa, aðeins þessi eina leið fannst og var lokuð. (js/patches/500-profill-i.js)

- **30.12.2026** — Öpp-flís sem opnar brunaholf.netlify.app/?embed=1#<flipi> lendir þögult á sjálfgefna flipanum sé flipinn ekki kominn í loftið: sameina OG birta mark-flipann á undan flísinni (mælt 24.08.2026 með Skýrslu-stöðinni).
