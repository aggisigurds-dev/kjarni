// Þríhliða samruni borðs (30.12.2026). Tvö tæki með sama borð opið: hvort um sig vistaði ALLT borðið, svo seinni vistunin henti
// því sem hitt hafði bætt við (mælt á framleiðslu: merki sett inn í A hvarf þegar B setti sitt inn). Hér er borið saman við
// grunninn — útgáfuna sem þetta tæki samstillti síðast við skýið — hlut fyrir hlut:
//   · aðeins annað tækið breytti hlutnum (eða bætti við / eyddi) → sú breyting gildir,
//   · bæði breyttu sama hlut → þetta tæki ræður,
//   · annað eyddi en hitt breytti → hluturinn lifir; engin vinna hverfur.
// Hreint fall: ekkert net, engin geymsla, ekkert store.
import type { BoardDocument, BoardObject } from "./types";

/** Jafngildi óháð röð lykla (jsonb raðar þeim upp á nýtt) og þar sem `undefined` = lykil vantar. */
export function jafnt(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => jafnt(v, b[i]));
  }
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!jafnt(x[k], y[k])) return false;
  return true;
}

const SVID = ["name", "pixelsPerMeter", "grid", "snap", "layers", "activeLayerId"] as const;

/** Sameinar `her` (þetta tæki) og `sky` (nýrri röð í skýinu). Myndavél og tímastimpill fylgja `her`. */
export function sameinaBord(grunnur: BoardDocument, her: BoardDocument, sky: BoardDocument): BoardDocument {
  const g = new Map(grunnur.objects.map((o) => [o.id, o]));
  const h = new Map(her.objects.map((o) => [o.id, o]));
  const s = new Map(sky.objects.map((o) => [o.id, o]));
  const velja = (id: string): BoardObject | null => {
    const a = h.get(id), b = s.get(id), fyrir = g.get(id);
    if (a && b) return fyrir && jafnt(a, fyrir) ? b : a;
    const annar = a ?? b;
    if (!annar) return null;
    // Vantar öðrum megin: nýr hlutur, eða eytt þar. Eytt gildir aðeins sé hann óbreyttur hinum megin.
    return fyrir && jafnt(annar, fyrir) ? null : annar;
  };
  // Röðin (hvað liggur ofan á hverju): sú sem var hreyfð ræður; nýir hlutir hins tækisins koma aftast.
  const rod = (d: BoardDocument) => d.objects.map((o) => o.id).filter((id) => g.has(id) && h.has(id) && s.has(id));
  const fyrst = jafnt(rod(her), rod(grunnur)) ? [sky, her] : [her, sky];
  const ids = [...new Set([...fyrst[0].objects, ...fyrst[1].objects].map((o) => o.id))];
  const objects = ids.map(velja).filter((o): o is BoardObject => !!o);

  const ut: BoardDocument = { ...her, objects };
  for (const k of SVID) if (jafnt(her[k], grunnur[k])) (ut as unknown as Record<string, unknown>)[k] = sky[k];
  const eignir = (k: "assetId" | "frumAssetId") => [
    ...new Set(objects.map((o) => (o.type === "image" ? o[k] : undefined)).filter((x): x is string => !!x)),
  ];
  ut.assetIds = eignir("assetId");
  ut.frumAssetIds = eignir("frumAssetId");
  return ut;
}
