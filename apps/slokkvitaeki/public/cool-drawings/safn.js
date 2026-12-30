/* Myndasafnið: sameiginlegt fyrir safnsíðuna og teikniborðið.
   Geymt í IndexedDB í ÞESSU tæki (eins og Skjalarinn). Ekkert fer á netið. Samstilling milli tækja er ekki komin. */
(function () {
  "use strict";
  var opinn = null;
  function db() {
    if (opinn) return opinn;
    opinn = new Promise(function (ok, villa) {
      var r = indexedDB.open("cool-drawings", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("myndir", { keyPath: "id" }); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { villa(r.error); };
    });
    return opinn;
  }
  async function vidskipti(hamur, verk) {
    var d = await db();
    return new Promise(function (ok, villa) {
      var t = d.transaction("myndir", hamur), svar = verk(t.objectStore("myndir"));
      t.oncomplete = function () { ok(svar.result); };
      t.onerror = t.onabort = function () { villa(t.error); };
    });
  }

  // Biður vafrann að henda safninu ekki þegar pláss vantar.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});

  window.Safn = {
    listi: async function () {
      var radir = await vidskipti("readonly", function (s) { return s.getAll(); });
      return radir.sort(function (a, b) { return b.breytt - a.breytt; });
    },
    saekja: async function (id) { return (await vidskipti("readonly", function (s) { return s.get(id); })) || null; },
    vista: async function (r) {
      var rod = {
        id: r.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        tegund: r.tegund, nafn: r.nafn || "", smamynd: r.smamynd, png: r.png, psd: r.psd || null, breytt: Date.now(),
      };
      await vidskipti("readwrite", function (s) { return s.put(rod); });
      return rod.id;
    },
    eyda: function (id) { return vidskipti("readwrite", function (s) { return s.delete(id); }); },

    /* Mynd → striga, lengsta hlið mest `hamark` px, á hvítum grunni (gegnsæjar PNG). */
    strigi: async function (src, hamark) {
      var img = new Image();
      img.src = src;
      await img.decode();
      var k = Math.min(1, hamark / Math.max(img.naturalWidth, img.naturalHeight));
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      var x = c.getContext("2d");
      x.fillStyle = "#fff";
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      return c;
    },
    gagnaslod: function (blob) {
      return new Promise(function (ok, villa) {
        var r = new FileReader();
        r.onload = function () { ok(r.result); };
        r.onerror = function () { villa(r.error); };
        r.readAsDataURL(blob);
      });
    },
  };
})();

// Both pages load this file, so either link prepares the tablet for use without internet.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function (e) { console.error(e); });
