# kjarni — project guide for Claude

Kjarni er **platform-monorepo-ið**: einn kóðagrunnur, margar síður/öpp fyrir
Slökkvitæki ehf + Brunahólf ehf (Next.js 16 · Supabase · Turborepo · TypeScript ·
Tailwind · shadcn/ui). Öppin búa undir `apps/` (`web`, `slokkvitaeki`,
`database` = Supabase local stack); deilt efni undir `packages/`.

**Lestu `AGENTS.md` fyrst** — setup-skrefin, `.env`-reglurnar og
gagnagrunns-vinnuflæðið (schema-breytingar í `apps/database/supabase/schemas/*.sql`,
ALDREI handskrifaðar migrations — `supabase db diff -f <nafn>`). Það skjal er
kanónískt; þetta skjal endurtekur það ekki.

> **📋 Í upphafi vinnu-session:** líta á opin verk á Verkefnalistanum —
> `GET https://brunaholf.netlify.app/api/verkefnalisti` (status: beidni/i_vinnu) —
> áður en nýtt verk er hafið (standing instruction Agnars 2026-07-30).
> Vinnureglurnar: `.claude/skills/verkefnalisti/`. ATH: POST-reiturinn heitir
> `status`, ekki `stada` — API-ið hunsar óþekkta reiti hljóðlaust.

---

## 🧭 HVER KANN HVAÐ — sérfræðingarnir

Allur sérfræðingahópurinn úr rekstrar-repóunum er hér í `.claude/agents/` svo
kjarna-sessions hafi sömu viðskiptaþekkingu (sama Supabase-verkefnið,
`osfdzskyvisifcwyjkuk`, liggur undir öllu).

⚠️ **Afrit, ekki frumrit.** Kanóníska eintak hvers sérfræðings býr í repo-inu í
„Heim"-dálknum — file:line vísanir þeirra eiga við ÞAÐ repo, ekki kjarna.
Breytingar fara þangað fyrst og eru svo endurafritaðar hingað. Afritað 2026-08-20,
samstillt aftur 2026-08-31 (níu eintök höfðu dregist aftur úr — joker vantaði 353 línur).

| Spurningin snýst um … | → Sérfræðingur | Heim |
|---|---|---|
| Viðskiptavini, kennitölur, rekstrarfélög, `customers_base`, customer.html | `kunnaskra` ❄️ | brunaholf |
| Verðútreikninga, taxta, VSK, afslætti, NLSH, gata-uppgjör, dkPlus, pricing_guide | `bokari` 💫 | brunaholf |
| Skýrslu↔reikningur pör (document_pairs), þekju, gloppur | `sara-organizer` 🗂️ | brunaholf |
| Skjöl, Drive, PDF, endurnefningu, multitool, Eyðublöð | `skjol` 🎙️ | brunaholf |
| Tímavera, Ajour, Payday, Redder, email-innsog, sjálfvirkni | `gagnaleidslur` 🥊 | brunaholf |
| Hub-flipa og hvar eitthvað í brunaholf `index.html` býr | `framendi` 🗂️ | brunaholf |
| Hvað er bilað — Supabase vs Netlify vs Claude vs appið | `kerfisheilsa` 🩺 | brunaholf |
| Hraða, þung köll, polling | `hradi` 💥 | brunaholf |
| Tengingar/lyklar á Kerfisheilsu-borðinu | `tengingar` 😤 | brunaholf |
| Dagleg yfirsýn + jarvis.html (svið, raddir, TTS) | `jarvis` 🎩 | brunaholf |
| RLS, policies, lyklar/tokens, public buckets — öryggið | `oryggi` 🔒 | brunaholf |
| Hype-yfirlitið — sigrarnir og það sem á að klára | `hype` 🇺🇸 | brunaholf |
| Sölu/POS, reikninga, PDF-vistun, úttektartexta | `sala-reikningar` | slokkvitaeki |
| Fylla úttektarskýrslur LIVE, verðin, Cowork/MCP-flæðið 🤝 | `sara-coworker` | slokkvitaeki |
| Flipa/borð/nav í Slökkvitæki-appinu (Verkborð, Bílstjóri …) | `bord-flettur` | slokkvitaeki |
| theme.css hönnunarkerfið + skeletons | `thema` | slokkvitaeki |
| AI-aðstoðarmanninn (Customer brief, watchlist) | `adstod` | slokkvitaeki |
| Útlit, farsímaskjái, endurhönnun — hönnuðurinn 🃏 | `joker` | slokkvitaeki |
| QR-merki, miðaprentun (Brother PT-P750W), raðnúmer | `prentun` | slokkvitaeki |
| Kort, Leaflet, mapfix, geocode/Nominatim | `kort` | slokkvitaeki |
| Staðreyndayfirferð — kerfið segir eitt, gögnin annað (factcheck_bord) | `natalie` 🌸 | slokkvitaeki |
| Hvar búnaður á að vera, lög og reglur brunavarna, byggingarlýsing, sameign í fjölbýli, búnaðargreining, TurboPaint — **yfirmaður Expendables** | agent+skill `arnold` 💪 | slokkvitaeki |
| Tilboð í brunaviðvörunarkerfi (372 kúnnar, EN 54) — Arnolds Expendables | `dolph-lundgren` 🔫 | slokkvitaeki |
| Tilboð í sprinkler / vatnsúðakerfi (246 kúnnar, EN 12845) — Arnolds Expendables | `terry-crews` 💪 | slokkvitaeki |
| Tilboð í slökkvikerfi eldhús (79 kúnnar, EN 16282) — Arnolds Expendables | `wesley-snipes` 🗡️ | slokkvitaeki |
| Teikning → tilboð, fjölkerfatilboð, v_stadur_kerfi tækifæri — Arnolds Expendables | `randy-couture` 🤼 | slokkvitaeki |
| Landspítalaverkið (NLSH) í heild: hvernig allt reiknast, uppgjör á móti stöðuskýrslu, hvað er búið og eftir | `dr-house` 🩻 | brunaholf |

`kunnaskra` er brunaholf-útgáfan (kúnna-líkanið sjálft — brunaholf á
`customers_base`); app-hliðar útgáfa slokkvitaeki var ekki afrituð til að forðast
nafnaárekstur.

**Notkun:** kallaðu á sérfræðinginn með Agent-tólinu (`subagent_type`), eða lestu
skrána beint. **Ekki afrita innihald þeirra hingað** — ein staðreynd á einn stað.

## Skills

- `.agents/skills/` = repo-tólin (t.d. supabase-schema-migrations) — sjá AGENTS.md;
  þau eru EKKI tvítekin í `.claude/`.
- `.claude/skills/` = viðskipta-skills (Drive-reglurnar, cowork-doc-sweep,
  verkefnalisti, hönnunar-skills o.fl.) sem eiga við þvert á repo.

## Systur-repóin

- **slokkvitaeki** (slokkvitaeki.netlify.app) — núverandi Slökkvitæki-app; plain
  HTML/JS + Netlify functions. Deploy AÐEINS með `git push` (aldrei `deploy.js`).
- **brunaholf** (brunaholf.netlify.app) — stjórnstöð/hub móðurfélagsins; einnig
  Verkefnalisti-borðið og API-in sem sérfræðingarnir vísa í.
- Bæði nota SAMA Supabase-verkefni og kjarni: `osfdzskyvisifcwyjkuk`.
  ⚠️ RLS-staðan þar er opin (sjá `oryggi`) — kjarni-öpp eiga að gera betur frá
  fyrsta degi: RLS + policies fylgja hverri nýrri töflu (sbr. AGENTS.md
  schema-vinnuflæðið).

## Agent-afrit (tools/sync-agents.cjs — 04.11.2026)

- Skrárnar í `.claude/agents/` sem byrja (strax eftir frontmatter) á
  `> ⚠️ **Afrit** — frumrit í ../<repo>/.claude/agents/<nafn>.md …` (eldri merki bera C:\projects-slóð) eru **afrit, ekki
  frumrit**. Breyttu þeim ALDREI hér — breyttu frumritinu í brunaholf/slokkvitaeki og samstilltu.
- `node tools/sync-agents.cjs --check` — sýnir rek per skrá (`ok | úrelt | vantar | munaðarlaust`),
  exit 1 ef eitthvað hefur rekið. Keyrðu áður en þú treystir afriti.
- `node tools/sync-agents.cjs --sync` — afritar frumritin hingað og setur afrit-merkið.
  `--hreinsa` eyðir munaðarlausum afritum (t.d. `hype`, sameinað í `jarvis` 23.10 — eytt 04.11).
- Repóin eru fundin afstætt: systurmöppur kjarna (líka úr git worktree, þá við hlið aðalafritsins), eða
  `PROJECTS_ROT`. Finnist hvorugt frumrit-repóið hættir tólið; vanti annað neitar `--hreinsa`. Próf:
  `node --test tools/sync-agents.test.cjs`.
- Heimild per agent: `../brunaholf/data/agents-registry.json` (`heimili`), annars
  brunaholf ef skráin er til þar, annars slokkvitaeki. Taflan „HVER KANN HVAÐ" hér að ofan er
  eldri en þetta — afritin eru nú 52 (03.12.2026: samstillt aftur, `arnold` 💪 og `odin` 👁️ bættust við; 15.11.2026: `tony-stark` 🦾 aðalráðgjafinn og Avengers-teymi hans —
  `black-widow`, `hawkeye`, `captain-america`, `spider-man` — auk `heimaleiga` og `center-hotel` bættust við).
- **Kjarna-frumrit** (engin afrit-merki, búa HÉR): `kjarni-vefur` 🕶️ (skelin, Vercel, Stjórnstöð,
  Tólaskrá), `artcraft` 🎨 (`/kjarni/artcraft` + API), `skraning` 📚 (`/kjarni/skraning`, skr_*),
  `johnny` 🪓 (`/kjarni/apex-constructions`: kostnaðaráætlanir og efnislistar smíðaframkvæmda, apexc_*; skills
  `apex-constructions` og `birgjaverd`; bættist við 26.12.2026),
  `3dwork` 🔧 (`/3dwork` í apps/web, `work3d_projects`, Partasafnið; CAD á pörtum og merkjarafræði
  í skill **3dJoker** á heimatölvunni).
  **`gatakort` 🥋 (Jackie Chan)** á `/kjarni/skraning/kort` + `/skyrsla` og tólin `apps/slokkvitaeki/tools/skraning-gatakort-*`
  (lög, vörpun, pörun), en BÝR í brunaholf (afrit hér): verkferlið `gatakort-nytt-husnaedi` og `NLSH-DAGBOK.md` eru í
  `brunaholf/.claude/skills/gatakort-nytt-husnaedi/`.
  Síðukortið `.claude/sidukort.json` segir hver á hverja leið.
