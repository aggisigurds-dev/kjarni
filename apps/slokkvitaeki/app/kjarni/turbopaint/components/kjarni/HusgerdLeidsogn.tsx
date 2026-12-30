"use client";

// Leiðsögnin „Frá teikningu að mynd": átta skref, næsta skref opið með sínum takka, hin ein lína hvert. Hvað er búið er lesið
// af borðinu (lib/board/leidsogn.ts), svo hægt er að byrja, hætta og halda áfram hvenær sem er.

import { Camera, Check, ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { lesaTolu, type Husid } from "../../lib/board/husgerd";
import { baetaInnkeyrslu, byrjaAnTeikningar, byrjaTeikningu, rymidErAlltHusid, useHusgerd } from "../../lib/board/husgerd-stada";
import { boardBounds, cameraFit } from "../../lib/board/geometry";
import { leidsogn, type SkrefId } from "../../lib/board/leidsogn";
import { useBoardStore } from "../../lib/board/store";
import { UtlitReitir, radaOgSegja } from "./InnrettingSpjald";

const ADAL = "flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[#FE653F] px-3 text-[13px] font-semibold text-[#1a0d08] disabled:opacity-40";
const AUKA = "flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-white/6 px-3 text-[13px] font-medium text-stone-100 hover:bg-white/12";

function AnTeikningar({ onHaetta }: { onHaetta: () => void }) {
  const [g, setG] = useState({ lengd: "30", breidd: "15", vegghaed: "5", hurdir: "3" });
  const reitir: [keyof typeof g, string, string][] = [["lengd", "Lengd", "m"], ["breidd", "Breidd", "m"], ["vegghaed", "Vegghæð", "m"], ["hurdir", "Bílahurðir", "stk."]];
  const n = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, lesaTolu(v) ?? 0])) as Record<keyof typeof g, number>;
  const rangt = n.lengd < 6 || n.lengd > 150 || n.breidd < 5 || n.breidd > 80 ? "Lengd er 6–150 m og breidd 5–80 m." : n.vegghaed < 2.6 || n.vegghaed > 12 ? "Vegghæð er 2,6–12 m." : n.hurdir < 1 || n.hurdir > 12 ? "Hurðirnar eru 1–12." : n.breidd > n.lengd ? "Lengdin er lengri hliðin." : "";
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (rangt) return;
        const komu = byrjaAnTeikningar({ ...n, hurdir: Math.round(n.hurdir) });
        const f = document.querySelector(".tp-drawing-surface")?.getBoundingClientRect(), s = useBoardStore.getState();
        if (f?.width) s.setCamera(cameraFit(boardBounds(s.objects), f.width, f.height));
        if (komu < Math.round(n.hurdir)) toast.message(`${komu} hurðir komust fyrir á ${g.lengd} m.`);
      }}
    >
      <div className="mt-0! grid grid-cols-2 gap-2!">
        {reitir.map(([k, heiti, ein]) => (
          <label key={k} className="flex flex-col gap-1 text-[12px] text-stone-400">
            {heiti} ({ein})
            <input inputMode="decimal" data-an-teikningar={k} value={g[k]} onChange={(e) => setG({ ...g, [k]: e.target.value })} onFocus={(e) => e.target.select()} className="h-11 min-w-0 rounded-md border border-white/15 bg-white/6 px-2 text-[14px] text-white tabular-nums outline-none focus-visible:border-[#FE653F]" />
          </label>
        ))}
      </div>
      {rangt ? <p className="text-[12px] text-amber-300">{rangt}</p> : null}
      <button type="submit" data-an-teikningar-bua disabled={!!rangt} className={ADAL}>
        Búa til húsið
      </button>
      <button type="button" className={AUKA} onClick={onHaetta}>
        Til baka
      </button>
    </form>
  );
}

export function HusgerdLeidsogn({ h }: { h: Husid }) {
  const objects = useBoardStore((s) => s.objects), ppm = useBoardStore((s) => s.pixelsPerMeter);
  const [opid, setOpid] = useState<SkrefId | null>(null), [mal, setMal] = useState(false), [allt, setAllt] = useState(false);
  const l = leidsogn(objects, ppm), nu = opid ?? l.naesta;
  const adgerd: Record<SkrefId, () => ReactNode> = {
    grunnur: () =>
      mal ? (
        <AnTeikningar onHaetta={() => setMal(false)} />
      ) : (
        <>
          <button type="button" data-skref-teikning className={ADAL} onClick={() => document.querySelector<HTMLInputElement>('input[type="file"]')?.click()}>
            Sækja teikningu
          </button>
          <button type="button" data-skref-an-teikningar className={AUKA} onClick={() => setMal(true)}>
            Byrja án teikningar
          </button>
        </>
      ),
    kvardi: () => (
      <button type="button" className={ADAL} onClick={() => useBoardStore.getState().setTool("calibrate")}>
        Kvarða teikninguna
      </button>
    ),
    hus: () => (
      <button type="button" className={ADAL} onClick={() => byrjaTeikningu("hus")}>
        {h.hus ? "Teikna útlínuna aftur" : "Teikna útlínu hússins"}
      </button>
    ),
    rymi: () => (
      <>
        <button type="button" className={ADAL} onClick={() => byrjaTeikningu("holf")}>
          {h.holf ? "Afmarka aftur" : "Afmarka rýmið"}
        </button>
        {h.holf ? null : (
          <button type="button" data-skref-allt-husid className={AUKA} onClick={() => rymidErAlltHusid()}>
            Það er allt húsið
          </button>
        )}
      </>
    ),
    hurdir: () => (
      <button type="button" className={ADAL} onClick={() => baetaInnkeyrslu() || toast.message("Hvergi er laust bil á útveggnum. Teiknaðu hurðina með „Hurð“ neðar.")}>
        Bæta við bílahurð
      </button>
    ),
    innrett: () => (
      <button type="button" data-skref-rada className={ADAL} onClick={() => { radaOgSegja(); setOpid(null); }}>
        {h.hlutir.length ? "Raða upp aftur" : "Raða upp verkstæði"}
      </button>
    ),
    utlit: () => <UtlitReitir utlit={h.hus?.husgerd.utlit} />,
    mynd: () => null,
  };
  const synd = allt || opid ? l.skref : l.skref.filter((s) => s.id === l.naesta);
  return (
    <section className="mb-3 rounded-lg border border-white/12 bg-white/4 p-3" data-leidsogn={l.naesta}>
      <button type="button" aria-expanded={allt} className="flex min-h-11 w-full items-center justify-between gap-2 text-left" onClick={() => { setAllt(!allt); setOpid(null); }}>
        <span className="text-[13px] font-semibold text-white">Frá teikningu að mynd</span>
        <span className="flex shrink-0 items-center gap-1 text-[12px] whitespace-nowrap text-stone-300 tabular-nums">
          {l.lokid} af {l.skref.length - 1}
          <ChevronDown className={`size-4 transition-transform ${allt ? "rotate-180" : ""}`} aria-hidden="true" />
        </span>
      </button>
      <ol className="flex flex-col">
        {synd.map((s) => {
          const nr = l.skref.indexOf(s) + 1, op = nu === s.id;
          return (
            <li key={s.id} className="border-t border-white/8 first:border-t-0">
              <button type="button" data-skref={s.id} aria-expanded={op} className="flex min-h-11 w-full items-center gap-2 text-left" onClick={() => { setAllt(true); setOpid(op && opid ? null : s.id); }}>
                <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${s.lokid ? "bg-[#0f766e] text-white" : op ? "bg-[#FE653F] text-[#1a0d08]" : "bg-white/12 text-stone-300"}`}>
                  {s.lokid ? <Check className="size-3.5" aria-label="Lokið" /> : nr}
                </span>
                <span className={`flex-1 text-[13px] ${op ? "font-semibold text-white" : "text-stone-300"}`}>{s.heiti}</span>
                {s.valkvaett && !s.lokid ? <span className="text-[12px] text-stone-400">má sleppa</span> : null}
              </button>
              {op ? (
                <div className="flex flex-col gap-2 pb-3">
                  {mal && s.id === "grunnur" ? null : <p className="text-[12.5px] leading-snug text-stone-300">{s.texti}</p>}
                  {adgerd[s.id]()}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      <button type="button" data-raunmynd-opna disabled={!h.hus || !ppm} onClick={() => useHusgerd.getState().setRaunmynd(true)} className={`${h.hlutir.length ? ADAL : AUKA} mt-1 disabled:opacity-40`}>
        <Camera className="size-4" aria-hidden="true" />
        Raunsæ mynd
      </button>
    </section>
  );
}
