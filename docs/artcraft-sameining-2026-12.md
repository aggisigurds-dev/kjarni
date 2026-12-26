# ArtCraft: eitt forrit úr öllum hinum (heildarplan, 25.12.2026)

Agnar bað um þetta 25.12.2026: tengingarnar við Replicate eru dreifðar um smáforrit, sífellt þarf
að hoppa á milli, og forrit sem eiga að gera það sama skila ólíku. Margt skilar slæmum gæðum eða
skiptir andlitinu út. Þetta skjal er planið; ekkert af áföngunum hér að neðan er byggt enn.

## Staðan í dag (talið í kóðanum)

- Um 37 tól undir `/kjarni/artcraft`, auk Myndvinnslu undir `/kjarni/myndvinnsla`.
- Sömu verkin eru til í mörgum eintökum:
  - skerpa og stækka: 5 tól
  - móta líkama: 3 tól (Líkami, Móta, Myndvinnsla; öll á sömu vél, `likami/bodyWarp.ts`)
  - húð: 3 ólíkar útfærslur
  - andlit, bakgrunnur, fylling, ljós: 2 til 3 tól hvert
  - mynd í myndband: Skýjahreyfimynd og Skýjahreyfi V2 (sama API-leið)
- Móta vefur nú þegar 12 Replicate-tól í eitt kall (`mota/ai.ts`, `runAi()`).
- Tvær útgáfur af MediaPipe eru í notkun.
- „Senda í“ er til á tveimur stöðum með sinn listann hvor (`SendTo.tsx`, `GlobalStagingDock`).

## Hvers vegna gæðin sveiflast og andlit breytast

1. **Engin líkanútgáfa er fest.** Hvert kall flettir upp `latest_version`. Þegar höfundur líkans
   uppfærir það breytist útkoman hjá okkur án þess að nokkuð breytist í kóðanum.
2. **Andlitsvörn er til (`faceProtect.ts`) en ekki notuð alls staðar.** Líkön sem endurteikna alla
   myndina (Flux-breytingar, útvíkkun, sum stækkunarlíkön) teikna andlitið upp á nýtt.
3. **Sama verk, ólíkar stillingar.** Fimm stækkunartól með sínar sjálfgefnu stillingar hvert.
4. **Verk týnast.** Nokkur tól missa verkið við endurhleðslu eða vista ekki í Verkbók, svo ekki er
   hægt að bera saman hvað virkaði.

## Markmiðið

Eitt forrit, **Vinnustofa**, þar sem myndin er alltaf sú sama og maður velur *verk*, ekki forrit.
Fyrir hvert verk er hægt að skipta á milli véla og bera útkomurnar saman hlið við hlið.

| Verk | Vélar til að skipta á milli |
|---|---|
| Móta líkama og andlit | Í vafra (Myndvinnsla, ókeypis og strax) |
| Húð og útlit myndar | Í vafra · Andlitsfegrun |
| Skerpa og stækka | Topaz · Clarity · hin stækkunarlíkönin |
| Breyta með texta | Flux-vélarnar í Breyta mynd |
| Bakgrunnur, fjarlægja hlut, útvíkka | núverandi tól hvert um sig |
| Ljós | IC-Light (Endurljós) |
| Mynd í myndband | Skýjahreyfi V2 · Skýjahreyfimynd (Wan 2.2, Kling) |

## Áfangar

Hver áfangi er sjálfstæður, skilar einhverju nothæfu og fer í sér PR.

**1. Vélaskrá.** Ein skrá (`artcraft/velar.ts`) sem telur upp hverja vél: verk, líkan, **fest
útgáfa**, kostnaðarviðmið, hvort hún endurteiknar andlit. Öll köll fara um `runAi()`. Engin
breyting á viðmóti; þetta eitt stöðvar sveiflurnar.

**2. Andlitsvörn sjálfgefin** (í dag aðeins í Upplyftingu, Heilmynd og Diffbir)**.** Hver vél sem endurteiknar myndina fær andlitið úr upprunamyndinni
lagt aftur yfir (`faceProtect.ts`), með rofa til að slökkva. Mælt með andlitslíkindum fyrir og
eftir, og viðvörun birt ef andlitið breyttist samt.

**3. Vinnustofan.** Myndvinnsla verður skelin: myndin efst, verkin í ræmu, vélaval undir hverju
verki. Staðbundnu verkin (móta, húð, útlit) eru þegar þar; skýjaverkin bætast við sem flipar sem
kalla á vélaskrána. Útkoma verður ný útgáfa af myndinni, með „Fyrir / Eftir“ og afturköllun.

**4. Samanburður.** „Prófa aðra vél“ keyrir sama verk á annarri vél og sýnir báðar útkomur hlið
við hlið. Kostnaður sést áður en ýtt er.

**5. Verkbók heldur utan um allt.** Hvert skýjaverk er skráð við ræsingu og lifir af
endurhleðslu. Verkbók fylgist með öllum vélum, ekki aðeins Clarity.

**6. Myndband.** Úr Vinnustofunni beint í Skýjahreyfi V2 með myndina meðferðis (sendingin er
komin í Myndvinnslu); næst verður það flipi í sömu skel.

**7. Gömlu smáforritin.** Þau standa áfram á sínum slóðum þar til Vinnustofan nær yfir verk
þeirra; þá vísa þau þangað. Engu er eytt nema Agnar ákveði það.

## Það sem Agnar ákveður

- Hvaða vél er sjálfgefin í hverju verki (best að velja eftir samanburð í áfanga 4).
- Greidd prufuköll: áfangar 2 og 4 þurfa nokkur Replicate-köll á prufumynd til að sannreyna.
- Hvenær gömul smáforrit eru tekin úr valmyndinni.
