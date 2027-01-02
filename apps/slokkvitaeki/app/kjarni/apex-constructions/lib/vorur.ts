// Vörur á efnislista: hvaða verslun á við, hvaða mynd sést og hvenær má breyta fjöldanum beint á röðinni.
import type { Birgir, Efni, Lidur, Uppskrift, Verd } from "./gerdir";
import { erVara, linurLidar, type EfnisThorf } from "./reikna";
import { lenSlodar, samaLen } from "./vorulestur";

/** Verkþátturinn sem vörur beint á listann fara í. */
export const STAKAR = "Stakar vörur";
/** Birgirinn sem tekur við verði án verslunar. */
export const ANNAD = "Annað";

const hreint = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("is");
export const samaHeiti = (a: string, b: string) => hreint(a) === hreint(b);

/** Hlekkurinn í textanum sem var límdur. Símar líma oft „Skoðaðu þetta https://…", og https:// vantar stundum fremst. */
export function slodUrTexta(t: string): string | null {
  const m = t.match(/https?:\/\/[^\s"<>]+/i)?.[0] ?? (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s"<>]*)?$/i.test(t.trim()) ? `https://${t.trim()}` : null);
  try { return m ? new URL(m).href : null; } catch { return null; }
}

/** Birgirinn sem er þegar til: heitið ræður, annars lén hlekksins. Lénið víkur sé allt annað heiti slegið inn. */
export function finnaBirgi(birgjar: Birgir[], verslun: string, slod: string | null): Birgir | null {
  const v = hreint(verslun), nafn = v ? birgjar.find((b) => hreint(b.heiti) === v) : undefined;
  if (nafn) return nafn;
  const len = lenSlodar(slod);
  return birgjar.find((b) => samaLen(len, lenSlodar(b.vefur)) && (!v || hreint(b.heiti).startsWith(v) || v.startsWith(hreint(b.heiti)))) ?? null;
}

/** Myndin sem sést: sú sem notandinn valdi, þá myndin á valda verðinu, þá fyrsta verð með mynd. */
export function myndEfnis(efni: Efni, verd: Verd[], validId?: string): string | null {
  return efni.mynd ?? verd.find((v) => v.id === validId)?.mynd ?? verd.find((v) => v.mynd)?.mynd ?? null;
}

/** Verðið sem ný skráning á vöru sem er til tekur pakkninguna af: sami hlekkur, annars verðið sem listinn notar (`valid`) sé það hjá sömu verslun, annars önnur röð þar, annars verðið sem listinn notar. */
export function fyrirmynd(verd: Verd[], efniId: string, a: { birgir?: string; url?: string | null; valid?: string }): Verd | null {
  const v = verd.filter((x) => x.efni_id === efniId), valid = v.find((x) => x.id === a.valid), her = (x: Verd) => x.birgir_id === a.birgir;
  return v.find((x) => !!a.url && x.url === a.url) ?? (valid && her(valid) ? valid : v.find(her)) ?? valid ?? v[0] ?? null;
}
/** Sama vara í sömu pakkningu hjá sömu verslun: verðið þar er uppfært í stað þess að varan standi tvisvar. Sérverð á röðinni stendur áfram. Komi fleiri en ein til greina ræður hlekkurinn, þá verðið sem listinn notar. */
export function samaVerd(verd: Verd[], efniId: string, birgirId: string, pakkning: number, url: string | null, valid?: string): Verd | undefined {
  const l = verd.filter((v) => v.efni_id === efniId && v.birgir_id === birgirId && Math.abs(v.pakkning - pakkning) < 1e-9 && (!v.url || !url || v.url === url));
  return l.find((v) => !!url && v.url === url) ?? l.find((v) => v.id === valid) ?? l[0];
}

/** Liðurinn þegar fjöldi hans ER fjöldi vörunnar: einn liður notar hana og í honum er ekkert annað, eitt á hverja einingu. Annars null. */
export function einfaldurLidur(e: EfnisThorf, uppskriftir: Uppskrift[]): Lidur | null {
  if (e.notkun.length !== 1) return null;
  const l = e.notkun[0].lidur, linur = linurLidar(l, uppskriftir.find((u) => u.id === l.uppskrift_id));
  return linur.length === 1 && linur[0].magn === 1 ? l : null;
}

/** Vara beint á listanum sem má bæta við: sami liður fær þá hærri fjölda í stað þess að varan standi tvisvar. */
export const stakurLidur = (lidir: Lidur[], efniId: string): Lidur | undefined => lidir.find((l) => erVara(l) && l.efni_id === efniId && l.stada === "virkur" && l.fost_upphaed == null);

/** Efni sem má taka út: engin útfærsla og enginn liður í neinu verki notar það. */
export const efniNotad = (id: string, lidir: Lidur[], uppskriftir: Uppskrift[]): boolean => lidir.some((l) => l.efni_id === id) || uppskriftir.some((u) => u.linur.some((r) => r.efni_id === id));

export const anVsk = (n: number, vsk: number) => Math.round((n / (1 + vsk / 100)) * 100) / 100;
/** Verðið með VSK. Geymda talan er námunduð í aura, svo 1.490 kr koma til baka sem 1.490 en ekki 1.490,01. */
export function medVsk(n: number, vsk: number): number {
  const m = n * (1 + vsk / 100), heil = Math.round(m);
  return Math.abs(m - heil) < 0.01 ? heil : Math.round(m * 100) / 100;
}

/** Röðinni skipt í tvo dálka þar sem best jafnast. Röðin helst, svo blað og sími sýna það sama. */
export function tveirDalkar<T>(x: T[], haed: (t: T) => number): [T[], T[]] {
  const h = x.map(haed), alls = h.reduce((a, b) => a + b, 0);
  let best = x.length, munur = Infinity, efri = 0;
  for (let i = 1; i <= x.length; i++) {
    efri += h[i - 1];
    if (Math.abs(alls - 2 * efri) < munur) { munur = Math.abs(alls - 2 * efri); best = i; }
  }
  return [x.slice(0, best), x.slice(best)];
}
