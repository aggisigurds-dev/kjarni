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
    };
  });
}

// Finnur stöðina aftur sjálft ef hún fær nýja IP-tölu eða dettur út.
export function ikeaKerfi(still) {
  let client = null, leit = null;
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
    // Bilun hér slítur ekki sambandinu sem ljósin nota.
    taeki: async () => {
      const c = await tengjast();
      const [d, s] = await innanTima(Promise.all([c.devices.list(), c.scenes.list().catch(() => [])]), 7000);
      return taekiUrStod(d, s);
    },
    // Villa í einni peru (t.d. án litar) slítur ekki sambandinu við stöðina.
    stilla: async (id, b) => innanTima(stilla(await tengjast(), id, b), 12000),
  };
}
