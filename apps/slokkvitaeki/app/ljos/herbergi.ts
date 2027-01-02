import type { HeimaLjos } from "./ras";

const einfalt = (nafn?: string) => (nafn ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[ðđ]/g, "d").replace(/þ/g, "th").replace(/æ/g, "ae");

// Ágiskun um hvar á teikningunni herbergið er. „living“ og „dining“ eru hlutar stofunnar á teikningunni.
export function herbergiLykill(nafn?: string): string | undefined {
  const n = einfalt(nafn);
  if (!n || n.includes("allt husid")) return undefined;
  const tbl: [string, string][] = [
    ["eldhus", "eldhus"], ["anddyri", "anddyri"], ["bad", "bad"], ["living", "living"], ["dining", "dining"], ["bordstofa", "dining"],
    ["sjonvarp", "hol"], ["stofa", "living"], ["svefn", "hjon"], ["hjon", "hjon"], ["iris", "barn1"], ["birta", "barn1"],
    ["barn", "barn2"], ["thvott", "thvottur"], ["hol", "hol"], ["svalir", "svalir"],
  ];
  return tbl.find(([k]) => n.includes(k))?.[1];
}

// Rofar og sleðar fara eftir þessu heiti, svo aðeins nákvæmlega sama herbergið er sameinað. Ekki er giskað á orðhluta.
const HEITI: [string, string[]][] = [
  ["Stofa", ["stofa", "living room", "living", "livingroom"]], ["Borðstofa", ["bordstofa", "dining room", "dining", "diningroom"]],
  ["Eldhús", ["eldhus", "kitchen"]], ["Anddyri", ["anddyri", "hallway"]], ["Svefnherbergi", ["svefnherbergi", "bedroom"]], ["Bað", ["bad", "badherbergi", "bathroom"]],
  ["Allt húsið", ["allt husid"]],
];
/** Sama heiti þó öppin skrifi það hvort á sinn hátt, svo IKEA- og Hue-ljós í sama herbergi lendi saman. */
export const herbergisheiti = (nafn?: string): string => HEITI.find(([, l]) => l.includes(einfalt(nafn)))?.[0] ?? ((nafn ?? "").trim() || "Annað");

export type Herbergi = { heiti: string; ljos: HeimaLjos[]; naest: HeimaLjos[]; kveikt: HeimaLjos[]; bri: number };
/** Ljósin flokkuð í herbergi, í þeirri röð sem þau eru mest notuð. Birtan er meðaltal þeirra sem loga. */
export function herbergjalisti(ljos: HeimaLjos[]): Herbergi[] {
  const m = new Map<string, HeimaLjos[]>();
  // Herbergið „Allt húsið“ í appinu er ekki allt húsið heldur ljós sem eru ekki í neinu herbergi.
  for (const l of ljos) { const h = herbergisheiti(l.room).replace(/^Allt húsið$/, "Annað"); m.set(h, [...(m.get(h) ?? []), l]); }
  const rod = HEITI.map(([h]) => h), saeti = (h: string) => (rod.includes(h) ? rod.indexOf(h) : h === "Annað" ? 99 : 50);
  return [...m].map(([heiti, l]) => herbergi(heiti, l)).sort((a, b) => saeti(a.heiti) - saeti(b.heiti) || a.heiti.localeCompare(b.heiti, "is"));
}
export function herbergi(heiti: string, ljos: HeimaLjos[]): Herbergi {
  const naest = ljos.filter((l) => l.reachable), kveikt = naest.filter((l) => l.on), af = kveikt.length ? kveikt : naest;
  return { heiti, ljos, naest, kveikt, bri: af.length ? Math.round(af.reduce((s, l) => s + l.bri, 0) / af.length) : 0 };
}
