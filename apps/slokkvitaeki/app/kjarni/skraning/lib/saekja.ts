/* Lestur skráninga, mynda og gátlistasvara í heilu lagi. PostgREST skilar mest 1000 röðum í hverju svari og segir ekki
 * frá því að meira sé til: fyrirspurn án síðulykkju sýnir þá hálfan lista sem lítur út fyrir að vera heill (NLSH er með
 * 11 þúsund punkta). Villa í einni síðu er villa í öllu — hálfum lista er aldrei skilað. */

import { sb } from "./sb";
import type { Mynd, Skraning, Svar } from "./vinna-gogn";

const SIDA = 1000;
/** Auðkenni í einni `in (…)`-síu: slóðin má ekki verða of löng. */
const BUTUR = 150;
const SAMTIMIS = 4;

export const SKR_DALKAR = "id,verk_id,radnr,teikning_id,x_px,y_px,flokkur_id,starfsmadur_id,stofnad_af,stada,lysing,framkvaemt_fra,lokid_at,created_at,eytt";

type Svarid = PromiseLike<{ data: unknown; error: { message: string } | null }>;

/** Allar síður, lyklaðar á id (ekki talning frá byrjun: röð sem er falin á meðan lesið er myndi þá fella aðra út). */
async function allarEftirId<T extends { id: number }>(sida: (eftirId: number) => Svarid): Promise<T[]> {
  const ut: T[] = [];
  for (let sidasta = 0; ; ) {
    const r = await sida(sidasta);
    if (r.error) throw new Error(r.error.message);
    const rows = (r.data || []) as T[];
    ut.push(...rows);
    if (rows.length < SIDA) return ut;
    sidasta = rows[rows.length - 1].id;
  }
}

async function iButum<T>(ids: number[], saekja: (hluti: number[]) => Promise<T[]>): Promise<T[]> {
  const butar: number[][] = [];
  for (let i = 0; i < ids.length; i += BUTUR) butar.push(ids.slice(i, i + BUTUR));
  const ut: T[][] = [];
  for (let i = 0; i < butar.length; i += SAMTIMIS) ut.push(...(await Promise.all(butar.slice(i, i + SAMTIMIS).map(saekja))));
  return ut.flat();
}

/** Skráningar verks í raðnúmeraröð. `teikning`: aðeins þeirrar teikningar; null = aðeins þær sem eru án teikningar. */
export async function soekjaSkraningar(verkId: number, teikning?: number | null): Promise<Skraning[]> {
  const rows = await allarEftirId<Skraning>((eftirId) => {
    const q = sb().from("skr_skraningar").select(SKR_DALKAR).eq("verk_id", verkId).eq("eytt", false).gt("id", eftirId);
    return (teikning === undefined ? q : teikning === null ? q.is("teikning_id", null) : q.eq("teikning_id", teikning)).order("id").limit(SIDA);
  });
  return rows.sort((a, b) => a.radnr - b.radnr || a.id - b.id);
}

export type Talning = Pick<Skraning, "id" | "teikning_id" | "stada">;
/** Léttar raðir allra skráninga verksins, til að telja per teikningu. */
export const soekjaTalningu = (verkId: number): Promise<Talning[]> =>
  allarEftirId<Talning>((eftirId) => sb().from("skr_skraningar").select("id,teikning_id,stada").eq("verk_id", verkId).eq("eytt", false).gt("id", eftirId).order("id").limit(SIDA));

/** Myndir skráninganna, í röð innan hverrar skráningar. */
export async function soekjaMyndir(ids: number[]): Promise<Mynd[]> {
  const rows = await iButum(ids, (hluti) =>
    allarEftirId<Mynd>((eftirId) => sb().from("skr_myndir").select("id,skraning_id,path,stig,rod,created_at").in("skraning_id", hluti).gt("id", eftirId).order("id").limit(SIDA)));
  return rows.sort((a, b) => a.rod - b.rod || a.id - b.id);
}

export const soekjaSvor = (ids: number[]): Promise<Svar[]> =>
  iButum(ids, async (hluti) => {
    const ut: Svar[] = [];
    for (let fra = 0; ; fra += SIDA) {   // taflan hefur ekki id; (skraning_id, atridi_id) er lykillinn
      const r = await sb().from("skr_gatlisti_svor").select("skraning_id,atridi_id,hakad").in("skraning_id", hluti).order("skraning_id").order("atridi_id").range(fra, fra + SIDA - 1);
      if (r.error) throw new Error(r.error.message);
      ut.push(...((r.data || []) as Svar[]));
      if ((r.data || []).length < SIDA) return ut;
    }
  });
