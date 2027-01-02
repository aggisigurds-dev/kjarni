---
name: apex-constructions
description: Verkferlið frá teikningu til kostnaðaráætlunar og efnislista í Apex Constructions (/kjarni/apex-constructions), sem agentinn Johnny á. Notaðu þegar nýtt smíðaverk á að fara inn, þegar verkliður, útfærsla, vinnustund eða magn breytist, þegar spurt er hvað framkvæmd kostar eða hvað þarf að kaupa, eða þegar tala í áætluninni er dregin í efa. Kveikjuorð: Apex Constructions, Johnny, kostnaðaráætlun, efnislisti framkvæmda, efnisþörf, nýtt smíðaverk, verkliður, uppskrift verkliðar, hvað kostar að smíða.
---
<!-- skipun-alls-stadar -->

# Apex Constructions: frá teikningu til áætlunar

Agentinn **Johnny** (`.claude/agents/johnny.md`) á verkið og reglurnar. Lestu hann fyrst. Hér eru skrefin.

## Nýtt verk
1. **Borðið.** Húsið er teiknað í TurboPaint, í hamnum „Hús og breytingar“, í kvarða. Það er verk **arnold**. Magnið les:
   nýja og eldri veggi í flokki, milliloft, afgreiðslu og kaffistofu, ný op, og vélar og búnað.
2. **Stofna.** Í kerfinu: „Nýtt verk“, heiti, staður og hlekkurinn á borðið. Almennu uppskriftirnar og verkliðirnir koma sjálfir;
   liður sem teikningin gefur ekkert magn á kemur ekki inn.
3. **Berðu magnið saman** við tölur sem þú treystir (m² og lengd veggja, flatarmál lofts). Skeiki meira en 1 % er borðið eða
   magntakan röng: finndu hvort, áður en lengra er haldið.
4. **Húsið.** Mál, lofthæð, kröfur og hindranir, hvert með heimild. „Ekki í tölunni“ er fyllt strax: hönnun, leyfi, rafmagn,
   burður og allt annað sem verkið þarf en er ekki reiknað.
5. **Verðin.** Skill `birgjaverd`.
6. **Skilin til Agnars:** heildin án VSK, hvað vantar, og hvað hann þarf að slá inn. Aldrei bara talan.

## Uppskriftir
- Ein uppskrift = efni á einingu + rýrnun + vinnustundir. Breyting nær til allra liða sem nota hana.
- Hver uppskrift ber `heimild`. Magn úr handbók framleiðanda, ekki úr minni. `stadfest: false` á allt sem þarf vottun eða hönnuð.
- Vinnustundir þínar fara í `klst_tillaga`. `klst` er aðeins það sem Agnar samþykkti eða sló inn.
- Ný almenn uppskrift fer í `lib/snidmat.ts` með prófi. Sérstök uppskrift fyrir eitt verk fer í töfluna.
- Tveir kostir í sama lið (parket eða flísar) fara í `valkostir`; kerfið reiknar þá hlið við hlið.

## Gifsveggir: það sem er skjalfest (lesið hjá framleiðendum 26.12.2026)
| Hvorum megin | Grind | Flokkur | Hæð | Heimild |
|---|---|---|---|---|
| 2 × 13 mm venjulegt, með eða án ullar | einföld, 95 mm | EI 60 | 6 m | Gyproc ER 95/95 |
| 2 × 13 mm venjulegt, með eða án ullar | einföld | EI 60 | 5 m | Norgips W112 (6 m þar er fyrir EI 30) |
| 3 × 13 mm venjulegt | einföld | **F30** | 5 m | Knauf W113.de |
| 3 × 13 mm venjulegt | **tvöföld**, með ull | EI 90 | 3,75–4 m | Gyproc ER, Norgips W115 |
| 13 mm venjulegt + 15 mm eldvarnargifs | einföld, fyllt af ull | EI 90 | 5 m | Norgips W112 |
| 2 × 15 mm eldvarnargifs, án ullar | einföld | EI 120 | 5 m | Norgips W112 |
| 2 × 12,5 mm eldvarnargifs | einföld, 100 mm eða breiðari | F90 | 7 m | Knauf W112.de |

- F-flokkar eru þýskir og EI norrænir: hvorugt er íslenskt samþykki. Brunahönnuður staðfestir alltaf vegginn sem á að standa. Berðu aldrei F30 saman við EI 60 í svari.
- EI 60 merking á teikningu þýðir ekki tvöfalda grind. Þykktin sker úr: 12 til 15 cm með tvöföldu gifsi er einföld grind, 19 cm eða meira líklega tvöföld. Mældu í hurðarkarmi.
- Tvöfalt venjulegt gifs er EI 60. Þriðja venjulega platan breytir því ekki skjalfest á einfaldri grind, eldvarnarplata utan á gerir það nærri því.
- Ullin og hæðin ráða jafn miklu og plöturnar. Spurðu um hvort tveggja áður en þú berð saman verð.

## Húsið í þrívídd
Að innrétta hús, smíða húsgagn eftir mynd og gera raunsæja mynd er skill **`innretta-3d`**. Hér er aðeins það sem snýr að gögnunum.
Flipinn „Þrívídd“ birtist í verki sem á teiknað hús. Þar er húsið skoðað, mælt, húsgögnum og IKEA-skápum raðað inn og óskir skráðar á herbergi.
- **Húsið** er í `apexc_verk.hus3d` (gerðin `Husgrunnur` í `hus3d/gerdir.ts`): metrar, x til hægri og z niður á teikningunni, núll í efra vinstra
  ytra horni. Skrifað með SQL af teikningum hússins. **Það fer aldrei í repóið**, heldur ekki í próf.
- **Það sem notandinn raðar, óskar og velur** er í `hus3d_stada`. Skrifaðu aldrei yfir það; lestu óskirnar þaðan.
- Berðu m² hvers herbergis saman við tölurnar á teikningunni áður en húsið fer inn. Stangist heimildir á fer hvort tveggja í `valkostir` og notandinn velur.
- Málið upp í þaksperru er ekki lofthæð. Lestu sniðið að loftaplötunni.
- **Hökin** (fermetrar, lengdir, húsgögn, háir veggir, nöfn) vistast í `hus3d_stada.val` sem `syna.…`. Sjálfgefið gildi er tekið út, ekki skrifað.
- **Leiðrétt mál færir húsið** (`hus3d/leidretting.ts`). Agnar ýtir á tölu eða dregur línu, slær inn það sem mældist og velur hvað færist.
  Hvert mál í `hus3d_stada.mal` man í `faerdi` hvað það færði, og veggurinn stendur þar sem **summan yfir málin** setur hann. Summan er hvergi
  geymd: safnist hún upp á tveimur stöðum verður veggur eftir skakkur sem ekkert mál á. Í `val` er aðeins lofthæðin (`haed.…`).
- **Endi á máli man hvað hann situr á**, ekki hvar hann var: `fest` nefnir vegginn, opið eða húsgagnið, og `linaNu` reiknar staðinn í hvert sinn.
  Húsgögn sem fylgdu vegg muna það sjálf í `innbu.<id>.flutt`, líka eftir máli. Geymd hnit sem elta vegg með fjarlægðarreglum reyndust röng í
  tvígang: staðfest tala stóð og húsið var annað. Komi ný villa í málin skaltu leita þar fyrst.
- `hus3d` stendur óbreytt. Lykillinn er staður veggjarins í `hus3d`: breytir þú vegg þar fellur færsla á honum dauð niður. Lestu því
  `val` og `mal` áður en þú breytir húsinu sjálfu, og segðu honum hvaða mál þarf að slá inn aftur. Lotan skrifar aldrei í `hus3d_stada`.
- **Sama form á báðum stöðum** (`hus3d/malin.tsx`): grunnmyndin efst á „Húsinu“ (`Grunnmynd.tsx`) og Þrívíddin. Grunnmyndin teiknast af sömu
  gögnum; vistuð mynd af teikningunni er aldrei notuð þar, hún yrði röng um leið og veggur færist. Dregin lína fer um `dreginLina` í `rumfraedi.ts`.
- **Tvö tæki opin í einu:** „Afturkalla“ og listarnir á „Húsinu“ skrifa aðeins það sem breyttist, reiknað af stöðunni núna (`stendurEnn`, `lib/listar.ts`).
  Geymt afrit af heilum lista eða húsi er aldrei skrifað til baka.
- **„Öll mál“** sýnir eða felur allar tölur, líka þær sem hann setti inn (`val["syna.mal"]` í þrívíddinni, `val["syna.grunnmal"]` á grunnmyndinni).
- **Allt á „Húsinu“ má bæta við, breyta og taka út**: upplýsingar, hindranir, tengla, skjöl og lýsingu. Nýr reitur þar fer um `Breytiform` í `Husid.tsx`.
- Ný vara í `hus3d/vorur.ts`: mál af vörusíðu framleiðanda, aldrei verð.

## Myndir og skjöl á „Húsið“
Skjal er röð í `apexc_skjol` og skrá í lokuðu geymslunni `apexc`. Heiti með „ · “ flokkast sjálft: „Þrívídd · Eldhúsið“ fer í flokkinn Þrívídd.
Myndir sjást í myndasafninu, PDF í listanum „Skjöl“. Kaupsamningur, myndir af fólki og annað persónulegt fer ekki inn. Blað af öðru húsi í sömu lengju
er merkt með sínu númeri.

## Vörur á Efnislistanum
- **Vara beint á listann** er liður með `efni_id` og enga uppskrift, í verkþættinum „Stakar vörur“. Agnar bætir við, breytir og tekur út sjálfur.
- **Hlekkur** fyllir út heiti, verð, verslun og mynd (`/api/apexc/vara`), aldrei ofan í það sem var slegið inn. Myndin kemur ekki alltaf úr
  hlekknum: BYKO, Húsasmiðjan, Parki og Álfaborg gáfu enga 02.01.2027. Þá er hún tekin eða límd inn.
- **Myndin sem sést:** eigin mynd (`apexc_efni.mynd`), annars myndin á verðinu sem listinn notar (`apexc_verd.mynd`).
- **Pakkningin ræður kostnaðinum.** Búðin verðleggur pakkann, en magnið er í stk, m² eða lítrum. Ný röð í `apexc_verd` þarf rétta `pakkning`: skrúfur í
  1000 stk kassa með `pakkning = 1` verða þúsundfalt of dýrar. Formið spyr þegar hún er óþekkt.
- **Skrif sem reikna ofan á stöðuna** (leggja við fjölda, færa vegg, afturkalla) lesa grunninn fyrst með `endurlesa()` og hætta við náist það ekki.
  Tala af gömlum skjá skrifar annars yfir það sem gert var í hinu tækinu.
- Síðan sækir nýja útgáfu sjálf þegar ekkert er óvistað. Merktu hálfklárað verk með `data-ovistad` (spurt er áður en síðunni er lokað) eða
  `data-upptekid` (aðeins beðið með uppfærsluna).

## Gögnin beint
Með Supabase-tólinu, alltaf bundið við skúffu verksins:
`update apexc_verd set listaverd = …, dags = current_date where id = '…' and skuffa = (select skuffa from apexc_verk where id = '<verk>');`
Fyrri verð fara sjálfkrafa í `saga`. Lestu röðina aftur á eftir.

## Lykillinn
- **Rofinn** `apexc_opnun` ræður hvort síðan opnast án hlekks. Snertu hann aðeins að ósk Agnars og lestu stöðuna fyrst: `select fra from apexc_opnun;`
  (röð = opnast beint, tómt = hlekkinn þarf).
  Læsa: `delete from apexc_opnun;` Opna: taktu fyrst nýtt afrit og svo skúffuna úr því:
  `insert into apexc_opnun (skuffa) select distinct rod->>'skuffa' from innri.apexc_afrit_<dagsetning>;`
  Engin birting fylgir. Tæki sem áttu lykilinn muna hann áfram þegar læst er. Full læsing er ný lykilskipti með skjölunum færðum, sjá hér neðar.
- **Afrit** geyma allar raðir taflnanna sjö (`tafla, id, rod`), eitt fyrir hvert skipti sem rofanum er breytt. Það fyrsta er
  `innri.apexc_afrit_20270102`. Berðu saman við nýjasta afritið þegar læst er.
- Þegar læst er tengir Agnar tæki með hlekknum sínum: „Tengja annað tæki“ afritar hann (takkinn sést aðeins í tæki sem á lykil). Sá sem fær hlekkinn sér öll verð.
- Týnist hann eða leki: nýr lykill úr `crypto.randomBytes(24)`, svo í **einni færslu** `set constraints all deferred;` og `skuffa` uppfærð í
  öllum sjö töflunum og í `apexc_opnun` sé röð þar. Skjölin eru **færð** í möppu nýja lykilsins, svo engin eintök standi eftir í þeirri gömlu. Hlekkurinn fer einu sinni til Agnars í spjalli og hvergi annað.

## Þegar kóðanum er breytt
```
cd apps/slokkvitaeki
npx tsx --test app/kjarni/apex-constructions/lib/*.test.ts app/kjarni/apex-constructions/hus3d/*.test.ts
```
Prófin nota tilbúið hús og tilbúin verð. Skoðaðu svo síðuna í 390 px og á tölvu. Prófaðu skrif í eigin prufuskúffu (hvaða 32+ stafa
lykill sem er opnar nýja, tóma skúffu) og hreinsaðu hana á eftir; aldrei í skúffu Agnars.
Glerfletirnir í `magntaka.ts` fylgja sömu stærðum og myndin í TurboPaint (`raunmynd-sena.ts`): breytist önnur þarf hin að fylgja, og
prófið „glerfletir“ ber þær saman.

- **Vistun fer alltaf um `lib/geymir.ts`** (`breyta`/`baeta` úr samhenginu): ein í einu á hverja röð, aðeins reiturinn sem brást fer til
  baka, og úreltum endurlestri er hent. Kallaðu aldrei beint í gagnalagið úr viðmótinu.
- **Það sem vantar í heildina kemur úr `ekkiITolu()`** í `lib/reikna.ts`. Nýr skortur á heima þar, svo fyrirsögn, teljari og listi séu samstíga.
- `npm run build` stöðvast á Windows (`ImageZoom.tsx` og `imageZoom.ts` í ArtCraft rekast á). Vercel byggir rétt: horfðu á prufubyggingu PR-sins.

## Lok
- [ ] Magn borið saman við borðið · [ ] hvert verð með uppruna og dagsetningu · [ ] það sem vantar nefnt með nafni
- [ ] engin verð, mál húss eða lykill í repói · [ ] Charlize-færsla ef eitthvað nýtt lærðist
