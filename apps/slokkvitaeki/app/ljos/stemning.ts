// Stemningar og stillingar Hue-hringrofans. Sama skrá í vafranum og í tools/ljos-bridge, svo báðir fari eftir sömu reglum.
import type { Breyting, HeimaLjos } from "./ras";

type Ljos = Pick<HeimaLjos, "id" | "canColor">;
/** Stemning sem notandinn bjó til, eða innbyggð sem hann breytti (sama auðkenni). Hvert ljós er eins og það var þegar hún var vistuð. Geymd í heimatölvunni. */
export type Stemning = { id: string; nafn: string; ljos: Record<string, Breyting> };
/** Það sem síðan þarf að vita um eigin stemningu. Ljósin sjálf eru aðeins í heimatölvunni, svo svarið til símans sé stutt. */
export type Stemningarspjald = { id: string; nafn: string; bri: number; litur: string; fjoldi: number };
/** litur og bri teikna lampann á síðunni. Hreyfing er keyrð áfram af heimatölvunni þar til hún er stoppuð. */
export type Innbyggd = { id: string; nafn: string; bri: number; litur: string; hreyfing?: boolean; ljos: (l: Ljos) => Breyting };

const allt = (id: string, nafn: string, bri: number, litur: string, ljos: Innbyggd["ljos"]): Innbyggd => ({ id, nafn, bri, litur, ljos });
/** Perur sem kunna ekki liti fá hlýjan hvítan tón í staðinn. */
const lit = (bri: number, color: string, white: Breyting["white"] = "warm"): Innbyggd["ljos"] => (l) => ({ on: true, bri, ...(l.canColor ? { color } : { white }) });
const hreyfing = (id: string, nafn: string, litur: string): Innbyggd => ({ id, nafn, bri: 100, litur, hreyfing: true, ljos: () => ({ on: true }) });
export const INNBYGGDAR: readonly Innbyggd[] = [
  allt("dagur", "Dagur", 100, "#FFF1DE", () => ({ on: true, bri: 100, white: "neutral" })),
  allt("kvold", "Kvöld", 20, "#FFB873", () => ({ on: true, bri: 20, white: "warm" })),
  allt("nott", "Nótt", 1, "#FFB066", (l) => (l.id.startsWith("l:") ? { on: true, bri: 1, white: "warm" } : { on: false })),
  allt("kosy10", "Kósý 10%", 10, "#FFB35C", lit(10, "#FFB35C", "candle")),
  allt("kosy", "Kósý", 40, "#FFC27A", lit(40, "#FFC27A")),
  allt("bjart", "Bjart", 100, "#FFF4E0", lit(100, "#FFF4E0", "neutral")),
  allt("slokkva", "Slökkva allt", 0, "#FFFFFF", () => ({ on: false })),
  hreyfing("party", "Partý", "#FF4FA3"), hreyfing("litir", "Litaflæði", "#5CC8FF"), hreyfing("kerti", "Kertaljós", "#FF9A3C"),
];

export type Takki = "1" | "2" | "3" | "4";
/** Hvaða stemning er á hverjum takka og hvaða ljós hringurinn dimmar. null: öll sem loga. */
export type Rofaval = { takkar: Record<Takki, string>; hringur: { heiti: string; ids: string[] } | null };
export const SJALFGEFINN_ROFI: Rofaval = { takkar: { 1: "dagur", 2: "kvold", 3: "nott", 4: "slokkva" }, hringur: null };
export type Stemningaskra = { stemningar: Stemning[]; rofi: Rofaval; nofn: Record<string, string> };

export const HAMARK_STEMNINGA = 30, LENGD_NAFNS = 40;
/** Innbyggð stemning sem má breyta: allar nema þær sem hreyfast og „Slökkva allt“. */
export const maBreyta = (id: unknown) => INNBYGGDAR.some((x) => x.id === id && !x.hreyfing && x.id !== "slokkva");
const LJOS = /^[ihl]:[\w-]{1,80}$/, TAEKI = /^[ihl]:[\w-]{1,80}$/, EIGIN = /^s:[\w-]{1,80}$/;
const hlutur = (x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
/** Hreinsað nafn, eða undefined ef það er ógilt. Tómt nafn er gilt hér. */
const nafnUr = (x: unknown) => { const t = typeof x === "string" ? x.replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim() : null; return t !== null && t.length <= LENGD_NAFNS ? t : undefined; };

function breyting(x: unknown): Breyting | undefined {
  const { on, bri, color, white } = hlutur(x);
  if (on === false) return { on };
  if (on !== true || typeof bri !== "number" || !(bri >= 1 && bri <= 100)) return undefined;
  return { on, bri: Math.round(bri), ...(typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color) ? { color } : white === "candle" || white === "warm" || white === "neutral" || white === "cool" ? { white } : {}) };
}
export function gildStemning(x: unknown): { gildi: Stemning; villa?: undefined } | { villa: string; gildi?: undefined } {
  const o = hlutur(x), nafn = nafnUr(o.nafn), allt = Object.entries(hlutur(o.ljos));
  if (nafn === undefined) return { villa: `Nafnið er of langt, mest ${LENGD_NAFNS} stafir` };
  if (!nafn) return { villa: "Það vantar nafn á stemninguna" };
  if (typeof o.id !== "string" || !(EIGIN.test(o.id) || maBreyta(o.id))) return { villa: "Ógild stemning" };
  const ljos: Stemning["ljos"] = {};
  for (const [id, b] of allt) { const g = breyting(b); if (!LJOS.test(id) || !g) return { villa: "Ógild stemning" }; ljos[id] = g; }
  if (!allt.length || allt.length > 200) return { villa: "Það eru engin ljós í stemningunni" };
  return { gildi: { id: o.id, nafn, ljos } };
}
/** Hvort stemning er til: innbyggð eða ein af þeim sem notandinn á. */
export const erTil = (id: unknown, eigin: Stemning[]) => INNBYGGDAR.some((x) => x.id === id) || eigin.some((x) => x.id === id);
export function gildurRofi(x: unknown, eigin: Stemning[]): Rofaval | undefined {
  const o = hlutur(x), t = hlutur(o.takkar), takkar = { ...SJALFGEFINN_ROFI.takkar };
  for (const n of ["1", "2", "3", "4"] as const) { if (!erTil(t[n], eigin)) return undefined; takkar[n] = t[n] as string; }
  if (o.hringur === null) return { takkar, hringur: null };
  const h = hlutur(o.hringur), heiti = nafnUr(h.heiti), ids = h.ids;
  if (!heiti || !Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every((i): i is string => typeof i === "string" && LJOS.test(i))) return undefined;
  return { takkar, hringur: { heiti, ids } };
}
/** Nafn sem notandinn gefur ljósi eða rofa hér. Tómt nafn tekur það af, svo heitið úr ljósaappinu gildi aftur. */
export function gilduNafni(id: unknown, nafn: unknown): [string, string] | undefined {
  const n = nafnUr(nafn);
  return typeof id === "string" && TAEKI.test(id) && n !== undefined ? [id, n] : undefined;
}
export function gildSkra(x: unknown): Stemningaskra | undefined {
  const o = hlutur(x), l = o.stemningar, nofn = Object.entries(hlutur(o.nofn)).map(([i, n]) => gilduNafni(i, n));
  if (!Array.isArray(l) || l.length > HAMARK_STEMNINGA || nofn.some((n) => !n?.[1])) return undefined;
  const stemningar = l.map((s) => gildStemning(s).gildi);
  if (!stemningar.every((s) => s !== undefined)) return undefined;
  const rofi = gildurRofi(o.rofi, stemningar);
  return rofi && { stemningar, rofi, nofn: Object.fromEntries(nofn as [string, string][]) };
}

// Hvíti tónninn kemur frá stöðvunum sem einn af þessum litum (sjá hvitLitur í sameiginlegt.mjs).
const HVITT: Record<string, Breyting["white"]> = { "#FFB35C": "candle", "#FFC27A": "warm", "#FFE2B8": "neutral", "#EEF3FF": "cool" };
/** Ljósið eins og það er núna, sem skipun sem setur það aftur í sama horf. */
export function einsOgNu(l: Pick<HeimaLjos, "on" | "bri" | "color" | "canColor" | "canWhite">): Breyting {
  if (!l.on) return { on: false };
  const tonn = HVITT[l.color.toUpperCase()], white = tonn === "candle" && l.canColor ? undefined : tonn; // á litaljósi er þetta litur, sjá Kósý 10%
  return { on: true, bri: Math.min(100, Math.max(1, l.bri)), ...(white ? (l.canWhite ? { white } : {}) : l.canColor ? { color: l.color } : {}) };
}

/** Hvernig hvíti tónninn sést á síðunni. */
export const TONAR = { candle: "#FFB35C", warm: "#FFC27A", neutral: "#FFF1DE", cool: "#E2ECFF" } as const;
export function yfirlit({ id, nafn, ljos }: Stemning): Stemningarspjald {
  const allt = Object.values(ljos), loga = allt.filter((b) => b.on), lit = loga.find((b) => b.color)?.color;
  return { id, nafn, fjoldi: allt.length, bri: loga.length ? Math.round(loga.reduce((s, b) => s + (b.bri ?? 0), 0) / loga.length) : 0, litur: lit ?? TONAR[loga.find((b) => b.white)?.white ?? "warm"] };
}
