// Philips Hue beint á heimanetinu (Hue Bridge, API v1). Enginn skýjaaðgangur og enginn reikningur.
import { createSocket } from "node:dgram";
import { hexToHs, hsToHex, hvitLitur, innanTima, WHITE_K } from "./sameiginlegt.mjs";

const saekja = async (ip, slod, init) => {
  const r = await fetch(`http://${ip}${slod}`, { ...init, signal: AbortSignal.timeout(6000) });
  return r.json();
};

// SSDP: brúin svarar sjálf og segir til sín með hue-bridgeid.
export function finnaHue(ms = 4000) {
  return new Promise((ok, nei) => {
    const s = createSocket({ type: "udp4", reuseAddr: true });
    const t = setTimeout(() => { s.close(); nei(new Error("Hue-brúin fannst ekki")); }, ms);
    s.on("error", (e) => { clearTimeout(t); s.close(); nei(e); });
    s.on("message", (b, r) => {
      const id = /hue-bridgeid:\s*([0-9a-f]+)/i.exec(b.toString())?.[1];
      if (id) { clearTimeout(t); s.close(); ok({ ip: r.address, id: id.toUpperCase() }); }
    });
    s.bind(0, () => {
      const q = Buffer.from('M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ssdp:all\r\n\r\n');
      s.send(q, 1900, "239.255.255.250");
      setTimeout(() => { try { s.send(q, 1900, "239.255.255.250"); } catch {} }, 1000);
    });
  });
}

export function hueKerfi(still, finna = finnaHue) {
  let ip = null, leit = null, herbergi = { t: 0, v: {} };
  const tengjast = () => (ip ? Promise.resolve(ip) : (leit ??= leita().finally(() => { leit = null; })));
  const leita = async () => {
    // Lykillinn er aðeins sendur brúnni sem gaf hann út.
    const sama = async (x) => String((await saekja(x, "/api/config")).bridgeid ?? "").toUpperCase() === still.lesa("HUE_ID");
    const gamla = still.lesa("HUE_IP");
    try { if (gamla && (await sama(gamla))) return (ip = gamla); } catch {}
    const f = await finna();
    if (!(await sama(f.ip))) throw new Error("Önnur Hue-brú en sú sem var tengd");
    still.vista("HUE_IP", f.ip);
    return (ip = f.ip);
  };
  const kall = async (slod, init) => {
    const a = await tengjast();
    let j;
    try { j = await saekja(a, `/api/${still.lesa("HUE_LYKILL")}${slod}`, init); } catch (e) { ip = null; throw e; }
    const villa = Array.isArray(j) && j.find((x) => x.error);
    if (villa) throw new Error(`Hue: ${villa.error.description}`);
    return j;
  };
  return {
    heiti: "Hue",
    forskeyti: "h:",
    tengt: () => Boolean(still.lesa("HUE_LYKILL")),
    async listi() {
      if (Date.now() - herbergi.t > 60_000) {
        const g = await kall("/groups"), v = {};
        for (const x of Object.values(g)) if (x.type === "Room") for (const l of x.lights) v[l] = x.name;
        herbergi = { t: Date.now(), v };
      }
      return Object.entries(await kall("/lights")).map(([id, l]) => ({
        id,
        name: l.name,
        room: herbergi.v[id] ?? null,
        on: Boolean(l.state.on),
        bri: Math.min(100, Math.max(1, Math.round(((l.state.bri ?? 254) / 254) * 100))),
        reachable: Boolean(l.state.reachable),
        color: l.state.colormode === "ct" && l.state.ct ? hvitLitur(1e6 / l.state.ct)
          : typeof l.state.hue === "number" ? hsToHex((l.state.hue / 65535) * 360, (l.state.sat ?? 254) / 254) : "#FFD9A0",
        canColor: typeof l.state.hue === "number",
        canWhite: typeof l.state.ct === "number",
      }));
    },
    // Rofar, hreyfiskynjarar og brúin sjálf. Sýndarskynjarar sem Hue býr til eru ekki tæki og sleppa.
    async taeki() {
      const TEGUND = { ZLLSwitch: "fjarstyring", ZGPSwitch: "fjarstyring", ZLLPresence: "skynjari" };
      const s = await kall("/sensors"), c = await kall("/config");
      return [
        { id: "bru", nafn: c.name || "Hue Bridge", tegund: "stod", gerd: "Hue Bridge", naest: true },
        ...Object.entries(s).filter(([, x]) => Object.hasOwn(TEGUND, x.type)).map(([id, x]) => ({
          id: `s${id}`,
          nafn: x.name || x.productname || "Nafnlaust",
          tegund: TEGUND[x.type],
          gerd: x.productname ?? x.modelid,
          rafhlada: typeof x.config?.battery === "number" ? x.config.battery : undefined,
          naest: typeof x.config?.reachable === "boolean" ? x.config.reachable : undefined,
        })),
      ];
    },
    async stilla(id, { on, bri, color, white }) {
      const s = {};
      if (typeof on === "boolean") s.on = on;
      if (typeof bri === "number") s.bri = Math.min(254, Math.max(1, Math.round((bri / 100) * 254)));
      if (typeof white === "string" && Object.hasOwn(WHITE_K, white)) s.ct = Math.round(1e6 / WHITE_K[white]);
      else if (typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color)) {
        const c = hexToHs(color);
        s.hue = Math.round((c.colorHue / 360) * 65535);
        s.sat = Math.round(c.colorSaturation * 254);
      }
      await kall(`/lights/${encodeURIComponent(id)}/state`, { method: "PUT", body: JSON.stringify(s) });
    },
    // Bíður eftir að ýtt sé á stóra takkann ofan á Hue-brúnni.
    async para(ms = 90_000) {
      const f = await finna();
      for (const lok = Date.now() + ms; Date.now() < lok; await new Promise((r) => setTimeout(r, 1500))) {
        const [r] = await innanTima(saekja(f.ip, "/api", { method: "POST", body: JSON.stringify({ devicetype: "ljos_heimabru#heimatolva" }) }), 7000);
        if (r?.success?.username) {
          still.vista("HUE_ID", f.id);
          still.vista("HUE_IP", f.ip);
          still.vista("HUE_LYKILL", r.success.username);
          ip = null;
          herbergi = { t: 0, v: {} };
          return true;
        }
        if (r?.error && r.error.type !== 101) throw new Error(`Hue: ${r.error.description}`);
      }
      return false;
    },
  };
}
