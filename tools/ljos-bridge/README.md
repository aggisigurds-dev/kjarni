# Heimabrúin — öll ljósin heima á /ljos

Heimatölvan (eða Raspberry Pi) tengir ljósakerfin við `kjarni.vercel.app/ljos`:

| Kerfi | Hvernig | Tenging |
|---|---|---|
| IKEA Dirigera | beint á heimanetinu (`ikea.mjs`) | `npm run auth`, ýta á takkann undir stöðinni |
| Philips Hue | beint á heimanetinu (`hue.mjs`) | „Tengja Hue“ á /ljos, ýta á takkann ofan á brúnni |
| Luminus (Tuya) | beint á heimanetinu (`luminus.mjs`, `tuya.mjs`) | lyklar sóttir einu sinni úr Smart Life, sjá neðst |

**Tölvan hringir sjálf út** og talar við símann um Supabase Realtime. Ekkert er opnað inn á heimanetið og hvorki þarf
göng (tunnel) né lykla í Vercel. Skeytin eru dulkóðuð (AES-GCM) með heimilislykli sem er aðeins í `.env` hér og í tækjunum
sem hafa verið tengd; rásin sjálf er opin en heitið er leitt af lyklinum. Dulkóðunin er í `apps/slokkvitaeki/app/ljos/ras.ts`
og báðir endar nota sömu skrána.

## Uppsetning (Node ≥ 22.18)

1. `npm i` í þessari möppu.
2. Lyklar búa í `.env` (í `.gitignore`, ALDREI commit-a og aldrei prenta). Brúin býr sjálf til `LJOS_LYKILL`.
3. `npm run auth`, ef `DIRIGERA_TOKEN` vantar. IP-talan uppfærist sjálf ef stöðin fær nýja.
4. `npm start` keyrir brúna. `npm run vakta` ræsir hana líka aftur ef hún stöðvast og skrifar í `heimabru.log`.
5. Á heimatölvunni sér verkáætlunin `Kjarni-Ljos` í Windows um `--vakta`, við innskráningu og á 10 mín. fresti.

## Nýr sími

- Síminn opnar /ljos og sýnir 16 stafa einnota kóða. Í heimatölvunni: `node heimabru.mjs --samthykkja <kóði>`.
  Kóðinn fer aldrei á rásina. Báðir endar sanna að þeir þekki hann, og heimilislykillinn fer hvorki í spjall né slóð.
- Eða: „Tengja annan síma“ í tæki sem er þegar tengt, og skanna QR-kóðann.
- Loka öllum tækjum í einu: eyða línunni `LJOS_LYKILL` úr `.env` og endurræsa brúna. Hver sími ýtir þá á
  „Aftengja þetta tæki“ og fær nýjan kóða.

## Búnaðarskráin

Flipinn „Búnaður“ á /ljos sýnir allt sem er ekki ljós: fjarstýringar, innstungur, skynjara og stöðvar.

- Það sem stöðvarnar þekkja kemur sjálfkrafa, með rafhlöðustöðu og því hverju fjarstýringin stýrir. Sótt á mínútu fresti.
- Annað er handskráð á síðunni og geymt í `bunadur.json` hér (í `.gitignore`, aldrei í repóið). Allir tengdir símar sjá það.
- Skemmist `bunadur.json` skrifar brúin aldrei yfir hana. Síðan segir þá frá því og skráin er löguð í höndunum.
- Innstungum er ekki stýrt héðan enn.
- Flýtitakkar (SOMRIG): á síðunni er valið hvaða senu hver ýting ræsir. Valið er vistað á stöðinni sem kveikja í senunni
  (`scenes.update`), svo takkinn virkar þó slökkt sé á tölvunni og breytingin sést í IKEA-appinu. Aðgerðum senanna er
  aldrei breytt. Senur með `commands` (t.d. hljóð) er aðeins hægt að breyta í IKEA-appinu.
- Aðrar fjarstýringar stýra sínum ljósum beint, án brúarinnar. Hvað stöðin segir þegar ýtt er á þær er ÓMÆLT.

## Luminus

Borðarnir eru Tuya-tæki og tala við brúna beint á heimanetinu (útgáfa 3.5, TCP 6668), án skýs. Þeir þurfa að vera í
Smart Life-appinu þegar lyklarnir eru sóttir. Eftir það þarf appið ekki, en það virkar áfram.

- Lyklarnir eru í `~/.kjarni-ljos/luminus/lyklar.json`, aldrei í repóinu og aldrei prentaðir. Sé borði settur upp á nýtt
  í appinu fær hann nýjan lykil og þá þarf að sækja þá aftur.
- Borðar sem heita það sama í Smart Life eru **eitt ljós** á síðunni og fá alltaf sömu skipun.
- Brúin finnur borðana sjálf: hún leitar að opinni gátt á netinu og aðeins réttur borði svarar með sínum lykli. Ný
  IP-tala skiptir því engu. Síðasta tala er geymd í `stadir.json` við hlið lyklanna.
- Birta og litur eru lesin úr gildi 24 en skrifuð í gildi 61 („paint_colour_data“). Hvort tveggja er mælt á borðunum
  sjálfum á meðan þeim var stýrt úr Smart Life (02.01.2027).

## Hringrofinn (Hue tap dial switch)

Rofinn stýrir öllum ljósum heimilisins, í öllum kerfunum (`rofi.mjs`). Hvað takkarnir gera er valið á síðunni og geymt í
`stemningar.json`. Sjálfgefið (`SJALFGEFINN_ROFI` í `stemning.ts`): 1 dagur, 2 kvöld, 3 nótt
(aðeins ljósaborðarnir, 1%) og 4 slekkur allt. Hringurinn hækkar og lækkar birtu á öllu sem logar.

- Brúin hlustar á atburðastraum Hue (v2) og tengist aftur sjálf. **Heimatölvan þarf að vera í gangi.**
- Eigin stilling rofans í Hue-appinu á að vera óvirk, annars svara Hue-perurnar tvisvar.
- IKEA fær eina skipun á herbergi þegar öll ljós þess eiga að verða eins, annars eina á hvert ljós.
- Hver ýting fer í `heimabru.log` með fjölda ljósa og tíma.

## Próf

`npm test` — dulkóðun, pörun, endurteknar og úreltar skipanir, gervi-Hue-brú, gervi-Luminus-borðar, hringrofinn, búnaðarskrá.

## Eldri leið: HTTP-brú og göng

`bridge.mjs` er IKEA-brúin frá 08.11.2026 fyrir `/api/ljos` í skýinu (`LJOS_BRIDGE_URL`, `LJOS_BRIDGE_TOKEN`, `LJOS_PIN` í
Vercel og Cloudflare-göng úr `start-tunnel.vbs`). Hún er **ekki í notkun**: göngin fá nýja slóð við hverja ræsingu.
Hún hlustar aðeins á 127.0.0.1 og neitar öllu án `Authorization: Bearer <BRIDGE_TOKEN>`.

### Endapunktar

- `GET /lights` → `[{ id, name, room, on, bri (1-100), reachable, color (#hex), canColor, canWhite }]`
- `PUT /state` `{ ids: [..], on?, bri?, color?: "#rrggbb", white?: "warm"|"neutral"|"cool" }`
  → `{ ok: true, failed: [ids sem höfnuðu] }`; 502 ef öll ljósin höfnuðu.
  Hvíta hitastigið (2700/3300/4000 K) er klemmt innan bils hverrar peru.

### Lærdómshamur (fjarstýringar)

`npm run learn` (= `node --env-file=.env bridge.mjs --learn`) listar fjarstýringarnar sem Dirigera
þekkir (nafn, tengd/OFFLINE, rafhlaða, id) og skrifar svo alla atburði í gluggann:
`[HNAPPUR] <id> singlePress|doublePress|longPress` (remotePressEvent) eða `[fjarstýring] <id> {...}`.
Ýttu á hnapp og sendu það sem birtist. **Óvíst enn** hvort Dirigera tilkynnir hnappaýtingar frá
fjarstýringum sem eru tengdar beint við ljós; ótengd fjarstýring (t.d. „Hring") er líklegust til að
sýna atburði. Skiptu um CR2032-rafhlöðu ef hún er offline.

Prófað 08.11.2026 gegn raunverulegu Dirigera (25 ljós): `GET /lights` og 401 án lykils virka,
bæði staðbundið og gegnum Cloudflare quick tunnel. dirigera 2.0.2 — `lights.setLightTemperature` er til (ágiskunin stóðst).
