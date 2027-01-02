// Les heiti, mynd og verð úr HTML vörusíðu. Hreint fall: sækir ekkert og skilar aldrei innihaldi síðunnar.
//
// Heimildir í röð: Product í JSON-LD, þá og-merki og product:price:amount, síðast <title>. Ekkert er giskað: almenn
// deilimynd verslunar er ekki mynd af vörunni, og verð í öðrum gjaldmiðli eða án VSK er ekki verðið.

export interface Vorulestur {
  heiti: string | null;
  mynd: string | null;
  /** Krónur með VSK. */
  verd: number | null;
  verslun: string | null;
}

/* ── Slóðir ────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** Slóð sem má geyma: https, mest 1000 stafir. `grunnur` er síðan sem hún stóð á. null = ekki nothæf. */
export function hreinSlod(s: unknown, grunnur?: string): string | null {
  if (typeof s !== "string" || !s.trim()) return null;
  try {
    const u = new URL(s.trim(), grunnur);
    if (u.protocol === "http:" && !u.port) u.protocol = "https:";
    return u.protocol === "https:" && !u.username && !u.password && u.href.length <= 1000 && !/[\s"<>]/.test(u.href) ? u.href : null;
  } catch {
    return null;
  }
}
/** Lén hlekks án www: „https://www.daemi.is/vara" → „daemi.is". */
export function lenSlodar(s: string | null | undefined): string | null {
  const u = hreinSlod(s);
  return u ? new URL(u).hostname.replace(/^www\./, "") : null;
}
/** Sama verslun þótt undirlénið sé annað: verslun.daemi.is og daemi.is. */
export const samaLen = (a: string | null, b: string | null): boolean => !!a && !!b && (a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`));

const VERSLANIR: Record<string, string> = {
  "byko.is": "BYKO", "husa.is": "Húsasmiðjan", "bauhaus.is": "Bauhaus", "murbudin.is": "Múrbúðin", "ikea.is": "IKEA", "elko.is": "ELKO", "jysk.is": "JYSK",
  "snjallt.is": "Snjallt", "snjallingur.is": "Snjallingur", "parki.is": "Parki", "alfaborg.is": "Álfaborg",
};
/** Heiti verslunar út frá hlekknum einum: þekkt heiti, annars lénið sjálft með stórum staf. */
export function verslunSlodar(s: string): string | null {
  const len = lenSlodar(s);
  if (!len) return null;
  const thekkt = Object.keys(VERSLANIR).find((k) => samaLen(len, k));
  if (thekkt) return VERSLANIR[thekkt];
  const nafn = len.split(".").slice(-2)[0];
  return nafn.charAt(0).toUpperCase() + nafn.slice(1);
}

/* ── Texti ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const LATIN1 = "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml".split(" ");
const TAKN: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", sbquo: "‚", ldquo: "“", rdquo: "”", bdquo: "„", bull: "•", trade: "™", euro: "€" };
LATIN1.forEach((n, i) => { TAKN[n] = String.fromCharCode(160 + i); });
/** HTML-tákn í texta: &amp; &#8211; &#x2013; &aacute; */
export function afkoda(s: string): string {
  return s.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z][A-Za-z0-9]{1,8}));/g, (allt, d?: string, h?: string, n?: string) => {
    if (n) return TAKN[n] ?? allt;
    const k = d ? parseInt(d, 10) : parseInt(h!, 16);
    return k > 31 && k <= 0x10ffff && !(k >= 0xd800 && k <= 0xdfff) ? String.fromCodePoint(k) : " ";
  });
}
const hreinn = (s: unknown): string | null => (typeof s === "string" && afkoda(s.slice(0, 2000)).replace(/<[^<>]{0,200}>/g, " ").replace(/\s+/g, " ").trim()) || null;
const fletja = (s: string) => s.toLowerCase().replace(/ð/g, "d").replace(/þ/g, "th").replace(/æ/g, "ae").normalize("NFD").replace(/[^a-z0-9]/g, "");

const ord = (x: string) => x.toLowerCase().split(/[^a-z0-9áéíóúýþæöð]+/).map(fletja).filter((y) => y.length > 3);
const afkodaSlod = (x: string) => { try { return decodeURIComponent(x); } catch { return x; } };
/** Orðin í síðasta hluta slóðarinnar, þar sem heiti eða númer vörunnar stendur. */
const ordSlodar = (slod: string) => new Set(ord(afkodaSlod(new URL(slod).pathname.split("/").filter(Boolean).pop() ?? "")));

/** Heitið án verslunarinnar aftan við: „Pera | ELKO" → „Pera". Sé heitið aðeins verslunin sjálf er það ekki vara. */
function heitiVoru(s: string | null, slod: string, sida: string | null): string | null {
  if (!s) return null;
  const len = lenSlodar(slod), merki = [verslunSlodar(slod), sida, len, len?.split(".").slice(-2)[0]].filter((x): x is string => !!x).map(fletja).filter((x) => x.length > 2);
  const erVerslun = (x: string) => { const f = fletja(x); return !f || merki.some((m) => ["", "is", "ehf", "hf"].some((e) => f === m + e)); };
  let t = s;
  // Síðasta skilið ræður: „A - B | Búðin" er „A - B"
  for (;;) {
    const i = Math.max(...[" | ", " - ", " – ", " — "].map((x) => t.lastIndexOf(x)));
    if (i <= 0 || !erVerslun(t.slice(i + 3))) break;
    t = t.slice(0, i);
  }
  // „BYKO - Svampur": verslunin fremst. Sé afgangurinn ekki í slóðinni er þetta slagorð síðunnar, ekki vara
  const f = t.match(/^([^|–—-]{2,30}) [|–—-] (.+)$/);
  if (f && erVerslun(f[1])) t = ord(f[2]).some((x) => ordSlodar(slod).has(x)) ? f[2] : "";
  t = t.trim();
  return t && !erVerslun(t) ? t.slice(0, 200).trim() : null;
}

/** Verð í krónum. Króna á enga aura, svo þrír stafir á eftir punkti eða kommu eru alltaf þúsund. */
export function lesaKronur(v: unknown): number | null {
  const t = typeof v === "number" ? String(v) : typeof v === "string" ? v.replace(/\s|&nbsp;|ISK|kr\.?/gi, "") : "";
  const n = /^\d{1,3}([.,]\d{3})+$/.test(t) ? Number(t.replace(/[.,]/g, "")) : /^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t) ? Number(t.replace(/\./g, "").replace(",", ".")) : /^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(t) ? Number(t.replace(/,/g, "")) : /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(",", ".")) : NaN;
  return n > 0 && n < 1e9 ? Math.round(n) || null : null;
}

/* ── JSON-LD ───────────────────────────────────────────────────────────────────────────────────────────────────────── */

type Hlutur = Record<string, unknown>;
const erHlutur = (x: unknown): x is Hlutur => !!x && typeof x === "object" && !Array.isArray(x);
const listi = (x: unknown): unknown[] => (Array.isArray(x) ? x : x == null ? [] : [x]);
const erGerd = (x: Hlutur, g: RegExp) => listi(x["@type"]).some((t) => typeof t === "string" && g.test(t));

/** Varan sem síðan er um. Listar yfir tengdar vörur (ItemList) eru ekki skoðaðir. */
function finnaVoru(x: unknown, dypt = 0): Hlutur | null {
  if (dypt > 4) return null;
  if (Array.isArray(x)) {
    for (const y of x.slice(0, 200)) { const v = finnaVoru(y, dypt + 1); if (v) return v; }
    return null;
  }
  if (!erHlutur(x)) return null;
  if (erGerd(x, /(^|[/:])Product(Group)?$/)) return x;
  for (const k of ["@graph", "mainEntity", "mainEntityOfPage"]) if (x[k] && typeof x[k] === "object") { const v = finnaVoru(x[k], dypt + 1); if (v) return v; }
  return null;
}
const kronur = (o: Hlutur) => o.priceCurrency == null || o.priceCurrency === "ISK";
/** Öll gild verð í tilboðunum. Listaverð sem er strikað yfir og verð án VSK teljast ekki með. */
function verdTilboda(x: unknown, dypt = 0): number[] {
  if (dypt > 3) return [];
  return listi(x).slice(0, 200).flatMap((o) => {
    if (!erHlutur(o) || !kronur(o)) return [];
    const med = o.valueAddedTaxIncluded !== false && !/ListPrice|Strikethrough|RegularPrice|MSRP|SRP/i.test(String(o.priceType ?? ""));
    const beint = med ? lesaKronur(o.price) : null;
    if (beint) return [beint];
    const sundur = verdTilboda(o.priceSpecification, dypt + 1);
    if (sundur.length) return [sundur[0]];
    if (o.offers) return verdTilboda(o.offers, dypt + 1);
    const l = lesaKronur(o.lowPrice);
    return l && (o.highPrice == null || lesaKronur(o.highPrice) === l) ? [l] : [];
  });
}
function mynd(x: unknown): unknown {
  const m = listi(x)[0];
  return erHlutur(m) ? m.url ?? m.contentUrl ?? m["@id"] : m;
}

/* ── Merkin í síðunni. Leitað með indexOf svo skemmd síða geti ekki látið leitina taka óendanlegan tíma. ──────────────── */

function* tog(html: string, lag: string, heiti: string): Generator<{ haus: string; eftir: number }> {
  for (let i = lag.indexOf(`<${heiti}`); i >= 0; i = lag.indexOf(`<${heiti}`, i + 1)) {
    const d = lag.slice(i, i + 5000).indexOf(">"), e = i + d;
    if (d < 0) continue;
    if (/[\s>/]/.test(lag[i + heiti.length + 1])) yield { haus: html.slice(i, e + 1), eftir: e + 1 };
  }
}
function eigind(haus: string, nafn: string): string | null {
  const m = haus.match(new RegExp(`\\s${nafn}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i"));
  return m ? m[1] ?? m[2] ?? m[3] ?? "" : null;
}

const ALMENN = /default[-_]?(fb|og|share|social|image)|(fb|og|social|facebook)[-_]?(share|image|default)|share[-_]?image|no[-_]?image|placeholder|fallback/i;
/** Er og:image mynd af vörunni sjálfri? Án vörugagna þarf skráarheitið að eiga orð eða númer sameiginlegt með slóð síðunnar. */
function erMyndVoru(m: string, slod: string, vorusida: boolean): boolean {
  const u = new URL(m), skra = afkodaSlod(u.pathname.split("/").pop() ?? "").toLowerCase();
  if (ALMENN.test(u.pathname) || /(^|[-_.])(logo|default|share|banner|favicon|merki)([-_.]|$)/.test(skra)) return false;
  if (vorusida) return true;
  const sidunnar = ordSlodar(slod);
  return ord(skra.replace(/\.[a-z0-9]+$/, "")).some((x) => sidunnar.has(x));
}

export function lesaVorusidu(html: string, slod: string): Vorulestur {
  const lag = html.toLowerCase(), og = new Map<string, string>();
  for (const { haus } of tog(html, lag, "meta")) {
    const k = (eigind(haus, "property") ?? eigind(haus, "name") ?? eigind(haus, "itemprop"))?.toLowerCase(), v = eigind(haus, "content");
    if (k && v && !og.has(k)) og.set(k, v);
  }
  let vara: Hlutur | null = null, blokkir = 0;
  for (const { haus, eftir } of tog(html, lag, "script")) {
    if (!/ld\+json/i.test(haus)) continue;
    if (++blokkir > 30) break;
    const e = lag.indexOf("</script", eftir);
    if (e < 0) break;
    try { vara = finnaVoru(JSON.parse(html.slice(eftir, e).replace(/^\s*(<!--|\/\/\s*<!\[CDATA\[)|(-->|\/\/\s*\]\]>)\s*$/g, "").replace(/[\u0000-\u001f]+/g, " "))); } catch { /* skemmt JSON */ }
    if (vara) break;
  }
  let titill: string | null = null;
  for (const { eftir } of tog(html, lag, "title")) { const e = lag.indexOf("</title", eftir); if (e >= 0 && e - eftir < 2000) titill = hreinn(html.slice(eftir, e)); break; }

  const sida = hreinn(og.get("og:site_name")), ogGjald = (og.get("product:price:currency") ?? og.get("og:price:currency") ?? "ISK").toUpperCase();
  const ogVerd = ogGjald === "ISK" ? lesaKronur(afkoda(og.get("product:price:amount") ?? og.get("og:price:amount") ?? "")) : null;
  const verdin = [...new Set(vara ? verdTilboda(vara.offers) : [])];
  const vorusida = !!vara || og.has("product:price:amount") || /product/i.test(og.get("og:type") ?? "");
  const ld = hreinSlod(mynd(vara?.image), slod), ogMynd = hreinSlod(afkoda(og.get("og:image") ?? og.get("og:image:secure_url") ?? og.get("og:image:url") ?? ""), slod);
  const thekkt = verslunSlodar(slod), ohaed = Object.values(VERSLANIR).includes(thekkt ?? "");
  const heitin = [hreinn(vara?.name), hreinn(og.get("og:title")), titill].map((x) => heitiVoru(x, slod, sida)).filter((x): x is string => !!x);
  return {
    // Eitt orð segir ekki hvað varan er („KAJPLATS"). Standi meira um sömu vöru í titlinum er það notað
    heiti: (heitin[0] && !/\s/.test(heitin[0]) && heitin.find((x) => x.length <= 120 && x.toLowerCase().startsWith(`${heitin[0].toLowerCase()} `))) || (heitin[0] ?? null),
    mynd: ld && !/no[-_]?image|placeholder/i.test(ld) ? ld : ogMynd && erMyndVoru(ogMynd, slod, vorusida) ? ogMynd : null,
    // Mörg ólík verð á síðunni (stærðir, litir): þá er ekki vitað hvert þeirra á við
    verd: verdin.length === 1 ? verdin[0] : verdin.length ? null : ogVerd,
    verslun: ohaed || !sida || sida.length > 40 ? thekkt : sida,
  };
}
