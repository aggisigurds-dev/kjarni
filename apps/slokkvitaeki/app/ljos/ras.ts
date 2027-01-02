// Dulkóðuð skeyti milli síma og heimatölvu. Supabase Realtime ber þau á milli en getur hvorki lesið þau né falsað:
// rásarheitið og dulkóðunarlykillinn eru bæði leidd af einum 256 bita heimilislykli sem er aðeins í heimatölvunni
// og í tækjunum sem hafa verið tengd. Sama skrá er notuð í vafranum og í tools/ljos-bridge (Node les .ts beint).

export type Lokad = { iv: string; d: string };
export type Lyklar = { ras: string; aes: CryptoKey };
export type HeimaLjos = { id: string; name: string; on: boolean; bri: number; reachable: boolean; color: string; canColor: boolean; canWhite: boolean; room?: string };
export type Kerfi = { heiti: "IKEA" | "Hue" | "Luminus"; stada: "tengt" | "otengt" | "naest-ekki"; fjoldi: number };
export type Breyting = { on?: boolean; bri?: number; color?: string; white?: "candle" | "warm" | "neutral" | "cool" };
type Att = "simi" | "heima";

type Baeti = Uint8Array<ArrayBuffer>;
const enc = (t: string): Baeti => new Uint8Array(new TextEncoder().encode(t));
const ALMENNT = { name: "ECDH", namedCurve: "P-256" } as const;

export function iTexta(b: Uint8Array): string {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function urTexta(t: string): Baeti {
  const s = atob(t.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
export const erLykill = (t: unknown): t is string => typeof t === "string" && /^[\w-]{43}$/.test(t);

async function leida(leynt: Baeti, hlutverk: string, bitar: number): Promise<Baeti> {
  const k = await crypto.subtle.importKey("raw", leynt, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: enc("kjarni-ljos"), info: enc(hlutverk) }, k, bitar));
}
const aesLykill = (b: Baeti) => crypto.subtle.importKey("raw", b, "AES-GCM", false, ["encrypt", "decrypt"]);

export async function lyklarUr(heimilislykill: string): Promise<Lyklar> {
  if (!erLykill(heimilislykill)) throw new Error("Ógildur lykill");
  const b = urTexta(heimilislykill);
  const ras = [...(await leida(b, "ras", 128))].map((x) => x.toString(16).padStart(2, "0")).join("");
  return { ras: `ljos-${ras}`, aes: await aesLykill(await leida(b, "skeyti", 256)) };
}

// Sendandinn er bundinn við skeytið, svo skeyti heimatölvunnar verður aldrei endursent henni sem skipun.
export async function loka(aes: CryptoKey, fra: Att, efni: unknown): Promise<Lokad> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const d = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc(fra) }, aes, enc(JSON.stringify(efni)));
  return { iv: iTexta(iv), d: iTexta(new Uint8Array(d)) };
}
export async function opna<T>(aes: CryptoKey, fra: Att, s: Lokad): Promise<T | null> {
  try {
    const d = await crypto.subtle.decrypt({ name: "AES-GCM", iv: urTexta(s.iv), additionalData: enc(fra) }, aes, urTexta(s.d));
    return JSON.parse(new TextDecoder().decode(d)) as T;
  } catch {
    return null;
  }
}

// ── Nýtt tæki tengt án þess að heimilislykillinn fari í spjall, póst, slóð eða vafrasögu ──
// Nýja tækið er með einnota kóða (80 bitar) sem fer aldrei á rásina. Það sannar að það þekki kóðann, og svarið er læst
// með dreifilyklum beggja OG kóðanum: ókunnugur getur hvorki fengið lykilinn né þóst vera heimatölvan.
export const PORUN_RAS = "ljos-porun-v2";
const STAFIR = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export type Porun = { kodi: string; opinber: string; einka: JsonWebKey };
export type PorunarSvar = Lokad & { til: string; opinber: string };

export function nyrKodi(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((x) => STAFIR[x % 32]).join("").replace(/(.{4})(?=.)/g, "$1-");
}
export function hreinnKodi(t: string): string {
  const k = t.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "");
  return /^[0-9A-HJKMNP-TV-Z]{16}$/.test(k) ? k.replace(/(.{4})(?=.)/g, "$1-") : "";
}
export async function nyPorun(kodi = nyrKodi()): Promise<Porun> {
  const p = await crypto.subtle.generateKey(ALMENNT, true, ["deriveBits"]);
  return {
    kodi,
    opinber: iTexta(new Uint8Array(await crypto.subtle.exportKey("raw", p.publicKey))),
    einka: await crypto.subtle.exportKey("jwk", p.privateKey),
  };
}
/** Sönnun um að sendandinn þekki kóðann, bundin við dreifilykilinn hans. */
export const sonnun = async (kodi: string, opinber: string) => iTexta(await leida(enc(`${kodi}|${opinber}`), "beidni", 256));

async function sameiginlegur(einka: CryptoKey, opinber: string, kodi: string): Promise<CryptoKey> {
  const o = await crypto.subtle.importKey("raw", urTexta(opinber), ALMENNT, false, []);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: o }, einka, 256));
  return aesLykill(await leida(new Uint8Array([...b, ...enc(kodi)]), "porun", 256));
}
/** Svarið til tækis sem sannar að það þekki kóðann. null ef beiðnin er ekki frá því. */
export async function svarVidBeidni(heimilislykill: string, kodi: string, beidni: { opinber?: unknown; sonnun?: unknown } | null | undefined): Promise<PorunarSvar | null> {
  const o = beidni?.opinber;
  if (typeof o !== "string" || o.length > 120 || beidni?.sonnun !== (await sonnun(kodi, o))) return null;
  const e = await crypto.subtle.generateKey(ALMENNT, true, ["deriveBits"]);
  const s = await loka(await sameiginlegur(e.privateKey, o, kodi), "heima", { lykill: heimilislykill });
  return { ...s, til: o, opinber: iTexta(new Uint8Array(await crypto.subtle.exportKey("raw", e.publicKey))) };
}
export async function opnaPorun(p: Porun, s: PorunarSvar): Promise<string | null> {
  if (s?.til !== p.opinber) return null;
  try {
    const einka = await crypto.subtle.importKey("jwk", p.einka, ALMENNT, false, ["deriveBits"]);
    const r = await opna<{ lykill: string }>(await sameiginlegur(einka, s.opinber, p.kodi), "heima", s);
    return r && erLykill(r.lykill) ? r.lykill : null;
  } catch {
    return null;
  }
}
