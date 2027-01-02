// Philips Hue beint á heimanetinu (Hue Bridge, API v1). Enginn skýjaaðgangur og enginn reikningur.
import { createSocket } from "node:dgram";
import { request } from "node:http";
import { connect } from "node:tls";
import { LYSING } from "./rofi.mjs";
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

// Dulkóðað samband við brúna. Vottorðið ber númer hennar, svo lykillinn fer ekki óvart á annað tæki.
const tengjaBru = (ip, id) => new Promise((ok, nei) => {
  const s = connect({ host: ip, port: 443, rejectUnauthorized: false, timeout: 6000 }, () => {
    if (String(s.getPeerCertificate()?.subject?.CN).toUpperCase() !== id) return s.destroy(new Error("Önnur Hue-brú en sú sem var tengd"));
    s.setTimeout(0);
    ok(s);
  });
  s.on("error", nei).on("timeout", () => s.destroy(new Error("Hue svarar ekki")));
});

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
          ...(x.productname === "Hue tap dial switch" ? LYSING : {}), // brúin okkar stýrir honum, ekki Hue
        })),
      ];
    },
    // Segir frá takka (1 til 4) og snúningi á hringrofanum um leið og það gerist. Opinn straumur frá brúnni sem tengist
    // aftur sjálfur. Aðrir Hue-rofar eru látnir í friði. Skilar falli sem hættir að hlusta.
    hlusta(f, { tengjaVid = tengjaBru, bid = 5000, svarfrestur = 8000, thogn = 600_000 } = {}) {
      let virkt = true, opid = null, villa = "", thagnadi = false;
      const spyrja = async (slod, accept) => {
        const s = await tengjaVid((await tengjast()).replace(/:.*/, ""), still.lesa("HUE_ID"));
        s.setKeepAlive(true, 30_000);
        // Brú sem tekur við en svarar ekki, og straumur sem þegir lengi, eru opnuð aftur.
        s.setTimeout(svarfrestur, () => s.destroy(new Error("Hue svarar ekki")));
        return new Promise((ok, nei) => {
          const q = request({ createConnection: () => s, host: "hue", path: slod, headers: { "hue-application-key": still.lesa("HUE_LYKILL"), accept } }, (r) => {
            if (r.statusCode !== 200) return r.destroy(), nei(new Error(`Hue: ${r.statusCode}`));
            if (accept === "text/event-stream") { s.removeAllListeners("timeout"); s.setTimeout(thogn, () => { thagnadi = true; s.destroy(); }); }
            ok(r);
          });
          opid = q.on("error", nei).end();
        });
      };
      const audlind = async (x) => { let t = ""; for await (const d of (await spyrja(`/clip/v2/resource/${x}`, "application/json")).setEncoding("utf8")) t += d; return JSON.parse(t).data; };
      const straumur = async () => {
        const skifur = await audlind("relative_rotary"), hnappar = new Map((await audlind("button")).filter((b) => skifur.some((s) => s.owner.rid === b.owner.rid)).map((b) => [b.id, b.metadata.control_id]));
        if (!virkt) return;
        let t = "";
        for await (const d of (await spyrja("/eventstream/clip/v2", "text/event-stream")).setEncoding("utf8")) {
          villa = "";
          const linur = (t + d).split("\n");
          t = linur.pop();
          const sogn = linur.filter((l) => l.startsWith("data: ")).flatMap((l) => JSON.parse(l.slice(6)));
          // Rofi sem var tengdur upp á nýtt í Hue-appinu hefur ný auðkenni á tökkunum: þau eru sótt aftur.
          if (sogn.some((e) => e.type === "add" && e.data.some((x) => x.type === "button"))) { thagnadi = true; opid.destroy(); return; }
          for (const x of sogn.flatMap((e) => (e.type === "update" ? e.data : []))) {
            const n = hnappar.get(x.id), r = skifur.some((s) => s.id === x.id) && x.relative_rotary?.rotary_report?.rotation;
            if (n && x.button?.button_report?.event === "initial_press") f({ takki: n });
            if (r) f({ skref: r.direction === "clock_wise" ? r.steps : -r.steps });
          }
        }
      };
      (async () => {
        for (; virkt; await new Promise((r) => setTimeout(r, thagnadi ? 0 : bid))) { // eftir þögn er opnað aftur án biðar
          thagnadi = false;
          if (!still.lesa("HUE_LYKILL")) continue;
          try { await straumur(); } catch (e) {
            if (!virkt || thagnadi) continue;
            ip = null; // brúin gæti hafa fengið nýja tölu
            if (villa !== e.message) console.error(`Hue, rofi: ${(villa = e.message)}`);
          }
        }
      })();
      return () => { virkt = false; opid?.destroy(); };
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
