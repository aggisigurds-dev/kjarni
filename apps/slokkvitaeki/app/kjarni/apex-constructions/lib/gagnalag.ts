// Gagnalagið: PostgREST og Storage með læsta hausnum x-apexc-key. Lykillinn kemur úr hlekknum (#k=…), býr í tækinu og er
// hvergi skráður. Gagnagrunnurinn (apps/database/supabase/schemas/apexc.sql) skilar aðeins röðum sem lykillinn opnar.
import { SUPABASE_KEY, SUPABASE_URL } from "../../../lib/supabase";
import type { BoardObject } from "../../turbopaint/lib/board/types";
import type { Birgir, Efni, Lidur, Skjal, Uppskrift, Verd, Verk } from "./gerdir";
import { magntaka, type Maeling } from "./magntaka";
import { EFNI, LIDIR, UPPSKRIFTIR } from "./snidmat";

export const LYKILL_MYNSTUR = /^[A-Za-z0-9_-]{32,128}$/;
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
  return { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "x-apexc-key": lykill, ...a };
}
async function svar(r: Response, hvad: string): Promise<Response> {
  if (r.ok) return r;
  const t = await r.text().catch(() => "");
  let m = t.slice(0, 200);
  try { m = (JSON.parse(t) as { message?: string }).message ?? m; } catch { /* ekki JSON */ }
  throw new Error(`${hvad} (${r.status}${m ? `: ${m}` : ""})`);
}

async function saekja<T extends Tafla>(lykill: string, t: T): Promise<Toflur[T][]> {
  const ut: Toflur[T][] = [];
  for (let fra = 0; ; fra += 1000) {
    const r = await svar(await fetch(`${SUPABASE_URL}/rest/v1/apexc_${t}?eytt=eq.false&order=${RODUN[t]}&limit=1000&offset=${fra}`, { headers: hausar(lykill), cache: "no-store" }), "Gat ekki lesið gögnin");
    const rodir = (await r.json()) as Toflur[T][];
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

export async function breyta<T extends Tafla>(lykill: string, t: T, id: string, breyting: Partial<Toflur[T]> & { eytt?: boolean }): Promise<void> {
  const r = await svar(
    await fetch(`${SUPABASE_URL}/rest/v1/apexc_${t}?id=eq.${encodeURIComponent(id)}&select=id`, { method: "PATCH", headers: hausar(lykill, { "Content-Type": "application/json", Prefer: "return=representation" }), body: JSON.stringify(breyting) }),
    "Vistaðist ekki",
  );
  // PostgREST svarar 200 með tómum lista þegar engin röð passaði: það er ekki vistun
  if (!((await r.json()) as unknown[]).length) throw new Error("Vistaðist ekki: röðin fannst ekki");
}
export async function baeta<T extends Tafla>(lykill: string, t: T, rodir: Partial<Toflur[T]>[], sleppaTil = false): Promise<Toflur[T][]> {
  if (!rodir.length) return [];
  const r = await svar(
    await fetch(`${SUPABASE_URL}/rest/v1/apexc_${t}${sleppaTil ? "?on_conflict=skuffa,id" : ""}`, {
      method: "POST",
      headers: hausar(lykill, { "Content-Type": "application/json", Prefer: `return=representation${sleppaTil ? ",resolution=ignore-duplicates" : ""}` }),
      body: JSON.stringify(rodir),
    }),
    "Vistaðist ekki",
  );
  return (await r.json()) as Toflur[T][];
}

/* ── Skjöl ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const moppur = new Map<string, Promise<string>>();
export function skuffa(lykill: string): Promise<string> {
  let m = moppur.get(lykill);
  if (!m) {
    m = crypto.subtle.digest("SHA-256", new TextEncoder().encode(lykill)).then((b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join(""));
    moppur.set(lykill, m);
  }
  return m;
}
/** Undirritaðar slóðir sem renna út eftir klukkustund. */
export async function undirrita(lykill: string, slodir: string[]): Promise<Record<string, string>> {
  if (!slodir.length) return {};
  const s = await skuffa(lykill);
  const r = await svar(
    await fetch(`${SUPABASE_URL}/storage/v1/object/sign/apexc`, { method: "POST", headers: hausar(lykill, { "Content-Type": "application/json" }), body: JSON.stringify({ expiresIn: 3600, paths: slodir.map((x) => `${s}/${x}`) }) }),
    "Gat ekki opnað skjölin",
  );
  const l = (await r.json()) as { path: string; signedURL: string | null }[], ut: Record<string, string> = {};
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
  await svar(await fetch(`${SUPABASE_URL}/storage/v1/object/apexc/${await skuffa(lykill)}/${slod}`, { method: "POST", headers: hausar(lykill, { "Content-Type": skra.type }), body: skra }), "Skjalið hlóðst ekki upp");
  return slod;
}

/* ── TurboPaint-borðið ─────────────────────────────────────────────────────────────────────────────────────────────── */

export function bordId(s: string): string | null {
  const t = s.trim();
  return t.match(/[?&]bord=([A-Za-z0-9_-]{10,40})/)?.[1] ?? (/^[A-Za-z0-9_-]{10,40}$/.test(t) ? t : null);
}
export async function lesaBord(id: string): Promise<{ heiti: string; maelingar: Maeling[] }> {
  const r = await svar(await fetch(`${SUPABASE_URL}/rest/v1/turbopaint_boards?id=eq.${encodeURIComponent(id)}&deleted=eq.false&select=name,doc`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }, cache: "no-store" }), "Gat ekki lesið teikninguna");
  const rod = ((await r.json()) as { name: string | null; doc: { objects?: BoardObject[] | Record<string, BoardObject>; pixelsPerMeter?: number } }[])[0];
  if (!rod) throw new Error("Teikningin fannst ekki í TurboPaint");
  const o = rod.doc.objects ?? [], hlutir = Array.isArray(o) ? o : Object.values(o);
  if (!rod.doc.pixelsPerMeter) throw new Error("Teikningin er ekki í kvarða");
  return { heiti: rod.name ?? "Teikning", maelingar: magntaka(hlutir, rod.doc.pixelsPerMeter) };
}

/** Nýtt verk: almennu uppskriftirnar fara í skúffuna séu þær ekki þar, og liðirnir sem teikningin gefur magn á. */
export async function stofnaVerk(lykill: string, v: Partial<Verk> & { heiti: string }, maelingar: Maeling[]): Promise<Verk> {
  await baeta(lykill, "efni", EFNI, true);
  await baeta(lykill, "uppskriftir", UPPSKRIFTIR, true);
  const [verk] = await baeta(lykill, "verk", [v]);
  const m = new Map(maelingar.map((x) => [x.lykill, x.magn]));
  const rodir = LIDIR.filter((l) => (l.lykill ? m.has(l.lykill) : l.hluti === "Milliloft" && m.has("milliloft.nytt.m2"))).map((l, i) => ({
    verk_id: verk.id, hluti: l.hluti, heiti: l.heiti, eining: l.eining, radnr: (i + 1) * 10, lykill: l.lykill, magn_teikning: l.lykill ? namunda(m.get(l.lykill)!) : null,
    uppskrift_id: l.uppskrift_id, valkostir: l.valkostir ?? [], stada: l.stada ?? "virkur", ath: l.ath ?? null,
  }));
  // Vélar og búnaður á teikningunni: slökkt í byrjun svo þau blandist ekki smíðinni.
  const taeki = maelingar.filter((x) => x.lykill.startsWith("hlutir.") && x.magn > 0).map((x, i) => ({
    verk_id: verk.id, hluti: "Vélar og búnaður", heiti: x.heiti, eining: x.eining, radnr: 5000 + i * 10, lykill: x.lykill, magn_teikning: namunda(x.magn),
    uppskrift_id: null, valkostir: [], stada: "slokktur" as const, ath: null,
  }));
  await baeta(lykill, "lidir", [...rodir, ...taeki]);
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
