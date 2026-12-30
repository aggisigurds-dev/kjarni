/* The online copy of the gallery. Drawings are always saved on the device first (safn.js); this copies them
   to Supabase (kjarni_teikna, reachable only through its functions) and fetches what other devices added.
   A gallery is named by a random 64 character key that never leaves the devices that were given the link. */
(function () {
  "use strict";
  var API = "https://osfdzskyvisifcwyjkuk.supabase.co/rest/v1/rpc/kjarni_teikna_";
  var PUBLIC_KEY = "sb_publishable_YVpznM5EK01qOdevQwOcIg_rMjTkT7f"; // the publishable key, meant to be in the page
  var LIMIT = 9000000; // the database refuses a bigger picture
  var KEY = "cool-drawings-lykill", GONE = "cool-drawings-eytt";

  function lykill() {
    var k = localStorage.getItem(KEY);
    if (!k) {
      k = Array.from(crypto.getRandomValues(new Uint8Array(32)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      localStorage.setItem(KEY, k);
    }
    return k;
  }

  async function rpc(fn, body) {
    var r = await fetch(API + fn, {
      method: "POST", headers: { apikey: PUBLIC_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) throw new Error(fn + " " + r.status + " " + (await r.text()).slice(0, 200));
    return r.status === 204 ? null : r.json();
  }

  // Layers are dropped, then quality, until the picture fits.
  async function fit(r) {
    var png = r.png, psd = r.psd || null;
    if (png.length + r.smamynd.length + (psd ? psd.length : 0) > LIMIT) psd = null;
    for (var q = 0.92; png.length + r.smamynd.length > LIMIT && q > 0.4; q -= 0.2) {
      png = (await Safn.strigi(r.png, 1600)).toDataURL("image/jpeg", q);
    }
    return { p_tegund: r.tegund, p_nafn: r.nafn, p_smamynd: r.smamynd, p_png: png, p_psd: psd };
  }

  async function once() {
    var k = lykill(), failed = 0, changed = false;
    async function server() {
      return new Map((await rpc("listi", { p_lykill: k })).map(function (x) { return [x.id, x]; }));
    }

    var gone = Safn.eytt();
    for (var g = 0; g < gone.length; g++) {
      await rpc("eyda", { p_lykill: k, p_id: gone[g] });
      Safn.eytt(Safn.eytt().filter(function (x) { return x !== gone[g]; }));
    }

    var list = await server();
    var local = await Safn.listi();
    var claimed = new Set(local.map(function (r) { return r.sky; }));
    var sent = [];
    for (var r of local.filter(function (r) { return r.dirty !== false; })) {
      try {
        var there = r.sky && list.get(r.sky);
        // Changed on another device since we last saw it: upload ours as a copy so neither is lost.
        var target = there && there.updated_at === r.at ? r.sky : null;
        // An upload whose answer never arrived is already there: take it over instead of making a twin.
        var twin = !target && Array.from(list.values()).find(function (x) {
          return x.tegund === r.tegund && x.smamynd === r.smamynd && x.nafn === r.nafn.slice(0, 80) && (x.id === r.sky || !claimed.has(x.id));
        });
        var id = twin ? twin.id : await rpc("vista", Object.assign({ p_lykill: k, p_id: target }, await fit(r)));
        claimed.add(id);
        // Deleted while it was uploading: remove the online one next time.
        if (await Safn.merkja(r.id, { sky: id, at: null }, r.breytt)) sent.push([r.id, id]);
        else Safn.eytt(Safn.eytt().concat(id));
      } catch (e) { console.error(e); failed++; }
    }

    if (sent.length) {
      list = await server();
      for (var s of sent) if (list.has(s[1])) await Safn.merkja(s[0], { at: list.get(s[1]).updated_at });
    }

    local = await Safn.listi();
    for (var row of list.values()) {
      if (Safn.eytt().includes(row.id)) continue;
      var mine = local.find(function (x) { return x.sky === row.id; });
      if (mine && (mine.dirty !== false || mine.at === row.updated_at)) continue;
      if (mine && !mine.at) { await Safn.merkja(mine.id, { at: row.updated_at }); continue; }
      try {
        var full = (await rpc("saekja", { p_lykill: k, p_id: row.id }))[0];
        if (!full) continue;
        if (await Safn.setja({
          id: mine ? mine.id : row.id + "-" + Math.random().toString(36).slice(2, 8), tegund: full.tegund, nafn: full.nafn, smamynd: row.smamynd, png: full.png, psd: full.psd,
          breytt: Date.parse(row.updated_at), sky: row.id, at: row.updated_at, dirty: false,
        })) changed = true;
      } catch (e) { console.error(e); failed++; }
    }
    return { changed: changed, failed: failed };
  }

  window.Sky = {
    // One at a time, also across tabs.
    samstilla: function () { return navigator.locks ? navigator.locks.request("cool-drawings-sky", once) : once(); },
    hlekkur: function () { return location.origin + "/cool-drawings/index.html#safn=" + lykill(); },
    // A gallery link was opened. The key sits after "#", so it is never sent to the web server.
    tengja: async function () {
      var m = location.hash.match(/^#safn=([0-9a-f]{64})$/);
      if (!m) return;
      history.replaceState(null, "", location.pathname + location.search);
      if (m[1] === localStorage.getItem(KEY)) return;
      if (!confirm("Join this gallery? The pictures on this device will be shared with everyone who has the link.")) return;
      localStorage.setItem(KEY, m[1]);
      Safn.eytt([]);
      for (var r of await Safn.listi()) await Safn.merkja(r.id, { sky: null, at: null, dirty: true });
    },
  };
})();
