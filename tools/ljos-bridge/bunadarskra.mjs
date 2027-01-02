// Handskráður búnaður, geymdur í bunadur.json hjá brúnni (í .gitignore). Eitt tæki er skrifað í einu, svo tveir símar
// skrifa ekki hvor yfir annan. Skemmd skrá er aldrei skrifuð yfir: þá stöðvast skrifin og villan sést.
import { gildirStadir, gildSkrad, HAMARK_SKRAD } from "../../apps/slokkvitaeki/app/ljos/bunadur.ts";
import { skraargeymsla } from "./sameiginlegt.mjs";

export function bunadarskra(slod) {
  const g = skraargeymsla(slod, { afrit: true });
  const lesa = () => {
    const t = g.lesa();
    if (t === null) return { taeki: [], stadir: {} };
    const { taeki: l, stadir = {} } = JSON.parse(t) ?? {};
    if (!Array.isArray(l) || l.some((x) => !x?.id || gildSkrad(x).villa)) throw new Error("bunadur.json er skemmd");
    if (Object.keys(stadir).length && !gildirStadir(stadir)) throw new Error("bunadur.json er skemmd");
    return { taeki: l, stadir };
  };
  const listi = () => lesa().taeki;
  const skrifa = (breytt) => g.skrifa(JSON.stringify({ ...lesa(), ...breytt }, null, 1) + "\n");
  const geyma = (taeki) => { skrifa({ taeki }); return taeki; };
  return {
    listi,
    stadir: () => lesa().stadir,
    setjaStadi(x) {
      const b = gildirStadir(x);
      if (!b) return { villa: "Ógildur staður" };
      const stadir = Object.fromEntries(Object.entries({ ...lesa().stadir, ...b }).filter(([, s]) => s));
      if (Object.keys(stadir).length > 200) return { villa: "Skráin er full, mest 200 ljós" }; // lesa() hafnar stærri skrá
      skrifa({ stadir });
      return { stadir };
    },
    vista(x) {
      const { gildi, villa } = gildSkrad(x);
      if (villa) return { villa };
      // Viðbót við tæki frá stöðinni sem er orðin tóm er tekin af skrá.
      if (/^[ihl]:/.test(gildi.id) && !gildi.herbergi && !gildi.rafhlodugerd && !gildi.athugasemd) return this.eyda(gildi.id);
      const l = listi(), i = l.findIndex((y) => y.id === gildi.id);
      if (i >= 0) return { skrad: geyma(l.with(i, gildi)) };
      // Síminn gefur nýju tæki auðkenni, svo endurtekin vistun eftir týnt svar býr ekki til tvö eins.
      if (gildi.id.startsWith("m:") && x.nytt !== true) return { villa: "Tækið er ekki lengur á skrá" };
      if (l.length >= HAMARK_SKRAD) return { villa: `Skráin er full, mest ${HAMARK_SKRAD} tæki` };
      return { skrad: geyma([...l, { ...gildi, id: gildi.id || `m:${crypto.randomUUID()}` }]) };
    },
    eyda(id) {
      const l = listi(), nytt = l.filter((y) => y.id !== id);
      return { skrad: nytt.length < l.length ? geyma(nytt) : l }; // þegar farið: sama útkoma
    },
  };
}
