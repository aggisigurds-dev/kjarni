// Þrívíddin af húsi verksins: gerðir gagnanna. Húsið sjálft (mál, veggir, herbergi) er í læsta dálkinum apexc_verk.hus3d og
// það sem notandinn raðar, óskar og velur í apexc_verk.hus3d_stada. Hvorugt á heima í kóðanum: repóið er opinbert.
//
// Mál í metrum. x til hægri á teikningunni, z niður á teikningunni, y upp frá gólfi. Núllið er efra vinstra ytra horn hússins.

export type Utgafa = "idag" | "teikning";
export type Punktur = [number, number];
/** Punktur í rýminu: x, y (hæð frá gólfi) og z. */
export type Rumpunktur = [number, number, number];
export type Ferningur = [number, number, number, number];

/** Op í vegg frá `a` til `b` eftir lengdinni, neðri brún `n` og efri brún `e`. */
export interface Op {
  t: "gluggi" | "renni" | "hurd" | "op";
  a: number;
  b: number;
  n: number;
  e: number;
  /** Hvorum megin lamirnar eru og til hvorrar hliðar hurðin opnast. */
  lom?: "a" | "b";
  inn?: 1 | -1;
  gler?: boolean;
  /** Gluggasilla sem nær svona marga metra inn fyrir vegginn. */
  silla?: number;
  /** Hvítur karmur um op sem engin hurð er í. */
  karmur?: boolean;
  /** Settur á í leidretting.ts: heiti opsins þegar kantur þess er færður. */
  lykill?: string;
}
export interface Veggur3d {
  r: Ferningur;
  /** Útveggur: hliðin sem snýr út á teikningunni. */
  ytri?: "upp" | "nidur" | "haegri" | "vinstri";
  op?: Op[];
  /** Veggurinn er aðeins til í þessari útgáfu hússins. */
  utgafa?: Utgafa;
  /** Veggurinn er aðeins til þegar þessir valkostir eru valdir. */
  ef?: Record<string, string>;
  /** Á teikningunni en ekki lengur í húsinu. */
  farinn?: boolean;
  /** Lengdin kemur úr þessum valkosti. Endinn `fast` stendur kyrr: „a" er sá með lægra hnitið. */
  lengd?: { val: string; fast: "a" | "b" };
  /** Farinn þegar lengdin í þessum valkosti er undir `m`. */
  farinnUndir?: { val: string; m: number };
  haed?: number;
  /** Sett á í leidretting.ts: veggir á sömu línu færast saman, og hvað endarnir tveir og ytri hliðin fylgja. */
  lina?: string;
  endar?: [string, string];
  utan?: string;
}
export interface Herbergi {
  id: string;
  heiti: string;
  /** Talan sem stendur á teikningunni. Vanti hana er flatarmálið reiknað. */
  m2?: number | null;
  mal?: string;
  p: Punktur[];
  midja?: Punktur;
  flisar?: boolean;
  /** Engir gólflistar í þessu herbergi, til dæmis flísalagt bað. */
  listalaust?: boolean;
  lysing?: string;
}
/** Hlutur á gólfi: miðja, snúningur í gráðum (0 = framhliðin snýr niður á teikningunni) og breidd, dýpt og hæð þegar þær eru stilltar. */
export interface Hlutur {
  t: string;
  x: number;
  z: number;
  r: number;
  b?: number;
  d?: number;
  /** Hæð hlutarins sjálfs, án bilsins undir þeim sem hanga á vegg. */
  h?: number;
  /** Hvað hvert mál hefur flutt hlutinn: x, z og breidd. Hann fer til baka með málinu. Færi notandinn hann sjálfur hverfur þetta. */
  flutt?: Record<string, [number, number, number]>;
}
export interface Svalir {
  r: Ferningur;
  haed?: number;
  handrid: Ferningur[];
  /** Smellanlegar viðarflísar á gólfinu í stað pallaefnis. */
  golf?: "hnota";
  /** Steyptur kantur með hvítri járnstöng efst í stað timburhandriðs. `handrid` er þá miðjan á kantinum. */
  kantur?: "steypa";
}
export interface Valkostur {
  id: string;
  heiti: string;
  kostir: { gildi: string; heiti: string }[];
  /** Valið er lengd í metrum í stað kostanna. */
  lengd?: { min: number; max: number; sjalf: number };
}
export interface Husgrunnur {
  lysing?: string;
  /** Lofthæð við útveggi, og alls staðar þar sem loftið er flatt. */
  lofthaed: number;
  /** Hallandi loft í þessum herbergjum: mænirinn liggur eftir x, hér er z hans og hæð loftsins undir honum. */
  loft?: { maenir: number; haed: number; herb: string[] };
  /** Litur veggja, og tónn sem leggst yfir parketið og flísarnar. */
  litir?: { veggur?: string; golf?: string; flisar?: string };
  /** Hæð á hvítum gólflistum með veggjum. Vanti hana eru engir listar. */
  golflistar?: number;
  plata: Ferningur;
  /** Áttin norður á teikningunni: gráður réttsælis frá „upp". */
  nordur: number;
  veggir: Veggur3d[];
  herbergi: Herbergi[];
  svalir?: Svalir[];
  stigi?: { x: number; z: number; breidd: number; threp: number; dz: number; dy: number };
  /** Málsettar línur á gólfi. */
  mallinur?: Ferningur[];
  innbu?: Record<string, Hlutur>;
  valkostir?: Valkostur[];
  /** Hvar er staðið þegar gengið er inn: x, z og stefna í radíönum. */
  inngangur?: [number, number, number];
  ath?: string;
}
export interface Osk {
  texti: string;
  /** Auðkenni herbergis, eða „annad" fyrir allt húsið. */
  herb: string;
  gert?: boolean;
  skrad: string;
}
/** Mál sem notandinn mældi á staðnum. Talan hans stendur óbreytt þótt myndin segi annað. */
export interface Eigidmal {
  /** Endarnir eins og þeir standa á teikningunni. Hvar þeir eru núna ræðst af því sem þeir sitja á (sjá `linaNu` í leidretting.ts). */
  a: Rumpunktur;
  b: Rumpunktur;
  /** Það sem hvor endi situr á, eftir x og z: lykill að vegg, kanti á opi eða hlið á hlut. null stendur kyrrt. */
  fest?: Record<"a" | "b", [string | null, string | null]>;
  m: number;
  texti?: string;
  skrad: string;
  /** Lengd sem húsið átti sjálft og notandinn staðfesti. Á myndinni stendur þá aðeins talan. */
  afHusi?: boolean;
  /** Það sem málið færði, í metrum eftir lyklum (sjá leidretting.ts). Færsla veggjar er summan yfir öll málin sem standa. */
  faerdi?: Record<string, number>;
}
/** Lengd sem húsið sjálft segir til um: herbergi, hurð, gluggi eða op, veggbútur, eða veggur sem má lengja. */
export interface Mallina {
  a: Rumpunktur;
  b: Rumpunktur;
  m: number;
  heiti: string;
  /** Herbergið sem málið er í. */
  herb?: string;
  tegund: "lengd" | "op" | "butur" | "veggur";
  /** Valkosturinn sem ræður lengdinni. Sé hún leiðrétt færist veggurinn sjálfur. */
  val?: { id: string; min: number; max: number };
}
export interface Husstada {
  innbu?: Record<string, Hlutur | { burt: true }>;
  oskir?: Record<string, Osk>;
  val?: Record<string, string>;
  mal?: Record<string, Eigidmal>;
}
/** Breyting á stöðunni: aðeins lyklarnir sem breytast, null tekur lykil út. Gagnagrunnurinn sameinar hana við það sem stendur. */
export type Husbreyting = { [G in keyof Husstada]?: { [id: string]: NonNullable<Husstada[G]>[string] | null } };
