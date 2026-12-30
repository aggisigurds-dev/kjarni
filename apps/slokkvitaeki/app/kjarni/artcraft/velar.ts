/** Vélaskrá ArtCraft: hvert Replicate-líkan sem ArtCraft notar, á einum stað.
 *
 * Áfangi 1 í docs/artcraft-sameining-2026-12.md. Áður fletti hvert kall upp
 * nýjustu útgáfu líkansins, svo útkoman breyttist þegar höfundur uppfærði það.
 * Nú les `app/api/_lib/replicateUtgafa.ts` útgáfuna héðan.
 *
 * Reglur skrárinnar:
 *   - Eitt líkan = ein færsla, þótt það þjóni mörgum verkum og leiðum.
 *   - `utgafa` er annaðhvort 64 stafa útgáfunúmer (fest) eða null. Sé hún null
 *     VERÐUR `ofest` að segja hvers vegna; þá er nýjasta útgáfa sótt í hverju
 *     kalli eins og áður.
 *   - `tillaga` er útgáfunúmer sem var lesið af opinberri síðu líkansins en
 *     ekki staðfest með lykli. Hún er ekki notuð í köllum.
 *   - `kostnadur` er viðmið sem þegar stóð í kóðanum eða viðmótinu, annars
 *     null. Engar tölur eru áætlaðar hér.
 *   - `endurteiknarAndlit` er mat á því hvernig líkanið vinnur (teiknar það
 *     alla myndina upp á nýtt eða aðeins hluta hennar), ekki mæling. Áfangi 2
 *     mælir þetta.
 *
 * Engir lyklar eiga heima hér og skráin flytur ekkert inn, svo bæði
 * server-leiðir og `node --test` geta lesið hana.
 *
 * Útgáfur festar 26.12.2026. Samfélagslíkön: lesin af replicate.com, þar sem
 * útgáfusíðan og líkanssíðan sögðu það sama. Official-líkön (`official: true`):
 * staðfest með GET `/v1/models/{eigandi}/{heiti}` með lykli (kostar ekkert).
 * Þegar líkan á að uppfærast er númerinu breytt HÉR, vísvitandi, og útkoman
 * borin saman fyrst. Hætti Replicate að keyra festa útgáfu official-líkans
 * skilar kallið villu; þá er nýtt númer sótt með sama GET og sett hér. */

export const VERK = [
  "staekka",
  "breyta",
  "bakgrunnur",
  "fjarlaegja",
  "fylla",
  "utvikka",
  "ljos",
  "andlit",
  "andlitsskipti",
  "vidgerd",
  "litun",
  "dypt",
  "teikna",
  "innblastur",
  "myndband",
  "myndband-staekka",
  "myndband-andlit",
  "tonlist",
] as const;
export type Verk = (typeof VERK)[number];

export type Vel = {
  /** `eigandi/heiti` á Replicate. */
  likan: string;
  verk: readonly Verk[];
  /** route.ts-skrár undir app/api sem kalla á líkanið. */
  leidir: readonly string[];
  /** Fest útgáfa (64 stafa sextándakerfisnúmer) eða null. */
  utgafa: string | null;
  /** Ástæðan þegar útgáfan er ekki fest; null þegar hún er fest. */
  ofest: string | null;
  /** Óstaðfest útgáfa af opinberri síðu líkansins; ekki notuð í köllum. */
  tillaga: string | null;
  /** Hvenær útgáfan (eða tillagan) var gefin út á Replicate. */
  utgafaFra: string | null;
  /** „Official“ á Replicate: Replicate og höfundur halda líkaninu við. null = ekki vitað. */
  official: boolean | null;
  /** Kostnaðarviðmið eins og það stóð í kóðanum, eða null. */
  kostnadur: string | null;
  endurteiknarAndlit: boolean;
  athugasemd?: string;
};

export const VELAR: readonly Vel[] = [
  // ── Stækka og skerpa ──────────────────────────────────────────────────
  {
    likan: "topazlabs/image-upscale",
    verk: ["staekka"],
    leidir: ["upplyfting/route.ts", "breyta/pruna/route.ts", "endurljos/route.ts", "innblastur/route.ts"],
    utgafa: "2fdc3b86a01d338ae89ad58e5d9241398a8a01de9b0dda41ba8a0434c8a00dc3",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-04-25",
    official: true,
    kostnadur: "$0.05 á hverja 12 MP einingu",
    endurteiknarAndlit: false,
    athugasemd: "Með face_enhancement á vinnur líkanið sérstaklega í andlitum.",
  },
  {
    likan: "philz1337x/clarity-pro-upscaler",
    verk: ["staekka"],
    leidir: ["upplyfting/clarity/route.ts"],
    utgafa: "8e33eb474936d75d3ceaa787f3e66f5ba16f35db0853a7697a4ca4e5fc14b6cd",
    ofest: null,
    tillaga: null,
    utgafaFra: "2026-04-30",
    official: true,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Dreifilíkan sem teiknar smáatriði upp á nýtt.",
  },
  {
    likan: "tencentarc/gfpgan",
    verk: ["vidgerd", "andlit"],
    leidir: ["vidgerd/replicate/route.ts"],
    utgafa: "0fbacf7afc6c144e5be9767cff80f25aff23e52b0708f17e20f9879b2f21516c",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-03-14",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Andlitsviðgerð: teiknar andlitið upp á nýtt, það er tilgangurinn.",
  },

  // ── Breyta með texta ──────────────────────────────────────────────────
  {
    likan: "prunaai/p-image-edit",
    verk: ["breyta", "andlit"],
    leidir: ["breyta/pruna/route.ts", "andlitsfegrun/replicate/route.ts"],
    utgafa: "d78f3c4b0b52201bce76c7867e8b6194c77562f5bd0dab745f4ecd7c789c4577",
    ofest: null,
    tillaga: null,
    utgafaFra: "2026-11-02",
    official: true,
    kostnadur: "~$0.01 á mynd",
    endurteiknarAndlit: true,
  },
  {
    likan: "flux-kontext-apps/professional-headshot",
    verk: ["breyta", "andlit"],
    leidir: ["breyta/headshot/route.ts"],
    utgafa: "383e326b60ec0bd451af148f204579fc9dcc13c030df51ff2af628b2d2cdb21e",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-11-12",
    official: true,
    kostnadur: "~$0.05 á mynd",
    endurteiknarAndlit: true,
  },
  {
    likan: "black-forest-labs/flux-redux-dev",
    verk: ["innblastur"],
    leidir: ["innblastur/route.ts"],
    utgafa: "96b56814e57dfa601f3f524f82a2b336ef49012cda68828cb37cde66f481b7cb",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-03-18",
    official: true,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Býr til nýja mynd í anda fyrirmyndarinnar.",
  },

  // ── Bakgrunnur, fjarlægja, fylla, útvíkka ─────────────────────────────
  {
    likan: "851-labs/background-remover",
    verk: ["bakgrunnur"],
    leidir: ["bakgrunnur/replicate/route.ts"],
    utgafa: "a029dff38972b5fda4ec5d75d7d1cd25aeff621d2cf4946a41055d7db66b80bc",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-12-19",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: false,
  },
  {
    likan: "bria/generate-background",
    verk: ["bakgrunnur"],
    leidir: ["breyta/background/route.ts", "svidsmynd/replicate/route.ts"],
    utgafa: "d6bf236a78ea02edb7b79fd93ff02db58133914b9c11bac310351d19cdaf2db3",
    ofest: null,
    tillaga: null,
    utgafaFra: "2026-12-06",
    official: true,
    kostnadur: "~$0.04 á mynd",
    endurteiknarAndlit: false,
    athugasemd: "Heldur forgrunninum og teiknar aðeins bakgrunninn.",
  },
  {
    likan: "bria/eraser",
    verk: ["fjarlaegja"],
    leidir: ["fjarlaegjahlut/replicate/route.ts"],
    utgafa: "259114128562df42439c02e08507321ce087019f05fd87797d2210618cfea6ff",
    ofest: null,
    tillaga: null,
    utgafaFra: "2026-12-06",
    official: true,
    kostnadur: "~$0.02–0.04 á mynd",
    endurteiknarAndlit: false,
    athugasemd: "Teiknar aðeins innan grímunnar.",
  },
  {
    likan: "bria/genfill",
    verk: ["fylla"],
    leidir: ["himinn/replicate/route.ts"],
    utgafa: "8af12cbb835b2bf4de112fc734ca82a501d25528de48610cb22e2a292ec41883",
    ofest: null,
    tillaga: null,
    utgafaFra: "2026-12-06",
    official: true,
    kostnadur: "~$0.02–0.04 á mynd",
    endurteiknarAndlit: false,
    athugasemd: "Teiknar aðeins innan grímunnar.",
  },
  {
    likan: "black-forest-labs/flux-fill-dev",
    verk: ["fylla", "utvikka"],
    leidir: ["skyjastudio/flux-fill/route.ts", "utvikka/route.ts"],
    utgafa: "a053f84125613d83e65328a289e14eb6639e10725c243e8fb0c24128e5573f4c",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-03-31",
    official: true,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Öll myndin fer í gegnum líkanið; andlit innan grímu teiknast upp á nýtt.",
  },

  // ── Ljós ──────────────────────────────────────────────────────────────
  {
    likan: "zsxkib/ic-light",
    verk: ["ljos"],
    leidir: ["endurljos/route.ts"],
    utgafa: "d41bcb10d8c159868f4cfbd7c6a2ca01484f7d39e4613419d5952c61562f1ba7",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-05-21",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
  },
  {
    likan: "zsxkib/ic-light-background",
    verk: ["ljos"],
    leidir: ["endurljos/route.ts"],
    utgafa: "60015df78a8a795470da6494822982140d57b150b9ef14354e79302ff89f69e3",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-05-21",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
  },

  // ── Andlit ────────────────────────────────────────────────────────────
  {
    likan: "zsxkib/instant-id",
    verk: ["andlit"],
    leidir: ["andlit/route.ts"],
    utgafa: "2e4785a4d80dadf580077b2244c8d7c05d8e3faac04a04c02d8e099dd2876789",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-12-11",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Býr til nýja mynd af sama andliti.",
  },
  {
    likan: "noahgsolomon/face-swap",
    verk: ["andlitsskipti"],
    leidir: ["andlitslas/route.ts", "breyta/pruna/route.ts", "endurljos/route.ts"],
    utgafa: "a464740b71c909c1b4141f8ba99ba09536cc91b5c6a0cc6b3e6294a0de69cd94",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-04-02",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Notað til að leggja upprunalega andlitið aftur yfir útkomu annarra véla.",
  },

  // ── Litun og dýpt ─────────────────────────────────────────────────────
  {
    likan: "piddnad/ddcolor",
    verk: ["litun"],
    leidir: ["litun/route.ts"],
    utgafa: "ca494ba129e44e45f661d6ece83c4c98a9a7c774309beca01429b58fce8aa695",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-01-12",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: false,
  },
  {
    likan: "cjwbw/depth-anything",
    verk: ["dypt"],
    leidir: ["dypt/route.ts"],
    utgafa: "e5b0454205013708df48492a13a8ee4b3c412173362fc56c6b5558eb54e527e5",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-01-24",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: false,
    athugasemd: "Skilar dýptarkorti, ekki breyttri mynd.",
  },

  // ── Teikna úr texta ───────────────────────────────────────────────────
  {
    likan: "stability-ai/sdxl",
    verk: ["teikna"],
    leidir: ["skyjastudio/replicate/route.ts"],
    utgafa: "7762fd07cf82c948538e41f63f77d685e02b063e37e496e96eefd46c929f9bdc",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-05-23",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
  },
  {
    likan: "asiryan/juggernaut-xl-v7",
    verk: ["teikna"],
    leidir: ["skyjastudio/juggernaut/route.ts"],
    utgafa: "6a52feace43ce1f6bbc2cdabfc68423cb2319d7444a1a1dae529c5e88b976382",
    ofest: null,
    tillaga: null,
    utgafaFra: "2023-12-05",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
  },

  // ── Myndband ──────────────────────────────────────────────────────────
  {
    likan: "wan-video/wan-2.2-i2v-fast",
    verk: ["myndband"],
    leidir: ["_lib/wanI2v.ts"],
    utgafa: "4eaf2b01d3bf70d8a2e00b219efeb7cb415855ad18b7dacdc4cae664a73a6eea",
    ofest: null,
    tillaga: null,
    utgafaFra: "2026-01-16",
    official: true,
    kostnadur: "~$0.05 á myndband",
    endurteiknarAndlit: true,
  },
  {
    likan: "kwaivgi/kling-v2.1",
    verk: ["myndband"],
    leidir: ["skyjahreyfimynd/kling/route.ts"],
    utgafa: "daad218feb714b03e2a1ac445986aebb9d05243cd00da2af17be2e4049f48f69",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-11-07",
    official: true,
    kostnadur: "~$0.28 á myndband",
    endurteiknarAndlit: true,
  },
  {
    likan: "smoretalk/flux-upscaler",
    verk: ["staekka"],
    leidir: ["upplyfting/flux/route.ts"],
    utgafa: "368d01017be5847748e3d43c55b59fb634b03396a8c19c83fb2806dfbbc87cb2",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-12-09",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Dreifilíkan sem teiknar smáatriði upp á nýtt.",
  },
  {
    likan: "nightmareai/real-esrgan",
    verk: ["staekka"],
    leidir: ["upplyfting/realesrgan/route.ts"],
    utgafa: "b3ef194191d13140337468c916c2c5b96dd0cb06dffc032a022a31807f6a5ea8",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-10-27",
    official: true,
    kostnadur: null,
    endurteiknarAndlit: false,
    athugasemd: "Stækkar án þess að búa til nýtt efni; með face_enhance á fer andlitið í gegnum GFPGAN.",
  },
  {
    likan: "recraft-ai/recraft-crisp-upscale",
    verk: ["staekka"],
    leidir: ["upplyfting/recraft/route.ts"],
    utgafa: "834a609bcea59d161bf20a682b55bd4edc8b516033048996df974c1312c8ca51",
    ofest: null,
    tillaga: null,
    utgafaFra: "2026-11-10",
    official: true,
    kostnadur: null,
    endurteiknarAndlit: false,
    athugasemd: "Skerpir og hreinsar; á ekki að breyta efni myndarinnar.",
  },
  {
    likan: "cjwbw/supir-v0q",
    verk: ["staekka"],
    leidir: ["upplyfting/supir/route.ts"],
    utgafa: "ede69f6a5ae7d09f769d683347325b08d2f83a93d136ed89747941205e0a71da",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-02-23",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Dreifilíkan sem teiknar smáatriði upp á nýtt.",
  },
  {
    likan: "fewjative/ultimate-sd-upscale",
    verk: ["staekka"],
    leidir: ["upplyfting/ultrasharp/route.ts"],
    utgafa: "5daf1012d946160622cd1bd45ed8f12d9675d24659276ccfe24804035f3b3ad7",
    ofest: null,
    tillaga: null,
    utgafaFra: "2023-11-15",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Stable Diffusion í flísum; teiknar smáatriði upp á nýtt.",
  },
  {
    likan: "zsxkib/diffbir",
    verk: ["vidgerd"],
    leidir: ["diffbir/route.ts"],
    utgafa: "51ed1464d8bbbaca811153b051d3b09ab42f0bdeb85804ae26ba323d7a66a4ac",
    ofest: null,
    tillaga: null,
    utgafaFra: "2023-10-12",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Viðgerð með dreifilíkani; teiknar skemmd svæði og andlit upp á nýtt.",
  },
  {
    likan: "zsxkib/seedvr2",
    verk: ["vidgerd"],
    leidir: ["heilmynd/route.ts"],
    utgafa: "ca98249be9cb623f02a80a7851a2b1a33d5104c251a8f5a1588f251f79bf7c78",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-11-09",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Viðgerð á mynd og myndbandi í einu skrefi; öll myndin fer í gegnum líkanið.",
  },
  {
    likan: "black-forest-labs/flux-kontext-dev",
    verk: ["breyta"],
    leidir: ["breyta/pruna/route.ts"],
    utgafa: "85723d503c17da3f9fd9cecfb9987a8bf60ef747fd8f68a25d7636f88260eb59",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-06-26",
    official: true,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd:
      "Gæðavélin í Breyta mynd; öll myndin fer í gegnum líkanið. Býr líka til pósumyndir Skýjahreyfis V3 (lokarammi búts).",
  },
  {
    likan: "qwen/qwen-image-edit-plus",
    verk: ["breyta"],
    leidir: ["breyta/pruna/route.ts"],
    utgafa: null,
    ofest: "Bætt við 26.12.2026 fyrir pósumyndir Skýjahreyfis V3 og aldrei keyrt; útgáfan er ekki staðfest með lykli.",
    tillaga: "7677b9cc9967f7725fcf5e814a5a3446bf1d4b6ab0f9c15534dbbc54c7a088f2",
    utgafaFra: "2025-09-23",
    official: true,
    kostnadur: "$0.03 á mynd",
    endurteiknarAndlit: true,
    athugasemd:
      "Pósumynd með beinagrind sem aukamynd (valkvæð vél í Skýjahreyfi V3). Öll myndin fer í gegnum líkanið.",
  },
  {
    likan: "wan-video/wan-2.2-i2v-a14b",
    verk: ["myndband"],
    leidir: ["_lib/wanI2v.ts"],
    utgafa: "2c62e0842338726c74ad99a3c469255ce3f4c1f66ee000c265451b87754ac0c9",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-08-08",
    official: true,
    kostnadur: null,
    endurteiknarAndlit: true,
    athugasemd: "Fullt Wan 2.2; sjálfgefið í Skýjahreyfimynd og Skýjahreyfi V2.",
  },
  {
    likan: "kwaivgi/kling-v4-flash",
    verk: ["myndband"],
    leidir: ["skyjahreyfimynd/kling/route.ts"],
    utgafa: "3b192770af1afe5925a5301112915504d0e8baf95a97ce0b2818f3be36c46628",
    ofest: null,
    tillaga: null,
    utgafaFra: "2026-11-09",
    official: true,
    kostnadur: "$0.094 á sekúndu (720p)",
    endurteiknarAndlit: true,
    athugasemd: "Þriðja vél Skýjahreyfimyndar, ódýrari gerðin. Skilar hljóði með.",
  },
  {
    likan: "kwaivgi/kling-v4.0",
    verk: ["myndband"],
    leidir: ["skyjahreyfimynd/kling/route.ts"],
    utgafa: "2fd1be5782247139e82889bfdc5c3b27cedf50228e6ac5fc8bd14bbc618bbf4c",
    ofest: null,
    tillaga: null,
    utgafaFra: "2026-11-10",
    official: true,
    kostnadur: "$0.157 á sekúndu (720p), $0.235 á sekúndu (1080p)",
    endurteiknarAndlit: true,
    athugasemd: "Þriðja vél Skýjahreyfimyndar, betri gerðin.",
  },
  {
    likan: "lucataco/real-esrgan-video",
    verk: ["myndband-staekka"],
    leidir: ["video-upplyfting/route.ts"],
    utgafa: "3e56ce4b57863bd03048b42bc09bdd4db20d427cca5fde9d8ae4dc60e1bb4775",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-05-19",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: false,
  },
  {
    likan: "arabyai-replicate/roop_face_swap",
    verk: ["myndband-andlit"],
    leidir: ["myndband-andlit/route.ts"],
    utgafa: "11b6bf0f4e14d808f655e87e5448233cceff10a45f659d71539cafb7163b2e84",
    ofest: null,
    tillaga: null,
    utgafaFra: "2024-07-12",
    official: false,
    kostnadur: null,
    endurteiknarAndlit: true,
  },

  // ── Hljóð ─────────────────────────────────────────────────────────────
  {
    likan: "elevenlabs/music",
    verk: ["tonlist"],
    leidir: ["tonsmid/route.ts"],
    utgafa: "66fa53d463ca3a0fd826c06b5b44804b32f74185c0c905162bb052c3a60a39fa",
    ofest: null,
    tillaga: null,
    utgafaFra: "2025-10-29",
    official: true,
    kostnadur: null,
    endurteiknarAndlit: false,
    athugasemd: "Hljóð; engin mynd.",
  },
];

const UTGAFA_SNID = /^[0-9a-f]{64}$/;

/** Er þetta gilt útgáfunúmer á Replicate (64 stafir í sextándakerfi)? */
export function erUtgafunumer(gildi: unknown): gildi is string {
  return typeof gildi === "string" && UTGAFA_SNID.test(gildi);
}

export function finnaVel(eigandi: string, heiti: string): Vel | undefined {
  const likan = `${eigandi}/${heiti}`;
  return VELAR.find((vel) => vel.likan === likan);
}

/** Fest útgáfa líkansins, eða null ef það er ófest eða ekki í skránni. */
export function festUtgafa(eigandi: string, heiti: string): string | null {
  const utgafa = finnaVel(eigandi, heiti)?.utgafa ?? null;
  return erUtgafunumer(utgafa) ? utgafa : null;
}

export function velarFyrirVerk(verk: Verk): Vel[] {
  return VELAR.filter((vel) => vel.verk.includes(verk));
}
