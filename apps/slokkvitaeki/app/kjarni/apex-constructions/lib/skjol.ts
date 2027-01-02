import type { Skjal } from "./gerdir";

const SJALFGEFID: Record<Skjal["tegund"], string> = { teikning: "Teikningar", mynd: "Myndir", skjal: "Skjöl", tilbod: "Tilboð" };
const SKIL = " · ";

/** Flokkur skjals og heitið innan hans. „Þrívídd · Stofan" fer í flokkinn Þrívídd og heitir þar Stofan; annars ræður tegundin. */
export function flokkurSkjals(x: Pick<Skjal, "heiti" | "tegund">): { flokkur: string; heiti: string } {
  const i = x.heiti.indexOf(SKIL), fyrir = x.heiti.slice(0, Math.max(i, 0)).trim(), eftir = i < 0 ? "" : x.heiti.slice(i + SKIL.length).trim();
  return fyrir && eftir ? { flokkur: fyrir, heiti: eftir } : { flokkur: SJALFGEFID[x.tegund] ?? "Skjöl", heiti: x.heiti };
}

/** Heitið eins og það er geymt: flokkurinn fremst, nema hann sé sá sem tegundin gefur sjálf. Hann stendur þó alltaf sé „ · “ í heitinu sjálfu. */
export function heitiSkjals(tegund: Skjal["tegund"], flokkur: string, heiti: string): string {
  const f = flokkur.split(SKIL).join(", ").trim() || SJALFGEFID[tegund], h = heiti.trim();
  return f !== SJALFGEFID[tegund] || h.includes(SKIL) ? f + SKIL + h : h;
}

/** Skjöl verks í flokkum. Röð flokkanna fylgir fyrsta skjalinu í hverjum þeirra. */
export function flokkaSkjol<T extends Skjal>(skjol: T[]): { flokkur: string; skjol: (T & { stutt: string })[] }[] {
  const m = new Map<string, (T & { stutt: string })[]>();
  for (const x of [...skjol].sort((a, b) => a.radnr - b.radnr || a.heiti.localeCompare(b.heiti, "is"))) {
    const { flokkur, heiti } = flokkurSkjals(x);
    m.set(flokkur, [...(m.get(flokkur) ?? []), { ...x, stutt: heiti }]);
  }
  return [...m].map(([flokkur, s]) => ({ flokkur, skjol: s }));
}
