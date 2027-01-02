"use client";

import { useEffect, useState } from "react";
import type { Kerfi } from "./ras";
import { bidjaUmTengingu, hleypaInn } from "./heimatenging";
import s from "./ljos.module.css";

/** Tækið er ótengt: sýnir kóðann sem er samþykktur í heimatölvunni, eða tengist sjálft ef það skannaði QR-kóða. */
export function TengjaThennanSima({ aLykil, einnotaKodi, haetta }: { aLykil: (l: string) => void; einnotaKodi?: string; haetta: (sjalfvirkt: boolean) => void }) {
  const [kodi, setKodi] = useState("");
  const [afritad, setAfritad] = useState("");
  useEffect(() => bidjaUmTengingu(setKodi, aLykil, einnotaKodi), [aLykil, einnotaKodi]);
  useEffect(() => {
    if (!einnotaKodi) return;
    const t = setTimeout(() => haetta(true), 10_000);
    return () => clearTimeout(t);
  }, [einnotaKodi, haetta]);
  if (einnotaKodi) return (
    <section className={s.tengja} aria-label="Tengja þetta tæki">
      <h2>Tengist ljósunum</h2>
      <p role="status">Hafðu QR-kóðann opinn í hinu tækinu á meðan. Hver QR-kóði virkar aðeins einu sinni.</p>
      <button type="button" className={s.takki} onClick={() => haetta(false)}>Nota kóða í staðinn</button>
    </section>
  );
  return (
    <section className={s.tengja} aria-label="Tengja þetta tæki">
      <h2>Tengja þetta tæki</h2>
      <p>Afritaðu kóðann, sendu Claude hann og opnaðu svo síðuna aftur. Þetta þarf aðeins að gera einu sinni.</p>
      <output>{kodi || "…"}</output>
      <button type="button" className={s.takki} disabled={!kodi} onClick={async () => {
        try { await navigator.clipboard.writeText(`Tengdu þetta tæki við ljósin: ${kodi}`); setAfritad("Afritað. Límdu það í spjallið við Claude."); } catch { setAfritad("Náði ekki að afrita. Skrifaðu kóðann."); }
      }}>Afrita kóðann</button>
      <span role="status">{afritad}</span>
    </section>
  );
}

/** Annað tæki á heimilinu: QR-kóðinn er einnota. Heimilislykillinn er ekki í honum, svo hann lendir ekki í vafrasögu. */
export function TengjaAnnad({ lykill, kodi, loka }: { lykill: string; kodi: string; loka: () => void }) {
  const [qr, setQr] = useState<{ size: number; d: string } | null>(null);
  const [buid, setBuid] = useState(false);
  const [afritad, setAfritad] = useState("");
  const slod = `${location.origin}/ljos#p=${kodi}`;
  useEffect(() => hleypaInn(lykill, kodi, () => setBuid(true)), [lykill, kodi]);
  useEffect(() => {
    let virkt = true;
    import("uqr").then(({ encode }) => {
      const { data, size } = encode(slod, { border: 4 });
      if (virkt) setQr({ size, d: data.flatMap((r, y) => r.map((a, x) => (a ? `M${x} ${y}h1v1h-1z` : ""))).join("") });
    }).catch(() => {});
    return () => { virkt = false; };
  }, [slod]);
  return (
    <section className={s.tengja} aria-label="Tengja annað tæki">
      {buid ? <p role="status">Hitt tækið er tengt.</p> : (
        <>
          {qr && (
            <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR-kóði sem tengir annað tæki" shapeRendering="crispEdges">
              <rect width={qr.size} height={qr.size} fill="#fff" /><path d={qr.d} fill="#000" />
            </svg>
          )}
          <p>Beindu myndavélinni í hinum símanum að kóðanum og hafðu þessa síðu opna þar til hann er tengdur. Kóðinn virkar fyrir eitt tæki.</p>
          <button type="button" className={s.takki} onClick={async () => { try { await navigator.clipboard.writeText(slod); setAfritad("Tengillinn er afritaður"); } catch { setAfritad("Náði ekki að afrita"); } }}>Afrita tengil í staðinn</button>
          <span role="status">{afritad}</span>
        </>
      )}
      <button type="button" className={s.takki} onClick={loka}>Loka</button>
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
    <section aria-label="Ljósakerfi" className={s.tengingar}>
      <p>
        {kerfi.map((k) => `${k.heiti}: ${k.stada === "tengt" ? `${k.fjoldi} ljós` : STADA[k.stada]}`).join(", ")}
      </p>
      {hue?.stada === "otengt" && (
        <button type="button" className={s.takki} disabled={parar} onClick={async () => {
          setParar(true);
          setSkilabod("Ýttu núna á stóra takkann ofan á Hue-brúnni. Þú hefur eina og hálfa mínútu.");
          try { await paraHue(); setSkilabod("Hue er tengt."); } catch (e) { setSkilabod(e instanceof Error ? e.message : "Tókst ekki"); }
          setParar(false);
        }}>{parar ? "Bíð eftir takkanum á Hue-brúnni" : "Tengja Hue"}</button>
      )}
      {skilabod && <p role="status">{skilabod}</p>}
    </section>
  );
}
