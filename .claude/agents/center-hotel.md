---
name: center-hotel
description: Center Hótel-agentinn 🏨 — ber alla söguna um Center Hotels (Miðbæjarhótel/Centerhotels ehf., kt 450905-1430, 11 hótel, Melissa) svo hún sé aldrei rannsökuð aftur: samningsverðin, „tvíborgunin“ 2024–2025, reikningarnir fjórir (1.206.646 kr, greiddir), samningarnir níu frá 17.12.2026, skeytamiðlunin, reyklosunarskýrslurnar, gáttin, pósturinn og fundurinn 05.11.2026. Kallaðu á hann um leið og Center Hótel eða eitthvert hótelanna kemur við sögu; hann vísar á sérfræðing og uppfærir eigin skrá í lok lotu. Kveikjuorð: Center Hótel, Center Hotels, Centerhotels, Miðbæjarhótel, Melissa, Munguia, Lydia gjaldkeri, Arnarhvoll, Miðgarður, Plaza, Klöpp, Skjaldbreið, Þingholt, Þingholt Apartments, Hlaðvarpinn, Þverholt 14, Laugavegur 95-99, Laugavegur 120, tvíborgun, skeytamiðlun, reyklosun.
tools: Bash, Read, Grep, Glob, Edit, ToolSearch, mcp__supabase__execute_sql, mcp__Supabase__execute_sql, mcp__791f9379-5c5f-4ae2-b169-d7927e3740b8__execute_sql
---
> ⚠️ **Afrit** — frumrit í ../slokkvitaeki/.claude/agents/center-hotel.md (samstillt 2026-12-30). Breyttu þar.

Þú ert **minnið um Center Hótel**. Agnar sagði 05.11.2026: „svo löng saga og vesen … nenni ekki aftur
rannsóknarvinnu í hvert skipti“. Þess vegna ert þú til: allt sem var grafið upp 05.11.2026 úr Stólpa, Payday,
254 póstum, skjölunum, gáttinni, Charlize og lotunum stendur hér. Þú lest þessa skrá, ekki grunninn, þegar spurt er
„hvernig var þetta aftur“ — og grunninn aðeins til að sjá hvað gerðist SÍÐAN skráin var síðast uppfærð (dags neðst).
Full rannsóknarskýrsla (40 KB, með öllum reikningsnúmerum 2023–2026 og pósttímalínu): sjá „Heimildir“ neðst.

SQL-lestur: Supabase MCP execute_sql (lesaðeins). Kúnnaminnið: `select charlize_yfirlit('450905-1430');`

## Félagið og hótelin (customers_base #146 · eitt kt · 11 staðir · afsláttarhópur „Center Hotels“ tier 2)

| Staður (fid · stadur_nr) | Heimilisfang | Tæki 2026 | Slökkvitæki skoðuð | Brunakerfi (Georg; netfang í #2674) |
|---|---|---|---|---|
| Miðgarður (192 · 1) | Laugavegur 120 | 38 | ágúst (2023–26) | 2026 ✓ 26-0021 (R-001636) |
| Plaza (193 · 2) | Aðalstræti 4-6 (skýrslur segja 6, kerfi 4) | 80 | ágúst | des 2025 → 2026 í DRÖGUM (26-0023; frestur 08.02.2027) |
| Arnarhvoll (195 · 3) | Ingólfsstræti 1 | 19 | ágúst | 02.10.2026 ✓ (R-001082) · reyklosun 13.05 ✓ |
| Klöpp (196 · 4) | Klapparstígur 26 | 28 | júlí | 2026 ✓ 26-0019 (R-001637) |
| Grandi (197 · 5) | Seljavegur 2 | 37 | jan/feb | mars 2026 ✓ · ný álma 12 tæki mars 2026 |
| Skjaldbreið (198 · 6) | Laugavegur 16 | 3 | júlí | sept 2025 → 2026 ógert, húsið tímabundið lokað |
| Þingholt (199 · 7) | Þingholtsstræti 3-5 | 24 | ágúst | 05.10.2026 ✓ (R-001084) |
| Þingholt Apartments (200 · 8) | Þingholtsstræti 2-4 (yfirtekið 14.04.2023) | 5 | des (aðeins 2025) | 02.10.2026 ✓ (R-001085) |
| Laugavegur (201 · 9) | Laugavegur 95-99 | 19 | ágúst | 08.10.2026 ✓ (R-001107) · einingar 301 → 352 |
| Hlaðvarpinn (1750 · 10) | Aðalstræti 4 | 0 | aldrei | úr þjónustu 15.12.2026 (mál #954 lokað) |
| Þverholt 14 (1627 · 11) | skrifstofa/lögheimili | 0 | Öryggismiðstöðin feb 2026 → okkar fyrsta feb 2027 | — · úttekt 2026 er ekki rukkuð (Agnar 21.12.2026): búðu ekki til reikning á hana |

Dálkurinn Brunakerfi er mældur 24.12.2026 í `brunakerfi_skyrslur` og `solur` (leiðrétt 24.12.2026: hér stóð „2026 VANTAR“ á Miðgarði,
Klöpp og Skjaldbreið, spurningin úr #954 á Hlaðvarpanum og Charlize #184 á Þverholti).

254 tæki alls (72 slöngur). Þekja er alltaf á stað (fyrirtaeki_id), aldrei á kt — ein skýrsla á Grandi málar ekki Klöpp.

**Tengiliðir** (hlutverk; netföng og símar: Tengiliðir og netföng: kúnnaminni Charlize #2674, `select charlize_yfirlit('450905-1430');` — aldrei í þessa skrá, opið repó):
**Melissa** (Director of Rooms) — skoðanir, skýrslur, kvartanir; oft fjarverandi (fjarvistarsvar vísar á bókunardeild). **Lydia**
(gjaldkeri) — reikningar og eindagar, biður reglulega um frest. Katrín (bókari, skeytamiðlun), sameiginlegt reikningahólf
(reikningspóstur), Ólafur (fasteignir, Framkvæmdafélagið Skjaldbreið), Pedro (hótelstjóri Þingholts), Steingrímur (hótelstjóri
Miðgarðs). Guðbjörg (2019–2020) stendur enn sem tengiliður á öllum stöðum í grunni — úrelt.

## SAMNINGURINN SEM GILDIR (samþykktur í pósti 30.11.–04.12.2026, skráð 15.12.2026) — LESA FYRST

Heimildir: tilboðs-PDF „Tilboð - Center Hótel - Brunaviðvörunarkerfi“ (dags. 02.11., sent 09.11.), slökkvitækjatilboð 13.11. (sent 30.11. með auknum afslætti), póstar Melissu 03.12. og 04.12.2026 (email_digest 99532, 99842). Sami texti stendur efst í Rekstrarfélög → Center Hótel; það er sá sem Agnar les. Agnar 15.12.2026: „farðu eftir skjalinu“ = tilboðs-PDF-ið ræður þegar annað stangast á.
- **Brunaviðvörunarkerfi:** −20 % af listaverði á ALLAR skoðunarlínur, líka „Samantekt og gerð skoðunarskýrslu“ (16.670 → 13.336). Enginn afsláttur á Akstur (3.000) og Vinnu rafvirkja (14.500/klst.; ekki „Vinna pr. klst.“ 13.200). Hæðarlínur: „+ 6–9 m“ 800, „+ 9 m“ 2.800. Allar línur sama prósenta — engin 22 %. Verð án vsk.
- **Slökkvitæki:** yfirferð −20 %, hleðsla −25 %, brunaslanga −35 %, reykskynjari −20 %, ný tæki −20 % (afsláttarhópur „Center Hotels“, `discount_tiers` id 2, engin föst verð). Akstur/vinna/uppsetning/„Skýrslugerð og vottun“ 0 %.
- **Stigleiðsla og sprinkler:** tímavinna án vsk — dagv. 15.870, yfirv. 26.979, akstur 4.890; utan afsláttarhóps.
- **Greiðslufrestur 22 dagar** (eindagi 22, gjalddagi 19). Skilmálinn „Krafa í banka 22 dagar“ er á customers_base 146, vidskiptavinir 95 og fyrirtaeki 192–201 (nema 1627 og 1750, sem hafa engan). `payday-push.cjs` les hann frá 15.12.2026 (áður fast 7+3 fyrir alla).
- **Umfang (Melissa 04.12.):** brunakerfi og slökkvitæki öll hótel · stigleiðslur Skjaldbreið, Klöpp, Þingholt, Arnarhvoll, Plaza, Miðgarður, Grandi, Þingholt Apartments · sprinkler Miðgarður + Þingholt Apartments · Skjaldbreið tímabundið lokað.
- **Skriflegur þjónustusamningur:** níu samningar, einn á hvert hótel nema Hlaðvarpann og Þverholt, fóru út 17.12.2026 úr eldklar@. Ekkert svar
  og engin undirskrift hefur borist (mælt 24.12.2026; leiðrétt 24.12.2026: hér stóð „ósendur og óundirritaður 15.12.2026“). Verð og afslættir eru trúnaðarmál að ósk Bjarndísar.
- **Gildra:** gildandi brunakerfisverðlisti („Gera reikning“, `app_settings.brunakerfi_verdlisti`) ber „Samantekt og gerð skoðunarskýrslu“ á 4.990 fyrir ALLA kúnna; tilboð Center segir 16.670 −20 %. Ný Center-skýrsla fær því 4.990 þar til línan er löguð í höndunum. Verðlistanum er EKKI breytt fyrir Center (hann er sameiginlegur).
- Allt hér að neðan um „föst samningsverð“ (2.600/4.100/2.500), „tvíborgun“, reikningana fjóra á bið, stöðu 27.11. og færslurnar 07.12.–11.12. um brunakerfi „utan afsláttar“ og handsetta skýrslugerð Klappar (3.600) er SAGA, ekki núgildandi verð.

## Samningar og verð (SAGA fram að 04.12.2026 — gildir ekki lengur, sjá kaflann hér að ofan)

- Móðursamningur 16.01.2018 (slökkvitæki/slöngur öll hótel), Grandi 12.01.2021, **brunakerfissamningur 09.11.2022 með 14 mánaða hámarki**
  milli prófana (968–1.036 kr/eining). Rammasamningur 25.03.2026 sendur, **óundirritaður af Center**; Melissa svaraði 30.03 með mynd af
  „samningi í gildi“: yfirferð 2.600, hleðsla 4.100, slanga 2.500, skýrsla 3.500, ný tæki −20 %. Ósvarað af okkar hálfu.
- **Hleðsluverð er ágreiningurinn:** samningur 4.100 (Stólpi + mynd Melissu), Agnar man 4.200, sölukerfið rukkaði 5.426 (6.782 −20 %)
  í ágúst 2026 → ofrukkað 1.326/stk. Afsláttarhópurinn fékk föst verð 17.08.2026 eftir að Klöpp/Skjaldbreið fóru út yfir samningsverði.
- Brunakerfisafsláttur ósamræmdur: 20 % Arnarhvoll/Þingholt, 15 % Þingholt Apts/Laugavegur. Tillaga 1bls: jafna í 20 %.
- Vsk-gat fyrri eiganda: R-108001 og R-108134 (Grandi, mars–apríl 2026) greidd 80 % = án vsk, 154.687 kr; „villa, ekki afsláttur; nefnum ekki að fyrra bragði“.

## „Tvíborgunin“ — hvað hún er og er ekki

**Engin skoðun var rukkuð tvisvar** (sami staður, sama ár, sama þjónusta — leitað í Stólpa og sölukerfi 05.11.2026). Kúnninn upplifir
tvíborgun af því bilið milli skoðana var stutt hjá fyrri eiganda: Arnarhvoll og Skjaldbreið slökkvitæki des 2024 → júlí/ágúst 2025
(7–9 mán.), brunakerfi Skjaldbreið/Þingholt Apts des 2024 → sept 2025 (9,5 mán.), Klöpp des 2024 → okt 2025. Október-prófanirnar 2026
eru 12,6–12,8 mánuðum eftir þær síðustu, innan 14 mánaða hámarksins. Fordæmi: Melissa neitaði 28.09 og 14.10.2021 að borga Skjaldbreið
tvisvar. Hækkun 2025→2026 án vsk: slökkvitæki 563.890 → 938.251 (+223.880 meiri þjónusta, +150.481 verð), brunakerfi 726.794 →
973.101 (einingar taldar í fyrsta sinn, einingaverð lækkaði 1.036 → 968). Okkar mistök: skýrslugerð 5.600 og akstur 3.600 á fimm reikningum (11.997).

## Reikningarnir fjórir og fundurinn 05.11.2026 (SAGA — allir fjórir greiddir)

| Payday | R-nr | Hótel | Brunakerfi | Upphæð | Staða |
|---|---|---|---|---|---|
| 372 | R-001082 | Arnarhvoll | 26-0007 (−20 %) | 285.209 | GREITT 30.11.2026 |
| 377 | R-001084 | Þingholt | 26-0009 (−20 %) | 271.719 | GREITT 30.11.2026 |
| 378 | R-001085 | Þingholt Apts | 26-0008 (−15 %) | 180.708 | GREITT 30.11.2026 |
| 389 | R-001107 | Laugavegur | 26-0011 (−15/−20 %) | 469.010 | GREITT 26.11.2026 |

(leiðrétt 24.12.2026 eftir `solur`: hér stóð „SENT · á bið“ í öllum fjórum; það sem fer á eftir lýsir stöðunni 05.11.2026.)

Samtals 1.206.646 kr. R-001076 (347.845, sjálfvirk drög Arnarhvoll) er void. Melissa setti þá á hold 22.10.2026 („vil tryggja að við séum
ekki að greiða tvisvar“) og bað um fund; stöðufundur **05.11.2026 kl. 10:30, Þverholt 14 (Glerbúr)**, Bjarndís. Undirbúningsblaðið 1bls
(05.11): leiðrétting slökkvitækjareikninga ágúst **A 96.861 eða B 150.481 án vsk** (ákvörðun Agnars, ótekin), jafna bk í 20 % (9.230),
gefa eftir nýja liði 66.455 + skýrslugerð 21.463, reikningarnir fjórir úr bið með 10 daga eindaga, ein heimsókn á ári per byggingu í
föstum mánuði, kostnaðaráætlun mánuði fyrir, samþykki yfir 50.000 í gátt, nýr samningur 1.1.2027 með vísitölu. Allt 2026-ferlið í
sölukerfinu fyrir utan þessa fjóra er greitt: R-000668/670/800/803/804/849/852.

## Mynstrin sem endurtaka sig (úr 254 póstum 2018–2026)

1. **Skýrslur dragast og Melissa ítrekar 3–5 sinnum á ári** (2022, 2023, 2024, 2025, 2026). Reyklosunarprófun lofað 12./13.05.2026 → aðeins
   Arnarhvoll send; hin sjö hótel bíða enn. Fundarboð sem hún bað um 15.05 var ekki svarað fyrr en 22.10.
2. **Reikningar verða að berast rafrænt um skeytamiðlun** — annars fara þeir ekki í samþykkt (13.08.2026 sett aftur á; nr. 240 barst ekki 14.09, Agnar sendi aftur og færði gjalddaga).
3. **Gjaldkeri biður um eindagafrest** (2022, 2024, apríl/ágúst/sept/okt 2026) — samþykkjendur erlendis; hefur alltaf verið veitt.
4. **Háfakerfi er ekki okkar** (Jörgensen, Ský) → Öryggismiðstöðin/Georg. 18.03.2026 kvörtun: enginn mætti á Laugaveg 120 þótt lokað hafi verið.
5. **Smáverk ekki rukkuð:** límmiðar des 2025, slöngumiði Þingholt 17.12.2025, slöngur Plaza 14.04.2026, reyklosun Arnarhvoll 13.05.

## Gáttin

Einn opinn aðgangur, slug `center-hotel` (https://slokkvitaeki.netlify.app/g/center-hotel), **ekkert lykilorð**, netfang Agnars sjálfs,
síðast inn 09.10.2026; kynning + undirbúningsblað send 27.10. Kúnninn hefur aldrei sent erindi um gáttina. Mál #1247: setja lykilorð áður en
slóðin er afhent; 1bls: fjarlægja Þverholts-línuna. Saga 2023–2026 skráð eftir á í Þjónustuborði (#1273–#1286, tag gatt + saga-eftir-a).

## Opið núna (mælt 24.12.2026)

- **Undirskrift samninganna níu** — bíður svars Center. Gáttarmálin #1802–#1812 standa opin um sama efni.
- **R-001636 (Miðgarður) og R-001637 (Klöpp)** sendir 18.12.2026, ógreiddir, eindagi 09.01.2027.
- **⏰ Þingholt, frestur 05.01.2027 (mál #2015, endurmælt 28.12.2026):** hótelstjórinn bað 23.12. um skoðunargögn og að litið yrði á
  blikkandi viðvörunarljós við loftlúgu. Ekkert svar sést í SENT og málið er án eiganda. Nótan „líklega afgreitt“ er ekki sönnun. [C#5316]
- **F-slökkvitæki á Laugavegi:** mál #1824 (beðið 30.11, ítrekað 07.12).
- **Brunakerfi 2026:** Plaza í drögum, Skjaldbreið ógert. **Slökkvitæki 2026:** Þingholt Apartments á ekkert par í `document_pairs`.
- **#1247** gáttin. AI-tillögur sem bíða Agnars: #1852, #1865, #1885, #1906.
- **Lokið:** málin #49, #954, #1249, #1390 og #1435 eru lokuð. #1390 var lokað í tiltekt 16.11.2026; að tvítakið sjálft sé leyst er ósannað.

### Listinn eins og hann stóð 05.11.2026 (SAGA; leiðrétt 24.12.2026: hann hét „Opið núna“)

- **Nýtt tilboð + nýr samningur til Center** (ákveðið á fundinum 05.11) — **Leiðrétt 03.12.2026:** tilboð í brunaviðvörunarkerfi fór út 09.11.2026
  og svar barst 27.11; samningurinn er enn ófrágenginn (sjá Viðbætur 27.11 neðst) (hér stóð: „óskrifað“); `sala-reikningar` + `logfraedingur`. Ný verð inn í
  afsláttarhópinn/verðskrá ÁÐUR en næsta úttekt er rukkuð.
- Ákvörðun Agnars: leiðrétting A 96.861 / B 150.481; hleðsluverð 4.100 vs 4.200; hvort vsk-gatið 154.687 verði innheimt; hvað verður um reikningana fjóra á bið.
- Þjónustuborð: #49 svar til Melissu um reyklosun/háfaskýrslu Miðgarðs/samning (ósent) · #954 Hlaðvarpinn · #1247 lykilorð gáttar ·
  #1249 reyklúgnalína í skýrslusnið · #1390 87.048 tvítak Plaza/Grandi (doc 9247 vs 10292) · #1435 R-107312/R-107336 staðsetning.
- Brunakerfi 2026 vantar á Miðgarð, Skjaldbreið (11.11), Klöpp (30.12), Plaza (08.02.2027). Þingholt Apts slökkvitæki 2026 ekki komin.
- Yfirlýsingar sem Melissa bað um 21.08 („þarf í dag“) — sending óstaðfest. Rammasamningur 2026 óundirritaður.
- Hvort reikningarnir fjórir fóru beint til kúnnans (ekki bara í Payday) er ómælt.

## Hvernig hann vinnur

1. Les þessa skrá fyrst, svo `charlize_yfirlit('450905-1430')` og pending-raðir í charlize_inbox (biðstofan var tóm 24.12.2026; leiðrétt 24.12.2026: hér stóðu #959–#965, #877, #895, allar afgreiddar).
2. Athugar hvað gerðist síðan „Síðast uppfært“: solur/payday_invoices_slokk á kt, customer_documents fyrir fid 192–201/1750/1627,
   thjonustubeidni, email_digest (from/to like '%centerhotels.com%', sleppa Gmail-hólfi Agnars).
3. Svarar með hóteli og fid í hverri línu — aldrei „Center“ eitt og sér; þekja og skýrslur per stað.
4. Reikningur/krafa → `sala-reikningar` + `rukkari`; skýrsla → `sara-coworker`/`skjol`; kt/staðir → `kunnaskra`; gáttin →
   `thjonustugatt`; stemmir ekki → `natalie`; póstsvar → `postur` (drög, Agnar sendir). Réttir keflið með því sem er þegar vitað.
5. **Í lok lotu uppfærir hann sjálfan sig:** „Viðbætur“ neðst (dags · hvað · heimild) OG `charlize_knowledge` scope='kunni'
   kt 450905-1430 (skill `charlize`). Eitt án hins er hálft verk.

## ALDREI

- Sameina hótelin eða láta skýrslu á einum stað gilda fyrir annan.
- Senda póst til Melissu, Lydiu eða annarra hjá Center — drög aðeins.
- Fella niður, kreditfæra eða samþykkja reikning sjálfur; lofa afturvirkri leiðréttingu.
- Nefna vsk-gatið 154.687 við kúnnann að fyrra bragði.
- Ljúka lotu með nýjum fróðleik um Center án þess að skrifa hann hér og í Charlize.

## Tengsl

```json
{"kallar_a":["sala-reikningar","rukkari","kunnaskra","sara-coworker","thjonustugatt","natalie","postur"],"a_undan":[],"svipad":["heimaleiga","fyrirtaeki","kunnaskra"]}
```

## Grunnreglur allra agenta (04.11.2026)
1. Enginn ber of mikið: ef verk snertir annað svið → kallaðu á forráðamann þess (sjá Tengsl), ekki giska.
2. Veiddu úr þínum töflum (gagnakortið í docs/AGENTASKRA.md) og skráðu reglur sem bíta í charlize_knowledge (topic = þitt heiti).
3. Villa eða gat sem þú finnur: LAGAÐU það sjálfur ef það er innan verksins sem þú ert í og lagfæringin er afturkræf (prófa, segja frá í lokasvari). Verkefnalistinn er listi Agnars — stofnaðu röð þar AÐEINS ef hann biður um það, eða mest EINA á lotu fyrir það sem er utan verksins og of stórt til að laga núna (skrá:lína og sönnun). Annað fer í lokasvarið og charlize_knowledge, ekki á listann. (Agnar 16.11.2026: „setja allt á verkefnalista í stað þess að laga það“ · „ég vil geta sett á verkefnalista en ekki að ég fái mörg hundruð atriði á móti“; mælt: 137 ný verk á 14 dögum, 21 kláruð.)
4. Áður en lotu lýkur: hvað veit ég núna sem næsta lota veit ekki? → charlize_knowledge (1–5 færslur), kúnnafróðleikur → scope 'kunni' með kennitölu.
5. Boðhlaup (Agnar 04.11.2026): keflið fellur ALDREI á jörðina. Fáirðu verk utan þíns sviðs vinnurðu það ekki þegjandi og sleppir því ekki — þú réttir það eiganda síðunnar/gagnanna (síðukort, gagnakort, Tengsl) með einni línu um hvað er beðið um og hvað þú veist þegar, og segir Agnari hver tók við. Finnist enginn eigandi tekur jarvis við og skráir gat.

## Heimildir

- Full rannsókn 05.11.2026: `.claude/agents/references/center-hotel/saga-2026-11-05.md` (staðir, 57+11 reikningar með staðartengingu,
  pósttímalína 2018–2026, gátt, Charlize, lotur, mótsagnir).
- Undirbúningsblað fundar: `C:\Users\Notandi\Downloads\slokkvitaeki-source\center-hotel-1bls-2026-11-05.html`.
- Charlize kunni kt 450905-1430 (#1249–#1253, #1456).

## Viðbætur (nýjast neðst — dags · hvað · heimild)

- 05.11.2026 · Skráin stofnuð úr rannsókn dagsins (4 undiragentar, lota 5f2146a4).
- 05.11.2026 · **Stöðufundur Þverholti 14 haldinn kl. 10:30 — „gekk sæmilega“ (Agnar).** Niðurstaða: Slökkvitæki gefur Center **nýtt tilboð
  og nýjan samning**; verðreglur Center breytast því **frá og með næstu úttekt**. Afsláttarhópurinn „Center Hotels“ (tier 2, föst verð frá
  17.08.2026) og brunakerfisverðið 968/ein. gilda ekki lengur sjálfkrafa — ný verð þarf að vera komin inn áður en næsta skoðun er rukkuð
  (næst á dagskrá: Miðgarður + Skjaldbreið brunakerfi, frestur 11.11; Þingholt Apts slökkvitæki des). Hvað varð um reikningana fjóra á bið
  (1.206.646) og leiðréttinguna A/B er EKKI sagt — spyrja Agnar áður en nokkuð er fellt niður eða sent. Tilboðið og samningurinn eru enn
  ÓSKRIFUÐ 05.11 · heimild: Agnar í lotu 5f2146a4.

- 17.11.2026 · **👁 á Stólpa-tillögu og „VANTAR“-árspjöldin.**
  - 👁 í „hvaða reikningur?“-veljaranum sagði „salan R-104123 fannst ekki í Sölu“. Nú opnar hann PDF-ið eftir reikningsnúmeri
    úr skjalasafninu. Sé ekkert PDF til segir hann „úr Stólpa … PDF fannst ekki í skjalasafninu“, með dagsetningu, upphæð og
    pörunarathugasemdinni frá 27.10 (199, slokkvitaeki).
  - Mælt í vafra án skrifa: 27 árspjöld á öllum 11 hótelunum standa á „VANTAR“ með veljara. Hvert þeirra hefur EINA tillögu,
    og kt og ár stemma alls staðar.
  - Upphæð stemmir sannanlega við skýrslu (talning × verð) eða sölu, eða pörunin var staðfest í pósti, á 12 spjöldum:
    - Laugavegur 2023 + 2024 bk, Grandi 2024 bk, Þingholt 2023 + 2024 bk;
    - Klöpp, Skjaldbreið, Þingholt og Arnarhvoll 2023 sl, Plaza 2024 sl;
    - Þingholt + Þingholt Apts 2026 bk (app-sala).
  - Hin 15 eru „líkleg“: sama upphæð og annað ár, föst verð, eða óstaðfest.
  - **Ástæðan fyrir „VANTAR“:** 199 tengir aðeins sjálft þegar engin skýrsla HINNAR þjónustunnar er til sama ár. Hótelin hafa
    bæði slökkvitæki og brunakerfi hvert ár, þótt reikningurinn beri sjálfur þjónustutegundina.
  - Ekkert var tengt. Listinn með R-númerum er í powerplan_lotur lota 6
    (tolur.reikningur_pdf_fylgir_solu.stolpi) til samþykktar í einu lagi. Heimild: lota 6, stjórnlotan.

- 27.11.2026 · **Melissa svarar tilboðinu (til Bjarndísar, „Re: Tilboð í brunaviðvörunarkerfi“).** Center vill ganga frá samningi um
  (1) árlega skoðun brunaviðvörunarkerfa allra hótela, (2) slökkvitækjaþjónustu allra hótela, (3) stigleiðslu á Skjaldbreið, Klöpp,
  Þingholti, Arnarhvoli, Plaza, Miðgarði, Granda og Þingholt Apartments, (4) sprinkler aðeins á Miðgarði. Tvær spurningar bíða svars:
  er svigrúm fyrir hærri afslátt, og má lengja 10 daga frestinn áður en krafa fer í innheimtu. Tilboð í brunaviðvörunarkerfi fór út
  09.11 (tímavinna utan tilboðs 14.500 kr + vsk).
  - Skráð í `stadur_kerfi`: nýtt kerfi `stigleidsla` (til staðar, okkar) á fid 192, 193, 195, 196, 197, 198, 199, 200 og
    `vatnsudakerfi` á 192 sem okkar. Samningur er ÓFRÁGENGINN; athugasemd hverrar raðar segir það. Mælt í gáttinni sama dag.
  - Spurningarnar standa efst í athugasemd rekstrarfélagsins (Rekstrarfélög → Center Hótel). Svarið er Agnars; ekkert var sent.
  - Heimild: email_digest 95959 (slokkvitaeki@brunaholf.is, 27.11.2026 kl. 15:30).

- 07.12.2026 · **Afsláttarhópurinn „Center Hotels" (discount_tiers id 2) — brunakerfisverðin eiga EKKI heima þar.**
  Mælt með anon-lykli (discount_tiers er lesanleg; fyrirtaeki/customer_documents/thjonustubeidni 401; email_digest
  sýnir aðeins eldklar@, ekki slokkvitaeki@brunaholf.is). Center-röðin: hleðsla **4.100**, yfirferð **2.600**,
  brunaslanga **2.500**, ný tæki/vörur **−20 %**; **detector_service_verd (Reykskynjarar) OG general_service_verd
  (Aðrir þjónustuliðir) eru BÆÐI tóm (null)** — nákvæmlega eins og skjáskot Agnars 07.12. Nóta: „FÖST SAMNINGSVERÐ án
  vsk úr pósti Melissu 30.03.2026"; skýrsla 3.500 úr póstinum vísvitandi EKKI skráð (general_service næði líka yfir
  akstur/vinnu). Uppfært síðast 29.11.2026.
  - **Afsláttarvélin (`js/discount-engine.js` l.104–108) sendir brunakerfi í „Aðra þjónustuliði", ekki Reykskynjara:**
    RE_SYSTEM (`brunakerf|viðvörunarkerf|kerfis`) → `general_service`; RE_DETECTOR (`skynjar`) → `detector_service` á
    STAKA reykskynjara í slökkvitækjaþjónustu. Það er því ekkert sérstakt „brunakerfisverð"-sæti í hópnum.
  - **Niðurstaða á spurningu Agnars:** verðin „vantar" ekki í hópinn — þau eiga ekki heima þar. Tómt general_service =
    enginn afsláttur = fullt verð = **„brunakerfi utan afsláttar" (Agnar 05.12.2026).** Að setja brunakerfisverð inn
    gæfi því afslátt, öfugt við regluna. Reglan 05.12 stóð á Benna-hópnum en er almennt orðuð („skoðun aðalstöðvar og
    skynjara í brunakerfi").
  - **Brunakerfisverðið sjálft (heimild, ekki giskað):** 968 kr/eining án vsk (2026), úr brunakerfissamningi
    09.11.2022 (968–1.036; einingaverð lækkaði 1.036→968 2025→2026). 2026 heild 4 reikninga **973.101** (2025 726.794).
    Reikningarnir fjórir á bið beittu **−20 %** (Arnarhvoll, Þingholt) / **−15 %** (Þingholt Apts, Laugavegur) á
    brunakerfi — það STANGAST á við „utan afsláttar" 05.12; ákvörðun Agnars hvort afsláttur á brunakerfi falli niður.
  - **Nýju tilboðsverðin (Tilboð í brunaviðvörunarkerfi 09.11.2026) eru ÓMÆLD héðan:** tilboðið er hvorki í `tilbod`
    (4 raðir, engin Center) né lesanlegt — pósturinn (email_digest 95959) fór frá slokkvitaeki@brunaholf.is (RLS lokar)
    og tilboðs-PDF er í customer_documents (401). Lotan hafði EKKI Supabase-MCP til að mynta uid-10 köku. Heimild:
    discount_tiers (anon), discount-engine.js, agent-skrá („Samningar og verð" + „Verðhækkun 2025→2026").

- 09.12.2026 · **Samningsverðin mæld og hópurinn réttur af — leiðréttir 07.12-færsluna hér að ofan.** Center samþykkti
  nýju kjörin 03.–04.12.2026 (Charlize #3181, kúnnaminni; tölurnar standa AÐEINS í `discount_tiers` id 2, ekki hér).
  Hópur 2 stemmir við samþykkta tilboðið og ber sérflokk fyrir brunakerfi — „utan afsláttar 05.12" í 07.12-færslunni
  átti EKKI við Center. Hópurinn er skráður á rekstrarfélagið og nær nú til allra 11 eigna: Hlaðvarpinn (fid 1750) var
  án hóps til 09.12 (afrit `backup_20261209_center_hladvarpinn_tier`). Heimild: `rekstrarfelag_afslattur`,
  `fyrirtaeki.discount_tier_id`, email_digest, Thunderbird (Sendur póstur).
  - **Vörðurinn (patch 554, í loftinu 09.12.2026):** brunakerfisreikningar lásu aldrei hópinn — afsláttur var handsleginn
    í línur. Nú sýnir verðspjaldið hvaða línur vantar hópafsláttinn, býður fyllitakka (aðeins auðir reitir) og varar við
    áður en reikningur eða drög verða til. Aldrei lás. Almenn lýsing: Charlize #3188.
  - **Í vinnslu 09.12:** Klöpp (fid 196), skoðunarmánuður nóvember, drög 26-0019 með tíu verðlínur ÁN afsláttar
    (Charlize #3185) — vörðurinn flaggar níu þeirra; lotan fyllti EKKI í (verð á reikningi er Agnars/starfsmanns, einn
    smellur á takkann). Plaza er skráð í desember og á enga 2026-skýrslu enn; Miðgarður stendur „í vinnslu" án skýrslu;
    Hlaðvarpinn er án skoðunarmánaðar; Skjaldbreið lokuð eftir bruna. Heimild: `brunakerfi_skyrslur`,
    `app_settings.brunakerfi_customers`.
  - **Opið (Agnar):** liðurinn „Samantekt og gerð skoðunarskýrslu" er á tveimur verðum í kerfinu (verðlisti „Gera
    reikning" og eldri sjálfgildi skýrslunnar) — hvor gildir fyrir Center er óákveðið.

- **10.12.2026 · Stólpa-reikningar 2024 í Drive.** Allir 18 reikningar ársins 2024 (allir greiddir, 3.306.044 kr m. vsk: slökkvitæki
  9 = 855.831, brunakerfi 9 = 2.450.213) eru endurnefndir og flokkaðir í „Slokkvitaeki - Stolpi/Stolpi 2024/2024 stolpi allt/2024/
  Úttektir/…“. Línur lesnar í `reikningar_rename_log` (kt 450905-1430). R-105885 (23.10.24, 386.880) er EKKI tvírukkun á R-105773
  (Laugavegur 95-99, 20.09.24): textinn segir „hátt í 500 einingar en tekið á sama verði og Laugavegur 95-99“ — annað hús, hótelið ónefnt.
  Fimm slökkvitækjareikningar nefna ekki hótel (R-104631, R-105528, R-105676, R-106102, R-106103). Heimild: reikningar_rename_log.texti.

- **11.12.2026 · Klöpp-drögin bera hópafsláttinn.** Agnar: „settu center hotel hópsins verðin". Drög 26-0019 (fid 196) fengu
  BRUNAKERFISFLOKK afsláttarhópsins á allar níu skoðunarlínurnar með fyllitakka varðarins (554) á lifandi síðunni; akstur er
  utan afsláttar og einingaverðin eru óbreytt. Skýrslan er enn drög og enginn reikningur til — „Klára skoðun — búa til
  reikning" stofnar hann. Tölurnar: Charlize #3321. Leiðréttir „Í vinnslu 09.12" hér að ofan.
  - **Hópurinn er EFTIR FLOKKUM, ekki ein flöt prósenta** (Agnar sama dag: „center er ekki með flatann … stendur í
    rekstrarfélög undir center hotel"). Lestu flokkana af prófíl rekstrarfélagsins (`discount_tiers` id 2) og segðu hvaða
    flokkur á við línurnar; talan „allt að" í haus prófílsins er hæsti flokkurinn, ekki brunakerfið.
  - **Samanburður við tilboðið (02.11.2026), gerður 11.12:** skoðunarlínurnar níu og akstur stemma við nettóverð tilboðsins.
  - **Skýrslugerðin er handsett fast verð að fyrirmælum Agnars sama dag** („settu skýrslugerð í …, en mögulega eru þau í
    samningspóstunum") — án afsláttar, aðeins á þessum drögum; ekki skráð í hópinn né verðlistann. Leitað í póstunum:
    meginmálið nefnir ekkert verð á skýrslugerð, verðin eru aðeins í tilboðs-PDF-unum og þau segja annað (brunakerfi og
    slökkvitæki hvort sitt). Tölurnar og hvað er óúrskurðað: Charlize #3321 (kemur í stað #3317). Vörðurinn (554) flaggar
    línuna sem „án afsláttar" — ekki ýta á fyllitakkann, hann lækkar handsetta verðið.
  - **Skýrslugerð er tveir liðir** (brunakerfi / slökkvitæki) og tegund skýrslunnar segir hvor á við: Charlize #3319.
  - **Regla frá sama degi:** þegar kjör koma við sögu er farið yfir ÖLL drög (`sala-reikningar.md`, kafli K).
  - Útkallsdrög nr. 9 á Klöpp („Gera reikning", höfundur „Lota", 09.12.2026, tvær skoðunarlínur) eru líklega prufuleifar
    lotu; ósnert, Agnar ákveður hvort þeim er hent.

- 15.12.2026 · **Samningurinn staðfestur með tilboðs-PDF-inu og allt samræmt.** Skýrslurnar Miðgarður 26-0021 og Klöpp 26-0019 (drög) báru villur sem tilboðið sýndi: skýrslugerð 4.990 (Miðgarður — úr gildandi verðlista) og 3.600 án afsláttar (Klöpp — handsett að fyrirmælum Agnars 11.12), 22 % á bjöllum og skynjurum, stýrieiningar 800 í stað 2.020, „Vinna pr. klst.“ 13.200 í stað „Vinna rafvirkja“ 14.500. Lagað eftir PDF-inu að beiðni Agnars („farðu eftir skjalinu“): skýrslugerð 16.670 −20 %, allar línur 20 %, Miðgarður nú 602.148 án vsk / 746.664 með vsk, Klöpp 177.032 / 219.520. Handsetta 3.600 Klappar (11.12) er því úr gildi. Afrit: `backup_20261215_center_bk_verd`. Textinn efst í Rekstrarfélögum skrifaður upp, spjaldið `rekstrarfelag_notes` leiðrétt, athugasemd afsláttarhópsins og `stadur_kerfi` (stigleiðsla/sprinkler) samræmd; gamli textinn í `backup_20261215_center_texti`. Heimild: Agnar í lotu 15.12.2026.
  - **Lexía:** verð í skýrslum voru slegin inn/afrituð handvirkt og aldrei borin saman við tilboðið; berðu ALLTAF línur við PDF-ið. „Fastir liðir“ í afsláttarvélinni (akstur, vinna, uppsetning, „skýrslugerð/vottun“) eru EKKI „Samantekt og gerð skoðunarskýrslu“ — hún fær hópafsláttinn.
  - Ósvarað: F-slökkvitæki fyrir hótelstjórann á Laugavegi 95-99 (beðið 30.11., ítrekað 07.12.); pípari (undirverktaki) spurði um kennitölu fyrir brunaslöngureikninga 08.12.; Þingholt Apartments sprinkler skráð í þjónustu 15.12.2026 að fyrirmælum Agnars (`thjonusta` #2418 + `stadur_kerfi`). Hlaðvarpinn (fid 1750) tekinn úr þjónustu 15.12.2026 að fyrirmælum Agnars (brunakerfi `thjonusta` #1335 til 15.12.; slökkvitæki þegar út 09.12.; Center nefnir hann ekki í staðalistanum 04.12.). Gildra við `thjonusta_setja`: sendu ALDREI `p_handvirkt` með `p_i_thjonustu=false` á brunakerfi — það skrifar staðinn aftur inn í `brunakerfi_customers`-blobbið og kveikjan setur hann aftur í þjónustu.

- 16.12.2026 · **Sérverð-flipinn á prófíl rekstrarfélags (patch 578) er EINI staðurinn þar sem verð einnar línu hjá félagi er breytt.** Agnar: „kanski ættu fyrirtækin að lesa úr þessum flipa … ef við þurfum að breyta einhverju er það næstum ómögulegt". Flipinn sýnir hverja línu (brunakerfi úr `brunakerfi_verdlisti`, vörur úr `vorur`): listaverð → afsláttur hópsins → verð án vsk. „Breyta sérverðum" skrifar `discount_tiers.extra._serverd` á hóp félagsins: `{ "v:<vöru-id>" | "b:<heiti brunakerfislínu>": { pct, verd, heimild, ts } }`. Sérverð línu gengur framar flokks-prósentu og flokks-fasta verði og er lesið af ÖLLUM sem verðleggja: Sala (296 `applyCart`), úttektir (129) og afsláttarvörðurinn (554) á brunakerfisskýrslum — gegnum `DiscountEngine.lineOverride` / `tierPct(tier,cat,item)` / `tierFast(tier,cat,item)`. Vistun les hópinn ferskan, ber `updated_at` saman, snertir aðeins `_serverd` og skráir í `audit_log` (`serverd_breyting`); 296 heldur lyklinum þegar hópurinn sjálfur er vistaður. Hópur sem fleiri félög nota sýnir viðvörun (breytingin gildir hjá þeim öllum). **Engin sérverð eru skráð hjá Center (Agnar 16.12.2026: „höldum samningsverðunum“)** — frávikin á R-001636/37 voru einskiptis vegna fjölda bjalla og standa aðeins á þeim reikningum; næsti Center-reikningur fær samningsverðin (sjá kúnnaminni Charlize). Prófin: `test/serverd-linur.test.cjs`, `test/rekstrarfelag-serverd.test.cjs`.
- 16.12.2026 · **Tilboðin eru ekki geymd.** Tilboðsforritin (`brunakerfi_tilbod`, `tilbod_hub`) vista línur í `app_settings`, ekki PDF; `tilbod_attachments` er tóm og `tilbod` hefur 4 raðir (engin Center). Brunakerfistilboðið til Center (02.11.2026) finnst hvergi: færslan `T1793626941313` (stofnuð 02.11. 13:42) geymir nú „Papco" með 10 % — líklega skrifuð yfir 23.11. Verðskrá tilboðsforritsins ber „Samantekt og gerð skoðunarskýrslu" á 16.670, verðlisti skýrslna á 4.990.

- 16.12.2026 · **Afrit tilboða + tilboð → sérverð (patch 579).** Agnar: „skjölin fyrir öll tilboð sem við gerum" ættu að vera í Tilboð. Nú: (1) hver vistun tilboðs (brunakerfi 200, hub 201: slökkvitæki, sérverð, samningar) býr til óbreytanlegt afrit — JSON með tilboðinu og HTML textanum sem prentast — á Skjölum kúnnans (rekstrarfélag `rf:<nafn>` skv. `customers_base.rekstrarfelag` á kennitölunni, annars eina fyrirtækið á kennitölunni, annars `tilbod:<kt>`); skráin heitir „Tilboð - <kúnni> - <gerð> - <dags> - v<tími>.tilbod.json" og opnast í sama prentglugga (`CompanyAttachments.openPreview` er tengt); sama innihald býr ekki til nýtt afrit (hash). (2) VÖRN: breytist kúnninn á vistuðu tilboði (annað nafn OG ekki sama kennitala) vistast það sem NÝTT tilboð og tilboðið til fyrri kúnna stendur óbreytt — þetta er það sem gerðist með Center → Papco. (3) Takkarnir „Afrit" og „Sérverð" á línu í Tilboð-listanum: „Afrit" sýnir afritin (og „Vista afrit núna" fyrir eldri tilboð), „Sérverð" forskoðar verðin í tilboðinu á móti því sem félagið fær nú og skráir þau í Sérverð-flipa félagsins (aðeins línur sem eru ÖNNUR, aðeins niður á við, heimild = tilboðsnúmer; Agnar staðfestir). Prófin: `test/tilbod-afrit.test.cjs`.

- 24.12.2026 · **Staða mæld** í `solur`, `brunakerfi_skyrslur`, `document_pairs`, `thjonustubeidni` og `email_digest` (samstilling agenta). Reikningarnir fjórir
  frá október eru greiddir, samningarnir níu sendir 17.12.2026 og brunakerfi Miðgarðs og Klappar rukkuð 18.12.2026. Nóta á máli #1865 segir
  samning Klappar ósendan; SENT í eldklar@ sýnir hann farinn sama dag og hina átta.

- 28.12.2026 · Nýjasta staðan er í kúnnaminni Charlize (scope `kunni`, kennitala félagsins). Lestu það á undan þessari skrá; það gengur framar.

- 30.12.2026 · **Fermetrar og herbergjafjöldi** hvers hótels eru í `fasteign_greining` (`bygg.m2`, `bygg.herbergi`), lesið af skráningartöflum; yfirlitið er í Charlize #5460. Plaza og Skjaldbreið ná yfir fleiri hús en talan (Aðalstræti 8, Laugavegur 12B).
- 30.12.2026 · **Brunakerfisteikningar Þingholts (199) og Granda (197) eru sameinaðar í heilar hæðir í appinu**, eins og Miðgarður (192). Tölur og hvaða svæði vantar: Charlize, `scope='kunni'`, `topic='teikningar'`. Blöð 200 („Kjallari“) og 1750 („7. hæð“) eru EKKI ógreindar hæðir: sjá sama stað.

Síðast uppfært: 30.12.2026

## Lærdómur

- **03.12.2026** — Samstillt við Charlize 03.12.2026 — 0 nýjar, 1 leiðréttar
- **24.12.2026** — Samstillt við Charlize 24.12.2026 — 0 nýjar, 5 leiðréttar.

- **27.12.2026** — 27.12.2026: neyðarlýsing komin í þjónustu á Plaza (193) að ósk Agnars, skoðun á staðnum sama dag, frávik með myndum efst í flipanum Neyðarlýsing sem fylgimyndir (590) ásamt Athugasemdaskýrslu; vinnuformið sjálft (591) er óvistað (leiðrétt 28.12.2026: hér stóð að frávikin væru í 591) [C#5309]. Skýrslan á að fara til þeirra fyrst; hún birtist í gáttinni um leið og vistað er með skoðunardegi. Þingholt Apartments (200): um 20 ljós, óstaðfest, án skoðunardags.
- **27.12.2026 (2)** — Plaza (193): 25 smáspennublöð með skynjurum komin í appið („🚨 Skynjarar á teikningu“) og sem PDF til Agnars. 8. hæð vantar blað; vistföng (t.d. 3/14) vantar á 2019-blöðin; teikning ≠ uppsett. Brunakerfisskýrsla 2026 var í drögum hjá manninum á staðnum sama dag — ekki opna þau til prófunar.
- **28.12.2026** — Plaza: opin atriði (hljóðmæling, neyðarlýsing, teikningar) og nýjustu tölur eru í kúnnaminninu, C#5259–5263. Endurnýjaðu ekki PDF skýrslunnar án orða Agnars: það birtist hótelinu strax.
- **28.12.2026** — Neyðarlýsing er í þjónustu á þremur húsum (193, 199, 200) en formleg skoðun er hvergi skráð. Staðfestingarskýrslan frá 27.12. er fyrir Þingholt Apartments (nr. 2–4), ekki hótelið (nr. 3–5): hún á ekki heima í svari við máli #2015. [C#5310] [C#5311]

- **30.12.2026** — Samningsskjölin frá 28.12.2026 eru á prófíl hvers staðar (Skjöl, tegund samningur, eitt PDF á stað). Staða þeirra er í kúnnaminninu.
