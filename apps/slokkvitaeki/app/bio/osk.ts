// Óskalistinn í Bíó: leit að myndum (Wikipedia) og þáttum (TVmaze), og svarið við „er þetta þegar í Plex?“.
// Báðar leitirnar eru opnar og leyfa köll beint úr vafra (CORS). Listinn sjálfur er vistaður í bio_gogn-röðinni
// 'fylgjast' undir lyklinum `oskir` — ALDREI undir `thaettir`, því bio-sync les hvert id þar sem TVmaze-þátt.

export type Osk = {
  lykill: string; // "m:<wikidata>" | "m:<heiti>|<ár>" | "t:<tvmaze id>" | "v:<tvmaze id>"
  tegund: "mynd" | "thattur" | "vantar"; // vantar = þættirnir sem vantar í seríu sem er fylgst með
  nafn: string; ar: number | null; mynd: string | null; undir: string | null; slod: string | null;
  baett: string;
};
export type Tillaga = Omit<Osk, "baett">;
export type PlexSvar = "ja" | "nei" | "omaelt";
/** [heiti, ár] úr Plex. Vantar í samantektir frá því fyrir 01.01.2027. */
export type PlexListi = [string, number | null][];
export type SafnNofn = { thattaNofn: string[]; thattaListi?: PlexListi; myndaNofn?: PlexListi };

export const norm = (t: string) => t.toLowerCase().replace(/&/g, "and").replace(/\((19|20)\d\d\)/g, "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

export type VantarStada = { id: number; vantar: number; utanPlex: number; vantarSeriur: { s: number; ep: string; n: number }[] };

export const thattaLykill = (id: number) => `t:${id}`;
export const vantarLykill = (id: number) => `v:${id}`;
export const myndaLykill = (nafn: string, ar: number | null) => `m:${norm(nafn) || nafn.toLowerCase()}|${ar ?? ""}`;

/** Sama ósk þótt hún komi úr leitinni (wikidata-lykill) og af iTunes-listanum (heiti + ár). */
export const samaOsk = (a: Tillaga, b: Tillaga) => a.lykill === b.lykill
  || (a.tegund === b.tegund && a.tegund !== "vantar" && norm(a.nafn) !== "" && norm(a.nafn) === norm(b.nafn) && (a.ar == null || b.ar == null || Math.abs(a.ar - b.ar) <= 1));

/** Ber saman við Plex á heiti og ári (±1). Vanti árin (eldri samstilling) er svarið „ómælt“, hvorki já né nei. */
export function iPlex(o: Tillaga, safn: SafnNofn | null | undefined): PlexSvar {
  if (!safn) return "omaelt";
  const n = norm(o.nafn);
  if (!n) return "omaelt";
  if (o.tegund === "vantar") return "omaelt"; // sjá stadaOskar
  const listi = o.tegund === "thattur" ? safn.thattaListi : safn.myndaNofn;
  if (!Array.isArray(listi)) return o.tegund === "thattur" && !safn.thattaNofn.some((x) => norm(x) === n) ? "nei" : "omaelt";
  return listi.some(([t, ar]) => norm(t) === n && (o.ar == null || ar == null || Math.abs(ar - o.ar) <= 1)) ? "ja" : "nei";
}

/** Hvað vantar núna, nýjasta serían fyrst. Lesið úr samstillingunni hverju sinni, aldrei geymt með óskinni. */
export function vantarTexti(seriur: VantarStada["vantarSeriur"]): string {
  const r = [...seriur].sort((a, b) => b.s - a.s);
  const eldri = r.slice(2).reduce((n, x) => n + x.n, 0);
  return r.slice(0, 2).map((x) => `S${String(x.s).padStart(2, "0")}: ${x.ep}`).join(", ")
    + (eldri ? ` og ${eldri} ${eldri % 10 === 1 && eldri % 100 !== 11 ? "eldri þátt" : "eldri þætti"}` : "");
}

/** Staða óskar og línan undir heitinu. */
export function stadaOskar(o: Tillaga, safn: SafnNofn | null, fylgst: VantarStada[]): { plex: PlexSvar; texti: string } {
  if (o.tegund !== "vantar") return { plex: iPlex(o, safn), texti: [o.tegund === "mynd" ? "Mynd" : "Þáttur", o.undir].filter(Boolean).join(", ") };
  const t = fylgst.find((x) => vantarLykill(x.id) === o.lykill);
  if (!t) return { plex: "omaelt", texti: "Bíður næstu samstillingar" };
  if (t.vantar > 0) return { plex: "nei", texti: `Vantar ${vantarTexti(t.vantarSeriur)}` };
  // „vantar“ telur ekki þætti sem eru á diski en ekki í Plex; þeir eru ekki komnir fyrr en þeir sjást í sjónvarpinu.
  const n = t.utanPlex;
  return n > 0 ? { plex: "nei", texti: `Allt til á diski, en Plex sér ekki ${n} ${n % 10 === 1 && n % 100 !== 11 ? "þátt" : "þætti"}` } : { plex: "ja", texti: "Ekkert vantar lengur" };
}

export const hvarMaHorfa = (nafn: string) => `https://www.justwatch.com/is/leita?q=${encodeURIComponent(nafn)}`;

type WikiSida = { index: number; title: string; description?: string; thumbnail?: { source: string }; pageprops?: { wikibase_item?: string } };

export function lesaWiki(j: { query?: { pages?: WikiSida[] } }): Tillaga[] {
  return (j.query?.pages ?? []).slice().sort((a, b) => a.index - b.index).map((p) => {
    const ar = Number((p.title.match(/\(((?:19|20)\d\d)\b[^()]*film\)$/) ?? (p.description ?? "").match(/\b((?:19|20)\d\d)\b/))?.[1]) || null;
    const nafn = p.title.replace(/ \((?:[^()]* )?film\)$/, "");
    return {
      lykill: p.pageprops?.wikibase_item ? `m:${p.pageprops.wikibase_item}` : myndaLykill(nafn, ar),
      tegund: "mynd" as const, nafn, ar, mynd: p.thumbnail?.source ?? null,
      undir: (p.description ?? "").match(/(?:directed )?by (.+)$/)?.[1] ?? null,
      slod: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`,
    };
  });
}

export async function leitaMynda(q: string, signal: AbortSignal): Promise<Tillaga[]> {
  const r = await fetch(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({
    action: "query", format: "json", formatversion: "2", origin: "*", generator: "search",
    gsrsearch: `${q.replace(/["\\]/g, " ")} hastemplate:"Infobox film"`, gsrlimit: "6", gsrnamespace: "0",
    prop: "pageimages|description|pageprops", piprop: "thumbnail", pithumbsize: "200", pilicense: "any", pilimit: "6", ppprop: "wikibase_item",
  })}`, { signal });
  if (!r.ok) throw new Error(`Wikipedia ${r.status}`);
  return lesaWiki(await r.json());
}

type TvShow = { id: number; name: string; premiered: string | null; url: string; image: { medium: string } | null; network: { name: string } | null; webChannel: { name: string } | null };

export async function leitaThatta(q: string, signal: AbortSignal): Promise<Tillaga[]> {
  const r = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`, { signal });
  if (!r.ok) throw new Error(`TVmaze ${r.status}`);
  return ((await r.json()) as { show: TvShow }[]).slice(0, 6).map(({ show: x }) => ({
    lykill: thattaLykill(x.id), tegund: "thattur" as const, nafn: x.name, ar: x.premiered ? Number(x.premiered.slice(0, 4)) : null,
    mynd: x.image?.medium ?? null, undir: x.network?.name ?? x.webChannel?.name ?? null, slod: x.url,
  }));
}
