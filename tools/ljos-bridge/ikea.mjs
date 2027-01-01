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
    // Villa í einni peru (t.d. án litar) slítur ekki sambandinu við stöðina.
    stilla: async (id, b) => innanTima(stilla(await tengjast(), id, b), 12000),
  };
}
