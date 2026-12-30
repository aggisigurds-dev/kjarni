# TurboPaint: hamurinn „Hús og breytingar" (25.12.2026)

Agnar 25.12.2026: „Vantar þar líka helst lofthæðina og svona hálfgert 3d af húsinu … smíða milliloft og breyta
brunaveggjum í ei90" · „frekar bara sér ham í turboprint".

Svarar þremur spurningum áður en breytt er: **hver er frí lofthæð**, **kemst milliloft fyrir** og **hvaða brunaveggir
hækka um flokk**. Fleiri vinnuhamir → „Hús og breytingar", eða bein slóð: `/kjarni/turbopaint?bord=<id>&ham=husgerd`.
Með `&syn=3d` opnast þrívíddin strax; í síma er hún annars undir „Verkfæri".

## Röðin

1. Kvarðaðu teikninguna (K) og teiknaðu **útlínu hússins**.
2. „Mál af sniði": salarhæð við vegg og í mæni, þykkt þaks, og hæð undir bitum ef þeir standa niður úr þakinu.
3. **Afmarkaðu** rýmið (brunahólfið) eftir miðjum veggjum og veldu brunaálag.
4. Teiknaðu **veggi** hólfsins, **milliloft** (er fyrir / nýtt / fer), **hurðir** og **hæð yfir rýminu**.
5. **Innkeyrsla:** „+ Innkeyrsluhurð" setur 4,0 × 3,5 m hurð mitt í næsta bil á milli burðarsúlna þar sem ekkert op er
   (`bitabil` ræður bilunum). „+ Fólksbíll / Jeppi / Breyttur jeppi / Sendibíll" setur bíl í réttri stærð inn af næstu
   lausu hurð sem hann kemst um. Hvort tveggja má draga til. Spjaldið varar við palli sem er of lágur yfir hurð, bíl sem
   rekst upp undir, stendur út úr rýminu, kemst ekki um neina hurð eða er nær næsta bíl en 1 m.
6. „Sjá húsið í 3D": Í dag · Eftir breytingu · Þak · Vista mynd.
7. **Innrétting:** „Raða upp verkstæði" setur lyftur, vélar, rekka, afgreiðslu, kaffistofu og slökkvitæki eftir hurðum og
   lofthæð. Hlutina má færa, snúa og eyða á eftir. „Bæta við" setur einn hlut á næsta lausa stað.
8. **Raunsæ mynd:** Yfirlit · Framhlið · Inni í sal · Afgreiðsla, snúa með fingri eða mús, „Vista mynd".

## Leiðsögnin „Frá teikningu að mynd" (26.12.2026)

Efst í spjaldinu: átta skref, takki fyrir það næsta. Staðan er lesin af borðinu (`leidsogn.ts`) og hvergi geymd.
`?nytt=verkstaedi` opnar autt borð með leiðsögninni, `?bord=<id>&ham=husgerd&syn=mynd` opnar raunsæju myndina beint.

## Salarhæð er ekki lofthæð

Aðaluppdrættir og skráningartafla gefa salarhæð: gólf að efri brún þaks (eða næsta gólfs). Frí hæð er það sem er eftir
þegar þakið er dregið frá, og undir bitum er hún enn minni. Hamurinn sýnir báðar og bilið frá vegg að mæni.

## Reglurnar sem spjaldið reiknar eftir (112/2012, lesin 25.12.2026)

| Hvað | Grein | Í kóða |
|---|---|---|
| Vinnurými: 2,50 m undir og ofan á milliloft | 6.8.2 og rg. 581/1995 | `LAGMARKS_LOFTHAED` |
| Veggir meginbrunahólfs, ein til tvær hæðir: EI 90 · EI 90 · EI 120 (undir 800 · 800–1.600 · yfir 1.600 MJ/m²) | 9.6.11, tafla 9.06 | `ALAG_REGLUR.ei` |
| Burður, meðal áhætta: R 60 · R 90 · R 120, þó aldrei lægra en veggurinn sem hann heldur | 9.9.2 og 9.9.3, tafla 9.11 | `ALAG_REGLUR.r` |
| Stærð meginbrunahólfs án úðakerfis: 2.000 m² undir 800 MJ/m², 1.000 m² yfir. Pallar eru taldir með (varfærið) | 9.6.12, tafla 9.07 | `ALAG_REGLUR.hamark` |
| Milliloft yfir 200 m² eða helmingi gólfsins telst sérstök hæð | 9.3.2 (notkunarflokkur 1) | `PALLUR_ER_HAED_M2` |

Stærðir bíla (`BILAR`) eru dæmigerð mál án spegla og bilin (`BIL_I_HURD`, `BIL_YFIR`, `VINNUBIL`) vinnuviðmið hamsins, ekki
reglugerð. Súlubil eru lesin af uppdrætti; hvort vindstífing er í bili sér burðarvirkishönnuður.

Leiðbeinandi mat. Brunahönnuður staðfestir; yfir 800 MJ/m² er brunahönnun skylda (9.2.4).

## Skipulag

- `lib/board/husgerd.ts` reiknikjarninn (hrein föll, próf í `husgerd.test.ts`), `husgerd-3d.ts` rúmfræðin.
- `lib/board/husgerd-stada.ts` hvað er verið að teikna; í síma víkur spjaldið á meðan og opnast svo aftur.
- `HusgerdHamSpjald.tsx` spjaldið, `HusgerdThrividd.tsx` þrívíddin (three r128 af cdnjs, sama niðurhal og Hus3D).
- Hlutirnir eru venjulegir hlutir á borðinu með reitinn `husgerd`. „Vista í úttekt" skrifar þá **aldrei** (próf): nöfnin
  mega því ekki byrja á „Vegg", „EI-veggur" eða „Eldveggur".

### Innrétting og raunsæ mynd

- `lib/board/innretting.ts` skrá yfir hlutina (`HLUTIR`), uppröðunin (`radaUpp`), árekstrar og hús án teikningar.
- `lib/board/raunmynd-sena.ts` breytir borðinu í lista af kössum, þökum, hlutum, skiltum og ljósum. Hrein föll, engin three.js.
  Blender-leið Arnolds (`sena.mjs` í slokkvitaeki) les **þessa skrá af `main`**: breytist snið `Sena` þarf hún að fylgja.
- `lib/board/raunmynd-vel.ts` teiknar listann með three r128. Dekk og rekkar eru smíðuð í kóða, hitt eru GLB-skrár.
- `public/turbopaint/3d/` hlutirnir (um 4 MB). Aðeins CC0 eða eigin smíði, uppruni hvers hlutar í `LEYFI.txt`.
- `HusgerdLeidsogn.tsx`, `InnrettingSpjald.tsx` og `HusgerdRaunmynd.tsx` eru viðmótið. Próf í `innretting.test.ts`.

Vafrapróf: `tools/turbopaint-husgerd.cjs` (tölva, 390 px og 980 px), engin skrif út.
