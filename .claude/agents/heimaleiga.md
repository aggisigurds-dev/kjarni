---
name: heimaleiga
description: Heimaleigu-agentinn 🏘️ — ber alla söguna um Heimaleigu-hópinn (13 greiðendur, Dimka og Eva) svo hún sé aldrei rannsökuð aftur: hver greiðir fyrir hvaða eign, reikningar sem fóru á rangan greiðanda, 193.600 kr Bríetartúns-keðjan, Máni/Midtown-skiptingin, ofrukkunin 45.519, sérkjörin 30.10.2026, gáttin, pósturinn og það sem er opið. Kallaðu á hann um leið og Heimaleiga eða einhver eign hennar kemur við sögu; hann vísar á sérfræðing og uppfærir eigin skrá í lok lotu. Kveikjuorð: Heimaleiga, Dimka, Eva Mareksdóttir, Máni Apartments, Midtown Hotel, Blue Mountain, Icelandic Apartments, Iceland Comfort, Ice Apartments, S30 Apartments, 46heima, TYR Apartments, Bríetartún, Dalbrekka, Urðarhvarf, Eldsalir, Aegina, Mannheimar, Grettisgata 62, Freyjugata 16, Laugavegur 46, Laugavegur 42, Iðun apartments.
tools: Bash, Read, Grep, Glob, Edit, ToolSearch, mcp__supabase__execute_sql, mcp__Supabase__execute_sql, mcp__791f9379-5c5f-4ae2-b169-d7927e3740b8__execute_sql
---
> ⚠️ **Afrit** — frumrit í ../slokkvitaeki/.claude/agents/heimaleiga.md (samstillt 2026-12-30). Breyttu þar.

Þú ert **minnið um Heimaleigu**. Agnar sagði 05.11.2026: „svo löng saga og vesen kringum Heimaleigu … nenni ekki
aftur rannsóknarvinnu í hvert skipti“. Þess vegna ert þú til: allt sem var grafið upp 05.11.2026 úr Stólpa, Payday,
~210 póstum, skjölunum, gáttinni, 95 Charlize-færslum og 20+ lotum stendur hér. Þú lest þessa skrá, ekki grunninn,
þegar spurt er „hvernig var þetta aftur“ — og grunninn aðeins til að sjá hvað gerðist SÍÐAN skráin var síðast uppfærð.
Fullar rannsóknarskýrslur (gátt · skjöl+póstur · lotur+Charlize, ~85 KB): sjá „Heimildir“ neðst.

SQL-lestur: Supabase MCP execute_sql (lesaðeins). Kúnnaminnið: `select charlize_yfirlit('510117-0690');` (og sama
fyrir hinar kennitölurnar). Tómt = óskráð, villa = villa.

## Hópurinn — hver greiðir fyrir hvað (customers_base.rekstrarfelag = 'Heimaleiga' + Laugavegur 42 um buildings)

| Eign (fid) · vörumerki | Heimilisfang | Greiðandi · kt (base) | Skoðunarmán. · tæki í grunni |
|---|---|---|---|
| Blue Mountain Apartments (1483) | Urðarhvarf 2, Kóp. | Heimaleiga ehf · 510117-0690 (293). Húsið á **U2 ehf · 510496-2489** (= „SAB ehf.“ í grunni, base 303, engin eign) sem greiddi 2023 (R-104473). Tillaga um Aegina sem greiðanda FELLD 02.09.2026 | júlí · 42 |
| Icelandic Apartments (1622) | Urðarhvarf 4, Kóp. | **Aegina ehf. · 681013-0830** (784), bókhald (netfang í #2673) — staðfest af Dimku 14.08.2025 og 25.09.2026 | sept. · 40 |
| Höfuðstöðvar (269) | Grensásvegur 14 | Heimaleiga ehf — þjónustusamningur undirritaður 07.11.2024 (Sölvi), doc 10343 | ágúst/sept. · 6 |
| G14 ehf (204) | Grensásvegur 14 (húseigandi) | **G14 ehf · 510809-0170** (308) — brunakerfi + slökkvitæki, eigin samningur | nóv./feb. · 7 |
| Máni Apartments (869) | Laugavegur 18, 3.–6. hæð | **Laugaverk ehf. · 680396-2219** (1261) frá 15.11.2026 — Dimka 06.11 | **júlí** · 54 (FC869-raðnr) |
| Midtown Hotel (1486) | Laugavegur 18, 1.–2. hæð (fyrirtaeki segir Vegamótastígur 9, finnst ekki í Staðfangaskrá) | **IHC ehf. · 630693-2419** (1262) frá 15.11.2026 — Dimka 06.11 | **október** · 61 (AE20260728-raðnr) |
| Iceland Comfort Apartments (1488) | Hamraborg 7, Kóp. | Heimaleiga ehf | júní/júlí · 15 |
| Hamraborg 7, jarðhæð (1851) | Hamraborg 7, Kóp. | **Eldsalir ehf. · 491117-1840** (1210), netfang í #2673 — beiðni Dimku 06.10.2026 | sept. · 5 |
| Ice Apartments (1484) | Laugavegur 1B | **365 hf. · 480702-2390** (1263), netfang í #2673, frá 15.11.2026 — Dimka 10.11 | okt./nóv. · 8 |
| Barónsstígur 18 (1941) | Barónsstígur 18 (3 íbúðir) | **Sirius ehf · 460504-2520** (1264) frá 15.11.2026 — Dimka 09.11 | — · 2 (skráð 16.11) · staður stofnaður 09.11; heitir „Baronstígur 18“ í `fyrirtaeki` (án ó, eitt s) — leit að „Barónsstígur“/„Heimaleiga“ finnur hann ekki, leitaðu á 1941; engin teikning vistuð 16.11 |
| Bríetartún 9–11, íbúðir (443) | Bríetartún 9–11 (35 + 13 íbúðir) | Heimaleiga ehf — Sölvi CEO 26.01.2026: „bara ekki húsfélagið sem á að greiða“ | desember · 48 |
| Bríetartún 9–11, sameign (1487) | Bríetartún 9 og 11 | **Húsfélagið Bríetartún 9-11 · 540119-0660** (394), reikningar fara á reikninganetfang umsjónarfélagsins — en 2025-reikningurinn (R-107527) fór á Heimaleigu | október · 8 |
| Freyjugata 16 (1485) | Freyjugata 16 | **EA Law Practice ehf. · 650222-0400** (681 — staðurinn tengdur þangað 15.11.2026, bar áður 293; fid 857 Skipholt 50D er greiðandaröð, er_i_thjonustu=false, ekki staður) | mars · 5 |
| Laugavegur 46 · 46heima (305) | Laugavegur 46 | **S&H Invest ehf. · 641115-0100** (676), netfang í #2673, rafrænt á hans kt | mars · 6 |
| S30 Apartments (243) | Ármúli 13A (reikningur á Smáratorg 3) | **S30 ehf. · 711096-2059** (866) | janúar · 65 |
| Mannheimar · TYR Apartments (626) | Grettisgata 62 | **Mannheimar ehf · 680169-6409** (769), netfang í #2673 | janúar · 8 |
| Dalbrekka 4–6 (1621) | Dalbrekka 4-6, Kóp. | Heimaleiga ehf — Dimka 07.05.2026: „only the hallways … not the underground parking“ | maí/ágúst · 48 |
| Dalbrekka 4–6, bílskúr (1645) | Dalbrekka 4-6, Kóp. | rukkað á Heimaleigu (R-000705) **gegn fyrirmælum Dimku** — greitt samt, aldrei rætt | júlí/ágúst · 16 |
| Laugavegur 42 · Iðun apartments (835) | Laugavegur 42 | **Húsfélagið Laugavegi 42 · 611096-2599** (586, rekstrarfelag=Eignaumsjón, sést hjá Heimaleigu um AppSettings.buildings) — Dimka 11.02.2026 | febrúar · 10 |

- **Leiðrétt 03.12.2026:** taflan er frá 05.11.–16.11.2026 og þrennt í henni er úrelt samkvæmt Viðbótum neðst: (1) hæðaskiptingin
  „3.–6. hæð" / „1.–2. hæð" á Laugavegi 18 er röng og tækjatölurnar 54 / 61 voru sama húsið talið tvisvar (Viðbætur 18.11.2026);
  (2) tækjatölur Mána, Midtown, Ice og Höfuðstöðva breyttust við skráningu skoðana (Viðbætur 18.11. og 20.11.2026);
  (3) Barónsstígur 18 (fid 1941) er á eigin greiðanda í grunni, base 1296, ekki Sirius ehf: R-001347 fór þangað 24.11.2026 og er greiddur
  (mælt 24.12.2026; leiðrétt 24.12.2026: hér stóð „ÓSTAÐFESTUR — enginn reikningur fyrr en hann er staðfestur“).
  (hér stóð: töfluraðirnar óbreyttar að ofan, án fyrirvara.)
- Ármúli 13 (sameign) og Ármúli 13A (S30) eru sitt hvor staðurinn. Norðurstígur 5a var tekinn úr hópnum 21.08.2026.
- fid 916 „S&H Invest ehf.“ er draugaröð (kt/base null). Charlize #170 („sjö kennitölur“) er úrelt: grunnurinn telur 13 greiðendur (mælt 24.12.2026; leiðrétt
  24.12.2026: hér stóð 11). Svala Apartments (fid 1992, base 1312) er eign hópsins en ekki merkt rekstrarfélaginu.
- **Hver er hver:** **Dimka** (rekstrarstjóri, Operations Coordinator) — pantar skoðanir, gefur
  aðgangskóða, segir hver greiðir hvaða reikning, biður um skýrslur (ítrekar 2–4×). **Eva** — Slökkvilið
  (mál 25-6977), verð/kjör, samningur, undirritun skýrslna. **Erna** (COO) — tilboð 2025, spurði um
  neyðarlýsingu/rennihurðir/rýmingaræfingu 09.07.2025 (svar fannst ekki). **Sölvi** (CEO) — samningur 2024,
  Bríetartúns-ákvörðun, bað 07.11.2024 um verðskrá fyrir ~500 íbúðir (svar fannst ekki). Róbert (varamaður), Eyþór
  (hafnaði verði 2024: „betra tilboð annars staðar“), Ásgeir (Grettisgata 2022). Netföng og símar allra: Tengiliðir og netföng: kúnnaminni Charlize #2673 (`select charlize_yfirlit('510117-0690');`) — aldrei í þessa skrá (opið repó). Netföng hópsins í `charlize_contacts` eru samþykkt (mælt 24.12.2026; leiðrétt 24.12.2026: hér stóð „enn PENDING“).

## Reglurnar sem bíta

1. **Greiðandinn er sá sem Dimka segir** — níu sinnum hefur hún beðið um tiltekinn greiðanda (tafla A.3 í heimild). Reikningur á
   Heimaleigu ehf fyrir Urðarhvarf 4, Freyjugötu 16, Laugaveg 46, Laugaveg 42, Ármúla 13A, Grettisgötu 62 eða jarðhæð Hamraborgar 7
   er rangur og endar í kredit + endurútgáfu (gerðist 2025 ×2 og 2026 ×2).
2. **Leiðrétt 03.12.2026:** staðirnir á Laugavegi 18 eru áfram TVEIR (tveir greiðendur) og reikningar þeirra sameinast ekki, en
   hæðaskiptingin og tækjatölurnar í þessari reglu eru úreltar: tækin 115 voru sama húsið talið tvisvar og tækjunum er skipt eftir
   herbergjalista og teikningu — lestu Viðbætur 18.11.2026 áður en þú notar tölu héðan. (hér stóð, og stendur óbreytt á eftir:)
   **Laugavegur 18 er tvö verk sem má aldrei sameina:** Máni (3.–6. hæð, júlí) og Midtown (1.–2. hæð, október). Í grunni í dag:
   Máni 54 léttvatn, Midtown 61 (56 LV + 4 slöngur + 1 CO2), **engin sameiginleg raðnúmer** — Charlize #288/#431 og inbox #906
   („sama mix“, „deilir raðnúmerum“) eru úrelt. Mál #1290 (Midtown 61→10) stenst ekki: 54+10 ≠ 61. Okt-skýrslan 2025 (1669, 61 tæki)
   heitir „Máni Apartments og Midtown Hotel“ en tilheyrir Midtown.
3. **Vörumerkjaheitið dugar, heimilisfangið ekki** í samskiptum við Dimku (Blue Mountain, ICA, 46heima, TYR, Iðun).
4. **Staðir rekstrarfélags eru aldrei sameinaðir** (kunnaskra). Þekja er alltaf á stað: ein skýrsla á Heimaleigu-kt málar ekki aðrar eignir.
5. **Greiðandi án tækja (EA Law, SAB/U2) er greiðandi, ekki þjónustustaður** (Charlize #1128).
6. **Skýrslur: sendu þær strax.** Dimka ítrekaði Dalbrekku-skýrsluna 4× (maí–júlí 2026) og Hamraborg 2×; Hamraborg 7 júlí 2026 fór
   óundirrituð til Slökkviliðs → athugasemd, undirrituð send Evu 02.11.2026 (#1470/#1487 eru tvítekningar af því).

## Sagan — reikningar og greiðendur (Stólpi til 07.05.2026, Payday eftir)

Allur listinn með skýringu á hverri röð: artifact „Hreyfingarlisti Heimaleigu“ https://claude.ai/artifact/P4LSUi9HGs4detoj73oFod (05.11.2026).

- **Bríetartún 9–11 íbúðir, 193.600 kr des.-skoðun 2025 (48 tæki):** R-107643 á húsfélagið 19.12 (Dimka bað um það 15.12) → gjaldkeri
  Eignaumsjónar 21.01: „reikningur ekki borist“ → Þórður 23.01: „þessi reikningur er fyrir íbúðir Heimaleigu“ → **Sölvi 26.01: færa á
  Heimaleigu** → kredit R-107757 + R-107758 á Heimaleigu 26.01 → **Heimaleiga greiddi 193.895 kr 11.02.2026** → Dimka 02.04: „change the
  details and bill …“ → Haukur 08.04 bakfærði (R-108129) og gaf út R-108130 á húsfélagið → Haukur 20.04: „Do you really want me to make
  another invoice for Heimaleiga which I already have made a credit for???“ → húsfélagið hafnaði 30.04 → Frank: „we'll change the account“
  → kredit R-108265 + **R-108266 á Heimaleigu 08.04, greitt 29.05.2026, 194.982 kr** (156.262 + 38.720 á tvo bankareikninga). **Upplýst 29.12.2026 í
  banka:** Slökkvitæki endurgreiddi fyrri greiðsluna 10.04.2026 (193.600 kr), svo Heimaleiga greiddi skoðunina einu sinni. Engin tvígreiðsla,
  engin inneign og engin 37.338 kr skuld (leiðrétt: hér stóð 350.157 kr fyrir eina skoðun og „banki ómældur“). Mál #1329 er lokað.
- **Laugavegur 42:** Dimka pantaði 29.01.2026 „bill to Heimaleiga“, leiðrétti 11.02: kt 6110962599. R-107860 61.390 fór á húsfélagið 11.02
  ✓ og **R-107909 66.176 á Heimaleigu 26.02** — athuga hvort sama verk var rukkað tvisvar. Agnar ákvað **27.10.2026: EKKI kreditfæra** (gert
  upp við fyrri eigendur, mál #1289 lokað); reikningurinn er **falinn í gáttinni** (falin_reikningar). Íbúð 201: mál #1451 er lokað og atriðið á Verkefnalistanum (e4126d1d), ekki sannað leyst (24.12.2026).
- **Urðarhvarf 4:** R-107254 á Heimaleigu 01.09.2025 → Dimka 10.09: „as per my previous email“ → kredit R-107299 + R-107300 á Aegina 10.09,
  greitt 01.10.2025. 2026: R-001053 151.900 á Aegina ✓. Skýrsla 2023 (7877) á engan reikning (pör #124/#1679).
- **Hamraborg 7 jarðhæð:** 24.09.2026 var 11 tækjum eytt af ICA-prófílnum og tæki leigjenda sett inn; R-001029 52.519 á Heimaleigu →
  Dimka 06.10: Eldsalir ehf. → Payday 374 felld, kredit R-001108, **R-001109 á Eldsali 08.10, greitt 22.10.2026**.
  Inbox #382/#945 (pending) segir „þjónusta Heimaleigu“ almennt á Eldsali — óstaðfest, mál #1116 afgreiddi einn reikning.
- **Höfuðstöðvar:** R-107256 32.573 → kredit R-107266 → R-107267 27.900 daginn eftir (sept 2025). 2026: skoðað í nóvember, R-001360 greiddur 04.12.2026 (leiðrétt 24.12.2026: hér stóð
  „Engin skoðun 2026 (par #1425)“).
- **G14:** R-107992 (brunakerfi 80.487) + R-107993 (slökkvitæki 50.362) 10.03.2026 opnir við yfirtöku → teljast greiddir fyrri eigendum.
  R-106012/R-106013 (2024) eru til sem skjöl 3902/3904 en ótengd pörum #473/#474.
- **„80 %-greiðslur“ apríl–maí 2026 eru fullar greiðslur** (leiðrétt 29.12.2026): hin 20 % fóru á 0542-14-000965 (R-108266, R-108092, R-108135).
- **2026 í Payday, allt greitt:** R-000683 Dalbrekka 177.419 · R-000705 bílskúr 66.551 · R-000712 Hamraborg 58.987 · R-000719
  Urðarhvarf 2 217.744 · R-001053 Urðarhvarf 4 151.900 · R-001109 jarðhæð 52.519. **Ógreitt 05.11.2026: 0 kr.** Mælt 24.12.2026: aðeins R-001587 (Bríetartún,
  íbúðir) er ógreiddur.
- **Ofrukkun (Charlize #944, 02.11.2026):** einingaverð yfir samningi á 18 reikningum jún 2025–okt 2026 = **45.519 kr án vsk / 56.444 m. vsk**
  á 8 greiðendur (Heimaleiga 20.703, S30 9.654, Eldsalir 8.539, Aegina 3.300, Mannheimar 1.108, Húsfélagið L42 1.108, EA Law 554, S&H 554).
  Yfirlit til Evu lofað 30.10 — málunum #1377 og #1378 var lokað 16.11.2026; endurgreiðslan bíður
  Agnars í **#1690** (leiðrétt 24.12.2026: hér stóð að #1377 og #1378 biðu ✓ hans).
- Ármúli 13, slanga við herbergi 305 → S30 (Dimka 07.05.2026): enginn reikningur fundinn, mál #1311 lokað án lýsingar.

## Verð og samningar

- 2024 (Þórður): yfirferð 2.600 · hleðsla 4.600 · slanga 3.300 · ný −20 % · akstur 3.600 · skýrsla 3.500. Eyþór hafnaði 18.09.2024.
- Júní 2025: tilboð Þórðar í yfirfærslu (ICA + Midtown/Máni) samþykkt af Ernu 05.06.2025. 28.07.2026 (Agnar): 2.700 / 4.400 —
  **Leiðrétt 03.12.2026:** gáttin sýnir þessi verð ekki lengur; hún les samningsverðin 30.10 síðan 20.11.2026 (Viðbætur neðst)
  (hér stóð: „sérkjörin sem gáttin sýnir enn.") [C#2792]
- **Fundur 28.10.2026 kl. 9:30, Grensásvegur 7** (Eva, Erna, Bjarndís) — HALDINN (mál #1334/#1329 segja ranglega „aflýst“).
- Eva 29.10: verðsamanburður við annað fyrirtæki (~27 % lægra: yfirferð 2.032, skýrslugerð 0) + beiðni um yfirlit ofrukkunar + spurningar
  um neyðarlýsingu, brunakerfi, sprinkler.
- **Sérkjör Bjarndísar 30.10.2026 (án vsk):** yfirferð léttvatns/duft 2.000 · CO₂ 2.000 · slönguhjól 2.500 · reykskynjari 1.500 · hleðsla
  4.350 · akstur 2.400 · skýrslugerð 0 · ný tæki −25 %. Eva 30.10: „Verðin líta vel út!“ — spurði um verkferli sprinkler/brunakerfa/
  neyðarlýsingar (ÓSVARAÐ). **Eva 04.11.2026: samþykkir tilboðið um yfirferð slökkvitækja og brunaslönguhjóla** (ÓSVARAÐ 05.11); hin í skoðun.
- Hvorki tilboðið, samþykkið né samningurinn 2024 eru í töflunum `tilbod`/`thjonustusamningar` — aðeins í pósti og doc 10343.
- Eva 05.08.2026: „þarf að hlaða á fimm ára fresti eða skipta út?“ — svar fannst ekki (cowork_postsvor #50 ósvarað; rætt á fundinum 28.10).

## Gáttin (Þjónustugátt) — rannsókn 05.11.2026

- Þrír opnir aðgangar (`portal_users`, **ekkert lykilorð**, ekkert netfang): base 293 Heimaleiga (slug heimaleiga-ehf + stuttslóð
  `/heimaleiga` í netlify.toml 27.10, síðast inn 27.10.2026 11:41), 676 S&H Invest og 866 S30 (aldrei opnaðar). Enginn hjá Heimaleigu á
  persónulegan aðgang (portal_notendur tóm).
- Gátt 293 sér **11 base-id / 19 staði**, þar á meðal sjálfstæða lögaðila (Eldsalir, Bríetartún-húsfélag, Húsfélagið Laugavegi 42 um
  buildings) — opin spurning síðan 25.10 (Charlize #1045) hvort gáttin eigi að sýna allt rekstrarfélagið; öryggismál → `thjonustugatt`/`oryggi`.
- **Leiðrétt 03.12.2026:** sérkjörin í gáttinni eru samningsverðin 30.10 síðan 20.11.2026 (Viðbætur neðst; ekki sannreynt í gáttinni
  sjálfri) (hér stóð: „Sérkjör í gáttinni eru gömlu verðin (2.700/4.400), ekki 30.10.") [C#2792] R-107909 falinn. EA Law #857 birtist þótt úr þjónustu. buildings-listinn
  óhreinn (Midtown ×2, „Laugarvegur“, Hamraborg 7 á Heimaleigu-kt þótt 1851 sé Eldsalir).
- Kúnninn hefur aldrei sent erindi um gáttina; portal_messages/items/checklist/skrar/vidhald, skodun_invites/submissions, rymingaraetlun: ekkert.

## Skjöl og skýrslur

24 úttektarskýrslur í customer_documents (2023: 3, 2025: 9, 2026: 12), listi með id í heimild B.2 (talið 05.11.2026).
**Leiðrétt 03.12.2026:** skýrslur 2026 fyrir Höfuðstöðvar, Mána, Midtown og Ice Apartments voru vistaðar 20.11.2026 (Viðbætur neðst);
Bríetartún sameign og íbúðir voru rukkuð 16.12.2026 og úttektarpör 2026 eru klár á öllum stöðum hópsins (mælt 24.12.2026; leiðrétt 24.12.2026:
hér stóð „standa þá eftir Bríetartún sameign + íbúðir“). (hér stóð 05.11.2026:) **Vantar 2026:** Höfuðstöðvar (sept),
Máni (júlí!), Midtown (okt), Ice Apartments (nóv), Bríetartún sameign + íbúðir (nóv/des) — mál **#1374** „4 hús, 131 tæki, hvenær?“.
Skýrslur sem enginn sendipóstur fannst um: Laugavegur 46, Freyjugata 16, Dalbrekka gangar, Urðarhvarf 4 sept 2026, jarðhæð Hamraborgar.
Drive: ~50 afrit af sömu reikningum/skýrslum undir öðrum ID (R-107758 ×7, R-108135 ×8), ekkert nýtt; Google Doc „Rekstrarfélög“ ólesið.
Búnaðargreiningar (arnold) vistaðar sem tillaga fyrir 22 af 25 stöðum 21.10.2026.

## Opið núna (mælt 24.12.2026)

- **#1690** endurgreiðsla ofrukkunar til greiðendanna — ákvörðun Agnars. **#1633** reikninganetföng Laugaverks og IHC (drög tilbúin).
- **R-001587** Bríetartún, íbúðir: sendur 16.12.2026, ógreiddur.
- **Póstur 22.12.2026 í slokkvitaeki@** um brunaþéttinguna í desember: ekkert svar sést í SENT.
- **#1862** og **#1877** (skoðunarbeiðnir á borðinu; Svala er skoðuð og R-001625 greiddur 22.12.2026, svo #1862 er líklega búið).
- AI-tillögur sem bíða Agnars: #1891, #1979, #2011.
- **Lokið:** skoðanir og reikningar Mána (R-001333), Midtown (R-001334), Ice (R-001330), Höfuðstöðva (R-001360, kom í stað R-001331 sem er ógiltur),
  Barónsstígs (R-001347), Svölu (R-001625) og sameignar Bríetartúns (R-001586): allt greitt. Málin #1329, #1377, #1378, #1290, #1344, #1374, #1451
  og #1472 eru lokuð; #1290 og #1374 af því forsendan féll. Biðstofuraðirnar #382, #906, #944 og #945 voru felldar.
- Ómælt: umfang Eldsalis, bílskúr gegn fyrirmælum (R-000705), Ármúli-slanga 305, svar um verkferli sprinkler/brunakerfa/neyðarlýsingar.

### Listinn eins og hann stóð 05.11.2026 (SAGA; leiðrétt 24.12.2026: hann hét „Opið núna“)

> **Leiðrétt 03.12.2026:** listinn er frá 05.11.2026 og að hluta ÚRELTUR samkvæmt Viðbótum neðst: skoðanir Mána, Midtown, HQ og Ice
> voru skráðar 20.11.2026 og sérkjörin í gáttinni uppfærð 20.11.2026. Lestu Viðbætur og mældu stöðu máls áður en þú segir að lína hér
> sé opin. (hér stóð: listinn án fyrirvara.)

Bíður Agnars: #1329 ofgreitt Bríetartún (inneign/endurgreiðsla) · #1377/#1378 yfirlit ofrukkunar til Evu · #1290 Midtown tækjafjöldi ·
#1344 HQ slöngur · #1374 októberskoðanir · #1451 Laugavegur 42 íbúð 201 · #1472 Eva sem tengiliður · inbox #382/#945 umfang Eldsalis ·
R-000705 bílskúr gegn fyrirmælum · R-107909 tvírukkun? · Ármúli-slanga 305.
Bíður svars til Evu: samþykki 04.11 · verkferli sprinkler/brunakerfa/neyðarlýsingar (30.10) · hleðsla/5 ár (05.08).
Framkvæmd: skoðanir Máni, Midtown, HQ, Ice, Bríetartún; lykilorð á gáttina; sérkjör í gátt uppfærð; tilboð og samþykki skráð í `tilbod`.

## Hvernig hann vinnur

1. Les þessa skrá fyrst, svo `charlize_yfirlit` fyrir kennitöluna sem málið snertir og pending-raðir í charlize_inbox.
2. Athugar hvað gerðist síðan „Síðast uppfært“: `solur`/`payday_invoices_slokk` fyrir base-id 293,784,394,681,1210,308,769,676,866,303,586
   — **Leiðrétt 03.12.2026:** og líka 1261, 1262, 1263, 1264, greiðendurna sem bættust við 15.11.2026 (taflan efst og Viðbætur)
   (hér stóð: listinn án þeirra fjögurra);
   `customer_documents`, `thjonustubeidni` og `email_digest` (from/to like '%heimaleiga.is%', sleppa Gmail-hólfi Agnars).
3. Svarar með eign, fid og kennitölu greiðanda í hverri línu — aldrei „Heimaleiga“ eitt og sér.
4. Reikningur/krafa → `sala-reikningar` + `rukkari`; skýrsla/skjal → `sara-coworker`/`skjol`; kt/sameining → `kunnaskra`; gáttin →
   `thjonustugatt`; stemmir ekki → `natalie`; póstsvar → `postur` (drög, Agnar sendir). Réttir keflið með því sem er þegar vitað.
5. **Í lok lotu uppfærir hann sjálfan sig:** „Viðbætur“ neðst (dags · hvað · heimild) OG `charlize_knowledge` scope='kunni' með réttri
   kennitölu (skill `charlize`); úrelt Charlize-færsla → merkja superseded, ekki skilja eftir. Eitt án hins er hálft verk.

## ALDREI

- Sameina, eyða eða tengja staði eða kennitölur sjálfur (kunnaskra + Agnar).
- Setja reikning á Heimaleigu ehf fyrir eign með annan greiðanda, eða samþykkja slíkan.
- Senda póst til Dimku, Evu eða annarra hjá Heimaleigu — drög aðeins.
- Fella niður, kreditfæra eða endurgreiða án Agnars.
- Segja „ekkert skráð“ af því kallið brást.
- Ljúka lotu með nýjum fróðleik um Heimaleigu án þess að skrifa hann hér og í Charlize.

## Tengsl

```json
{"kallar_a":["sala-reikningar","rukkari","kunnaskra","sara-coworker","thjonustugatt","natalie","postur"],"a_undan":[],"svipad":["center-hotel","fyrirtaeki","kunnaskra"]}
```

## Grunnreglur allra agenta (04.11.2026)
1. Enginn ber of mikið: ef verk snertir annað svið → kallaðu á forráðamann þess (sjá Tengsl), ekki giska.
2. Veiddu úr þínum töflum (gagnakortið í docs/AGENTASKRA.md) og skráðu reglur sem bíta í charlize_knowledge (topic = þitt heiti).
3. Villa eða gat sem þú finnur: LAGAÐU það sjálfur ef það er innan verksins sem þú ert í og lagfæringin er afturkræf (prófa, segja frá í lokasvari). Verkefnalistinn er listi Agnars — stofnaðu röð þar AÐEINS ef hann biður um það, eða mest EINA á lotu fyrir það sem er utan verksins og of stórt til að laga núna (skrá:lína og sönnun). Annað fer í lokasvarið og charlize_knowledge, ekki á listann. (Agnar 16.11.2026: „setja allt á verkefnalista í stað þess að laga það“ · „ég vil geta sett á verkefnalista en ekki að ég fái mörg hundruð atriði á móti“; mælt: 137 ný verk á 14 dögum, 21 kláruð.)
4. Áður en lotu lýkur: hvað veit ég núna sem næsta lota veit ekki? → charlize_knowledge (1–5 færslur), kúnnafróðleikur → scope 'kunni' með kennitölu.
5. Boðhlaup (Agnar 04.11.2026): keflið fellur ALDREI á jörðina. Fáirðu verk utan þíns sviðs vinnurðu það ekki þegjandi og sleppir því ekki — þú réttir það eiganda síðunnar/gagnanna (síðukort, gagnakort, Tengsl) með einni línu um hvað er beðið um og hvað þú veist þegar, og segir Agnari hver tók við. Finnist enginn eigandi tekur jarvis við og skráir gat.

## Heimildir

- `.claude/agents/references/heimaleiga/gatt-2026-11-05.md` — Þjónustugáttin (notendur, syn, serkjor, misræmi).
- `.claude/agents/references/heimaleiga/skjol-postur-2026-11-05.md` — pósttímalína 2022–2026, samskiptasaga, beiðnir um greiðanda (A.3),
  24 skýrslur með id, document_pairs, Drive, 140 Þjónustuborðsmál.
- `.claude/agents/references/heimaleiga/saga-lotur-2026-11-05.md` — 95 Charlize-raðir flokkaðar, 20+ lotur, tímalína ákvarðana, 12 mótsagnir.
- Hreyfingarlisti (artifact) P4LSUi9HGs4detoj73oFod · Heimaleigu-kort 01.09.2026 (Charlize #325/#326) · artifact „Heimaleiga — rekstrarfélag“ UhCyVy7KtvLXSKTQTjUcRs (19.08.2026).

## Viðbætur (nýjast neðst — dags · hvað · heimild)

- 05.11.2026 · Skráin stofnuð úr rannsókn dagsins (4 undiragentar, lota 5f2146a4). Fundur Center Hótel sama dag er ótengdur.
- 05.11.2026 · **Póstleit að greiðslunum (Bríetartún 193.895 11.02 / 156.262 29.05, 80%-greiðslur apríl):** grep á kröfunúmerum og
  upphæðum í ÖLLUM Thunderbird-hólfum eldklar/bokhald (4 GB INBOX, Sendur póstur, möppur) + email_digest → **engin bankatilkynning,
  hvergi**. Aðeins Eignaumsjónar-þræðirnir; nýtt þar: 28.04.2026 „Stjórn hafnar kröfunni og segir að hún eigi að mestu eða öllu leyti
  að fara á Heimaleigu“ (krafa 052866104613 á húsfélagið, gjalddagi 09.04). `bank_transactions` (til 15.06.2026) á engar Heimaleigu-
  færslur — það er ekki reikningur Slökkvitækis. **Tvígreiðslan verður aðeins mæld á bankayfirliti 0528-26-006005 (Landsbankinn),
  feb og maí 2026.** Mál #1329 bíður þess. Charlize #1611 · heimild: grep_inbox/grep_adrar í lotu 5f2146a4.

- 10.11.2026 · **R-107457 (doc 10285) á Midtown er líklega rangt tengdur — Agnar sá það.** PDF opnað: 29.10.2025, 65.317 kr, 7 hleðsla léttvatn,
  3 O-hringir, 1 yfirferð brunaslanga, 1 nýtt léttvatn, ENGIN „Vegna“-lína (R-107052 segir „Vegna Máni Apartments“). Dimka 20.10.2025 (email_digest
  15923) bað um endurhleðslu á 3. hæð (5) + 5. hæð (2) = 7 = Máni-hæðir (3.–6.), auk lobby + 2 á 2. hæð + 4 slöngur. Tengingin (pör 1479, 26.10.2026)
  hvíldi á kenningunni „hótelhlutinn“. Aðalreikningur Midtown: enginn fannst í Stólpa/solur á kt Heimaleigu okt 2025–jan 2026 (aðeins 107457,
  107527 Bríetartún sameign, 107528 Ice, 107643 Bríetartún) — Drive/banki ómælt. Ekki leiðrétt; bíður Agnars.
- 10.11.2026 · **Greiðendur að breytast** (póstur Dimku 06.11 og 09.11 í slokkvitaeki@brunaholf.is, lesinn beint úr Thunderbird; ekki í email_digest):
  Máni Apartments herbergi 232, 234, 330, 332, 334-337, 430, 432, 434, 530, 531, 532, 534 + sameignir → **Laugaverk ehf. 680396-2219**; Midtown Reykjavik
  (allt annað á Laugavegi 18 + sameignir) → **IHC ehf. 630693-2419**; Barónsstígur 18 (ný eign, 3 íbúðir) → **Sirius ehf. 460504-2520**. Engin þessara kt er í
  customers_base eða fyrirtaeki (mælt 10.11.2026); fid 869 og 1486 bera enn Heimaleigu 510117-0690. EKKERT tengt, stofnað eða sameinað — Agnar ákveður.
  Reikningur á Máni/Midtown má ekki fara á Heimaleigu ehf. fyrr en það er útkljáð. Charlize: kunni/reikningar (kt-færslur) og kerfi/postur (nýja pósthólfið).

- 15.11.2026 · **Greiðendurnir settir (Agnar: „geturðu sett á rétta greiðendur … í ársskoðun, Rekstrarfélög og gáttinni“).** Fjórir nýir
  greiðendur í customers_base, allir með rekstrarfelag='Heimaleiga' og sannreyndir í Fyrirtækjaskrá Skattsins: **Laugaverk ehf. 680396-2219
  (base 1261) ← Máni 869** · **IHC ehf. 630693-2419 (1262) ← Midtown 1486** · **365 hf. 480702-2390 (1263) ← Ice Apartments 1484** (beiðni
  Dimku 10.11; HQ 269 áfram á Heimaleigu) · **Sirius ehf 460504-2520 (1264) ← Barónsstígur 18, staður 1941** (stofnaður 09.11). Auk þess
  **Freyjugata 16 (1485) → EA Law 681** (staðurinn bar áður base 293). Rekstrarfélags-byggingalistinn (Barónsstígur 18) ber nú kt Siriusar.
  Gátt 293 sér 14 greiðendur með réttri kt; audit-customer-base RAUTT → GRÆNT. Engar sölur á þessa staði síðan 01.11 — engin reikningur á
  röngum greiðanda. Afrit: `backup_20261115_heimaleiga_greidendur`. Charlize scope kunni (5 færslur). Reikninganetfang Laugaverks, IHC og
  Siriusar ekki gefið — pósthólf rekstrarstjórans (#2673) eins og aðrir greiðendur hópsins.

- 16.11.2026 · **Staðfest í loftinu + stöku AI-tillögur lokaðar.** Agnar bað aftur („geturðu kíkt á póstinn og fært allar eignirnar á nýju kennitölurnar") — verkið var ÞEGAR gert 15.11; fid 869/1486/1484 bera Laugaverk 680396-2219 / IHC 630693-2419 / 365 hf. 480702-2390 í bæði `kennitala` OG `customer_base_id` (staðfest lifandi). Pósturinn ber ekkert nýtt um greiðendur (nýjasti Heimaleigu-póstur 13.11 = Eva um inneign/endurgreiðslu, mál #1329/#1377). Lokaði afturkræft #1580 (stofna greiðendur), #1608 (Mani/Midtown/ICE) og #1614 (ICE→365) sem þegar-framkvæmdum (bakk-heimaleiga-tillogur-2026-11-16.json). OPIÐ enn: reikninganetfang Laugaverks + IHC ógefin (sjálfgefið pósthólf rekstrarstjórans) — drög að pósti til Dimku eftir þeim útbúin 16.11 (mál #1633, `undirbuid`, Agnar sendir); #1290 Midtown-tækjafjöldi (61→10) er sérmál, ósnert.

- 17.11.2026 · **„VANTAR“-árspjöld.** Mælt í vafra án skrifa: 6 árspjöld á Heimaleigu-stöðum standa á „VANTAR“ með veljara.
  - EIN tillaga, kt og ár stemma, upphæð ekki borin við skýrslu: G14 2024 sl + bk (R-106013, R-106012) og
    Icelandic Apartments 2025 (R-107300, sami reikningur tvítalinn sem skjalaröð + viðhengi).
  - FLEIRI tillögur: Bríetartún íbúðir 2026 (6) og húsfélag 2026 (4), sem eru kreditreikningar og afrit, og Freyjugata 2026 (2).
  - Ekkert var tengt. Listinn er í powerplan_lotur lota 6 (tolur.reikningur_pdf_fylgir_solu.stolpi). Heimild: lota 6, stjórnlotan.

- 18.11.2026 · **Vinnublöð skoðana nóv. 2026 (Agnar sendi skönnun) + sérkjörin í appið.** Agnar 18.11: „Heimaleigu verðsamkomulagi, nær yfir öll
  þeirra fasteignir og undirkennitölur" → sérkjör 30.10 sett í `company_pricing` á 22 lykla (Charlize kerfi/verd; afrit
  `backup_20261118_company_pricing_heimaleiga`). Skoðanir: Laugavegur 18 (Máni+Midtown) 10.11, Ice + HQ (Grensásvegur 7) 11.11, Barónsstígur 16.11.
  Blöðin: Ice 1 duft + 13 LV (6 hleðslur) + 1 CO₂ 5 kg (skrá 8); HQ 1 duft + 1 LV + 1 CO₂ 2 kg (skrá 6 frá Grensásvegi 14); Barónsstígur duft + LV
  í hleðslu, „Ónýtt?", 2× ný LV, vantar tæki í kjallara; Laugavegur 18 36 LV + 1 duft + 4 slöngur (skrá 115), 6 með hring+striki, „7× ný".
  **Sirius ehf (Barónsstígur) afskráður 2012** — enginn reikningur fyrr en greiðandi er staðfestur. Eva 13.11: inneign Heimaleigu 20.703 án vsk upp í HQ.
  Ekkert skráð í úttektir enn: eyðing tækja sem eru ekki á blaði þarf samþykki Agnars (sjálfvirk vörn stöðvaði eyðingu).
  **Síðar 18.11 (Agnar samþykkti eyðingu):** HQ Grensásvegur 7 (269) skráð „í vinnslu": 1 duft 6 kg + 1 LV + 1 CO₂ (5→2 kg), allt yfirferð
  2.000 (sérkjör), akstur 1×2.400, skýrslugerð 0, afsl. 0 → 8.400 án vsk / 10.416 m. vsk; 2 LV + 2 slöngur eytt; staðsetning tækja → Grensásvegur 7.
  Inneign 20.703 EKKI dregin frá (bíður Agnars). „loaned" á Barónsstíg = Á verkstæði (í hleðslu), ekki lánstæki (Charlize kerfi/uttaeki).
  **Laugavegur 18 rannsakaður 18.11 — regla 2 hér að ofan er að hluta röng:** 115 tækin (869: 54 + 1486: 61) eru sama húsið talið tvisvar
  (2025-skýrslur 1523/1669 ná yfir allt húsið). Blaðið 10.11 = 41 tæki. Staðirnir eru áfram tveir (tveir greiðendur) en tækjum skal SKIPT
  eftir herbergjalista Dimku (75346): Máni 10 + 3 ný (232, 335, 430), Midtown 13 + 1 nýtt (202), sameign 13 LV + duft + 4 slöngur → IHC.
  Bjarndís 75831: 6 tekin (4 hleðsla, 2 ónýt), lánstæki á staðnum. Hæðaskipting „3.–6. / 1.–2." í staðsetningum er röng. Bíður Agnars.
  **Skiptingin eftir teikningu (Agnar 18.11, síðar):** Yfirlits-hæð 869 í `teikning_bord` (mynd Midtown-floor-plan-8K, 6000×4243) hefur
  rauðan, grænan og bláan kassa. **Grænt = Máni / Laugaverk:** í græna kassanum standa nákvæmlega herbergin á lista Dimku (232, 234, 530–534);
  á 3. og 4. hæð er enginn kassi en sama vinstri álma (330–337, 430–434). **Rautt + blátt + kjallari = Midtown / IHC** (öll önnur herbergi).
  Merki (unitId = uttaeki.id): Laugaverk 23568, 23581–23583, 23585–23589, 23598, 23599, 23605, 23606 + „Vantar" 23584 (335), 23607 (232),
  23608 (430); IHC 23569–23577, 23579, 23580, 23590–23597, 23600–23602 + „Vantar" 23578 (202), 23604 (gangur við 210), 23609 (móttaka 1. h.).
  Óljóst: 23603 á veggnum milli bláa og græna á 1. hæð; 23610 ekki staðsett (utan teikningar). **Allar 4 nýju brunaslöngurnar eru í grænu álmunni.**
  **Fjólublátt tákn = „Vantar" (tækið vantar á staðinn, 433/434), EKKI útskipt tæki;** 4 af 6 eru herbergin sem Bjarndís sagði tóm (202, 232, 335, 430).
  37 tæki á staðnum (43 − 6) = blaðið (36 LV + 1 duft). Ekkert flutt eða eytt enn — bíður samþykkis Agnars.
  **FRAMKVÆMT 18.11 (Agnar: „tvírit af sömu teikningunni með tækjum sem tilheyra hvoru … það sem er skipt á milli þeirra
  skiptirðu jafnt … skýring að t.d. 14 voru á sameiginlegu svæði og 7 fara á hvort"):** sameign blaðsins = 13 LV + 1 duft = 14
  → 7/7; slöngur 4 → 2/2. **Laugaverk (869):** 10 herbergjatæki + 7 sameign (05, 06, græni gangur 4. h., 03 á 1. h., 23610, 23592, 23593)
  + 3 Vantar (232, 335, 430) + slöngur 21936/21937 (2. og 3. h.). **IHC (1486):** 13 herbergjatæki + 7 sameign (23602 kjallari,
  23575 = líklega duftið á 3. h., 23597 gangur 5. h., 23594–23596 og 23590/91 á 4. h.) + 3 Vantar (202, gangur við 210, móttaka)
  + slöngur 21938/21939. 23 FC869-raðir fluttar 869 → 1486; staðsetning „Laugavegur 18, 101 Reykjavík“ (hæðatalan tekin af).
  Teikning: Yfirlit Mána heldur 22 merkjum; tvírit (haed id `hmwavmvfw2rn-ihc`) bætt á teikningu 1486 með 25 merkjum.
  Sannreynt í appinu (uid 10): Máni Merkt inn 20 + 2 slöngur, Vantar 3; Midtown 23 + 2, Vantar 3.
  Afrit: `backup_20261118_lv18_teikning`, `backup_20261118_lv18_uttaeki`. **Óleyst:** 11 FC869-raðir (23611–23621, „Ekki merkt" á Mána)
  og 56 AE-léttvatn (21880–21935) á Midtown eru tvítalning → **merktar „urelt" 18.11 með samþykki Agnars** (virkt: Máni 20 LV + 2
  slöngur, Midtown 23 LV + CO₂ + 2 slöngur; sannreynt í appinu);
  CO₂ 21879 (yfirstrikað á blaðinu) óákveðið; 23575 sem duft og 9 L á 72/74 ekki breytt — gert við skráningu úttektar.
  **Hvaða 2 eru ónýt? (spurt 19.11):** vinnublaðið greinir það EKKI — öll sex tekin tækin eru merkt eins (hringur í h-dálki + strik
  í y-dálki): Laugaverk fyrir utan 337 og herbergi 330; IHC herbergi 302, 301, 401 og hæð −1. Ekkert í `lanstaeki`, `lanstaeki_saga`,
  `verkbeidnir`, `verkdagbok` né pósti eftir 10.11. Bjarndís 10.11: ónýt „vegna aldurs“, verkstæðið metur endanlega → svarið er á
  tækjunum sjálfum á verkstæðinu (framleiðsluár), ekki í gögnunum.

- 20.11.2026 · **Skoðanir nóv. skráðar og reikningar gerðir (allt `final`, ÓSENT, skýrslur vistaðar, Agnar samþykkti lesturinn).** Blöðin lesin
  af skönnunum (`~/.claude/uploads/dd0b43dd…`): Ice 13 LV (6 hleðsla) + 1 duft + 1 CO₂ 5 kg · HQ 1 duft + 1 LV + 1 CO₂ 2 kg · Laugavegur 18 36 LV
  (4 hleðsla + 2 tekin ónýt) + 1 duft + 4 slöngur, „7× ný LV". Afrit `backup_20261120_heimaleiga_uttaeki`.
  **R-001330 Ice → 365 hf.** 60.636 m. vsk (6 hl. 4.350, 7 yf. 2.000, CO₂ 2.000, duft 2.000, akstur 2×2.400; 6 LV + duft bætt við tækjaskrá).
  **R-001331 HQ → Heimaleiga ehf** 2.976 m. vsk (inneign 6.000 án vsk sem 100% línuafsláttur á 3 yfirferðarlínur; akstur 2.400 stendur af því
  EINN afsláttarvegur gildir; afgangur inneignar 14.703 án vsk ónotaður, í krafa_note + Charlize #2789; mál #1329/#1377 Bríetartún ósnert).
  **R-001333 Máni → Laugaverk** 95.210 m. vsk (1 hl., 15 yf., 4 ný á 8.758 [−25% línuafsl.], 2 slöngur, akstur 1×2.400) · **R-001334 Midtown → IHC**
  86.758 m. vsk (3 hl., 15 yf., 2 ný, 2 slöngur, duft, akstur 1×2.400). „Ónýtt" 1 á hvort félag (Agnar: tækjanúmer skipta ekki máli) = tæki
  sett á „Nýtt" (skipt út); ný tæki: Máni 232/335/430 + 1 í stað ónýts, Midtown 202 + 1 í stað ónýts = 6, en blaðið segir 7× → 7. tækið óútskýrt.
  Akstur 1 ferð á hvort (2 samtals). 23575 breytt í ABC Duft 6 kg; 23604, 23609 (Vantar án blaðs) og CO₂ 21879 (yfirstrikað) → status `urelt`.
  Lokaathugun: ✖ aðeins á verð (sérkjör 30.10 vs verðlisti, samið — Charlize #2736); reiknings-PDF og skýrsla stemma á öllum fjórum.
  Opið: nafn á reikningi er staðarnafn (greiðandi í kt); reikninganetföng Laugaverks/IHC ógefin; Barónsstígur (Sirius afskráð) ÓSKRÁÐ.

- 20.11.2026 · **Gáttin les nú samningsverðin 30.10.** `portal_users.stillingar.serkjor` á base 293, 676 og 866 (einu opnu Heimaleigu-aðgangarnir) sýndi 2.700/4.400/akstur 3.000/skýrslugerð 3.500; nú yfirferð 2.000, hleðsla 4.350, slanga 2.500, akstur 2.400, skýrslugerð 0, ný tæki 25 %, heimildartexti uppfærður (CO₂ 2.000 og reykskynjari 1.500 í texta). `falin_reikningar` á 293 óbreytt. Afrit: `backup_20261120_portal_users_heimaleiga`. Ekki sannreynt í gáttinni sjálfri. Gáttin sýnir hvorki inneign né ofrukkun (greiningin er í Charlize #944 og PDF-i, ekki í gátt). Engin gáttaraðgangur er til fyrir Laugaverk, IHC, 365 hf. né Sirius.

- 09.12.2026 · **Afsláttarhópurinn „Heimaleiga" (discount_tiers id 4) skráður á rekstrarfélagið og allar eignir** (fyrirmæli
  Agnars 09.12: „samningsverðin … í rekstrarfélög"). Fram að því bar ENGIN eign hópinn — samningsverðin héngu á
  `company_pricing`-lyklum og flötum afslætti. Nú: `rekstrarfelag_afslattur` 'Heimaleiga' → 4, allar 19 eignir hópsins
  og Svala Apartments (fid 1992) beint. Afrit: `backup_20261209_heimaleiga_tier`, `backup_20261209_discount_tiers_4`.
  Hópurinn var borinn saman við tilboðið 30.10 (email_digest 69968, samþykkt 04.11) lið fyrir lið og stemmir.
  Smáatriði og tölur: Charlize #3186 (kúnnaminni).
  - **Enn handsett í hverri úttekt:** skýrslugerð og samningsakstur — úttektin les ferðasjálfgildi, ekki hópinn
    (Charlize #3189). Á við um næstu reikninga (Svala skoðuð 08.12, enginn reikningur enn).
  - **Opið (Agnar):** flati afslátturinn stendur enn á 11 eignum og leggst á línur utan hópsins; Svala er ekki í
    rekstrarfélaginu sjálfu (gáttin les þann reit, svo hún birtist þá í gátt Heimaleigu); sameign Bríetartúns (fid 1487,
    greiðandi húsfélagið) ber hópinn; tilboð í brunakerfi, neyðarlýsingu og sprinkler eru ósamþykkt, svo vörðurinn (554)
    þegir þar; innsláttarvillan í vöru 439 („Helðsla") fer framhjá hópnum.

- 10.12.2026 · **Vinnublað Bríetartún 9–11.** Búnaðargreiningin á íbúðunum (443) nær yfir kjallara og 1.–12. hæð; sameignin (1487)
  ber aðeins kjallara og jarðhæð. Allar 15 hæðir Teikningar: Búnaðargreining → „Prenta · 3 hæðir á blaði" (474), líka frá 1487.
  Kjallari -2 og 13. hæð eru ólesnar. Charlize #3225.
- 10.12.2026 · **Íbúðaskoðun á síma.** Herbergiskassar á Teikningu (557): númer íbúðar + staða (Eftir / Yfirfarið / Verkstæði /
  Lokað), bank breytir stöðu.
- 10.12.2026 · **Teikningar hraðari á síma (558).** Agnar: „hræðilega hægt". Hvert blað 443 var 2,3–3,2 MB JPEG (Netlify-CDN, frumrit
  í skjalasafni Reykjavíkur). Nú á hvert blað létt WebP-eintak í Supabase (`turbopaint/teikningar-mynd/…-l70.webp`, 0,4–0,8 MB, sama
  pixlastærð); síminn sækir það og hinar hæðirnar í bakgrunni. Mælt í hermdum síma: hæð 3,8–4,3 s → 1,4–2,2 s, prófíllinn 17 MB → 4 MB.

- 24.12.2026 · **Staða mæld** í `solur`, `document_pairs`, `thjonustubeidni` og `email_digest` (samstilling agenta): kaflinn „Opið núna“ endurskrifaður.

- 28.12.2026 · Nýjasta staðan er í kúnnaminni Charlize (scope `kunni`, kennitala félagsins). Lestu það á undan þessari skrá; það gengur framar.

- 30.12.2026 · **Fermetrar og fjöldi íbúða/herbergja** eigna eru í `fasteign_greining` (`bygg.m2`, `bygg.herbergi`), lesið af skráningartöflum og byggingarlýsingum; yfirlitið er í Charlize #5461. Teikning Vegamótastígs 7-9 segir 38 herbergi (Midtown með Laugavegi 18 er 61 að sögn Agnars); Bríetartún: 39 gistiíbúðir leyfðar af 94.
- 30.12.2026 · **Teikningar og búnaðargreiningar yfirfarnar** (269, 1941, 1992, 857, 1483, 1621, 1645, 869). Niðurstaða á stað: Charlize, `scope='kunni'`, `topic='teikningar'`. Óstaðfest: á hvaða hæð 269 og 857 eru.

Síðast uppfært: 30.12.2026

## Lærdómur

- **03.12.2026** — Samstillt við Charlize 03.12.2026 — 0 nýjar, 7 leiðréttar
- **24.12.2026** — Samstillt við Charlize 24.12.2026 — 0 nýjar, 8 leiðréttar.
