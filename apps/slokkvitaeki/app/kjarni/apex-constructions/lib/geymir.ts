// Gögnin á skjánum = það sem gagnagrunnurinn hefur staðfest + breytingar sem eru á leiðinni, í röð.
//
// - Ein vistun í einu á hverja röð, svo tvær breytingar á sama lið geti ekki lent í öfugri röð.
// - Bregðist vistun fer aðeins sá reitur til baka. Það sem vistaðist á sömu röð stendur.
// - Endurlestur sem lagði af stað áður en vistun byrjaði eða kláraðist er eldri en skjárinn: honum er hent og lesið aftur.
import type { Husbreyting, Husstada } from "../hus3d/gerdir";
import { sameina } from "../hus3d/rumfraedi";
import type { Allt, Tafla, Toflur } from "./gagnalag";
import { breytaRod, type Rodbreyting } from "./listar";

/** `hus3d_breyting`: aðeins lyklarnir sem breytast í `hus3d_stada`, og `rod`: ein röð í lista, svo tvö tæki skrifi ekki hvort yfir annað. */
export type Breyting<T extends Tafla = Tafla> = Partial<Toflur[T]> & { eytt?: boolean; hus3d_breyting?: Husbreyting; rod?: Rodbreyting };
export interface Adgangur {
  saekja(): Promise<Allt>;
  breyta<T extends Tafla>(t: T, id: string, b: Breyting<T>): Promise<void>;
  baeta<T extends Tafla>(t: T, rod: Partial<Toflur[T]>): Promise<Toflur[T]>;
}
export interface Stada {
  allt: Allt | null;
  /** Vistun í gangi. */
  vistar: boolean;
  /** Fyrsti lestur brást: ekkert til að sýna. */
  villa: string | null;
  /** Hvenær tölurnar voru síðast lesnar úr grunninum (ms). */
  sott: number;
  /** Endurlestur brást: tölurnar á skjánum eru frá `sott`. */
  sambandslaust: boolean;
}
interface Bid { t: Tafla; id: string; b: Breyting }

function leggja(a: Allt, { t, id, b: { hus3d_breyting: h, rod, ...b } }: Bid): Allt {
  const rodir = a[t] as { id: string; hus3d_stada?: Husstada }[];
  const listinn = (r: object) => { const l = rod && breytaRod((r as Record<string, unknown[]>)[rod.listi] ?? [], rod); return l ? { [rod.listi]: l } : {}; };
  return { ...a, [t]: b.eytt ? rodir.filter((r) => r.id !== id) : rodir.map((r) => (r.id === id ? { ...r, ...b, ...(h ? { hus3d_stada: sameina(r.hus3d_stada ?? {}, h) } : {}), ...listinn(r) } : r)) } as Allt;
}
const bodin = (e: unknown) => (e instanceof Error ? e.message : String(e));

export class Geymir {
  stada: Stada = { allt: null, vistar: false, villa: null, sott: 0, sambandslaust: false };
  private grunnur: Allt | null = null;
  private bid: Bid[] = [];
  private radir = new Map<string, Promise<unknown>>();
  private hlustendur = new Set<() => void>();
  private iGangi = 0;
  private hreyfing = 0;
  private lestur = 0;
  private aftur = false;
  private lesnar = 0;

  constructor(private adgangur: Adgangur, private nuna: () => number = Date.now) {}

  hlusta = (f: () => void) => { this.hlustendur.add(f); return () => { this.hlustendur.delete(f); }; };
  lesa = () => this.stada;

  private senda(b: Partial<Stada> = {}) {
    this.stada = { ...this.stada, ...b, vistar: this.iGangi > 0, allt: this.grunnur && this.bid.reduce(leggja, this.grunnur) };
    for (const f of this.hlustendur) f();
  }
  private byrja() { this.iGangi++; this.hreyfing++; }
  private ljuka() {
    this.iGangi--;
    this.hreyfing++;
    this.senda();
    if (!this.iGangi && this.aftur) { this.aftur = false; void this.saekja(); }
  }

  async saekja(): Promise<void> {
    const nr = ++this.lestur, h = this.hreyfing;
    try {
      const a = await this.adgangur.saekja();
      if (nr !== this.lestur) return;
      if (this.iGangi) { this.aftur = true; return; }
      if (h !== this.hreyfing) return this.saekja();
      this.grunnur = a;
      this.lesnar++;
      this.senda({ villa: null, sott: this.nuna(), sambandslaust: false });
    } catch (e) {
      if (nr !== this.lestur) return;
      this.senda(this.grunnur ? { sambandslaust: true } : { villa: bodin(e) });
    }
  }

  /** Það sem stendur í grunninum núna. null náist það ekki í tíma: þá má ekki reikna með því sem er á skjánum. */
  ferskt(ms = 10000): Promise<Allt | null> {
    return new Promise((skila) => {
      const fyrir = this.lesnar, ljuka = (a: Allt | null) => { clearTimeout(t); af(); skila(a); }, af = this.hlusta(() => { if (this.lesnar > fyrir) ljuka(this.stada.allt); }), t = setTimeout(() => ljuka(null), ms);
      // Lestur sem nýrri lestur eða vistun tók fram úr skilar sér í þeim næsta
      void this.saekja().then(() => { if (this.lesnar === fyrir && this.stada.sambandslaust) ljuka(null); });
    });
  }

  /** null = vistað, annars skýringin á því sem brást. */
  async breyta<T extends Tafla>(t: T, id: string, b: Breyting<T>): Promise<string | null> {
    const x: Bid = { t, id, b: b as Breyting }, k = `${t}:${id}`;
    this.bid.push(x);
    this.byrja();
    this.senda();
    const verk = (this.radir.get(k) ?? Promise.resolve()).then(() => this.adgangur.breyta(t, id, b));
    const bidrod = verk.catch(() => undefined);
    this.radir.set(k, bidrod);
    try {
      await verk;
      if (this.grunnur) this.grunnur = leggja(this.grunnur, x);
      return null;
    } catch (e) {
      this.aftur = true; // svarið gæti hafa týnst á leiðinni: lesið hvað stendur í raun
      return bodin(e);
    } finally {
      this.bid = this.bid.filter((y) => y !== x);
      if (this.radir.get(k) === bidrod) this.radir.delete(k);
      this.ljuka();
    }
  }

  async baeta<T extends Tafla>(t: T, rod: Partial<Toflur[T]>): Promise<{ rod: Toflur[T] | null; villa: string | null }> {
    this.byrja();
    this.senda();
    try {
      const r = await this.adgangur.baeta(t, rod);
      if (this.grunnur) this.grunnur = { ...this.grunnur, [t]: [...(this.grunnur[t] as { id: string }[]).filter((y) => y.id !== (r as { id: string }).id), r] } as Allt;
      return { rod: r, villa: null };
    } catch (e) {
      this.aftur = true;
      return { rod: null, villa: bodin(e) };
    } finally {
      this.ljuka();
    }
  }
}
