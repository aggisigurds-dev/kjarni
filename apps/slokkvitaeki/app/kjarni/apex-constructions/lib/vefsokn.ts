// Sækir eina vefsíðu sem notandinn límdi hlekk á. Keyrir aðeins á þjóninum.
//
// Hlekkurinn ræður hvert þjónninn hringir, svo allt sem gæti leitt inn á innra net er stöðvað: aðeins https á port 443,
// engin IP-tala í slóð, og nafninu er flett upp í sjálfri tengingunni svo svarið geti ekki breyst á milli athugunar og kalls.
// Framvísun er athuguð eins og fyrsti hlekkurinn.
import dns from "node:dns";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import type { Readable } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";

const MEST_BAETI = 3 * 1024 * 1024, MEST_SEK = 10, MEST_FRAMVISANIR = 3;
/** Segir hver er að lesa. Búð sem leyfir það ekki fær að hafna því. */
const HAUSAR = { "user-agent": "Mozilla/5.0 (compatible; VorulesariBot/1.0)", accept: "text/html,application/xhtml+xml", "accept-language": "is,en;q=0.7", "accept-encoding": "gzip, br, deflate" };

const innri4 = new BlockList(), ytri6 = new BlockList(), fratekin6 = new BlockList();
for (const [n, l] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) innri4.addSubnet(n, l, "ipv4");
// Í v6 er aðeins almenna netið 2000::/3 leyft. Þar með falla ::1, ::ffff:…, fc00::/7, fe80::/10 og 64:ff9b::/96 burt.
ytri6.addSubnet("2000::", 3, "ipv6");
for (const [n, l] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) fratekin6.addSubnet(n, l, "ipv6");

/** Er talan á opna netinu? Allt innra og frátekið er hafnað, og allt sem skilst ekki. */
export function leyfdIp(ip: string): boolean {
  try {
    if (isIP(ip) === 4) return !innri4.check(ip, "ipv4");
    return isIP(ip) === 6 && ytri6.check(ip, "ipv6") && !fratekin6.check(ip, "ipv6");
  } catch {
    return false;
  }
}
export function leyfdSlod(u: URL): boolean {
  const h = u.hostname.replace(/^\[|\]$/g, "");
  return u.protocol === "https:" && !u.port && !u.username && !u.password && u.href.length <= 2000 && h.includes(".") && !isIP(h);
}

type Fletta = (h: string, o: dns.LookupAllOptions, cb: (e: NodeJS.ErrnoException | null, l: dns.LookupAddress[]) => void) => void;
/** Nafnauppfletting fyrir tenginguna: sé ein einasta tala nafnsins innri er því hafnað. */
export const uppfletting = (fletta: Fletta = dns.lookup): LookupFunction => (h, o, cb) =>
  fletta(h, { ...o, all: true } as dns.LookupAllOptions, (e, l) => {
    if (e) return cb(e, "", 0);
    if (!l.length || !l.every((x) => leyfdIp(x.address))) return cb(Object.assign(new Error("Slóðin er ekki á opna netinu"), { code: "EACCES" }), "", 0);
    if (o.all) cb(null, l);
    else cb(null, l[0].address, l[0].family);
  });

export type Svar = Readable & { statusCode?: number; headers: Record<string, string | string[] | undefined> };
const hringja = (u: URL, signal: AbortSignal) => new Promise<Svar>((res, rej) => {
  https.get(u, { headers: HAUSAR, lookup: uppfletting(), signal, agent: false }, res).on("error", rej);
});

const haus = (s: Svar, k: string) => String(s.headers[k] ?? "").trim().toLowerCase();
async function lesaTexta(s: Svar): Promise<string> {
  const k = haus(s, "content-encoding"), bitar: Buffer[] = [];
  const afpakka = k === "gzip" || k === "x-gzip" ? createGunzip() : k === "br" ? createBrotliDecompress() : k === "deflate" ? createInflate() : null;
  if (!afpakka && k && k !== "identity") throw new Error("Óþekkt þjöppun");
  if (afpakka) s.on("error", (e) => afpakka.destroy(e));
  let n = 0;
  // Talið eftir afþjöppun: lítil skrá getur orðið að risastórri síðu. Það sem er komið nægir, vörugögnin eru framarlega.
  for await (const b of afpakka ? s.pipe(afpakka) : s) {
    bitar.push(b as Buffer);
    n += (b as Buffer).length;
    if (n >= MEST_BAETI) break;
  }
  const t = Buffer.concat(bitar).subarray(0, MEST_BAETI);
  try { return new TextDecoder(haus(s, "content-type").match(/charset=["']?([\w-]+)/)?.[1] ?? "utf-8").decode(t); } catch { return new TextDecoder().decode(t); }
}

/** HTML síðunnar og slóðin sem hún stóð á í raun. Kastar sé ekki hægt að lesa hana. `kalla` er aðeins skipt út í prófum. */
export async function saekjaSidu(slod: string, kalla: typeof hringja = hringja): Promise<{ html: string; slod: string }> {
  const frestur = AbortSignal.timeout(MEST_SEK * 1000); // einn frestur á allt, líka framvísanirnar
  let u = new URL(slod);
  for (let i = 0; i <= MEST_FRAMVISANIR; i++) {
    if (!leyfdSlod(u)) throw new Error("Slóðin er ekki leyfð");
    const s = await kalla(u, frestur);
    try {
      const stada = s.statusCode ?? 0, til = s.headers.location;
      if ([301, 302, 303, 307, 308].includes(stada) && typeof til === "string") { u = new URL(til, u); continue; }
      if (stada !== 200) throw new Error(`Síðan svaraði ${stada}`);
      if (!/^(text\/html|application\/xhtml\+xml)\b/.test(haus(s, "content-type"))) throw new Error("Þetta er ekki vefsíða");
      return { html: await lesaTexta(s), slod: u.href };
    } finally {
      s.on("error", () => undefined);
      s.destroy();
    }
  }
  throw new Error("Of margar framvísanir");
}
