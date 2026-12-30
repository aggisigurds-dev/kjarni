// Leiðsögnin „Frá teikningu að mynd" í hamnum „Hús og breytingar" (Agnar 25.12.2026: „sett nokkur stig af auto workflow
// guide"). Staða hvers skrefs er lesin af borðinu sjálfu og hvergi geymd, svo hún getur aldrei orðið úrelt: sé hurð eytt
// opnast hurðaskrefið aftur. Hrein föll.

import { innkeyrslur, lesaHusid } from "./husgerd";
import type { BoardObject } from "./types";

export type SkrefId = "grunnur" | "kvardi" | "hus" | "rymi" | "hurdir" | "innrett" | "utlit" | "mynd";
export interface Skref {
  id: SkrefId;
  heiti: string;
  /** Ein setning um hvað á að gera. */
  texti: string;
  lokid: boolean;
  /** Má sleppa: heldur ekki næsta skrefi niðri þegar lengra er komið. */
  valkvaett?: boolean;
}

export function leidsogn(objects: BoardObject[], ppm: number | null): { skref: Skref[]; naesta: SkrefId; lokid: number } {
  const h = lesaHusid(objects), teikning = objects.some((o) => o.type === "image" && !o.hidden);
  const hurdir = ppm ? innkeyrslur(h, ppm).length : 0, utlit = h.hus?.husgerd.utlit;
  const skref: Skref[] = [
    { id: "grunnur", heiti: "Teikning eða mál", texti: "Settu grunnmynd hússins á borðið, eða byrjaðu á málunum einum.", lokid: teikning || !!h.hus },
    { id: "kvardi", heiti: "Kvarði", texti: "Dragðu línu eftir máli sem þú þekkir á teikningunni og skrifaðu lengdina.", lokid: !!ppm },
    { id: "hus", heiti: "Húsið og hæðirnar", texti: "Dragðu kassa utan um útveggina. Lestu svo salarhæðina af sniðinu.", lokid: !!h.hus },
    { id: "rymi", heiti: "Rýmið", texti: "Afmarkaðu þann hluta hússins sem verkstæðið fær.", lokid: !!h.holf, valkvaett: true },
    { id: "hurdir", heiti: "Bílahurðir", texti: "Settu hurð þar sem bílar aka inn. Dragðu hana til ef hún á að vera annars staðar.", lokid: hurdir > 0 },
    { id: "innrett", heiti: "Innrétting", texti: "Lyftur, vélar, rekkar, afgreiðsla og kaffistofa raðast sjálf upp eftir hurðum og lofthæð.", lokid: h.hlutir.length > 0 },
    { id: "utlit", heiti: "Nafn og litur", texti: "Nafnið fer á skiltið og liturinn á súlur og kanta.", lokid: !!(utlit?.skilti || utlit?.litur), valkvaett: true },
    { id: "mynd", heiti: "Raunsæ mynd", texti: "Snúðu húsinu, veldu sjónarhorn og vistaðu myndina.", lokid: false },
  ];
  // Valkvætt skref er næst á dagskrá aðeins ef ekkert skref á eftir því er byrjað
  const i = skref.findIndex((s, k) => !s.lokid && !(s.valkvaett && skref.slice(k + 1).some((q) => q.lokid)));
  return { skref, naesta: skref[i < 0 ? skref.length - 1 : i].id, lokid: skref.filter((s) => s.lokid).length };
}
