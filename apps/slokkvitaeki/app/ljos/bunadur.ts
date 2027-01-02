// Búnaðarskráin: fjarstýringar, innstungur og annað sem er ekki ljós. Sama skrá í vafranum og í tools/ljos-bridge.
// Tæki sem stöðvarnar þekkja koma sjálfkrafa. Annað er handskráð og geymt í heimatölvunni, svo allir símar sjá það sama.

export const TEGUNDIR = {
  fjarstyring: ["Fjarstýring", "Fjarstýringar"],
  innstunga: ["Innstunga eða fjöltengi", "Innstungur og fjöltengi"],
  lengja: ["Ljósalengja", "Ljósalengjur"],
  pera: ["Pera", "Perur"],
  skynjari: ["Skynjari", "Skynjarar"],
  stod: ["Stöð", "Stöðvar"],
  annad: ["Annað", "Annað"],
} as const;
export type Tegund = keyof typeof TEGUNDIR;
export const KERFI = ["IKEA", "Hue", "Luminus", "Annað"] as const;

export const MYNSTUR = { singlePress: "Smellur", doublePress: "Tvísmellur", longPress: "Haldið inni" } as const;
export type Sena = { id: string; nafn: string };
/** Einn hnappur og ein tegund ýtingar. Oftast ein sena eða engin, en IKEA-appið leyfir fleiri á sama hnappi. */
export type Takkaval = { takki: string; n: number; mynstur: keyof typeof MYNSTUR; senur: Sena[] };
/** Tæki eins og stöðin lýsir því. Það sem stöðin veit ekki vantar. */
export type Taeki = {
  id: string; nafn: string; tegund: Tegund; kerfi: string; gerd?: string; herbergi?: string;
  rafhlada?: number; rafhlodugerd?: string; naest?: boolean; stjornar?: string[]; senur?: string[]; takkar?: Takkaval[];
  /** Hue-rofinn sem heimatölvan stýrir öllum ljósunum með, sjá stemning.ts. */
  hringrofi?: boolean;
  /** Aðeins á innstungum sem hægt er að kveikja og slökkva á. */
  kveikt?: boolean;
};
/** Það sem er skráð í höndunum: heilt tæki (m:) eða viðbót við tæki sem stöðin þekkir (i:, h: og l:). */
export type Skrad = { id: string; nafn: string; tegund: Tegund; kerfi: string; herbergi: string; rafhlodugerd: string; athugasemd: string };
export type Lina = Taeki & { athugasemd: string; handskrad: boolean; sest: boolean; fraStod?: Taeki };

export const LENGD = { nafn: 60, kerfi: 30, herbergi: 40, rafhlodugerd: 30, athugasemd: 300 } as const;
export const HAMARK_SKRAD = 200;
const ID = /^[ihlm]:[\w-]{1,80}$/;

/** Skilar hreinsaðri skráningu eða ástæðunni fyrir því að henni er hafnað. Ekkert er stytt þegjandi. */
export function gildSkrad(x: unknown): { gildi: Skrad; villa?: undefined } | { villa: string; gildi?: undefined } {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const g = { id: "", nafn: "", tegund: "annad" as Tegund, kerfi: "", herbergi: "", rafhlodugerd: "", athugasemd: "" };
  for (const k of Object.keys(LENGD) as (keyof typeof LENGD)[]) {
    const v = o[k] ?? "";
    if (typeof v !== "string") return { villa: "Ógild skráning" };
    g[k] = v.replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim();
    if (g[k].length > LENGD[k]) return { villa: `Textinn er of langur, mest ${LENGD[k]} stafir` };
  }
  if (!g.nafn) return { villa: "Það vantar nafn á tækið" };
  if (typeof o.tegund !== "string" || !Object.hasOwn(TEGUNDIR, o.tegund)) return { villa: "Það vantar tegund" };
  g.tegund = o.tegund as Tegund;
  if (o.id !== undefined && o.id !== "") {
    if (typeof o.id !== "string" || !ID.test(o.id)) return { villa: "Ógilt tæki" };
    g.id = o.id;
  }
  return { gildi: g };
}

/** Hvar ljósið er á teikningunni af húsinu. Geymt í heimatölvunni, svo öll tæki sýni það sama. */
export type Stadur = { x: number; y: number };
export type Stadir = Record<string, Stadur>;
/** Hreinsar breytingar á stöðum: null tekur ljósið af sínum stað. undefined ef eitthvað er ógilt. */
export function gildirStadir(x: unknown): Record<string, Stadur | null> | undefined {
  const allt = x && typeof x === "object" && !Array.isArray(x) ? Object.entries(x as Record<string, unknown>) : [];
  if (!allt.length || allt.length > 200) return undefined;
  const ut: Record<string, Stadur | null> = {};
  for (const [id, s] of allt) {
    if (!ID.test(id)) return undefined;
    const { x: a, y: b } = (s ?? {}) as Partial<Stadur>;
    if (s !== null && !(typeof a === "number" && typeof b === "number" && Math.abs(a) < 5000 && Math.abs(b) < 5000)) return undefined;
    ut[id] = s === null ? null : { x: Math.round(a!), y: Math.round(b!) };
  }
  return ut;
}

/** Setur saman það sem stöðvarnar segja og það sem er skráð. Skráð herbergi og rafhlöðugerð gilda framar. */
export function sameina(taeki: Taeki[], skrad: Skrad[]): Lina[] {
  const eftir = new Map(skrad.map((s) => [s.id, s]));
  const linur: Lina[] = taeki.map((t) => {
    const s = eftir.get(t.id);
    eftir.delete(t.id);
    return { ...t, herbergi: s?.herbergi || t.herbergi, rafhlodugerd: s?.rafhlodugerd || t.rafhlodugerd, athugasemd: s?.athugasemd ?? "", handskrad: false, sest: true, fraStod: t };
  });
  for (const s of eftir.values()) {
    const handskrad = s.id.startsWith("m:");
    linur.push({ ...s, herbergi: s.herbergi || undefined, rafhlodugerd: s.rafhlodugerd || undefined, handskrad, sest: handskrad });
  }
  return linur;
}

/** Hvað þarf að gera við tækið, tómt ef ekkert. */
export function athygli(l: Lina): string {
  if (l.rafhlada !== undefined && l.rafhlada <= 10) return `Þarf nýja rafhlöðu${l.rafhlodugerd ? `, ${l.rafhlodugerd}` : ""}`;
  if (l.naest === false) return "Ekki í sambandi";
  return l.sest ? "" : "Sést ekki á stöðinni núna";
}

/** Flokkað eftir tegund. Það sem þarf athygli er efst í hverjum flokki. */
export function flokka(linur: Lina[]): { tegund: Tegund; linur: Lina[] }[] {
  const rod = (l: Lina) => (athygli(l).startsWith("Þarf") ? 0 : athygli(l) ? 1 : 2);
  return (Object.keys(TEGUNDIR) as Tegund[])
    .map((tegund) => ({ tegund, linur: linur.filter((l) => l.tegund === tegund).sort((a, b) => rod(a) - rod(b) || a.nafn.localeCompare(b.nafn, "is")) }))
    .filter((f) => f.linur.length);
}

/** „Loftljós (2), Lampi og 3 önnur“: mörg ljós geta heitið það sama. */
export function upptalning(nofn: string[], mest = 6): string {
  const fjoldi = new Map<string, number>();
  for (const n of nofn) fjoldi.set(n, (fjoldi.get(n) ?? 0) + 1);
  const allt = [...fjoldi];
  const synd = allt.slice(0, mest).map(([n, f]) => (f > 1 ? `${n} (${f})` : n));
  const eftir = allt.slice(mest).reduce((s, [, f]) => s + f, 0);
  return synd.join(", ") + (eftir ? ` og ${eftir} til viðbótar` : "");
}
