import type { HeimaLjos } from "./ras";

// Herbergisnöfn úr IKEA- og Hue-öppunum → lykill. „living“ og „dining“ eru hlutar stofunnar á teikningunni.
export function herbergiLykill(nafn?: string): string | undefined {
  const n = (nafn ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[ðđ]/g, "d").replace(/þ/g, "th").replace(/æ/g, "ae");
  if (!n || n.includes("allt husid")) return undefined;
  const tbl: [string, string][] = [
    ["eldhus", "eldhus"], ["anddyri", "anddyri"], ["bad", "bad"], ["living", "living"], ["stofa", "living"],
    ["dining", "dining"], ["svefn", "hjon"], ["hjon", "hjon"], ["iris", "barn1"], ["birta", "barn1"],
    ["barn", "barn2"], ["thvott", "thvottur"], ["sjonvarp", "hol"], ["hol", "hol"], ["svalir", "svalir"],
  ];
  return tbl.find(([k]) => n.includes(k))?.[1];
}

const HEITI: Record<string, string> = {
  living: "Stofa", dining: "Borðstofa", eldhus: "Eldhús", hol: "Sjónvarpshol", anddyri: "Anddyri", hjon: "Svefnherbergi", bad: "Bað", thvottur: "Þvottur", svalir: "Svalir",
};
/** Sama heiti þó öppin skrifi það hvort á sinn hátt, svo IKEA- og Hue-ljós lendi í sama herbergi. */
export function herbergisheiti(nafn?: string): string {
  const k = herbergiLykill(nafn), hratt = (nafn ?? "").trim();
  return (k && HEITI[k]) || (/^allt h[uú]si[dð]$/i.test(hratt) ? "Allt húsið" : hratt) || "Óstaðsett";
}

export type Herbergi = { heiti: string; ljos: HeimaLjos[]; naest: HeimaLjos[]; kveikt: HeimaLjos[]; bri: number };
/** Ljósin flokkuð í herbergi, í þeirri röð sem þau eru mest notuð. Birtan er meðaltal þeirra sem loga. */
export function herbergjalisti(ljos: HeimaLjos[]): Herbergi[] {
  const m = new Map<string, HeimaLjos[]>();
  for (const l of ljos) { const h = herbergisheiti(l.room); m.set(h, [...(m.get(h) ?? []), l]); }
  const rod = Object.values(HEITI), saeti = (h: string) => (rod.includes(h) ? rod.indexOf(h) : h === "Óstaðsett" ? 99 : 50);
  return [...m].map(([heiti, l]) => herbergi(heiti, l)).sort((a, b) => saeti(a.heiti) - saeti(b.heiti) || a.heiti.localeCompare(b.heiti, "is"));
}
export function herbergi(heiti: string, ljos: HeimaLjos[]): Herbergi {
  const naest = ljos.filter((l) => l.reachable), kveikt = naest.filter((l) => l.on), af = kveikt.length ? kveikt : naest;
  return { heiti, ljos, naest, kveikt, bri: af.length ? Math.round(af.reduce((s, l) => s + l.bri, 0) / af.length) : 0 };
}
