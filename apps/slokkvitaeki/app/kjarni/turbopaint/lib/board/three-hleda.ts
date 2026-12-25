// three.js (r128, UMD) af cdnjs — sama útgáfa og í teikningaglugga Slökkvitækis (383), engin ný háð í pakkanum. Eitt
// sameiginlegt niðurhal fyrir báðar þrívíddirnar: „Hús í 3D" (Hus3D) og „Hús og breytingar" (HusgerdThrividd).

const THREE_SLOD = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";

// three.js UMD-útgáfan hefur engar tegundir hér; þeir klasar sem eru notaðir eru meðhöndlaðir sem óþekktir hlutir.
// oxlint-disable-next-line no-explicit-any
export type Three = any;

let threeBid: Promise<Three> | null = null;
export function saekjaThree(): Promise<Three> {
  const w = window as unknown as { THREE?: Three };
  if (w.THREE) return Promise.resolve(w.THREE);
  if (threeBid) return threeBid;
  threeBid = new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = THREE_SLOD;
    s.onload = () => res(w.THREE);
    s.onerror = () => {
      threeBid = null;
      rej(new Error("Náði ekki í three.js"));
    };
    document.head.appendChild(s);
  });
  return threeBid;
}
