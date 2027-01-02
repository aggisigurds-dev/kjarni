import type { Metadata, Viewport } from "next";
import { Cinzel, Source_Serif_4 } from "next/font/google";
import ApexcClient from "./ApexcClient";
import { snLetur } from "@/app/lib/skjalasnid/letur";
import "@/app/lib/skjalasnid/skjalasnid.css";

const titill = Source_Serif_4({ subsets: ["latin", "latin-ext"], weight: ["600"], variable: "--apexc-titill", display: "swap" });
const merki = Cinzel({ subsets: ["latin"], weight: ["700"], variable: "--apexc-merki", display: "swap" });

export const metadata: Metadata = {
  title: "Apex Constructions — Kjarni",
  description: "Kostnaðaráætlanir og efnislistar smíðaframkvæmda: magn úr teikningu, efni, vinna og verð hjá birgjum.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#f6faff", width: "device-width", initialScale: 1, viewportFit: "cover" };

/* Lykillinn er tekinn úr slóðinni um leið og síðan er lesin, áður en nokkurt annað skript sér hana. */
const TAKA_LYKIL = `try{var m=location.hash.match(/[#&]k=([A-Za-z0-9_-]{32,128})/);if(m){window.__apexc=m[1];history.replaceState(null,"",location.pathname+location.search);localStorage.setItem("apexc-lykill",m[1])}}catch(e){}`;

export default function ApexConstructionsPage() {
  return (
    <div className={`${titill.variable} ${merki.variable} ${snLetur.variable}`}>
      <script dangerouslySetInnerHTML={{ __html: TAKA_LYKIL }} />
      <ApexcClient utgafa={process.env.VERCEL_GIT_COMMIT_SHA ?? ""} />
    </div>
  );
}
