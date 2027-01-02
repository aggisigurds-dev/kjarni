// Apex Constructions — gerðirnar sem reiknivélin, gagnalagið og viðmótið deila.
// Allar upphæðir eru geymdar ÁN VSK og `vsk` er þrepið í prósentum. Verð, birgjakjör og mál húsa búa aðeins í læstu
// töflunum (apexc_*), aldrei hér: repóið er opinbert.

import type { Husgrunnur, Husstada } from "../hus3d/gerdir";

export type Eining = "m2" | "m" | "stk" | "kg" | "l" | "heild";

/** Efni sem uppskrift kallar eftir, óháð birgi. */
export interface Efni {
  id: string;
  heiti: string;
  eining: Eining;
  flokkur: string;
  ath?: string | null;
  /** Myndin sem notandinn valdi: https-slóð eða slóð í geymslunni (<verk>/<skrá>). */
  mynd?: string | null;
}

export interface Birgir {
  id: string;
  heiti: string;
  vefur?: string | null;
  tengilidur?: string | null;
  simi?: string | null;
  netfang?: string | null;
  /** Afsláttur af listaverði í prósentum, á allt hjá birgjanum. */
  afslattur: number;
  ath?: string | null;
}

export type Uppruni = "vefverd" | "reikningur" | "tilbod" | "handvirkt";

/** Ein vara hjá einum birgi. `pakkning` = hve margar einingar efnisins eru í einni sölueiningu (plata 120 × 270 = 3,24 m²). */
export interface Verd {
  id: string;
  efni_id: string;
  birgir_id: string;
  heiti: string;
  vnr?: string | null;
  pakkning: number;
  pakkning_heiti: string;
  listaverd: number | null;
  /** Umsamið verð á þessari vöru. Ræður á meðan það gildir og afsláttur birgja leggst EKKI ofan á það. */
  serverd?: number | null;
  serverd_til?: string | null;
  vsk: number;
  uppruni: Uppruni;
  url?: string | null;
  dags: string | null;
  ath?: string | null;
  /** Mynd af vörunni hjá þessum birgi, lesin úr hlekknum. */
  mynd?: string | null;
}

export interface UppskriftLina {
  efni_id: string;
  /** Magn efnis á eina einingu verkliðar, án rýrnunar. */
  magn: number;
  rymun: number;
  ath?: string;
}

export interface Uppskrift {
  id: string;
  heiti: string;
  eining: Eining;
  linur: UppskriftLina[];
  /** Vinnustundir á einingu sem Agnar hefur staðfest. null = ekki í tölunni. */
  klst: number | null;
  /** Tillaga sem telst ekki með fyrr en hún er staðfest. */
  klst_tillaga: number | null;
  klst_heimild?: string | null;
  heimild?: string | null;
  /** false = uppbyggingin er óstaðfest (t.d. vantar vottun eða samþykki hönnuðar). */
  stadfest: boolean;
  ath?: string | null;
}

export type LidStada = "virkur" | "bidur" | "slokktur";

/** Einn verkliður: uppskrift × magn, ein vara beint á listann (`efni_id` án uppskriftar) eða föst upphæð. */
export interface Lidur {
  id: string;
  hluti: string;
  heiti: string;
  eining: Eining;
  radnr: number;
  /** Lykill í magntökunni; vantar = magnið er slegið inn. */
  lykill?: string | null;
  magn_teikning: number | null;
  /** Tala sem slegin var inn í höndunum. Hún ræður og „Uppfæra úr teikningu" snertir hana aldrei. */
  magn_hand: number | null;
  uppskrift_id: string | null;
  /** Vara sem var sett beint á efnislistann. Gildir aðeins í lið án uppskriftar. */
  efni_id?: string | null;
  /** Aðrar uppskriftir sem koma til greina í sama lið (parket eða flísar). */
  valkostir: string[];
  /** Föst upphæð án VSK fyrir allan liðinn (tilboð verktaka). Kemur í stað uppskriftar. */
  fost_upphaed: number | null;
  fost_heimild?: string | null;
  stada: LidStada;
  ath?: string | null;
}

export interface Stadreynd {
  flokkur: string;
  heiti: string;
  gildi: string;
  heimild?: string;
}
export interface Hindrun {
  heiti: string;
  texti: string;
  hver: string;
  lokid?: boolean;
}

export interface Verk {
  id: string;
  heiti: string;
  stadur: string;
  lysing: string | null;
  bord_id: string | null;
  tenglar: { heiti: string; slod: string }[];
  taxti: number | null;
  /** Óvissa í prósentum: hve miklu lægra og hærra en líklega talan. */
  oviss_nidur: number;
  oviss_upp: number;
  hus: Stadreynd[];
  hindranir: Hindrun[];
  /** Kostnaður sem vitað er um en er ekki reiknaður. */
  ekki_i_tolu: string[];
  /** Fastvalinn birgir á efni: efni_id → verd_id. */
  val_birgja: Record<string, string>;
  /** Húsið í þrívídd: mál og veggir. Vanti það er flipinn „Þrívídd" ekki sýndur. */
  hus3d?: Husgrunnur | null;
  /** Það sem raðað er inn, óskir og val. */
  hus3d_stada?: Husstada;
}

export interface Skjal {
  id: string;
  tegund: "teikning" | "mynd" | "skjal" | "tilbod";
  heiti: string;
  slod: string;
  mime: string;
  radnr: number;
}
