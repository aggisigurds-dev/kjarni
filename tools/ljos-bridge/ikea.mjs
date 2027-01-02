// IKEA Dirigera: ljósalisti og stillingar. Notað af heimabru.mjs og bridge.mjs.
import { createDirigeraClient } from "dirigera";
import { discoverGatewayIP } from "./node_modules/dirigera/dist/mdnsDiscovery.js";
import { hexToHs, hsToHex, hvitLitur, innanTima, WHITE_K } from "./sameiginlegt.mjs";

function litur(a) {
  if (a.colorMode === "color" && typeof a.colorHue === "number") return hsToHex(a.colorHue, a.colorSaturation ?? 1);
  return typeof a.colorTemperature === "number" ? hvitLitur(a.colorTemperature) : "#FFD9A0";
}

export async function ljosalisti(client) {
  const list = await client.lights.list();
  return list
    .filter((l) => !l.isHidden)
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

export async function stilla(client, id, { on, bri, color, white }) {
  if (typeof on === "boolean") await client.lights.setIsOn({ id, isOn: on });
  if (typeof bri === "number") {
    await client.lights.setLightLevel({ id, lightLevel: Math.min(100, Math.max(1, Math.round(bri))) });
  }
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
        takkar: h.flatMap((y, n) => Object.keys(MYNSTUR).map((mynstur) => ({ takki: y.id, n: n + 1, mynstur, sena: senur.find((s) => s.triggers?.some((g) => !g.disabled && kveikja(g, y.id, mynstur)))?.id ?? "" }))),
      } : {}),
    };
  });
}

const bida = (ms) => new Promise((r) => setTimeout(r, ms));

// Velur hvaða senu flýtitakki ræsir. Stillingin er vistuð á stöðinni, svo takkinn virkar þó slökkt sé á tölvunni og
// breytingin sést líka í IKEA-appinu. Aðeins kveikjum senanna er breytt, ekki því hvað þær gera.
export async function veljaTakka(client, { takki, mynstur, sena }) {
  if (!Object.hasOwn(MYNSTUR, mynstur)) throw new Error("Óþekkt ýting");
  if (!(await client.devices.list()).some((x) => x.id === takki && x.deviceType === "shortcutController")) throw new Error("Takkinn fannst ekki á stöðinni");
  const senur = await client.scenes.list(), a = senur.find((s) => s.id === sena);
  if (sena && a?.type !== "userScene") throw new Error("Senan fannst ekki á stöðinni");
  const fyrri = senur.filter((s) => s.id !== sena && s.triggers?.some((g) => kveikja(g, takki, mynstur)));
  for (const s of [a, ...fyrri]) if (s?.commands?.length) throw new Error(`Senunni ${s.info.name} er aðeins hægt að breyta í IKEA-appinu`);
  const vista = (s, triggers) => client.scenes.update({ id: s.id, info: s.info, type: s.type, actions: s.actions, triggers });
  const an = (s) => (s.triggers ?? []).filter((g) => !kveikja(g, takki, mynstur));
  // Nýja senan fyrst: bregðist seinna skrefið gerir takkinn of mikið en ekki ekkert, og annað val lagar það.
  if (a && !a.triggers?.some((g) => !g.disabled && kveikja(g, takki, mynstur))) {
    await vista(a, [...an(a), { type: "controller", disabled: false, trigger: { days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], controllerType: "shortcutController", clickPattern: mynstur, buttonIndex: 0, deviceId: takki } }]);
  }
  for (const s of fyrri) await vista(s, an(s));
  // Stöðin er augnablik að taka við breytingunni.
  for (let i = 0; i < 12; i++) {
    const nu = (await client.scenes.list()).filter((s) => s.triggers?.some((g) => !g.disabled && kveikja(g, takki, mynstur))).map((s) => s.id);
    if (nu.join() === (sena || "")) return;
    await bida(250);
  }
  throw new Error("Stöðin tók ekki við breytingunni. Reyndu aftur.");
}

// Finnur stöðina aftur sjálft ef hún fær nýja IP-tölu eða dettur út.
export function ikeaKerfi(still) {
  let client = null, leit = null, senur = [];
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
    listi: () => med(ljosalisti),
    senur: () => senur,
    veljaTakka: async (v) => innanTima(veljaTakka(await tengjast(), v), 9000),
    raesaSenu: async (id) => innanTima((await tengjast()).scenes.trigger({ id }), 7000),
    // Bilun hér slítur ekki sambandinu sem ljósin nota.
    taeki: async () => {
      const c = await tengjast();
      const [d, s] = await innanTima(Promise.all([c.devices.list(), c.scenes.list().catch(() => [])]), 7000);
      senur = s.filter((x) => x.type === "userScene").map((x) => ({ id: x.id, nafn: x.info?.name?.trim() || "Nafnlaus sena" }));
      return taekiUrStod(d, s);
    },
    // Villa í einni peru (t.d. án litar) slítur ekki sambandinu við stöðina.
    stilla: async (id, b) => innanTima(stilla(await tengjast(), id, b), 12000),
  };
}
