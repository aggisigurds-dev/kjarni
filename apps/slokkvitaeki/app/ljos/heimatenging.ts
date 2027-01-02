// Síminn ↔ heimatölvan. Sjá ras.ts um dulkóðunina og tools/ljos-bridge/heimabru.mjs um hinn endann.
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "../lib/supabase";
import type { Sena, Skrad, Stadir, Stadur, Taeki, Takkaval } from "./bunadur";
import type { Teikning } from "./herbergi";
import type { Rofaval, Stemningarspjald } from "./stemning";
import { loka, lyklarUr, nyPorun, opna, opnaPorun, PORUN_RAS, sonnun, svarVidBeidni, type Breyting, type HeimaLjos, type Kerfi, type Lokad, type Lyklar, type Porun, type PorunarSvar } from "./ras";

export type Svar = { teg: "svar"; id: string; nu: number; ok: boolean; villa?: string; mistokst?: string[]; ljos?: HeimaLjos[]; kerfi?: Kerfi[]; taeki?: Taeki[]; olesid?: string[]; senur?: Sena[]; skrad?: Skrad[] | null; stadir?: Stadir; stemningar?: Stemningarspjald[] | null; rofi?: Rofaval; hreyfing?: string | null; teikning?: string; hluti?: string; hlutar?: number };
const nyr = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: "ljos-ras" } });

export class Heimatenging {
  private c: SupabaseClient = nyr();
  private ch: RealtimeChannel | null = null;
  private bidur = new Map<string, (s: Svar) => void>();
  private skekkja = 0; // munur á klukku símans og heimatölvunnar
  private lokad = false;
  private tilbuin: Promise<Lyklar>;

  constructor(heimilislykill: string) {
    this.tilbuin = lyklarUr(heimilislykill).then((l) => {
      if (this.lokad) return new Promise<Lyklar>(() => {});
      this.ch = this.c.channel(l.ras, { config: { broadcast: { self: false } } });
      this.ch.on("broadcast", { event: "heima" }, async ({ payload }) => {
        const s = await opna<Svar>(l.aes, "heima", payload as Lokad);
        if (!s) return;
        this.skekkja = s.nu - Date.now();
        this.bidur.get(s.id)?.(s);
      });
      return new Promise<Lyklar>((ok) => this.ch!.subscribe((st) => { if (st === "SUBSCRIBED") ok(l); }));
    });
  }

  private async spyrja(m: { teg: string } & Record<string, unknown>, ms: number): Promise<Svar> {
    const id = crypto.randomUUID();
    let t: ReturnType<typeof setTimeout> | undefined;
    const svar = new Promise<Svar>((ok, nei) => {
      this.bidur.set(id, ok);
      t = setTimeout(() => nei(new Error("Heimatölvan svarar ekki. Er kveikt á henni?")), ms);
    });
    svar.catch(() => {});
    try {
      await Promise.race([
        this.tilbuin.then(async (l) => this.ch!.send({ type: "broadcast", event: "simi", payload: await loka(l.aes, "simi", { ...m, id, nu: Date.now() + this.skekkja }) })),
        svar,
      ]);
      const s = await svar;
      if (!s.ok) throw new Error(s.villa ?? "Ljósin svara ekki");
      return s;
    } finally {
      clearTimeout(t);
      this.bidur.delete(id);
    }
  }
  lesa = () => this.spyrja({ teg: "lesa" }, 12_000);
  breyta = (ids: string[], breyting: Breyting) => this.spyrja({ teg: "breyta", ids, breyting }, 20_000);
  skraTaeki = (taeki: Skrad & { nytt?: boolean }) => this.spyrja({ teg: "skra-taeki", taeki }, 12_000);
  eydaTaeki = (taeki: string) => this.spyrja({ teg: "eyda-taeki", taeki }, 12_000);
  // Brúin notar forskeytið i: á öll auðkenni stöðvarinnar.
  veljaTakka = (t: Takkaval, sena: string) => this.spyrja({ teg: "velja-takka", takki: `i:${t.takki}`, mynstur: t.mynstur, sena }, 14_000);
  raesaSenu = (sena: string) => this.spyrja({ teg: "sena", sena }, 12_000);
  innstunga = (taeki: string, on: boolean) => this.spyrja({ teg: "innstunga", taeki, on }, 12_000);
  setjaStadi = (stadir: Record<string, Stadur | null>) => this.spyrja({ teg: "stadir", stadir }, 12_000);
  stemning = (id: string) => this.spyrja({ teg: "stemning", stemning: id }, 20_000);
  stoppa = () => this.spyrja({ teg: "stoppa" }, 20_000);
  /** nuna: ljósin vistast eins og þau eru. Annars breytist aðeins nafnið. */
  vistaStemningu = (stemning: { id: string; nafn: string; ny?: boolean }, nuna: boolean) => this.spyrja({ teg: "vista-stemningu", stemning, nuna }, 14_000);
  eydaStemningu = (id: string) => this.spyrja({ teg: "eyda-stemningu", stemning: id }, 12_000);
  stillaRofa = (rofi: Rofaval) => this.spyrja({ teg: "stilla-rofa", rofi }, 12_000);
  nefna = (taeki: string, nafn: string) => this.spyrja({ teg: "nefna", taeki, nafn }, 12_000);
  /** Teikningin af húsinu kemur dulkóðuð í nokkrum hlutum. Hún er hvergi á vefnum. */
  saekjaTeikningu = async (utgafa: string): Promise<Teikning> => {
    const hluti = async (n: number) => {
      const s = await this.spyrja({ teg: "teikning", utgafa, hluti: n }, 20_000);
      return { texti: s.hluti ?? "", hlutar: s.hlutar ?? 1 };
    };
    const fyrsti = await hluti(0), hinir = await Promise.all(Array.from({ length: fyrsti.hlutar - 1 }, (_, i) => hluti(i + 1)));
    return JSON.parse([fyrsti, ...hinir].map((h) => h.texti).join("")) as Teikning;
  };
  paraHue = () => this.spyrja({ teg: "para-hue" }, 105_000);
  loka() { this.lokad = true; void this.c.removeAllChannels(); this.c.realtime.disconnect(); }
}

// Nýtt tæki: sendir beiðni á þriggja sekúndna fresti þar til kóðinn er samþykktur.
// Parið er geymt í hálftíma svo kóðinn breytist ekki þó skipt sé um app á meðan.
const PORUN_LS = "ljos-porun";
export function bidjaUmTengingu(aKoda: (kodi: string) => void, aLykil: (lykill: string) => void, einnotaKodi?: string): () => void {
  const c = nyr();
  let lifandi = true, t: ReturnType<typeof setInterval> | undefined;
  (async () => {
    let p: (Porun & { t: number }) | null = null;
    if (!einnotaKodi) try { p = JSON.parse(localStorage.getItem(PORUN_LS) ?? "null"); } catch {}
    if (!p?.opinber || !p.einka || !p.kodi || Date.now() - p.t > 30 * 60_000) p = { ...(await nyPorun(einnotaKodi)), t: Date.now() };
    if (!einnotaKodi) try { localStorage.setItem(PORUN_LS, JSON.stringify(p)); } catch {}
    const par = p, beidni = { opinber: par.opinber, sonnun: await sonnun(par.kodi, par.opinber) };
    if (!lifandi) return;
    aKoda(par.kodi);
    const ch = c.channel(PORUN_RAS);
    ch.on("broadcast", { event: "lykill" }, async ({ payload }) => {
      const l = await opnaPorun(par, payload as PorunarSvar);
      if (!l || !lifandi) return;
      try { localStorage.removeItem(PORUN_LS); } catch {}
      aLykil(l);
    });
    const senda = () => void ch.send({ type: "broadcast", event: "beidni", payload: beidni });
    ch.subscribe((s) => { if (s === "SUBSCRIBED" && lifandi) { senda(); clearInterval(t); t = setInterval(senda, 3000); } });
  })().catch(() => {});
  return () => { lifandi = false; clearInterval(t); void c.removeAllChannels(); c.realtime.disconnect(); };
}

// Tengt tæki hleypir öðru inn: bíður eftir því sem skannaði kóðann og sendir því lykilinn læstan, einu sinni.
export function hleypaInn(lykill: string, kodi: string, aBuid: () => void): () => void {
  const c = nyr(), ch = c.channel(PORUN_RAS, { config: { broadcast: { ack: true } } });
  let buid = false;
  ch.on("broadcast", { event: "beidni" }, async ({ payload }) => {
    if (buid) return;
    const s = await svarVidBeidni(lykill, kodi, payload);
    if (!s || buid) return;
    if ((await ch.send({ type: "broadcast", event: "lykill", payload: s })) === "ok") { buid = true; aBuid(); }
  });
  ch.subscribe();
  return () => { buid = true; void c.removeAllChannels(); c.realtime.disconnect(); };
}
