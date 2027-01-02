import assert from "node:assert/strict";
import { test } from "node:test";
import { afkoda, hreinSlod, lenSlodar, lesaKronur, lesaVorusidu, samaLen, verslunSlodar } from "./vorulestur";

// Tilbúnar síður, heiti og verð: afrit af raunverulegum vörusíðum eiga ekki heima í opinberu repói.
const SLOD = "https://www.prufubud.is/vorur/ljos/snjallpera-e27-10234";
const sida = (haus: string, bolur = "") => `<!doctype html><html><head><meta charset="utf-8">${haus}</head><body>${bolur}</body></html>`;
const ld = (x: unknown) => `<script type="application/ld+json">${typeof x === "string" ? x : JSON.stringify(x)}</script>`;
const VARA = { "@context": "https://schema.org", "@type": "Product", name: "Snjallpera E27", image: "https://myndir.prufubud.is/pera.jpg", offers: { "@type": "Offer", price: "1490", priceCurrency: "ISK" } };
const les = (haus: string, slod = SLOD) => lesaVorusidu(sida(haus), slod);

test("Product í JSON-LD: heiti, mynd, verð og verslun", () => {
  assert.deepEqual(les(ld(VARA)), { heiti: "Snjallpera E27", mynd: "https://myndir.prufubud.is/pera.jpg", verd: 1490, verslun: "Prufubud" });
});

test("Product finnst í @graph, í lista og í mainEntity, en ekki í lista yfir tengdar vörur", () => {
  for (const x of [{ "@graph": [{ "@type": "WebSite", name: "Búðin" }, VARA] }, [{ "@type": "BreadcrumbList" }, VARA], { "@type": "ItemPage", mainEntity: VARA }, { ...VARA, "@type": ["Thing", "Product"] }]) assert.equal(les(ld(x)).verd, 1490);
  assert.deepEqual(les(ld({ "@type": "ItemList", itemListElement: [{ "@type": "ListItem", item: VARA }] })), { heiti: null, mynd: null, verd: null, verslun: "Prufubud" });
});

test("myndin í öllum myndum: hlutur, listi, án https og stutt slóð", () => {
  const m = (image: unknown) => les(ld({ ...VARA, image })).mynd;
  assert.equal(m([{ "@type": "ImageObject", url: "/m/a b.jpg" }]), "https://www.prufubud.is/m/a%20b.jpg");
  assert.equal(m(["//cdn.prufubud.is/a.jpg", "https://x.is/b.jpg"]), "https://cdn.prufubud.is/a.jpg");
  assert.equal(m("http://cdn.prufubud.is/a.jpg"), "https://cdn.prufubud.is/a.jpg");
  assert.equal(m("data:image/png;base64,AAAA"), null);
  assert.equal(m("https://cdn.prufubud.is/placeholder.png"), null);
  assert.equal(m(`https://cdn.prufubud.is/${"a".repeat(1000)}.jpg`), null);
});

test("verð: priceSpecification, strikað listaverð, verð án VSK, annar gjaldmiðill og mörg verð", () => {
  const v = (offers: unknown) => les(ld({ ...VARA, offers })).verd;
  assert.equal(v([{ "@type": "Offer", priceSpecification: [{ price: "12990.00", priceCurrency: "ISK", valueAddedTaxIncluded: true }] }]), 12990);
  assert.equal(v({ priceSpecification: [{ price: 2000, priceType: "https://schema.org/ListPrice" }, { price: 1500 }] }), 1500);
  assert.equal(v({ priceSpecification: { price: 1000, valueAddedTaxIncluded: false } }), null);
  assert.equal(v({ price: 19.9, priceCurrency: "EUR" }), null);
  assert.equal(v([{ price: 500 }, { price: 500 }]), 500);
  assert.equal(v([{ price: 500 }, { price: 900 }]), null, "ekki vitað hvort á við");
  assert.equal(v({ "@type": "AggregateOffer", lowPrice: 500, highPrice: 900 }), null);
  assert.equal(v({ "@type": "AggregateOffer", lowPrice: 500, highPrice: 500 }), 500);
  assert.equal(v({ price: 0 }), null);
});

test("krónur: þrír stafir á eftir punkti eða kommu eru þúsund", () => {
  assert.deepEqual(["12.990", "12,990", "1.234.567", "12990.00", "12.990,00", "12,990.00", "1.290 kr.", 850, "", "abc", "-5", null].map(lesaKronur), [12990, 12990, 1234567, 12990, 12990, 12990, 1290, 850, null, null, null, null]);
});

test("og-merki þegar JSON-LD vantar eða er skemmt", () => {
  const og = `<meta property="og:title" content="Gifsplata 13 mm &#8211; hv&iacute;t | Prufubúð"><meta property='og:image' content='https://myndir.prufubud.is/gifs.jpg?a=1&amp;b=2'><meta content="2.390" property="product:price:amount"><meta property="og:site_name" content="Prufubúð">`;
  const rett = { heiti: "Gifsplata 13 mm – hvít", mynd: "https://myndir.prufubud.is/gifs.jpg?a=1&b=2", verd: 2390, verslun: "Prufubúð" };
  assert.deepEqual(les(og), rett);
  assert.deepEqual(les(ld("{ekki json") + og), rett);
  assert.equal(les(og + `<meta property="product:price:currency" content="EUR">`).verd, null);
});

test("almenn deilimynd verslunar kemur aldrei inn sem mynd af vörunni", () => {
  const m = (mynd: string, auka = "") => les(`<meta property="og:title" content="Snjallpera"><meta property="og:image" content="${mynd}">${auka}`).mynd;
  const verd = `<meta property="product:price:amount" content="500">`;
  for (const x of ["https://p.is/media/default-fbshare.png", "https://p.is/SocialShare/mynd.jpg", "https://p.is/img/logo.png", "https://p.is/og-image.jpg"]) { assert.equal(m(x), null, x); assert.equal(m(x, verd), null, x); }
  assert.equal(m("https://p.is/myndir/forsida.jpg"), null, "ekkert tengir myndina við vöruna");
  assert.equal(m("https://p.is/myndir/forsida.jpg", verd), "https://p.is/myndir/forsida.jpg");
  assert.equal(m("https://p.is/myndir/10234_1.jpg"), "https://p.is/myndir/10234_1.jpg", "vörunúmerið er í slóðinni");
});

test("heitið úr <title>: verslunin tekin aftan af, og forsíðuheiti er ekki vara", () => {
  const t = (x: string, slod?: string) => les(`<title>${x}</title>`, slod).heiti;
  assert.equal(t("Pera E27 - 9 W | ELKO", "https://elko.is/vorur/pera"), "Pera E27 - 9 W");
  assert.equal(t("Flísalím 25 kg - Múrbúðin", "https://murbudin.is/vara/lim"), "Flísalím 25 kg");
  assert.equal(t("Flísalím 25 kg – Múrbúðin ehf", "https://murbudin.is/vara/lim"), "Flísalím 25 kg");
  assert.equal(t("Plata | Plötur | Prufubud.is"), "Plata | Plötur");
  assert.equal(t("BYKO", "https://byko.is/vara/x"), null);
  assert.equal(t("IKEA hilla | IKEA", "https://www.ikea.is/vara"), "IKEA hilla", "verslunin má standa fremst í heiti vöru");
  assert.equal(t("  \n "), null);
  assert.equal(t("BYKO - Svampur undirlegg", "https://byko.is/vara/svampur-undirlegg-123"), "Svampur undirlegg");
  assert.equal(t("Álfaborg - allt í húsið", "https://www.alfaborg.is/vara/bloom-natural"), null, "slagorð verslunar er ekki heiti vöru");
  assert.equal(t("Pera", "https://prufubud.is/vara/%E0%A4%A"), "Pera", "skemmd slóð fellir ekki lesturinn");
});

test("eitt orð úr vörugögnunum er lengt úr titlinum standi meira þar um sömu vöru", () => {
  const h = (titill: string) => les(ld({ ...VARA, name: "HEKLA" }) + `<title>${titill}</title>`).heiti;
  assert.equal(h("HEKLA LED pera E27 | Prufubud"), "HEKLA LED pera E27");
  assert.equal(h("Ljósaperur | Prufubud"), "HEKLA");
});

test("HTML-tákn og stýristafir", () => {
  assert.equal(afkoda("Br&aelig;&eth;ur &amp; &THORN;&oacute;r &#39;a&#x27; &nbsp;&bogid; &#0;"), "Bræður & Þór 'a' \u00a0&bogid;  ");
});

test("slóðir: aðeins https, lén borin saman án www og undirléns", () => {
  assert.equal(hreinSlod("javascript:alert(1)"), null);
  assert.equal(hreinSlod("https://a:b@x.is/"), null);
  assert.equal(hreinSlod("prufubud.is/vara"), null);
  assert.equal(lenSlodar("https://www.prufubud.is/a?b"), "prufubud.is");
  assert.ok(samaLen("verslun.prufubud.is", "prufubud.is"));
  assert.ok(!samaLen("rufubud.is", "prufubud.is"));
  assert.ok(!samaLen(null, null));
  assert.equal(verslunSlodar("https://verslun.snjallingur.is/vara/x"), "Snjallingur");
  assert.equal(verslunSlodar("ekki slóð"), null);
});

test("stór síða er lesin á augabragði", () => {
  const t0 = Date.now(), n = 1_500_000, lag = (x: string) => x.repeat(Math.ceil(n / x.length));
  for (const x of [`${lag("<meta ")}>`, `${lag("<script type=application/ld+json>")}</script>`, `<script type="application/ld+json">{"@type":"Product","name":"Prufa${lag(" - prufubud")}"}</script>`]) lesaVorusidu(x, SLOD);
  assert.ok(Date.now() - t0 < 4000, `${Date.now() - t0} ms`);
});

test("skemmd síða sem lokar engum merkjum er afgreidd á augabragði", () => {
  const t0 = Date.now();
  for (const x of ["<script ", "<script type=application/ld+json>", "<meta ", "<title>", "<meta content=\"", " - ", "&#"]) lesaVorusidu(x.repeat(Math.ceil(1_500_000 / x.length)), SLOD);
  lesaVorusidu(`<title>${" - x".repeat(450)}</title>`, SLOD);
  assert.ok(Date.now() - t0 < 4000, `${Date.now() - t0} ms`);
});
