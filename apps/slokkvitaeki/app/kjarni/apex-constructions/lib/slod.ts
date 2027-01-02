/** Hlekkur sem má opna: vefslóð, eða slóð innan Kjarna. Vanti „https://" er því bætt við. Annað er ekki hlekkur og svarið er null. */
export function lesaSlod(t: string): string | null {
  const x = t.trim();
  if (/^\/(?![/\\])/.test(x)) return x;
  const q = /^https?:\/\//i.test(x) ? x : /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(x) ? `https://${x}` : null;
  try { return q && new URL(q).href; } catch { return null; }
}
