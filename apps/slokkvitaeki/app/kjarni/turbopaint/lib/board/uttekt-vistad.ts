import { create } from "zustand";

/** Staða borðsins þegar það fór síðast í úttektina. Báðar leiðirnar („Vista í úttekt" í stikunni og „Vista … og fara til baka")
 * skrá hana, svo „← Slökkvitæki" spyrji aðeins þegar eitthvað breyttist eftir vistunina. */
export const useUttektVistad = create<{ bord: string | null; objects: unknown }>(() => ({ bord: null, objects: null }));

/** Er eitthvað á borðinu sem úttektin hefur ekki fengið? `vidmid` = síðasta vistun, annars staðan við opnun. */
export function erOvistadIUttekt(objects: unknown, vistad: { bord: string | null; objects: unknown }, bord: string | null, grunnur: unknown, vidOpnun: unknown): boolean {
  const vidmid = vistad.objects !== null && vistad.bord === bord ? vistad.objects : (grunnur ?? vidOpnun);
  return vidmid !== null && vidmid !== undefined && objects !== vidmid;
}
