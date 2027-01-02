// Eigin stemningar, val á tökkum hringrofans og nöfn sem eru gefin á síðunni. Geymt í stemningar.json hjá brúnni
// (í .gitignore). Skemmd skrá er aldrei skrifuð yfir: þá stöðvast skrifin og villan sést.
import { gildSkra, gildStemning, gilduNafni, gildurRofi, HAMARK_STEMNINGA, INNBYGGDAR, maBreyta, SJALFGEFINN_ROFI } from "../../apps/slokkvitaeki/app/ljos/stemning.ts";
import { skraargeymsla } from "./sameiginlegt.mjs";

export function stemningaskra(slod) {
  const g = skraargeymsla(slod, { afrit: true });
  const lesa = () => {
    const t = g.lesa();
    if (t === null) return { stemningar: [], rofi: SJALFGEFINN_ROFI, nofn: {} };
    const x = gildSkra(JSON.parse(t));
    if (!x) throw new Error("stemningar.json er skemmd");
    return x;
  };
  const skrifa = (b) => { const x = { ...lesa(), ...b }; g.skrifa(JSON.stringify(x, null, 1) + "\n"); return x; };
  return {
    lesa,
    vista(x) {
      const { gildi, villa } = gildStemning(x);
      if (villa) return { villa };
      const l = lesa().stemningar, i = l.findIndex((y) => y.id === gildi.id), nofn = [...l, ...INNBYGGDAR.filter((y) => !l.some((z) => z.id === y.id))];
      if (nofn.some((y) => y.id !== gildi.id && y.nafn.toLowerCase() === gildi.nafn.toLowerCase())) return { villa: "Það er þegar til stemning með þessu nafni" };
      if (i < 0 && x.ny !== true && !maBreyta(gildi.id)) return { villa: "Stemningin er ekki lengur til" };
      if (i < 0 && l.length >= HAMARK_STEMNINGA) return { villa: `Mest ${HAMARK_STEMNINGA} stemningar` };
      return skrifa({ stemningar: i < 0 ? [...l, gildi] : l.with(i, gildi) });
    },
    /** Eyðir eigin stemningu. Innbyggð fer aftur í upphaflegt horf og heldur sínum takka á rofanum. */
    eyda(id) {
      const { stemningar, rofi } = lesa(), takkar = Object.fromEntries(Object.entries(rofi.takkar).map(([n, x]) => [n, x === id && !maBreyta(id) ? SJALFGEFINN_ROFI.takkar[n] : x]));
      return skrifa({ stemningar: stemningar.filter((x) => x.id !== id), rofi: { ...rofi, takkar } });
    },
    rofi(x) { const r = gildurRofi(x, lesa().stemningar); return r ? skrifa({ rofi: r }) : { villa: "Ógilt val á rofanum" }; },
    nefna(id, nafn) {
      const n = gilduNafni(id, nafn);
      if (!n) return { villa: "Ógilt nafn" };
      const nofn = Object.fromEntries([...Object.entries(lesa().nofn).filter(([i]) => i !== n[0]), ...(n[1] ? [n] : [])]);
      return Object.keys(nofn).length > 300 ? { villa: "Of mörg nöfn" } : skrifa({ nofn });
    },
  };
}
