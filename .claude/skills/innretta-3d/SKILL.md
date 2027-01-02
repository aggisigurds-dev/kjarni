---
name: innretta-3d
description: Verkferlið til að innrétta raunverulega íbúð eða hús í þrívídd í Apex Constructions. Af teikningu, skissu og ljósmyndum verður til líkan í réttum málum með eldhúsi, fataskápum, húsgögnum og sérsmíðuðum hlutum, og af því ljósmynd í Blender. Agentinn Johnny á það. Notaðu þegar Agnar sendir ljósmyndir úr herbergi, krotar á teikningu, vill nýtt húsgagn eftir mynd eða vörusíðu (IKEA, JYSK), vill færa, stytta eða mæla eitthvað í þrívíddinni, eða vill raunsærri mynd af íbúð. Kveikjuorð: innrétta, innréttingar, innanhúss, íbúð í þrívídd, húsið í 3D, húsgögn í 3D, smíða húsgagn, húsgagn eftir mynd, IKEA í 3D, JYSK, eldhúsinnrétting í 3D, fataskápur í 3D, raða inn, hús í þrívídd, raunsæ íbúð, hyper realistic, interior, lagfæra mælingar.
---
<!-- skipun-alls-stadar -->

# Innrétta hús í þrívídd

Húsið er flipinn „Þrívídd“ í Apex Constructions. Kóðinn er í `apps/slokkvitaeki/app/kjarni/apex-constructions/hus3d/`, húsið sjálft í
dálkinum `apexc_verk.hus3d`. Agentinn **Johnny** á verkið. Lestu reglurnar hans og skill `apex-constructions` (kaflann „Húsið í þrívídd“) fyrst.

**Mál, teikningar og ljósmyndir af heimili fara aldrei í repó, próf, Charlize, minnisnótu eða til þjónustu úti í bæ.** Ekki heldur götuheiti í
greinarheiti. Vinnuskrár búa í `C:/projects/_vinnuskjol/<verk>/` og `C:/projects/3d-safn/verk/<verk>/`.

## Röðin sem virkaði
1. **Skissan og orðin.** Skráðu hverja línu á skissunni með lit og því sem sagt var um hana: veggur farinn, nýr veggur, skápur, húsgagn. Skrifaðu
   lista yfir það sem þú skildir og það sem þú giskaðir á. Spurðu ekki um það sem ljósmynd getur svarað.
2. **Veggirnir fyrst.** Breyttu þeim, berðu m² hvers herbergis saman við teikninguna, og settu það sem er óvíst í `valkostir` með sjálfgefnu gildi.
3. **Ljósmyndirnar.** Finndu hvar hver mynd er tekin og í hvaða átt, og skrifaðu það niður sem myndavél (x, z, snúningur). Settu þrívíddina og
   ljósmyndina hlið við hlið frá sama stað. Þetta finnur fleiri villur en nokkur mæling: hurð sem opnast öfugt, skáp sem vantar, hallandi loft.
4. **Hlutirnir.** Fastar innréttingar fyrst, svo stór húsgögn, svo smáhlutir sem gefa herberginu svip (ljós, klukka, hillur, planta).
5. **Yfirferð.** Hlið við hlið aftur, öll herbergi, tölva og sími. Útlitsrýni og kóðarýni skoða sitt hvort.
6. **Kóðinn út fyrst, gögnin á eftir.** Nýr hlutur í gögnum sem kóðinn í loftinu þekkir ekki sést ekki. Afrit af dálkinum á undan, `md5` borið saman
   fyrir og eftir, og aldrei skrifað í `hus3d_stada`.
7. **Segðu hvað er mælt og hvað er metið af mynd.** Ljósmynd gefur stærð upp á 10 til 30 cm. Agnar leiðréttir sjálfur undir „Mál“.

## Húsgagn eftir mynd eða hlekk
Hver hlutur er færsla í `VORUR` (`hus3d/vorur.ts`): heiti, flokkur, `b`, `h`, `d` í metrum og `gera(s, b, h, d)` sem smíðar hann úr kössum og
sívalningum. Miðjan er á gólfi, bakið snýr í −z og framhliðin í +z.
- **Hlekkur á vöru:** breidd, dýpt og hæð af vörusíðunni, heitið eins og það stendur þar. Aldrei verð; það fer í „Birgjar og verð“ (`birgjaverd`).
- **Ljósmynd:** mældu hlutföllin við eitthvað sem þú þekkir (hurð er um 2,0 m, innstunga um 8 cm, skápur 60 cm). `teygja` og `frjalst` leyfa Agnari að
  laga breidd, dýpt og hæð, svo mat af mynd má vera mat.
- **Lögunin sem skilar sér:** útlínan, þykktin á brúnunum, bilið frá gólfi og rifurnar milli hurða. Skrúfur og saumar sjást ekki.
- Bættu við efni í `LITIR` (`hus3d/smidur.ts`) ef litur eða gljái er ekki til. Hvert efni er eitt net, svo fjöldi hluta hægir ekki á síma.
- `hangir` er neðri brún hluta á vegg, mæld frá gólfi.
- Tilbúin forrit sem gera hlut úr mynd þurfa öflugt skjákort eða senda myndina út úr húsi, og skila lögun án réttra mála. Kassarnir eru fljótlegri.

## Frágangur hússins
Þessir reitir eru í `hus3d` og veggir og innrétting teiknast óbreytt án þeirra (gólfin fengu nýtt útlit í öllum húsum: ljósara parket í 24 cm borðum og annan flísatón): `golflistar` (hæð í metrum; herbergi með `listalaust` fær enga), `silla` á glugga
(dýpt inn í herbergið), `karmur` á op án hurðar, `golf` og `kantur` á svölum og `litir` fyrir parket og flísar. Gerðirnar eru í `hus3d/gerdir.ts`.

## Gildrur
- `s.fyrir(x, z, snu, f)`: z kemur á undan snúningnum. Víxlist þeir lendir hluturinn í næsta herbergi.
- Snúningur `r` í gögnum: 0 snýr framhliðinni að +z, 90 að +x, 180 að −z, 270 að −x.
- Agnar segir tölur í sentimetrum, kóðinn geymir metra. `lesaMal` túlkar báða; notaðu hana.
- Merki á mynd rekast á. Próf þarf að telja þau sem sjást, ekki þau sem eru til.
- Spjald í síma hylur hlutinn sem er valinn. Færðu myndina svo hann sjáist fyrir ofan það.
- Síða sem hefur staðið opin kann ekki á nýrri gögn. Hún segir nú frá því og býður nýju útgáfuna.
- Séu ljós hússins á `/ljos` teikna þau sitt eigið eintak af húsinu. Segðu þeirri lotu frá breytingum á veggjum.

## Prófa án þess að skrifa
Lokaðu á öll skrif í vafraprófinu (`page.route` á Supabase, allt nema GET og undirritun slóða) og hermdu vistunina þegar prófa á breytingu. Keyrðu 1280
og 412 px. `window.__sena.askja(x, y, z)` segir hvar punktur lendir á skjánum (aðeins í þróun). Einingaprófin nota tilbúið hús:
`npx tsx --test app/kjarni/apex-constructions/hus3d/*.test.ts`.

## Raunsæ mynd af íbúðinni (Blender)
Sama líkan, sömu mál, raunverulegt ljós. Keyrt 02.01.2027 á heimatölvunni, ekkert fer út úr húsi. Önnur forrit sem Agnar spurði um og úrskurðurinn um
hvert þeirra: `references/forrit-skodud.md`. Lestu þá skrá áður en þú leitar aftur.

1. **Flyttu húsið út:** `scripts/flytja-ut.js` á þróunarþjóni, í hamnum „Ganga inn“. Svarið er `hus.json` í `C:/projects/3d-safn/verk/<verk>/raun/`.
2. **Uppsetningin** er `uppsetning.json` í sömu möppu:
   `sjonarhorn` `{"eldhus": [x, z, snúningur, augnhæð, brennivídd, birta]}` (birta má vanta) · `hlutir` `[heiti, x, y, z, hæð, snúningur]` (skraut af Poly Haven) ·
   `gardinur` `[x frá, x til, z, hæð]` · `lampar` `[x, y, z, vött, þvermál]` (kvöldmynd) · `sol` `[x, y, z]` · `birta` (1,9 er sjálfgefið).
   **Skrifturnar eru afritaðar í þessa sömu möppu og keyrðar þar**, aldrei úr repóinu: þær lesa `hus.json` og skrifa myndirnar í sína eigin möppu, og
   það eru mál heimilis. `.gitignore` í kjarna ver þær skrár líka.
3. **Efnin** fara í `efni/` (`<heiti>_diff.jpg`, `_rough.jpg`, `_nor_gl.jpg`, 2K) og hlutir í `hlutir/<heiti>/`, af api.polyhaven.com (CC0). Notuð eru
   `oak_wood_planks`, `oak_veneer_01` og `rough_linen`, og plantan `pachira_aquatica_01`. Tónninn er stilltur í töflunni `E` í `scripts/raun.py`.
   Litur sem er ekki í töflunni verður sléttur flötur og skriftan skrifar `EFNI VANTAR`: bættu honum þá við.
4. **Keyrðu** alltaf með `keyra.ps1 "eldhus,stofa --br 560 --sm 10 --thr 2"`. Það stöðvar sína eigin keyrslu þrengist um minnið. `bida.ps1` bíður
   fyrst eftir lausu minni. `--kvold` kveikir á lömpunum í stað sólarinnar.
   **Yfirlitsmynd ofan frá** (sú sem `/ljos` notar): `raun.py -- ofan --ofan --br 1240`. Hún þarf `ofan` í `uppsetning.json`: `rammi`
   `[x, z, breidd, hæð]`, `skurdur` (hæðin sem veggirnir eru skornir í), `sol` og `birta`. Utan við húsið er gegnsætt. Efri skápar og skraut víkja.
5. **Prufur fyrst** (560 px, um ein mínúta á mynd), skoðaðu hverja, og svo lokamynd (1280 px, `--sm 40`). Ein keyrsla í einu á tölvunni, og gáðu fyrst hvort
   önnur lota er að teikna. Lægsti forgangur virkar ekki á fullri vél: þá fær keyrslan engan tíma. Fækkaðu þráðum í staðinn.
6. **Svarið:** húsið og stóru hlutirnir eru í réttum málum; gardínur, skál, vasi og plantan eru skraut og útsýnið er tilbúið.

**Tími og gildrur:** lokamynd í 1120 px (`--sm 28 --thr 2`) tekur um 9 mínútur á fullri vél. Lokamyndir ein í hverri keyrslu (prufur mega vera saman), svo stöðvun kosti aðeins þá mynd.
Ekki ræsa þróunarþjón á meðan, hann étur minnið og vörnin stöðvar teikninguna. Tveir hlutir sem deila sama fleti verða svartir (skriftan færir þá um brot úr
millimetra; komi blettur aftur lentu tveir á sama skrefi, breyttu þá `nr % 7` í `raun.py`), og ljósbrúnt tau í sól verður appelsínugult nema liturinn sé dempaður. Ljós litur í appinu er því ekki sami kóði og hér.

Það sem gerði muninn: birta inn um gluggana frá himni, örlítið ávalar brúnir á öllu, og gljái sem er ólíkur á háglans, gleri, taui og við.
