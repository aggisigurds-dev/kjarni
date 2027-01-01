"use client";

import { useEffect, useState } from "react";
import type { Kerfi } from "./ras";
import { bidjaUmTengingu } from "./heimatenging";

const SPJALD = { margin: 0, padding: 16, borderRadius: 20, background: "#1A1D24", border: "1px solid #2E323D", display: "flex", flexDirection: "column", gap: 12, fontSize: 15, lineHeight: 1.5 } as const;
const TAKKI = { minHeight: 48, padding: "0 18px", borderRadius: 24, border: "1px solid #2E323D", background: "#101217", color: "#F2F2EE", fontSize: 15, fontWeight: 700, cursor: "pointer" } as const;

/** Síminn er ótengdur: sýnir kóðann sem er samþykktur í heimatölvunni. */
export function TengjaThennanSima({ aLykil }: { aLykil: (l: string) => void }) {
  const [kodi, setKodi] = useState("");
  const [afritad, setAfritad] = useState("");
  useEffect(() => bidjaUmTengingu(setKodi, aLykil), [aLykil]);
  return (
    <section style={SPJALD} aria-label="Tengja þennan síma">
      <h2 style={{ margin: 0, fontSize: 19 }}>Tengja þennan síma</h2>
      <p style={{ margin: 0 }}>Sendu Claude þennan kóða og opnaðu svo síðuna aftur. Þetta þarf aðeins að gera einu sinni.</p>
      <output style={{ fontSize: 34, fontWeight: 800, letterSpacing: ".06em", minHeight: 48 }}>{kodi || "…"}</output>
      <button style={TAKKI} disabled={!kodi} onClick={async () => {
        try { await navigator.clipboard.writeText(`Tengdu símann við ljósin: ${kodi}`); setAfritad("Afritað. Límdu það í spjallið við Claude."); } catch { setAfritad("Náði ekki að afrita. Skrifaðu kóðann."); }
      }}>Afrita kóðann</button>
      <span role="status" style={{ fontSize: 14, color: "#A3A8B4" }}>{afritad}</span>
    </section>
  );
}

/** Annar sími eða spjaldtölva á heimilinu: QR-kóði teiknaður í þessu tæki, lykillinn fer hvergi annað. */
export function TengjaAnnad({ lykill, loka }: { lykill: string; loka: () => void }) {
  const [qr, setQr] = useState<{ size: number; d: string } | null>(null);
  useEffect(() => {
    let virkt = true;
    import("uqr").then(({ encode }) => {
      const { data, size } = encode(`${location.origin}/ljos#k=${lykill}`, { border: 4 });
      if (virkt) setQr({ size, d: data.flatMap((r, y) => r.map((a, x) => (a ? `M${x} ${y}h1v1h-1z` : ""))).join("") });
    }).catch(() => {});
    return () => { virkt = false; };
  }, [lykill]);
  return (
    <section style={SPJALD} aria-label="Tengja annað tæki">
      {qr && (
        <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR-kóði sem opnar ljósin í öðru tæki" shapeRendering="crispEdges" style={{ width: "100%", maxWidth: 260, alignSelf: "center", borderRadius: 12 }}>
          <rect width={qr.size} height={qr.size} fill="#fff" /><path d={qr.d} fill="#000" />
        </svg>
      )}
      <p style={{ margin: 0 }}>Beindu myndavélinni í hinum símanum að kóðanum. Kóðinn er lykill að ljósunum, svo sýndu hann aðeins heimilisfólki.</p>
      <button style={TAKKI} onClick={loka}>Loka</button>
    </section>
  );
}

const STADA = { tengt: "", otengt: "ótengt", "naest-ekki": "næst ekki" } as const;

/** Hvaða ljósakerfi eru inni og takkinn sem tengir Hue. */
export function Kerfalisti({ kerfi, paraHue }: { kerfi: Kerfi[]; paraHue: () => Promise<void> }) {
  const [parar, setParar] = useState(false);
  const [skilabod, setSkilabod] = useState("");
  const hue = kerfi.find((k) => k.heiti === "Hue");
  return (
    <section aria-label="Ljósakerfi" style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14 }}>
      <p style={{ margin: 0, color: "#A3A8B4" }}>
        {kerfi.map((k) => `${k.heiti}: ${k.stada === "tengt" ? `${k.fjoldi} ljós` : STADA[k.stada]}`).join(", ")}
      </p>
      {hue?.stada === "otengt" && (
        <button style={{ ...TAKKI, opacity: parar ? 0.7 : 1 }} disabled={parar} onClick={async () => {
          setParar(true);
          setSkilabod("Ýttu núna á stóra takkann ofan á Hue-brúnni. Þú hefur eina og hálfa mínútu.");
          try { await paraHue(); setSkilabod("Hue er tengt."); } catch (e) { setSkilabod(e instanceof Error ? e.message : "Tókst ekki"); }
          setParar(false);
        }}>{parar ? "Bíð eftir takkanum á Hue-brúnni" : "Tengja Hue"}</button>
      )}
      {skilabod && <p role="status" style={{ margin: 0, color: "#F5B544" }}>{skilabod}</p>}
    </section>
  );
}
