# TurboPaint Rými V3 — útfærsluplan (verk 7cb59dcb, fyrsta skrefið)

Markmið: veggirnir verða lokuð hólf, hólfin verða rými með m², og breidd/lengd hvers rýmis birtist sjálfkrafa.
Notandinn leiðréttir aðeins veggi; hitt fylgir.

## Það sem er til og er notað óbreytt

| Hluti | Hvar (lib/board) |
|---|---|
| Vektorun veggja: í vafra (Worker) og „Veggjavél" á skrifstofutölvunni | `skonnun-veggir*.ts`, `veggjavel.ts` |
| Hurðaop skráð sem `hurd`-lína yfir gatið, gler sem `gler` | `hurdagreining.ts`, `hurdabogar.ts` |
| Leiðrétting: draga, eyða, bæta við vegg; tillögur samþykktar/hafnað | veggjaritillinn, `veggja-tillogur.ts` |
| Fjölhyrningsrými (nafn, m², nettó, Magntafla, útflutningur) | `room-polygon.ts` (verk ce22c08f) |

Vantar aðeins: hólf → rými, mælistikur og uppfærslu við breytingar.

## Mælt: lokast hólfin?

`node tools/turbopaint-holf-maeling.cjs` — leiðréttu veggirnir í `fixtures/veggjamaeling` (veggir, gler og hurðir sem
hindranir), 5 cm net, hólf ≥ 2 m². Framlenging = hver veggendi lengdur um þetta til að loka götum.

| Teikning | 0 m | 0,3 m | 0,6 m | 1,2 m |
|---|---|---|---|---|
| R1 (stór opin rými) | 14 hólf | 20 | 22 | 32 |
| R2 (þétt fjölbýli) | 26 hólf / 447 m² | 39 / 1243 m² | 43 / 1308 m² | 53 / 1299 m² |
| R3 (iðnaðarhús) | 11 hólf | 15 | 16 | 19 |
| R4 (lítil hæð) | 3 hólf | 4 | 7 | 10 |

Ályktun: með framlengingu 0 lekur stór hluti rýmanna út (R2: tveir þriðju flatarins). 0,3–0,6 m lokar flestu;
við 1,2 m fara hólf að klofna. Sjálfgefið **0,4 m** fyrir blinda framlengingu. (Taflan er frá 16.12.2026; R2 var þá mæld
með röngum kvarða, sjá neðst. Tólið notar nú `dpmMaelt`.)

## Aðferð

**Hólf** — rastað í Worker, ekki flatarrakning á miðlínum:
1. Veggir, gler, hurðir og svalir teiknaðir með þykkt sinni á net (5 cm, úr kvarðanum); stigar ekki.
2. Laus veggendi leitar beint áfram að vegg innan 1,4 m (dyr án hurðarlínu) og lokar þangað; finnist enginn lengist hann
   aðeins um 0,4 m. Endi sem þegar snertir vegg lengist ekki.
3. Flóðfylling utan frá; hvert svæði sem eftir stendur og er ≥ 2 m² er hólf.
4. Útlína svæðisins rakin, einfölduð (Douglas–Peucker, ~10 cm), hliðarnar lagðar að veggflötunum og skrifuð sem rými
   með `horn`.

Ástæðan: flöturinn verður innanmál (milli veggflata), ekki miðlína í miðlínu sem ofmetur um hálfa veggþykkt á hverja
hlið; T- og X-samskeyti og skakkir veggir þurfa enga sérmeðferð. 100 × 60 m hæð er 2,4 M reitir — undir sekúndu.
Kvarði er skilyrði (sama áminning og í dag: „kvarðaðu fyrst (K)").

**Nöfn lifa endurreikning:** nýtt hólf erfir nafn, lit, „frátalið" og gata af því eldra rými úr veggjum sem það skarast
mest við (`rymi-tillaga.ts`). Rými teiknuð eða færð í höndunum (án merkisins `ur: "veggir"`) eru aldrei snert.

**Mælistikur** — strik milli gagnstæðra veggja í hvora átt hússins, reiknuð af hornum rýmisins við hverja teikningu
(`room-polygon.ts maelistikur`) og aldrei geymd: þær geta því ekki orðið eftir þegar rýmið breytist, og talan, m² og
„breidd × lengd" koma úr sömu hornunum. Strikið liggur þar sem rýmið er breiðast og víkur fyrir merkingunni. Rými undir
4 m², eða þar sem strikin rúmast ekki, fá engar stikur; breidd × lengd stendur þá í merkingunni eins og áður.
Sýnileikinn er stilling á tækinu („Sýna breidd og lengd inni í rýmum" í rýmalistanum).

**Leiðrétting** — notandinn vinnur í veggjaritlinum; 400 ms eftir síðustu breytingu eru hólfin reiknuð aftur í Worker.
⌘Z tekur vegginn og hólfin fylgja. HÆTTA-takki og framvinda eins og í greiningunni.

## Áfangar (hver birtanlegur einn og sér)

1. **Hólf → rými** (takkinn „Finna rými"): KOMIÐ sem tillaga, sjá neðst. Mörkin sem hér voru sett (≥ 80 % af handtöldum
   herbergjum á R2 og R4, flatarmál stofu innan 3 %) nást EKKI enn, þótt litlu muni á fjöldanum.
2. **Uppfærsla við breytingar**: KOMIÐ (`rymi-fylgja.ts`). Sjá neðst.
3. **Mælistikur**: KOMIÐ (`RymisStikur.tsx`).
4. **Keyrt sjálfkrafa** á eftir „Greina veggi".

## Staða áfanga 1 (25.12.2026): takkinn er kominn og leggur fram tillögu

„Finna rými" er í Greining-spjaldinu, í Rými-hamnum og efst í rýmalistanum. Hólfin birtast á teikningunni með m² og
breidd × lengd; notandinn sleppir þeim sem eiga ekki við og samþykkir. Öll rýmin eru eitt Afturkalla-skref.

| Skrá (lib/board) | Hlutverk |
|---|---|
| `holf.ts` | Vélin: veggir → hólf |
| `holf-verk.ts`, `holf-keyrsla.ts` | Vinnuþráður, framvinda, Hætta við; aðalþráður til vara |
| `rymi-tillaga.ts` | Hrein rök: hvaða hólf eru ný, hverju er sleppt, erfð nafna |
| `rymi-tillaga-stada.ts` | Staða tillögunnar (utan borðsins, aldrei vistuð) |
| `components/kjarni/RymiTillaga.tsx` | Spjaldið og hólfin á teikningunni |

Enginn kvarði → engin tala. Ágiskunin um A1 í 1:100 (`kvardiTeikningar`) er ekki notuð: R2 er A2-blað og ágiskunin gaf
rúmlega tvöfalda fermetra. `dpmMaelt` í R2.json er kvarðinn mældur á máli sem stendur á teikningunni.

### Hittni

Borin saman við herbergi sem voru talin í höndunum af teikningunum áður en vélin var keyrð (talningin og tölurnar eru
utan repósins). Með leiðréttum veggjum verða um þrjú af hverjum fjórum herbergjum eitt hólf hvert, með óleiðréttum
veggjum úr Veggjavélinni rúmur helmingur, en með óleiðréttri greiningu í vafranum aðeins um fjórðungur. Fermetrar eru
oftast innan 10 % en sjaldnar innan 3 %.

Þess vegna er þetta tillaga sem notandinn velur úr en ekki sjálfvirkni, og áfangi 4 (keyra sjálfkrafa) á ekki að koma
fyrr en óleiðréttu veggirnir batna. Leiðréttir veggir ráða mestu um útkomuna.

Próf: `rymi-tillaga.test.ts`, `holf.test.ts` og `tools/turbopaint-finna-rymi.cjs` (vafri: tölva, 390 px og 980 px).

## Áfangar 2 og 3 (25.12.2026): rýmin fylgja veggjunum og bera mælistikur

400 ms eftir að vegg er breytt eru hólfin reiknuð aftur í vinnuþræðinum og rýmin sem liggja að honum (innan 0,6 m) fá nýja
útlínu. Reglurnar standa efst í `rymi-fylgja.ts`; þær helstu:

- Aðeins rými merkt `ur: "veggir"`. Rými sem notandinn teiknaði er aldrei snert.
- Rými hverfur ekki þótt veggur opnist, og hólf án eldra rýmis verður ekki að rými: hvort tveggja er „Finna rými".
- Engin ný saga. Afturkalla tekur veggfærsluna og rýmin fylgja. Hvert rými man við hvaða veggi það var reiknað, svo það
  lagast líka þegar afturkallað er í sögumynd sem geymir nýjan vegg en eldra rými.
- Fleiri en 12 nýir eða horfnir veggir í einu er ný greining, ekki leiðrétting, og þá er ekkert reiknað. Færðir veggir
  teljast ekki með: eitt mál leiðrétt getur fært 26 búta.
- Rými sem notandinn færir til eða stækkar stendur þannig þar til veggur við það breytist.

**Mál leiðrétt** (`veggur-ad-mali.ts`, `StikuLeidrettingGluggi.tsx`): smellur á tölu á stiku opnar „Rétt mál". Notandinn
slær inn málið sem stendur á teikningunni og velur hvor veggurinn færist. Veggurinn færist allur meðfram herberginu
(líka hurðir og bútar í sömu línu), endar veggja sem hanga á honum fylgja, og rýmin reiknast aftur. Kvarðinn breytist
ekki: hann er tekinn á langri línu og er nákvæmari en eitt herbergismál. Muni meira en 15 % (og yfir 0,5 m) er það hins
vegar líklega kvarðinn sem er rangur, og þá býður glugginn aðeins „Stilla kvarða". Í rými sem notandinn teiknaði færist
hlið rýmisins sjálfs.

Útkoman er reiknuð í vinnuþræðinum ÁÐUR en nokkuð er fært (`malStemmir`): verði herbergið ekki rétt segir glugginn það og
borðið stendur óbreytt. Mælt um alla
leiðina á sex teikningum (484 leiðréttingar um 10 cm): 438 framkvæmdar, allar réttar á borðinu og allar afturkallaðar
nákvæmlega; 46 hafnað, oftast af því að veggurinn er teiknaður í fleiri línum en einni.

**Nákvæmni:** 5 cm netið skeikaði áður um allt að 2,5 cm á hvert mál. Hliðar sem fylgja vegg eru nú lagðar nákvæmlega að
veggfletinum (`holf.ts leggjaAdVeggjum`), svo það sem eftir stendur er staða veggjanna sjálfra. Á teikningu með
prentuðum málum varð 12,14 × 27,32 m að 12,12 × 27,31 og 2,68 × 4,40 að 2,68 × 4,40; 21 af 23 málum þar
eru innan 5 cm og mesta frávikið 7 cm.
Á sex teikningum fóru herbergi innan 3 % af prentuðum fermetrum úr 33 í 37 af 79, og innan 10 % úr 63 í 65.

Próf: `rymi-fylgja.test.ts`, `veggur-ad-mali.test.ts` og liðir 7–8 í `tools/turbopaint-finna-rymi.cjs`.
