// Hamir TurboPaint (Agnar 03.10.2026: „setja inn hnappa og stýringar sem ég þarf og setja einhverja hama svo það sé
// einfaldara að vinna í hverju fyrir sig" · „turboprint á að vera svona vinnuengine. Sem getur síðan keyrt með mismunandi
// Ham útfærslur"). Hver hamur ræður hvaða aðgerðir standa í hamstikunni og hvaða tákn eru í slánni — borðið, lögin og
// gögnin eru þau sömu í öllum hömum. Valinn hamur er útlitsval vafrans (localStorage), ekki staða gagna.

import { create } from "zustand";

export type HamurId = "teikning" | "slokkvitaeki" | "brunathettingar" | "brunakerfi" | "rymi" | "veggir" | "lagnir" | "husgerd";

/** Aðgerðir sem hamstikan getur sýnt; WhiteboardApp tengir hverja við sína virkni. */
export type HamAdgerd =
  | "hreinsa"
  | "hreinsa-svaedi"
  | "strokledur"
  | "eyda-linu"
  | "veggir"
  | "teikna-vegg"
  | "teikna-hurd"
  | "teikna-gler"
  | "teikna-ei60"
  | "teikna-ei30"
  | "kvarda"
  | "thrividd"
  | "slt-brsl"
  | "ei"
  | "eldveggur"
  | "gegnumtok"
  | "rymi"
  | "finna-rymi"
  | "rymi-horn"
  | "gatreitur"
  | "croppa-oft";

/** Greiningaraðgerðir: búa í efstu stikunni og Greining-flipanum (Agnar 04.11.2026: „setja greiningartakkana í top panel stikuna“) — ekki í hamstikunni. */
export const GREININGAR_ADGERDIR: HamAdgerd[] = ["veggir", "ei", "slt-brsl", "thrividd", "gegnumtok"];

export interface Hamur {
  id: HamurId;
  heiti: string;
  stutt: string;
  /** Ein lína um hvað er gert í hamnum. */
  lysing: string;
  adgerdir: HamAdgerd[];
  /** Aðgerðir úr `adgerdir` sem eru sjaldan notaðar — hamstikan fellir þær undir „Fleiri". */
  sjaldan?: HamAdgerd[];
  /** Tákn í slánni (null = sláin falin). Eigin tákn Agnars bætast alltaf við þar sem sláin sést. */
  takn: string[] | null;
  /** Aukatákn TurboPaint sem Teikning-glugginn á ekki — standa sér í slánni og vistast ekki í úttektina. */
  auka?: string[];
}

/** Merkjasafn Teikning-gluggans í slánni: tækjategundirnar fjórar og merkin tíu (433), í sömu röð og þar. */
const TEIKNING_TAEKI = ["teikn:lettvatn", "teikn:duft", "teikn:co2", "teikn:slanga"];
const TEIKNING_MERKI = [
  "teikn:neydarutgangur",
  "teikn:ut",
  "teikn:hose",
  "teikn:rafmagn",
  "teikn:skilti_slt",
  "teikn:skilti_slanga",
  "teikn:reykskynjari",
  "teikn:hitaskynjari",
  "teikn:bjalla",
  "teikn:segull",
  "teikn:bjorgunarop",
];

export const HAMIR: Hamur[] = [
  {
    id: "teikning",
    heiti: "Teikning og greining",
    stutt: "Teikning",
    lysing: "Flyttu inn teikninguna, kvarðaðu, hreinsaðu og greindu veggina — grunnurinn fyrir hina hamana.",
    adgerdir: [
      "croppa-oft",
      "kvarda",
      "eyda-linu",
      "strokledur",
      "hreinsa-svaedi",
      "hreinsa",
      "veggir",
      "teikna-vegg",
      "teikna-hurd",
      "teikna-gler",
      "teikna-ei60",
      "teikna-ei30",
      "thrividd",
    ],
    sjaldan: ["croppa-oft", "hreinsa", "teikna-gler", "teikna-ei60", "teikna-ei30", "thrividd"],
    takn: null,
  },
  {
    id: "slokkvitaeki",
    heiti: "Slökkvitæki",
    stutt: "Slökkvitæki",
    lysing: "Raðaðu slökkvitækjum, slöngum og skiltum — SLT/BRSL af teikningunni setur hönnuðu staðina sjálfkrafa.",
    adgerdir: ["slt-brsl", "thrividd"],
    // Sama safn og Teikning-glugginn (Agnar 06.10.2026: „Samræma merkingar þarna á milli").
    takn: [...TEIKNING_TAEKI, ...TEIKNING_MERKI],
    auka: ["blanket", "e-light"],
  },
  {
    id: "brunathettingar",
    heiti: "Brunaþéttingar",
    stutt: "Brunaþéttingar",
    lysing: "Eldveggir (EI-30 / EI-60), eldvarnarhurðir og gegnumtök lagna í gegnum brunahólfandi veggi.",
    // „+ Eldveggur" teiknar VEGG með tegund EI-60 / EI-30 (dregið eins og „+ Teikna vegg") — gamla smell-horn-af-horni
    // yfirlagið („Eldveggur") var ekki veggur og gaf svarta veggi þegar „+ Teikna vegg" var notað í staðinn.
    adgerdir: ["ei", "teikna-ei60", "teikna-ei30", "gegnumtok", "veggir", "teikna-vegg", "teikna-hurd"],
    sjaldan: ["veggir", "teikna-vegg", "teikna-hurd"],
    takn: ["firewall", "firedoor", "pin"],
  },
  {
    id: "brunakerfi",
    heiti: "Brunakerfi",
    stutt: "Brunakerfi",
    lysing: "Skynjarar, brunahnappar, úðakerfi, neyðarlýsing og stjórnstöð — talið í magntöflunni.",
    adgerdir: ["thrividd"],
    takn: ["teikn:reykskynjari", "teikn:hitaskynjari", "teikn:bjalla", "teikn:segull", "teikn:rafmagn"],
    auka: ["alarm", "sprinkler", "e-light", "hydrant", "phone"],
  },
  {
    id: "rymi",
    heiti: "Rýmisstaða",
    stutt: "Rými",
    lysing: "Finndu rýmin milli veggjanna eða teiknaðu þau, og merktu hvað er klárt — gátreitir og staða hvers rýmis.",
    adgerdir: ["finna-rymi", "rymi", "rymi-horn", "gatreitur"],
    takn: ["wc", "stairs", "elevator", "pin"],
  },
  {
    // Agnar 10.10.2026: „bætt við öðrum ham þarna sem er bara veggir, og aðstoð við að reyna að finna veggina". Aðeins
    // veggjalagið er virkt (annað dempað, veggjaritillinn tekur við músinni); tólin búa í hægra spjaldinu (VeggjaHamSpjald).
    id: "veggir",
    heiti: "Veggir",
    stutt: "Veggir",
    lysing: "Aðeins veggirnir: teiknaðu, veldu og eyddu veggjum — „Finna veggi“ stingur upp á veggjum sem þú samþykkir eða hafnar, og nýr veggur smellur á línur teikningarinnar.",
    adgerdir: [],
    takn: null,
  },
  {
    // Agnar 30.10.2026: „alveg sér ham … einn takki … öll greiningartólin" — lagnir (loftræsing/vatn/rafmagn) á móti
    // brunaveggjum Brunayfirlits, talin sem gegnumtök. Tólin búa í hægra spjaldinu (LagnaHamSpjald), ekki á borðinu.
    id: "lagnir",
    heiti: "Lagnir og gegnumtök",
    stutt: "Lagnir",
    lysing: "Brunayfirlit + lagnablöð (loftræsing, vatn, rafmagn): hvar lögn sker brunavegg, talið eftir stærð.",
    adgerdir: [],
    takn: null,
  },
  {
    // Agnar 25.12.2026: „vantar þar líka helst lofthæðina og svona hálfgert 3d af húsinu … smíða milliloft og breyta
    // brunaveggjum í ei90" · „frekar bara sér ham í turboprint". Tólin búa í hægra spjaldinu (HusgerdHamSpjald); hlutirnir
    // lifa á borðinu og fara aldrei í úttektarteikninguna.
    id: "husgerd",
    heiti: "Hús og breytingar",
    stutt: "Hús",
    lysing: "Lofthæð, milliloft, brunaveggir sem hækka um flokk og stærð brunahólfsins, með þrívíddarmynd af húsinu í dag og eftir breytingu.",
    adgerdir: [],
    takn: null,
  },
];

export function getHamur(id: HamurId): Hamur {
  return HAMIR.find((h) => h.id === id) ?? HAMIR[0];
}

const LYKILL = "tp_hamur";

function lesaHam(): HamurId {
  try {
    const v = typeof window !== "undefined" ? window.localStorage.getItem(LYKILL) : null;
    if (v && HAMIR.some((h) => h.id === v)) return v as HamurId;
  } catch {
    /* einkagluggi / lokað */
  }
  return "teikning";
}

export const useHamur = create<{ hamur: HamurId; setHamur: (h: HamurId) => void }>((set) => ({
  hamur: "teikning",
  setHamur: (hamur) => {
    try {
      window.localStorage.setItem(LYKILL, hamur);
    } catch {
      /* ekkert */
    }
    set({ hamur });
  },
}));

/** Les vistaðan ham eftir hydration (forðast misræmi milli þjóns og vafra). */
export function hladaHam() {
  useHamur.setState({ hamur: lesaHam() });
}

/** Tákn slánnar í hamnum: listi hamsins ∩ ófalin, auk eigin tákna. null = sláin falin. */
export function taknIHam(hamur: HamurId, eigin: string[]): string[] | null {
  const s = taknIHamSkipt(hamur, eigin);
  return s ? [...s.teikning, ...s.auka] : null;
}

/** Sláin skipt: merkjasafn Teikning-gluggans fyrst, aukatákn TurboPaint (og eigin tákn) sér. null = sláin falin. */
export function taknIHamSkipt(hamur: HamurId, eigin: string[]): { teikning: string[]; auka: string[] } | null {
  const h = getHamur(hamur);
  if (!h.takn) return null;
  const teikning = h.takn.filter((id) => id.startsWith("teikn:"));
  const fyrst = h.takn.filter((id) => !id.startsWith("teikn:"));
  const auka = [...fyrst, ...(h.auka ?? [])];
  return { teikning, auka: [...auka, ...eigin.filter((id) => !auka.includes(id) && !teikning.includes(id))] };
}
