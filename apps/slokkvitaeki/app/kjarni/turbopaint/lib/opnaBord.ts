import { toast } from "sonner";
import { BordNadistEkki, switchBoard } from "./board/persistence";

/** Opnar borð úr viðmótinu: segir frá sé það lengi á leiðinni og ef það næst ekki (fyrra borð er þá áfram opið).
 * Skilar true þegar engin villa varð. */
export async function opnaBordMedSkilabodum(id: string): Promise<boolean> {
  let bidur: string | number | undefined;
  const klukka = setTimeout(() => (bidur = toast.loading("Sæki borðið…")), 700);
  try {
    await switchBoard(id);
    return true;
  } catch (e) {
    toast.error(e instanceof BordNadistEkki ? e.message : "Náði ekki að opna borðið. Reyndu aftur.");
    return false;
  } finally {
    clearTimeout(klukka);
    if (bidur !== undefined) toast.dismiss(bidur);
  }
}
