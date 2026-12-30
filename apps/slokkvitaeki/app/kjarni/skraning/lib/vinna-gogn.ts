/* Sameiginleg gögn og vistun Skráningar fyrir síma (Vinna og Starfsmannahamur): tegundir, starfsmaður, nýr punktur,
 * myndir og biðröð án nets. Flutt óbreytt úr vinna/VinnaClient.tsx 26.11.2026 svo báðir skjáirnir vistuðu eins. */

import { sb, minnkaMynd, hladaUpp } from "./sb";
import { bidrod, erNetvilla } from "./bidrod";

export type Verk = { id: number; heiti: string; heimilisfang: string | null; virkt: boolean };
export type Teikning = { id: number; verk_id: number; heiti: string; haed: string | null; mynd_path: string | null; breidd_px: number | null; haed_px: number | null; rod: number; skurdur: unknown };
export type Flokkur = { id: number; verk_id: number | null; heiti: string; tegund: string; rod: number };
export type Atridi = { id: number; verk_id: number | null; atridi: string; hopur: string | null; rod: number };
export type Skraning = { id: number; verk_id: number; radnr: number; teikning_id: number | null; x_px: number | null; y_px: number | null; flokkur_id: number | null; starfsmadur_id: number | null; stofnad_af: number | null; stada: string; lysing: string | null; framkvaemt_fra: string | null; lokid_at: string | null; created_at: string; eytt: boolean };
export type Mynd = { id: number; skraning_id: number; path: string; stig: string; rod: number; created_at: string };
export type Svar = { skraning_id: number; atridi_id: number; hakad: boolean };
export type Starfsm = { id: number; numer: number | null; nafn: string | null; virkur: boolean };
export type Atburdur = { id: number; hvad: string; gogn: Record<string, unknown> | null; hver: number | null; hvenaer: string };

/** Númer starfsmanns sem síminn man („hver er við vélina“). */
export const LS_STARFSM = "skr_starfsmadur";
export const isoDay = () => new Date().toISOString().slice(0, 10);

export async function starfsmId(numer: string): Promise<number | null> {
  const n = Number(numer); if (!n) return null;
  const s = sb();
  const r = await s.from("skr_starfsmenn").select("id").eq("numer", n).maybeSingle();
  if (r.error) throw new Error(r.error.message);   // „náðist ekki" er ekki „enginn starfsmaður"
  if (r.data) return r.data.id as number;
  const ins = await s.from("skr_starfsmenn").insert({ numer: n, nafn: `Starfsmaður ${n}` }).select("id").single();
  if (ins.error) throw new Error(ins.error.message);
  return ins.data.id as number;
}

/** Hversu langt vistun nýs punkts er komin. Vistunin er mörg köll (punktur, gátlisti, myndir, atburður) og getur brugðist
 * í miðju; með þessu heldur næsta tilraun áfram með SAMA punkt í stað þess að stofna annan. Fylgir biðröðinni í símanum
 * og opna forminu á skjánum. */
export type Framvinda = {
  /** Raðnúmerið sem síðast var reynt. (verk, raðnúmer) er einkvæmt, svo punkturinn finnst á því ef innsetningin tókst en svarið glataðist. */
  radnr?: number;
  skraning_id?: number;
  /** Gildin sem fóru inn með punktinum — breytist formið milli tilrauna er punkturinn uppfærður. */
  flokkur_id?: number;
  lysing?: string | null;
  efni?: number[];
  /** Fast auðkenni myndanna, svo sama mynd fái sama nafn í öllum tilraunum. */
  stimpill?: string;
};
export type NyrPunkturGogn = { verk_id: number; teikning_id: number; x_px: number; y_px: number; flokkur_id: number; efni: number[]; lysing: string | null; starfsm: string; myndir: File[] };

/** Vistar nýjan punkt (skráning + gátlisti + myndir + logg). Kastar við villu — kallandi ákveður hvort hann fer í biðröð og
 * réttir sömu `framvinda` aftur þegar reynt er næst. `geyma` er kallað í hvert sinn sem hún breytist (biðröðin skrifar hana). */
export async function vistaNyjanPunkt(p: NyrPunkturGogn, framvinda: Framvinda, geyma: () => Promise<void> = async () => {}) {
  const s = sb();
  const af = await starfsmId(p.starfsm);
  const aframhald = framvinda.radnr !== undefined;

  if (!framvinda.skraning_id && framvinda.radnr !== undefined) {
    const r = await s.from("skr_skraningar").select("id,teikning_id,x_px,y_px,stofnad_af").eq("verk_id", p.verk_id).eq("radnr", framvinda.radnr).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    const x = r.data;
    if (x && x.teikning_id === p.teikning_id && Number(x.x_px) === p.x_px && Number(x.y_px) === p.y_px && x.stofnad_af === af) { framvinda.skraning_id = x.id as number; await geyma(); }
  }
  for (let reynt = 0; !framvinda.skraning_id; reynt++) {
    framvinda.radnr = await naestaRadnrUrGrunni(p.verk_id);
    framvinda.flokkur_id = p.flokkur_id; framvinda.lysing = p.lysing;
    await geyma();
    const ins = await s.from("skr_skraningar").insert({
      verk_id: p.verk_id, radnr: framvinda.radnr, teikning_id: p.teikning_id, x_px: p.x_px, y_px: p.y_px, flokkur_id: p.flokkur_id, starfsmadur_id: af, stofnad_af: af,
      stada: "created", lysing: p.lysing, framkvaemt_fra: isoDay(), abyrgd_id: 1,
    }).select("id").single();
    if (!ins.error) { framvinda.skraning_id = ins.data.id as number; await geyma(); break; }
    // annar starfsmaður tók númerið á sömu stundu — næsta laust úr grunni
    if (!/duplicate|23505|unique/i.test(ins.error.message) || reynt >= 3) throw new Error(ins.error.message);
  }
  const id = framvinda.skraning_id!;

  if (framvinda.flokkur_id !== p.flokkur_id || framvinda.lysing !== p.lysing) {
    const r = await s.from("skr_skraningar").update({ flokkur_id: p.flokkur_id, lysing: p.lysing }).eq("id", id);
    if (r.error) throw new Error(r.error.message);
    framvinda.flokkur_id = p.flokkur_id; framvinda.lysing = p.lysing;
  }
  const efni = new Set([...p.efni, ...(framvinda.efni || [])]);
  if (efni.size) {
    framvinda.efni = [...efni];
    const r = await s.from("skr_gatlisti_svor").upsert([...efni].map((atridi_id) => ({ skraning_id: id, atridi_id, hakad: p.efni.includes(atridi_id), hakad_af: af, hakad_at: new Date().toISOString() })), { onConflict: "skraning_id,atridi_id" });
    if (r.error) throw new Error(r.error.message);
  }
  if (p.myndir.length) {
    if (!framvinda.stimpill) { framvinda.stimpill = String(Date.now()); await geyma(); }
    const komnar = new Set<string>();
    if (aframhald) {
      const r = await s.from("skr_myndir").select("path").eq("skraning_id", id);
      if (r.error) throw new Error(r.error.message);
      for (const m of r.data) komnar.add(m.path as string);
    }
    await vistaMyndir(p.verk_id, id, p.myndir, "fyrir", af, { stimpill: framvinda.stimpill, komnar });
  }
  if (aframhald) {
    const r = await s.from("skr_atburdir").select("id").eq("skraning_id", id).eq("hvad", "stofnad").limit(1);
    if (r.error) throw new Error(r.error.message);
    if (r.data.length) return id;
  }
  await s.from("skr_atburdir").insert({ skraning_id: id, hvad: "stofnad", hver: af, gogn: { flokkur: p.flokkur_id, efni: p.efni, myndir: p.myndir.length } });
  return id;
}

/** Villutexti á skjáinn: sé punkturinn þegar kominn inn þarf notandinn að vita það (og að óhætt sé að reyna aftur). */
export function vistunarvilla(e: unknown, framvinda: Framvinda): string {
  const m = String((e as Error)?.message || e);
  return framvinda.skraning_id ? `Punktur #${framvinda.radnr} er vistaður en ekki allt sem fylgir honum: ${m}. Ýttu aftur á vista til að klára hann.` : m;
}

type Sending = { sent: number; eftir: number; villa?: string };
let iGangi: Promise<Sending> | null = null;
/** Sendir biðröðina (punkta sem urðu til án nets). Raðnúmer er úthlutað við sendingu. Skilar fjölda sem tókst.
 * Aðeins ein sending í einu, líka milli flipa: online-atburðurinn, síðuopnun og „Senda núna" geta farið af stað saman. */
export function sendaBidrod(): Promise<Sending> {
  if (iGangi) return iGangi;
  const p = (async (): Promise<Sending> => {
    const lasar = typeof navigator !== "undefined" ? navigator.locks : undefined;
    if (!lasar) return sendaAlla();
    return lasar.request("skr-bidrod", { ifAvailable: true }, async (las) => (las ? sendaAlla() : { sent: 0, eftir: await bidrod.fjoldi() }));
  })();
  iGangi = p;
  const buid = () => { iGangi = null; };
  p.then(buid, buid);
  return p;
}

async function sendaAlla(): Promise<Sending> {
  let sent = 0, villa: string | undefined;
  for (const b of await bidrod.oll()) {
    const framvinda: Framvinda = { ...b.framvinda };
    try {
      await vistaNyjanPunkt({ verk_id: b.verk_id, teikning_id: b.teikning_id, x_px: b.x_px, y_px: b.y_px, flokkur_id: b.flokkur_id, efni: b.efni, lysing: b.lysing, starfsm: b.starfsm,
        myndir: b.myndir.map((m) => new File([m.blob], m.name, { type: m.blob.type || "image/jpeg", lastModified: m.lastModified })) },
        framvinda, () => bidrod.setja({ ...b, framvinda }));
      await bidrod.eyda(b.id); sent++;
    } catch (e) {
      if (erNetvilla(e)) break; // enn sambandslaust — reyna seinna
      villa = vistunarvilla(e, framvinda);
      await bidrod.setja({ ...b, framvinda, villa });
    }
  }
  return { sent, eftir: await bidrod.fjoldi(), villa };
}

export async function naestaRadnrUrGrunni(verkId: number): Promise<number> {
  const r = await sb().from("skr_skraningar").select("radnr").eq("verk_id", verkId).order("radnr", { ascending: false }).limit(1);
  if (r.error) throw new Error(r.error.message);
  return ((r.data?.[0]?.radnr as number) || 0) + 1;
}

/** `fast`: endurtekin tilraun við sömu myndir — fast nafn á hverja og þeim sleppt sem eru komnar. */
export async function vistaMyndir(verkId: number, skraningId: number, files: File[], stig: "fyrir" | "eftir", af: number | null, fast?: { stimpill: string; komnar: Set<string> }) {
  const s = sb();
  const stimpill = fast?.stimpill ?? String(Date.now());
  for (const [rod, f] of files.entries()) {
    // Stærðin er með í nafninu: velji notandinn aðra mynd milli tilrauna er hún ekki sú sem þegar er komin
    const path = `verk/${verkId}/skr/${skraningId}/${stig}-${stimpill}-${rod}${fast ? `-${f.size}` : ""}.jpg`;
    if (fast?.komnar.has(path)) continue;
    const { blob, w, h } = await minnkaMynd(f);
    await hladaUpp(path, blob, "image/jpeg");
    const r = await s.from("skr_myndir").insert({ skraning_id: skraningId, path, stig, breidd: w, haed: h, af, rod, tekin_at: new Date(f.lastModified || Date.now()).toISOString() });
    if (r.error) throw new Error(r.error.message);
  }
}
