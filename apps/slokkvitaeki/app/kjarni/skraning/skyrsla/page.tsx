import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import SkyrslaClient from "./SkyrslaClient";
import VerkTengill from "../VerkTengill";
import "../skraning.css";
import "./skyrsla.css";
import { snLetur } from "@/app/lib/skjalasnid/letur";
import "@/app/lib/skjalasnid/skjalasnid.css";

// Skýrslan fylgir útliti Brunahólfs V2 (hönnunin í Claude Design): Poppins, dökkblár haus, appelsínugul áhersla.
const poppins = Poppins({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--font-poppins", display: "swap" });

export const metadata: Metadata = {
  title: "Skráning — stöðuskýrsla",
  description: "Stöðuskýrsla: staða verks per hæð og deild með tölum og prósentum og samanburður við upprunalegt útboð; áætlun, magn og athugasemdir eru breytanleg og vistast.",
  // Flýtileið á heimaskjá / skjáborð með Apex-tákninu, bláu útgáfu lógósins, Agnar 15.11.2026
  manifest: "/apex/skyrsla.webmanifest",
  appleWebApp: { capable: true, title: "Apex skýrsla", statusBarStyle: "black" },
  icons: { icon: [{ url: "/apex/skyrsla-icon-192.png", sizes: "192x192", type: "image/png" }], apple: [{ url: "/apex/skyrsla-apple-touch-icon.png", sizes: "180x180" }] },
};

export default function SkyrslaPage() {
  return (
    <div className={`aj ${poppins.variable} ${snLetur.variable}`}>
      <header className="aj-top">
        <a className="aj-logo" href="/kjarni" title="Kjarni" aria-label="Kjarni"><span>⌂</span></a>
        <nav className="aj-nav" aria-label="Skráning">
          <a href="/kjarni/skraning/yfirsyn">Yfirsýn</a>
          <a href="/kjarni/skraning/greining">Greining</a>
          <a href="/kjarni/skraning/kort">Gatakort</a>
          <a className="on" href="/kjarni/skraning/skyrsla">Skýrsla</a>
          <a href="/kjarni/skraning">Skráning &amp; QA</a>
          <a href="/kjarni/skraning/vinna">Vinna</a>
          <a href="/kjarni/skraning/verk">Byggingar</a>
          <a href="/kjarni/skraning/flokkar">Categories/schema</a>
        </nav>
        <div className="aj-right"><VerkTengill /><span className="aj-felag">Brunahólf ehf</span><span className="aj-merki">Brunah<i>ó</i>lf</span></div>
      </header>
      <SkyrslaClient />
    </div>
  );
}
