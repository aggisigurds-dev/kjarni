// Tölur á íslensku: inn, út og dagsetningar.
/** „7.989" → 7989 · „7.989,50" → 7989,5 · „0,45" → 0,45 · „1.5" → 1,5 · „0.125" → 0,125. null = ekki tala. */
export function lesaTolu(s: string): number | null {
  let t = s.replace(/\s|kr\.?|%/gi, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
const punktar = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
/** Tala með mest `d` aukastöfum, án óþarfa núlla. */
export function tala(n: number, d = 0): string {
  const [h, b] = Math.abs(n).toFixed(d).split("."), brot = b?.replace(/0+$/, "");
  const ut = punktar(h) + (brot ? `,${brot}` : "");
  return n < 0 && /[1-9]/.test(ut) ? `−${ut}` : ut;
}
export const kr = (n: number) => `${tala(n)} kr`;
/** Einingarverð: aurar sjást á ódýrum einingum eins og skrúfum. */
export const krEin = (n: number) => `${tala(n, n < 100 ? 2 : 0)} kr`;
/** Tölur í yfirliti: nákvæmar undir 100.000 kr, annars námundaðar í þúsund. */
export const krUm = (n: number) => kr(Math.abs(Math.round(n)) < 100000 ? n : Math.round(n / 1000) * 1000);
export const EININGAR: Record<string, string> = { m2: "m²", m: "m", stk: "stk", kg: "kg", l: "l", heild: "heild" };
export function idag(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function dagur(s: string | null | undefined): string {
  if (!s) return "";
  const [a, m, d] = s.slice(0, 10).split("-").map(Number);
  return `${d}.${m}.${a}`;
}
/** „308 × plata 120 × 270 cm", „4 stk" eða „28 m²" þegar selt er í stakri einingu. */
export const pakkaTexti = (n: number, heiti: string) => (Object.values(EININGAR).includes(heiti) ? `${tala(n)} ${heiti}` : `${tala(n)} × ${heiti}`);
export const magnTexti = (n: number, eining: string) => `${tala(n, n < 100 ? 1 : 0)} ${EININGAR[eining] ?? eining}`;
