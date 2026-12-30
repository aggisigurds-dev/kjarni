/** Það sem notandinn setti SJÁLFUR á borð hæðar: mælingar, texti, eigin minnispunktar, strik og form. Hæðin er endurbyggð úr
 * úttektinni við hverja opnun (myndin, merkin og veggirnir koma þaðan) og áður hurfu þessir hlutir með (24.12.2026). */

import type { BoardObject, ImageObject } from "./types";
import { erVeggur } from "./veggja-leidretting";

/** Minnispunktar sem kerfið setur sjálft: leiðbeiningin við innflutning og yfirlit lestursins. Þeir koma aftur af sjálfu sér. */
const erSjalfvirkur = (o: BoardObject) =>
  String(o.name || "").startsWith("165.BR1") || (o.type === "sticky" && String(o.text || "").startsWith("Staðsetning slökkvitækja, brunaslangna og skilta fylgir 165."));

/** Hlutirnir varpaðir af gömlu myndinni á þá nýju (sama blað, ef til vill í öðrum gæðum og þá annarri stærð). */
export function eiginHlutirBords(objects: BoardObject[], gamla: ImageObject, nyja: ImageObject): BoardObject[] {
  const k = gamla.width > 0 ? nyja.width / gamla.width : 0;
  if (!(k > 0) || Math.abs(nyja.height / gamla.height / k - 1) > 0.01) return []; // annað blað: hnitin eiga ekki við
  return objects
    .filter((o) => o.type !== "image" && o.type !== "symbol" && !erVeggur(o) && !erSjalfvirkur(o))
    .map((o) => {
      const n: Record<string, unknown> = { ...o, x: nyja.x + (o.x - gamla.x) * k, y: nyja.y + (o.y - gamla.y) * k };
      for (const r of ["width", "height", "strokeWidth", "fontSize"]) if (typeof n[r] === "number") n[r] = (n[r] as number) * k;
      if (Array.isArray(n.points)) n.points = (n.points as number[]).map((p) => p * k);
      if (n.parentId === gamla.id) n.parentId = nyja.id;
      return n as unknown as BoardObject;
    });
}
