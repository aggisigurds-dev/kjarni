import { useEffect, useState } from "react";
import { undirrita } from "./lib/gagnalag";
import { useApexc } from "./samhengi";

/** Undirritaðar slóðir á skjöl verksins. Þær renna út eftir klukkustund og eru sóttar aftur þegar listinn breytist. */
export function useSlodir(slodir: string[]): Record<string, string> {
  const { lykill, segja } = useApexc();
  const [m, setM] = useState<Record<string, string>>({});
  const k = slodir.join("|");
  useEffect(() => {
    if (!k) return;
    let lifandi = true;
    const na = () => undirrita(lykill, k.split("|")).then((x) => lifandi && setM(x)).catch((e: Error) => lifandi && segja(e.message));
    void na();
    const t = setInterval(na, 50 * 60 * 1000);
    return () => { lifandi = false; clearInterval(t); };
  }, [k, lykill, segja]);
  return m;
}
