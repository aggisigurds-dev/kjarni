"use client";

// QR-kóði með tenglinum og lyklinum, teiknaður í vafranum. Lykillinn fer hvergi út úr tækinu, ekki í neina QR-þjónustu.
import { useEffect, useState } from "react";
import s from "./bio.module.css";

export default function TengjaSima({ lykill, loka }: { lykill: string; loka: () => void }) {
  const [kodi, setKodi] = useState<{ size: number; d: string } | null>(null);
  const [skilabod, setSkilabod] = useState("");

  useEffect(() => {
    let virkt = true;
    import("uqr").then(({ encode }) => {
      const { data, size } = encode(`${location.origin}/bio#k=${lykill}`, { border: 4 });
      if (virkt) setKodi({ size, d: data.flatMap((r, y) => r.map((a, x) => (a ? `M${x} ${y}h1v1h-1z` : ""))).join("") });
    }).catch(() => { if (virkt) setSkilabod("Kóðinn birtist ekki. Notaðu „Afrita tengil“."); });
    return () => { virkt = false; };
  }, [lykill]);

  return (
    <section className={s.tengjaSima} aria-label="Tengja síma">
      {kodi && (
        <svg className={s.qr} viewBox={`0 0 ${kodi.size} ${kodi.size}`} role="img" aria-label="QR-kóði sem opnar Bíó í símanum" shapeRendering="crispEdges">
          <rect width={kodi.size} height={kodi.size} fill="#fff" /><path d={kodi.d} fill="#000" />
        </svg>
      )}
      <div>
        <p>Beindu myndavélinni í símanum að kóðanum og opnaðu tengilinn. Það þarf aðeins einu sinni.</p>
        <p className={s.daufur}>Kóðinn er lykillinn að Bíó, svo sýndu hann aðeins þeim sem mega sjá og breyta listunum.</p>
        <div className={s.kortTakkar}>
          <button className={s.smatakki} onClick={async () => {
            try { await navigator.clipboard.writeText(`${location.origin}/bio#k=${lykill}`); setSkilabod("Tengillinn er afritaður"); } catch { setSkilabod("Náði ekki að afrita"); }
          }}>Afrita tengil</button>
          <button className={s.textatakki} onClick={loka}>Loka</button>
          <span className={s.daufur} role="status">{skilabod}</span>
        </div>
      </div>
    </section>
  );
}
