// Litir, tímamörk og .env sem bæði ljósakerfin nota.
import { closeSync, copyFileSync, existsSync, fsyncSync, openSync, readFileSync, renameSync, writeFileSync } from "node:fs";

export const WHITE_K = { candle: 2202, warm: 2700, neutral: 3300, cool: 4000 };
export const hvitLitur = (k) => (k < 2450 ? "#FFB35C" : k < 2900 ? "#FFC27A" : k < 3600 ? "#FFE2B8" : "#EEF3FF");

// hex ↔ litblær 0-360 og mettun 0-1
export function hexToHs(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { colorHue: Math.round((h * 60 + 360) % 360), colorSaturation: max ? Number((d / max).toFixed(2)) : 0 };
}
export function hsToHex(h, s) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return Math.round((1 - s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0");
  };
  return `#${f(5)}${f(3)}${f(1)}`;
}

export function innanTima(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, nei) => { t = setTimeout(() => nei(new Error("svarar ekki")), ms); })]).finally(() => clearTimeout(t));
}

// Smáskrár í heimatölvunni (.env og bunadur.json). Aðeins skrá sem er ekki til telst tóm (null). Önnur lestrarvilla
// stöðvar skrifin, annars tapaðist það sem fyrir er.
export function skraargeymsla(skra, { afrit = false } = {}) {
  // Windows læsir skránni augnablik ef annað ferli er að lesa hana.
  const reyna = (f) => { for (let i = 0; ; i++) try { return f(); } catch (e) { if (i > 8 || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30); } };
  return {
    lesa: () => reyna(() => { try { return readFileSync(skra, "utf8"); } catch (e) { if (e.code === "ENOENT") return null; throw e; } }),
    skrifa(texti) {
      const tmp = `${skra}.${process.pid}.tmp`;
      // Gögnin komast alla leið á diskinn áður en skipt er um skrá, svo straumrof skilji ekki eftir tóma skrá.
      reyna(() => { const f = openSync(tmp, "w", 0o600); try { writeFileSync(f, texti); fsyncSync(f); } finally { closeSync(f); } });
      if (afrit && existsSync(skra)) reyna(() => copyFileSync(skra, `${skra}.bak`));
      reyna(() => renameSync(tmp, skra));
    },
  };
}

// .env er eina geymslan fyrir lykla (í .gitignore). Gildin eru aldrei prentuð.
export function stillingar(skra) {
  const g = skraargeymsla(skra), texti = () => g.lesa() ?? "";
  return {
    lesa: (k) => new RegExp(`^${k}=(.*)$`, "m").exec(texti())?.[1]?.trim() || "",
    vista(k, v) {
      const re = new RegExp(`^${k}=.*$`, "m"), t = texti();
      g.skrifa(re.test(t) ? t.replace(re, () => `${k}=${v}`) : `${t}${t && !t.endsWith("\n") ? "\n" : ""}${k}=${v}\n`);
    },
  };
}
