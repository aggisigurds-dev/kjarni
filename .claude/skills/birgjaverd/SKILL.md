---
name: birgjaverd
description: Verkferlið til að safna, yfirfara og setja inn verð birgja í Apex Constructions, svo samanburðurinn sé á sömu vöru, í sömu einingu og án VSK. Agentinn Johnny á það. Notaðu þegar finna á byggingarefni hjá BYKO, Húsasmiðjunni, Bauhaus, Múrbúðinni eða sérverslun, þegar verð eru orðin gömul, þegar tilboð eða sérverð berst, eða þegar nýr birgir bætist við. Kveikjuorð: birgjaverð, safna verðum, bera saman birgja, verð á gifsi, verð á efni, uppfæra verð, sérverð, tilboð frá birgja, nýr birgir.
---

# Birgjaverð: sama vara, sama eining, án VSK

## Hvar verðin fást
| Birgir | Vefur | Athugið |
|---|---|---|
| Húsasmiðjan | husa.is | Verð með VSK. Parket og flísar eru á m² en seld í heilum pökkum. Hurðarblað og karmur eru sitt hvor varan. |
| BYKO | byko.is | Verð með VSK. |
| Bauhaus | bauhaus.is | Verð með VSK. |
| Múrbúðin | murbudin.is | Verð með VSK. Selur hvorki gifsplötur, blikkgrind né steinull (öll skráin skoðuð 26.12.2026). |
Vefleit er léleg á íslensk verð: opnaðu síðuna sjálfa (Firecrawl eða vafri). Eigin innkaupsreikningar eru í töflunni `kostnadur`; sama
reikning má aðeins telja einu sinni (reikningsnúmerið ræður).

## Skrefin
1. **Listinn:** hvaða efni kallar verkið eftir? `Efnislisti` í kerfinu, eða `apexc_efni` tengt við uppskriftir verksins.
2. **Safnaðu** 2–3 vörum á hvert efni og birgi: heiti, vörunúmer, verð eins og það stendur, eining, stærð pakkningar, slóð, dagur.
   Ekkert verð á opinni síðu = skráð sem „vantar“. Ekki skrá þig inn og ekki senda fyrirspurn.
3. **Yfirfarðu hverja vöru** áður en hún fer inn:
   - Er þetta varan sem uppskriftin kallar eftir (þykkt, eldvörn, notkun)? Annars út.
   - Er síðan í mótsögn við sjálfa sig (1000 stk í heiti, 500 í lýsingu)? Út, eða spyrja birgi.
   - Er þetta útsöluverð? Segðu það í athugasemd.
4. **Umreiknaðu:** verð / 1,24. `pakkning` = hve margar einingar efnisins eru í einni sölueiningu (plata 120 × 270 cm = 3,24 m²,
   túpa 300 ml = 0,3 l). Verð á m² í heilum pökkum: margfaldaðu með m² í pakka.
5. **Settu inn** í `apexc_verd` með `uppruni`, `dags` og `url`. `vefverd`, `reikningur`, `tilbod` eða `handvirkt`.
6. **Sannreyndu** fimm raðir á lifandi síðu og eina í höndunum: magn × rýrnun / pakkning, rúnnað upp, × verð.

## Afsláttur eða sérverð
- Afsláttur af öllu hjá birgja → `apexc_birgjar.afslattur`. Leggst á listaverð.
- Umsamið verð á einni vöru → `serverd`, með `serverd_til` ef það rennur út. Það ræður og afslátturinn leggst ekki ofan á.
- Verð af eigin reikningi er sérverð: það er þegar með afslætti.
- Tala frá Agnari fer inn eins og hann sagði hana. Spurðu aðeins hvort hún sé með VSK ef það sést ekki.

## Aldrei
Aldrei senda birgja póst eða pöntun, aldrei nefna verð eins birgja við annan, aldrei skrifa verð í repó, minnisnótu eða Charlize.
