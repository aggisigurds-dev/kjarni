// IKEA Dirigera: ljósalisti og stillingar. Notað af heimabru.mjs og bridge.mjs.
import { createDirigeraClient } from "dirigera";
import { discoverGatewayIP } from "./node_modules/dirigera/dist/mdnsDiscovery.js";
import { hexToHs, hsToHex, hvitLitur, innanTima, WHITE_K } from "./sameiginlegt.mjs";

const bida = (ms) => new Promise((r) => setTimeout(r, ms));

function litur(a) {
  if (a.colorMode === "color" && typeof a.colorHue === "number") return hsToHex(a.colorHue, a.colorSaturation ?? 1);
  return typeof a.colorTemperature === "number" ? hvitLitur(a.colorTemperature) : "#FFD9A0";
}

export async function ljosalisti(client, list) {
  return (list ?? (await client.lights.list()))
    .filter((l) => l.type === "light" && !l.isHidden)
    .map((l) => ({
      id: l.id,
      name: l.attributes.customName || l.id,
      room: l.room?.name ?? null,
      on: Boolean(l.attributes.isOn),
      bri: Math.min(100, Math.max(1, Math.round(l.attributes.lightLevel ?? 100))),
      reachable: Boolean(l.isReachable),
      color: litur(l.attributes),
      canColor: (l.capabilities?.canReceive ?? []).includes("colorHue"),
      canWhite: (l.capabilities?.canReceive ?? []).includes("colorTemperature"),
    }));
}

// Birtan fer síðust: tónn sem kemur á eftir henni stöðvar dimminguna þar sem hún er stödd (50 til 63% í stað 1%), og birta
// sem kemur strax á eftir tóninum týnist hjá sumum perum. Með þessu bili tóku allar tólf við (mælt 02.01.2027).
const TONBIL = 300;
export async function stilla(client, id, { on, bri, color, white }) {
  if (typeof on === "boolean") await client.lights.setIsOn({ id, isOn: on });
  if (typeof white === "string" && Object.hasOwn(WHITE_K, white)) {
    // Perurnar hafa hvert sitt bil (Dirigera skilar min/max stundum öfugt) — klemma innan þess.
    const a = (await client.lights.get({ id })).attributes;
    const bounds = [a.colorTemperatureMin, a.colorTemperatureMax].filter((x) => typeof x === "number");
    let k = WHITE_K[white];
    if (bounds.length === 2) k = Math.min(Math.max(...bounds), Math.max(Math.min(...bounds), k));
    await client.lights.setLightTemperature({ id, colorTemperature: k });
  }
  if (typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color)) {
    await client.lights.setLightColor({ id, ...hexToHs(color) });
  }
  if (typeof bri === "number") {
    if (white || color) await bida(TONBIL);
    await client.lights.setLightLevel({ id, lightLevel: Math.min(100, Math.max(1, Math.round(bri))) });
  }
}

// Fái öll ljós í herbergi sömu skipun dugar stöðinni ein á herbergið: 40 ms í stað 1,5 sek. á 21 ljós (mælt 02.01.2027).
// Kveikja, hvítur tónn eða litur, og birta fara hvert í sínu skeyti, í þeirri röð (sjá TONBIL): stöðin svarar „í lagi“ en hunsar birtu sem kemur
// með kveikju (mælt), og ekki hafa allar perur tón. Ljós sem ekki næst í telja ekki með.
export function hopaskipanir(list, par) {
  const naest = list.filter((x) => x.type === "light" && !x.isHidden && x.isReachable), herbergi = new Map(naest.map((x) => [x.id, x.room?.id])), ut = [];
  const fjoldi = (r) => list.filter((x) => x.type === "light" && x.isReachable && x.room?.id === r).length; // falin ljós líka, þau breyttust með
  for (const k of ["on", "white", "color", "bri"]) {
    const hluti = par.filter(([, b]) => b[k] !== undefined).map(([id, b]) => [id, { [k]: b[k] }]);
    const hopar = new Map();
    for (const [id, b] of hluti) { const r = herbergi.get(id) ?? `ljos:${id}`; hopar.set(r, [...(hopar.get(r) ?? []), [id, b]]); }
    for (const [r, h] of hopar) {
      if (k !== "color" && h.length === fjoldi(r) && h.every(([, b]) => JSON.stringify(b) === JSON.stringify(h[0][1]))) ut.push(["room", r, h[0][1]]);
      else for (const [id, b] of h) ut.push(["ljos", id, b]);
    }
  }
  return ut;
}

/** `haett` stöðvar það sem eftir er, þegar önnur ýting er tekin við. Pera sem hangir er ekki reynd aftur í næsta þrepi. */
export async function sendaSkipanir(c, allar, haett = () => false, frestur = 7000) {
  const heiti = { on: (x) => ({ isOn: x }), bri: (x) => ({ lightLevel: x }), white: (x) => ({ colorTemperature: WHITE_K[x] }) }, villur = [], fallin = new Set();
  let tokst = 0;
  for (const k of ["on", "white", "color", "bri"]) {
    if (k === "bri" && allar.some(([, , b]) => b.bri !== undefined) && allar.some(([, , b]) => b.white || b.color)) await bida(TONBIL);
    if (haett()) break;
    await Promise.all(allar.filter(([, id, b]) => b[k] !== undefined && !fallin.has(id)).map(async ([hvar, id, b]) => {
      const t0 = performance.now();
      try { await innanTima(hvar === "ljos" ? stilla(c, id, b) : c.rooms.setAttributes({ id, deviceType: "light", attributes: heiti[k](b[k]) }), frestur); tokst++; } catch (e) { if (performance.now() - t0 >= frestur - 5) fallin.add(id); villur.push(e?.message ?? e); }
    }));
  }
  if (villur.length) throw Object.assign(new Error(`${villur.length} af ${villur.length + tokst} skipunum mistókust: ${villur[0]}`), { hluti: tokst > 0 });
}

const TEGUND = { controller: "fjarstyring", outlet: "innstunga", sensor: "skynjari", gateway: "stod" };
const GERDIR = [
  [/^Remote Control N2/i, "STYRBAR", "2 × AAA"],
  [/^RODRET/i, "RODRET", "1 × AAA"],
  [/^SOMRIG/i, "SOMRIG", "1 × AAA"],
  [/^TRADFRI on\/off switch/i, "TRÅDFRI-rofi", "1 × CR2032"],
  [/^TRADFRI remote control/i, "TRÅDFRI, hringlaga", "1 × CR2032"],
  [/^TRADFRI control outlet/i, "TRÅDFRI-innstunga"],
  [/^DIRIGERA/i, "DIRIGERA"],
];

// Allt á stöðinni nema ljósin. Tengingin er skráð á tækið sem er stýrt (remoteLinks) og er því snúið við hér.
// Hnappar á sömu fjarstýringu koma sem tvö tæki með sama relationId og eru sameinaðir. lastSeen er ekki að marka.
const MYNSTUR = { singlePress: "smellur", doublePress: "tvísmellur", longPress: "haldið inni" };
const senuheiti = (s) => ({ id: s.id, nafn: s.info?.name?.trim() || "Nafnlaus sena" });
const kveikja = (g, takki, mynstur) => g.type === "controller" && g.trigger?.deviceId === takki && g.trigger?.clickPattern === mynstur;
export function taekiUrStod(list, senur = []) {
  const nafn = (x) => (x.attributes?.customName ?? "").trim();
  const hopar = new Map();
  for (const x of list) {
    if (x.type === "light" || x.isHidden) continue;
    const k = x.relationId ?? x.id;
    hopar.set(k, [...(hopar.get(k) ?? []), x]);
  }
  return [...hopar.values()].map((h) => {
    h.sort((a, b) => (a.id < b.id ? -1 : 1));
    const model = h[0].attributes?.model ?? "", [, gerd = model, rafhlodugerd] = GERDIR.find(([re]) => re.test(model)) ?? [];
    const stjornar = list.filter((x) => h.some((y) => x.remoteLinks?.includes(y.id))).map((x) => nafn(x) || "Nafnlaust").slice(0, 60);
    // Flýtitakkar ræsa senur sem eru stilltar í IKEA-appinu: takki 1, 2 … í þeirri röð sem stöðin gefur.
    const raesir = senur.flatMap((s) => (s.triggers ?? []).filter((g) => g.type === "controller" && !g.disabled).map((g) => ({ n: h.findIndex((y) => y.id === g.trigger?.deviceId), m: g.trigger?.clickPattern, nafn: s.info?.name?.trim() || "Nafnlaus sena" })))
      .filter((g) => g.n >= 0).sort((a, b) => a.n - b.n || (a.m < b.m ? 1 : -1)).map((g) => `${h.length > 1 ? `Takki ${g.n + 1}, ` : ""}${MYNSTUR[g.m] ?? g.m}: ${g.nafn}`);
    return {
      id: h[0].id,
      nafn: h.map(nafn).find(Boolean) ?? (gerd || "Nafnlaust"),
      tegund: TEGUND[h[0].type] ?? "annad",
      gerd,
      herbergi: h.map((x) => x.room?.name).find(Boolean),
      rafhlada: h.map((x) => x.attributes?.batteryPercentage).find((x) => typeof x === "number"),
      rafhlodugerd,
      naest: h.some((x) => x.isReachable),
      ...(h[0].type === "controller" ? { stjornar, ...(raesir.length ? { senur: raesir } : {}) } : {}),
      // Aðeins flýtitakkar geta ræst senur á stöðinni sjálfri. Hver hnappur þekkir þrenns konar ýtingu.
      ...(h[0].deviceType === "shortcutController" ? {
        takkar: h.flatMap((y, n) => Object.keys(MYNSTUR).map((mynstur) => ({ takki: y.id, n: n + 1, mynstur, senur: senur.filter((s) => s.triggers?.some((g) => !g.disabled && kveikja(g, y.id, mynstur))).map(senuheiti) }))),
      } : {}),
    };
  });
}

// Hvort straumur er á hverri innstungu. Kemur með sama lestri og ljósin.
export const innstungustada = (list) => new Map(list.filter((x) => x.type === "outlet" && !x.isHidden).map((x) => [x.id, Boolean(x.attributes?.isOn)]));

// Velur hvaða senu flýtitakki ræsir. Stillingin er vistuð á stöðinni, svo takkinn virkar þó slökkt sé á tölvunni og
// breytingin sést líka í IKEA-appinu. Aðeins kveikjum senanna er breytt, ekki því hvað þær gera. Stöðin tekur aðeins við
// senu í heilu lagi, svo hún er lesin rétt á undan hverju skrifi. `haett` stöðvar næsta skrif ef síminn er hættur að bíða.
export async function veljaTakka(client, { takki, mynstur, sena }, haett = () => false) {
  if (!Object.hasOwn(MYNSTUR, mynstur)) throw new Error("Óþekkt ýting");
  if (!(await client.devices.list()).some((x) => x.id === takki && x.deviceType === "shortcutController")) throw new Error("Takkinn fannst ekki á stöðinni");
  const virk = (g) => !g.disabled && kveikja(g, takki, mynstur);
  const senur = await client.scenes.list(), a = senur.find((s) => s.id === sena);
  if (sena && !a) throw new Error("Senan fannst ekki á stöðinni");
  const fyrri = senur.filter((s) => s.id !== sena && s.triggers?.some(virk));
  for (const s of [a, ...fyrri]) if (s && (s.type !== "userScene" || s.commands?.length)) throw new Error(`Senunni „${senuheiti(s).nafn}“ er aðeins hægt að breyta í IKEA-appinu`);
  const skrifa = async (id, breyta) => {
    const s = await client.scenes.get({ id }), triggers = breyta(s.triggers ?? []);
    if (haett()) throw new Error("Stöðin svaraði of seint");
    if (triggers) await client.scenes.update({ id, info: s.info, type: s.type, actions: s.actions, triggers });
  };
  // Nýja senan fyrst: bregðist seinna skrefið gerir takkinn of mikið en ekki ekkert, og annað val lagar það.
  if (a) await skrifa(a.id, (l) => {
    if (l.some(virk)) return null;
    if (l.some((g) => kveikja(g, takki, mynstur))) return l.map((g) => (kveikja(g, takki, mynstur) ? { ...g, disabled: false } : g));
    return [...l, { type: "controller", disabled: false, trigger: { days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], controllerType: "shortcutController", clickPattern: mynstur, buttonIndex: 0, deviceId: takki } }];
  });
  for (const s of fyrri) await skrifa(s.id, (l) => (l.some(virk) ? l.filter((g) => !virk(g)) : null));
  // Stöðin er augnablik að taka við breytingunni.
  for (let i = 0; i < 12; i++) {
    if ((await client.scenes.list()).filter((s) => s.triggers?.some(virk)).map((s) => s.id).join() === (sena || "")) return;
    await bida(250);
  }
  throw new Error("Stöðin tók ekki við breytingunni. Reyndu aftur.");
}

// Eitt val í einu. Það næsta byrjar ekki fyrr en skrifum þess fyrra er lokið, líka þó síminn sé hættur að bíða.
export function bidrod(framkvaema, ms = 9000, mest = 30_000) {
  let rod = Promise.resolve();
  return (v) => {
    let haett = false;
    const p = rod.then(() => { if (haett) throw new Error("Stöðin svaraði of seint"); return framkvaema(v, () => haett); });
    rod = innanTima(p, mest).catch(() => {});
    return innanTima(p, ms).catch((e) => { haett = true; throw e; });
  };
}

// Finnur stöðina aftur sjálft ef hún fær nýja IP-tölu eða dettur út.
export function ikeaKerfi(still) {
  let client = null, leit = null, senur = [], innstungur = new Map(), sidast = [];
  // Ein leit í einu, þó margir símar spyrji á meðan stöðin svarar ekki.
  const tengjast = () => (client ? Promise.resolve(client) : (leit ??= leita().finally(() => { leit = null; })));
  const leita = async () => {
    const reyna = async (ip) => {
      const c = await createDirigeraClient({ gatewayIP: ip, accessToken: still.lesa("DIRIGERA_TOKEN") });
      await innanTima(c.lights.list(), 6000);
      if (ip !== still.lesa("DIRIGERA_IP")) still.vista("DIRIGERA_IP", ip);
      return (client = c);
    };
    const gamla = still.lesa("DIRIGERA_IP");
    try {
      if (gamla) return await reyna(gamla);
    } catch {}
    return reyna(await discoverGatewayIP(8000));
  };
  const med = async (f) => {
    try {
      return await innanTima(f(await tengjast()), 7000);
    } catch (e) {
      client = null;
      throw e;
    }
  };
  return {
    heiti: "IKEA",
    forskeyti: "i:",
    tengt: () => Boolean(still.lesa("DIRIGERA_TOKEN")),
    listi: () => med(async (c) => {
      const d = await c.devices.list();
      innstungur = innstungustada(d);
      sidast = d;
      return ljosalisti(c, d);
    }).catch((e) => { innstungur = new Map(); throw e; }), // náist stöðin ekki er staða innstungnanna óþekkt
    innstungur: () => innstungur,
    innstunga: async (id, on) => {
      if (!innstungur.has(id)) throw new Error("Innstungan fannst ekki á stöðinni");
      // Saman styttra en síminn bíður, svo innstungan skipti ekki um stöðu eftir að síðan segir „svarar ekki“.
      const c = await innanTima(tengjast(), 4000);
      await innanTima(c.outlets.setIsOn({ id, isOn: on }), 7000);
    },
    senur: () => senur,
    veljaTakka: bidrod(async (v, haett) => veljaTakka(await tengjast(), v, haett)),
    raesaSenu: async (id) => innanTima((await tengjast()).scenes.trigger({ id }), 7000),
    // Bilun hér slítur ekki sambandinu sem ljósin nota.
    taeki: async () => {
      const c = await tengjast();
      const [d, s] = await innanTima(Promise.all([c.devices.list(), c.scenes.list()]), 7000); // bregðist annað heldur brúin síðasta lista
      senur = s.filter((x) => x.type === "userScene").map(senuheiti);
      return taekiUrStod(d, s);
    },
    // Villa í einni peru (t.d. án litar) slítur ekki sambandinu við stöðina.
    stilla: async (id, b) => innanTima(stilla(await tengjast(), id, b), 12000),
    // Mörg ljós í einu, hvert með sína breytingu.
    async stillaMorg(par, haett) {
      const c = await tengjast();
      await sendaSkipanir(c, hopaskipanir(sidast, par), haett);
    },
  };
}
