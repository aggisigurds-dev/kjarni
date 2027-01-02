// Gagnalagið: PostgREST og Storage með hausnum x-apexc-key. Lykillinn kemur úr hlekknum (#k=…), býr í tækinu og er hvergi
// skráður. Gagnagrunnurinn (apps/database/supabase/schemas/apexc.sql) skilar aðeins röðum skúffunnar sem lykillinn á.
// Sé rofinn þar á (apexc_opnun) opnast síðan án lykils: þá er OPID í stað hans og enginn haus sendur.
import { SUPABASE_KEY, SUPABASE_URL } from "../../../lib/supabase";
import type { BoardObject } from "../../turbopaint/lib/board/types";
import type { Husbreyting } from "../hus3d/gerdir";
import type { Birgir, Efni, Lidur, Skjal, Uppskrift, Verd, Verk } from "./gerdir";
import { breytaRod, type Rodbreyting } from "./listar";
import { magntaka, type Maeling } from "./magntaka";
import { EFNI, LIDIR, UPPSKRIFTIR } from "./snidmat";
import type { Vorulestur } from "./vorulestur";

export const LYKILL_MYNSTUR = /^[A-Za-z0-9_-]{32,128}$/;
/** Í stað lykils þegar síðan opnast án hans. Of stutt til að geta verið lykill. */
export const OPID = "opid";
export type LidurRod = Lidur & { verk_id: string };
export type SkjalRod = Skjal & { verk_id: string };
/** Verð með sögu: eldri verð sömu vöru, nýjast síðast. */
export type VerdRod = Verd & { saga?: { listaverd: number | null; serverd: number | null; dags: string | null; til: string }[] };
export interface Toflur {
  verk: Verk;
  lidir: LidurRod;
  uppskriftir: Uppskrift;
  efni: Efni;
  birgjar: Birgir;
  verd: VerdRod;
  skjol: SkjalRod;
}
export type Tafla = keyof Toflur;
export type Allt = { [T in Tafla]: Toflur[T][] };

const RODUN: Record<Tafla, string> = { verk: "stofnad.desc", lidir: "radnr", uppskriftir: "heiti", efni: "flokkur,heiti", birgjar: "heiti", verd: "efni_id,id", skjol: "radnr,heiti" };

function hausar(lykill: string, a: Record<string, string> = {}): Record<string, string> {
  return { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, ...(lykill === OPID ? {} : { "x-apexc-key": lykill }), ...a };
}
/** Kallar, bíður mest `sek` og skilar JSON-svarinu. Villan segir á íslensku hvað brást. */
async function kalla<R>(hvad: string, slod: string, init: RequestInit = {}, sek = 15): Promise<R> {
  let r: Response, t: string;
  try {
    r = await fetch(`${SUPABASE_URL}${slod}`, { cache: "no-store", ...init, signal: AbortSignal.timeout(sek * 1000) });
    t = await r.text();
  } catch (e) {
    throw new Error(`${hvad}: ${(e as Error).name === "TimeoutError" ? `ekkert svar í ${sek} sekúndur` : "ekkert samband"}`);
  }
  if (r.ok) return (t ? JSON.parse(t) : null) as R;
  let m = t.slice(0, 200);
  try { m = (JSON.parse(t) as { message?: string }).message ?? m; } catch { /* ekki JSON */ }
  if (r.status === 409) throw new Error(`${hvad}: þetta breyttist á öðru tæki eða er þegar komið inn. Reyndu aftur`);
  throw new Error(`${hvad} (${r.status}${m ? `: ${m}` : ""})`);
}

async function saekja<T extends Tafla>(lykill: string, t: T): Promise<Toflur[T][]> {
  const ut: Toflur[T][] = [];
  for (let fra = 0; ; fra += 1000) {
    const rodir = await kalla<Toflur[T][]>("Gat ekki lesið gögnin", `/rest/v1/apexc_${t}?eytt=eq.false&order=${RODUN[t]}&limit=1000&offset=${fra}`, { headers: hausar(lykill) }, 20);
    ut.push(...rodir);
    if (rodir.length < 1000) return ut;
  }
}
export async function saekjaAllt(lykill: string): Promise<Allt> {
  const [verk, lidir, uppskriftir, efni, birgjar, verd, skjol] = await Promise.all([
    saekja(lykill, "verk"), saekja(lykill, "lidir"), saekja(lykill, "uppskriftir"), saekja(lykill, "efni"), saekja(lykill, "birgjar"), saekja(lykill, "verd"), saekja(lykill, "skjol"),
  ]);
  return { verk, lidir, uppskriftir, efni, birgjar, verd, skjol };
}

export async function breyta<T extends Tafla>(lykill: string, t: T, id: string, { hus3d_breyting, rod, ...rest }: Partial<Toflur[T]> & { eytt?: boolean; hus3d_breyting?: Husbreyting; rod?: Rodbreyting }): Promise<void> {
  const breyting: Record<string, unknown> = rest;
  if (rod) { // listinn er lesinn rétt áður en hann er skrifaður: skjárinn getur verið eldri en það sem annað tæki vistaði
    const [nu] = await kalla<Record<string, unknown[]>[]>("Vistaðist ekki", `/rest/v1/apexc_${t}?id=eq.${encodeURIComponent(id)}&select=${rod.listi}`, { headers: hausar(lykill) });
    const l = nu && breytaRod(nu[rod.listi] ?? [], rod);
    if (!l) throw new Error("Þessu var breytt á öðru tæki. Opnaðu það aftur");
    breyting[rod.listi] = l;
  }
  const r = hus3d_breyting ? await kalla<unknown[]>("Vistaðist ekki", "/rest/v1/rpc/apexc_hus3d_breyta", { method: "POST", headers: hausar(lykill, { "Content-Type": "application/json" }), body: JSON.stringify({ verk: id, breyting: hus3d_breyting }) })
    : await kalla<unknown[]>("Vistaðist ekki", `/rest/v1/apexc_${t}?id=eq.${encodeURIComponent(id)}${"eytt" in breyting ? "" : "&eytt=eq.false"}&select=id`, { method: "PATCH", headers: hausar(lykill, { "Content-Type": "application/json", Prefer: "return=representation" }), body: JSON.stringify(breyting) });
  // PostgREST svarar 200 með tómum lista þegar engin röð passaði: það er ekki vistun
  if (!r.length) throw new Error("Vistaðist ekki: þetta var tekið út á öðru tæki");
}
export async function baeta<T extends Tafla>(lykill: string, t: T, rodir: Partial<Toflur[T]>[], sleppaTil = false): Promise<Toflur[T][]> {
  if (!rodir.length) return [];
  return kalla<Toflur[T][]>("Vistaðist ekki", `/rest/v1/apexc_${t}${sleppaTil ? "?on_conflict=skuffa,id" : ""}`, {
    method: "POST",
    headers: hausar(lykill, { "Content-Type": "application/json", Prefer: `return=representation${sleppaTil ? ",resolution=ignore-duplicates" : ""}` }),
    body: JSON.stringify(rodir),
  });
}

/* ── Skjöl ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** Skúffan sem opnast án lykils, eða null þegar lykil þarf. */
export const opinSkuffa = () => kalla<string | null>("Gat ekki opnað", "/rest/v1/rpc/apexc_skuffa", { headers: hausar(OPID) });
const moppur = new Map<string, Promise<string>>();
export function skuffa(lykill: string): Promise<string> {
  let m = moppur.get(lykill);
  if (!m) {
    m = lykill === OPID ? opinSkuffa().then((s) => {
      if (!s) throw new Error("Síðan er læst. Opnaðu hana með hlekknum");
      return s;
    }) : crypto.subtle.digest("SHA-256", new TextEncoder().encode(lykill)).then((b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join(""));
    moppur.set(lykill, m);
    m.catch(() => moppur.delete(lykill));
  }
  return m;
}
/** Undirritaðar slóðir sem renna út eftir klukkustund. */
export async function undirrita(lykill: string, slodir: string[]): Promise<Record<string, string>> {
  if (!slodir.length) return {};
  const s = await skuffa(lykill);
  const l = await kalla<{ path: string; signedURL: string | null }[]>("Gat ekki opnað skjölin", "/storage/v1/object/sign/apexc", { method: "POST", headers: hausar(lykill, { "Content-Type": "application/json" }), body: JSON.stringify({ expiresIn: 3600, paths: slodir.map((x) => `${s}/${x}`) }) });
  const ut: Record<string, string> = {};
  for (const x of l) if (x.signedURL) ut[x.path.slice(s.length + 1)] = `${SUPABASE_URL}/storage/v1${x.signedURL}`;
  return ut;
}
const ENDING: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf" };
export const LEYFD_SKJOL = Object.keys(ENDING).join(",");
export async function hladaUpp(lykill: string, verkId: string, skra: Blob): Promise<string> {
  const ending = ENDING[skra.type];
  if (!ending) throw new Error("Aðeins PDF, PNG, JPG og WebP");
  if (skra.size > 26214400) throw new Error("Skráin er stærri en 25 MB");
  const slod = `${verkId}/${crypto.randomUUID()}.${ending}`;
  await kalla("Skjalið hlóðst ekki upp", `/storage/v1/object/apexc/${await skuffa(lykill)}/${slod}`, { method: "POST", headers: hausar(lykill, { "Content-Type": skra.type }), body: skra }, 180);
  return slod;
}

/* ── Vara lesin úr hlekk ────────────────────────────────────────────────────────────────────────────────────────────── */

/** Á þjóninum: sést verk með þessum haus? Reglur taflnanna svara. */
export async function maOpna(lykill: string | null): Promise<boolean> {
  if (lykill && !LYKILL_MYNSTUR.test(lykill)) return false;
  return (await kalla<unknown[]>("Gat ekki opnað", "/rest/v1/apexc_verk?select=id&limit=1", { headers: hausar(lykill ?? OPID) }, 5)).length > 0;
}
/** Heiti, mynd og verð af vörusíðu. null = lesturinn brást. */
export async function lesaHlekk(lykill: string, slod: string): Promise<Vorulestur | null> {
  try {
    const r = await fetch(`/api/apexc/vara?url=${encodeURIComponent(slod)}`, { cache: "no-store", headers: lykill === OPID ? {} : { "x-apexc-key": lykill }, signal: AbortSignal.timeout(20000) });
    return r.ok ? ((await r.json()) as Vorulestur) : null;
  } catch {
    return null;
  }
}

/* ── TurboPaint-borðið ─────────────────────────────────────────────────────────────────────────────────────────────── */

export function bordId(s: string): string | null {
  const t = s.trim();
  return t.match(/[?&]bord=([A-Za-z0-9_-]{10,40})/)?.[1] ?? (/^[A-Za-z0-9_-]{10,40}$/.test(t) ? t : null);
}
export async function lesaBord(id: string): Promise<{ heiti: string; maelingar: Maeling[] }> {
  type Rod = { name: string | null; doc: { objects?: BoardObject[] | Record<string, BoardObject>; pixelsPerMeter?: number } };
  const [rod] = await kalla<Rod[]>("Gat ekki lesið teikninguna", `/rest/v1/turbopaint_boards?id=eq.${encodeURIComponent(id)}&deleted=eq.false&select=name,doc`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } }, 30);
  if (!rod) throw new Error("Teikningin fannst ekki í TurboPaint");
  const o = rod.doc.objects ?? [], hlutir = Array.isArray(o) ? o : Object.values(o);
  if (!rod.doc.pixelsPerMeter) throw new Error("Teikningin er ekki í kvarða");
  return { heiti: rod.name ?? "Teikning", maelingar: magntaka(hlutir, rod.doc.pixelsPerMeter) };
}

export type NyLina = Omit<LidurRod, "id">;
/** Liðirnir sem teikningin gefur magn á og verkið á ekki enn. `fyrir`: lyklarnir sem verkið á þegar. */
export function nyttATeikningu(verkId: string, maelingar: Maeling[], fyrir: ReadonlySet<string> = new Set()): NyLina[] {
  const m = new Map(maelingar.filter((x) => x.magn > 0 && !fyrir.has(x.lykill)).map((x) => [x.lykill, x.magn]));
  const auka = { magn_hand: null, fost_upphaed: null, fost_heimild: null };
  const rodir = LIDIR.flatMap((l, i): NyLina[] => (l.lykill ? m.has(l.lykill) : l.hluti === "Milliloft" && m.has("milliloft.nytt.m2")) ? [{
    ...auka, verk_id: verkId, hluti: l.hluti, heiti: l.heiti, eining: l.eining, radnr: (i + 1) * 10, lykill: l.lykill, magn_teikning: l.lykill ? namunda(m.get(l.lykill)!) : null,
    uppskrift_id: l.uppskrift_id, valkostir: l.valkostir ?? [], stada: l.stada ?? "virkur", ath: l.ath ?? null,
  }] : []);
  // Vélar og búnaður á teikningunni: slökkt í byrjun svo þau blandist ekki smíðinni.
  const taeki = maelingar.filter((x) => x.lykill.startsWith("hlutir.") && m.has(x.lykill)).map((x, i): NyLina => ({
    ...auka, verk_id: verkId, hluti: "Vélar og búnaður", heiti: x.heiti, eining: x.eining, radnr: 5000 + i * 10, lykill: x.lykill, magn_teikning: namunda(x.magn),
    uppskrift_id: null, valkostir: [], stada: "slokktur", ath: null,
  }));
  return [...rodir, ...taeki];
}
/** Lyklar liða sem voru teknir út úr verkinu, svo þeir komi ekki sjálfkrafa inn aftur. */
export async function teknirUt(lykill: string, verkId: string): Promise<Set<string>> {
  const r = await kalla<{ lykill: string }[]>("Gat ekki lesið liðina", `/rest/v1/apexc_lidir?eytt=eq.true&lykill=not.is.null&verk_id=eq.${encodeURIComponent(verkId)}&select=lykill`, { headers: hausar(lykill) });
  return new Set(r.map((x) => x.lykill));
}
/** Nýtt verk: almennu uppskriftirnar fara í skúffuna séu þær ekki þar, og liðirnir sem teikningin gefur magn á. */
export async function stofnaVerk(lykill: string, v: Partial<Verk> & { heiti: string }, maelingar: Maeling[]): Promise<Verk> {
  await baeta(lykill, "efni", EFNI, true);
  await baeta(lykill, "uppskriftir", UPPSKRIFTIR, true);
  const [verk] = await baeta(lykill, "verk", [v]);
  try {
    await baeta(lykill, "lidir", nyttATeikningu(verk.id, maelingar));
  } catch (e) {
    // Hálft verk á ekki að standa eftir: næsta tilraun stofnar það heilt.
    await breyta(lykill, "verk", verk.id, { eytt: true }).catch(() => undefined);
    throw e;
  }
  return verk;
}
export const namunda = (n: number) => Math.round(n * 100) / 100;

export interface Munur {
  lidur: LidurRod;
  adur: number | null;
  nu: number;
}
/** Hvað breytist ef magnið er sótt aftur úr teikningunni. Tölur sem voru slegnar inn eru ekki snertar. */
export function munurTeikningar(lidir: LidurRod[], maelingar: Maeling[]): Munur[] {
  const m = new Map(maelingar.map((x) => [x.lykill, namunda(x.magn)]));
  return lidir.filter((l) => l.lykill && Math.abs((l.magn_teikning ?? 0) - (m.get(l.lykill) ?? 0)) > 0.005).map((l) => ({ lidur: l, adur: l.magn_teikning, nu: m.get(l.lykill!) ?? 0 }));
}
