"use client";

// Raunmyndin í hamnum „Hús og breytingar" (Agnar 25.12.2026: „geturðu reynt að replicatea niðurstöðurnar í live
// TurboPaint"): húsið með vélum, bílum og afgreiðslu, séð úr fjórum áttum, og mynd til að vista. Senan verður til úr borðinu
// (raunmynd-sena.ts) og vélin teiknar hana (raunmynd-vel.ts).

import { Download, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { lesaHusid } from "../../lib/board/husgerd";
import { smidaSenu, type SjonarhornId } from "../../lib/board/raunmynd-sena";
import { raesaRaunmynd, type Raunmyndavel } from "../../lib/board/raunmynd-vel";
import type { BoardObject } from "../../lib/board/types";

export default function HusgerdRaunmynd({ objects, pixelsPerMeter, titill, onClose }: { objects: BoardObject[]; pixelsPerMeter: number | null; titill: string; onClose: () => void }) {
  const sena = useMemo(() => (pixelsPerMeter ? smidaSenu(lesaHusid(objects), pixelsPerMeter) : null), [objects, pixelsPerMeter]);
  const gamur = useRef<HTMLDivElement>(null), vel = useRef<Raunmyndavel | null>(null), loka = useRef(onClose);
  const [horn, setHorn] = useState<SjonarhornId>("yfirlit"), hornNu = useRef<SjonarhornId>("yfirlit");
  const [stada, setStada] = useState<{ texti: string; p: number }>({ texti: "Sæki þrívíddina", p: 0 });
  const [tilbuin, setTilbuin] = useState(false), [vistar, setVistar] = useState(false), [villa, setVilla] = useState<string | null>(null);
  useEffect(() => {
    loka.current = onClose;
  });

  useEffect(() => {
    const el = gamur.current;
    if (!el || !sena) return;
    let lifir = true, ro: ResizeObserver | null = null;
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 size-full touch-none cursor-grab";
    canvas.setAttribute("aria-label", "Húsið í raunsærri þrívídd");
    el.append(canvas);
    const simi = Math.min(window.innerWidth, window.innerHeight) < 700 || window.matchMedia("(pointer: coarse)").matches;
    void (async () => {
      try {
        const v = await raesaRaunmynd(canvas, sena, { hamark: simi ? 8e5 : 1.5e6, syni: simi ? 72 : 110, framvinda: (texti, p) => lifir && setStada({ texti, p }) });
        if (!lifir) return v.eyda();
        vel.current = v;
        const k = Math.min(window.devicePixelRatio || 1, 1.5), staerd = () => v.staerd((el.clientWidth || 800) * k, (el.clientHeight || 500) * k);
        staerd();
        v.sjonarhorn(hornNu.current);
        ro = new ResizeObserver(staerd);
        ro.observe(el);
        el.dataset.raunmynd = JSON.stringify({ kassar: sena.kassar.length, likon: sena.likon.length, ljos: sena.ljos.length });
        (window as unknown as { __tpRaunmynd?: Raunmyndavel }).__tpRaunmynd = v;
        setTilbuin(true);
      } catch (e) {
        if (lifir) setVilla(e instanceof Error ? e.message : "Myndin opnaðist ekki.");
      }
    })();

    // Draga = snúa · hjól / klípa = nær og fjær · tveir fingur, hægri takki eða shift = færa
    const bendlar = new Map<number, { x: number; y: number; faera: boolean }>();
    let klipa = 0;
    const nidur = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      bendlar.set(e.pointerId, { x: e.clientX, y: e.clientY, faera: e.button === 2 || e.shiftKey });
      klipa = 0;
      canvas.style.cursor = "grabbing";
    };
    const hreyfa = (e: PointerEvent) => {
      const p = bendlar.get(e.pointerId), v = vel.current;
      if (!p || !v) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (bendlar.size >= 2) {
        const [a, b] = [...bendlar.values()], nu = Math.hypot(a.x - b.x, a.y - b.y);
        if (klipa) v.adra(klipa / Math.max(1, nu));
        klipa = nu;
        v.hlidra(dx / 2, dy / 2);
      } else if (p.faera) v.hlidra(dx, dy);
      else v.draga(dx, dy);
    };
    const upp = (e: PointerEvent) => {
      bendlar.delete(e.pointerId);
      klipa = 0;
      canvas.style.cursor = "grab";
    };
    const hjol = (e: WheelEvent) => {
      e.preventDefault();
      vel.current?.adra(e.deltaY > 0 ? 1.1 : 0.91);
    };
    const samhengi = (e: Event) => e.preventDefault();
    canvas.addEventListener("pointerdown", nidur);
    canvas.addEventListener("pointermove", hreyfa);
    canvas.addEventListener("pointerup", upp);
    canvas.addEventListener("pointercancel", upp);
    canvas.addEventListener("wheel", hjol, { passive: false });
    canvas.addEventListener("contextmenu", samhengi);
    return () => {
      lifir = false;
      ro?.disconnect();
      vel.current?.eyda();
      vel.current = null;
      canvas.remove();
    };
  }, [sena]);

  // Lyklaborðið er gripið á meðan glugginn er opinn, svo flýtilyklar borðsins undir (Delete, W …) kvikni ekki.
  useEffect(() => {
    const lykill = (e: KeyboardEvent) => {
      if (e.key === "Tab" || e.key === "Enter" || e.key === " ") return;
      e.stopImmediatePropagation();
      if (e.key === "Escape") loka.current();
    };
    window.addEventListener("keydown", lykill, true);
    return () => window.removeEventListener("keydown", lykill, true);
  }, []);

  async function vista() {
    const v = vel.current, el = gamur.current;
    if (!v || !el) return;
    setVistar(true);
    try {
      // Sama snið og á skjánum, í fullri breidd fyrir prentun
      const hl = Math.min(2, Math.max(0.6, el.clientWidth / Math.max(1, el.clientHeight))), b = hl >= 1 ? 2400 : Math.round(2000 * hl), h = Math.round(b / hl);
      const blob = await v.mynd(b, h, (p) => setStada({ texti: "Bý til stóra mynd", p }));
      const a = document.createElement("a"), nafn = sena?.sjonarhorn.find((q) => q.id === hornNu.current)?.heiti ?? "mynd";
      a.href = URL.createObjectURL(blob);
      a.download = `${titill} - ${nafn}.jpg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) {
      setVilla(e instanceof Error ? e.message : "Myndin vistaðist ekki.");
    } finally {
      setVistar(false);
    }
  }

  const takki = "min-h-11 rounded-md px-3 text-[13px] font-semibold disabled:opacity-40";
  const vinnur = !villa && (!tilbuin || vistar || stada.p < 1);
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#14120f]" role="dialog" aria-modal="true" aria-label="Raunsæ mynd af húsinu">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 text-stone-100">
        <h2 className="order-1 min-w-0 flex-1 truncate text-[14px] font-bold">{titill}</h2>
        <div className="order-3 flex w-full flex-wrap gap-2 sm:order-1 sm:w-auto">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Sjónarhorn">
            {sena?.sjonarhorn.map((q) => (
              <button
                key={q.id}
                type="button"
                data-raunmynd-horn={q.id}
                aria-pressed={horn === q.id}
                disabled={vistar}
                className={`${takki} ${horn === q.id ? "bg-[#FE653F] text-[#1a0d08]" : "bg-white/10 text-stone-100 hover:bg-white/20"}`}
                onClick={() => {
                  hornNu.current = q.id;
                  setHorn(q.id);
                  vel.current?.sjonarhorn(q.id);
                }}
              >
                {q.heiti}
              </button>
            ))}
          </div>
        </div>
        <button type="button" data-raunmynd-vista disabled={!tilbuin || vistar} className={`${takki} order-2 flex items-center gap-1.5 bg-white text-stone-900 hover:bg-stone-200`} onClick={() => void vista()}>
          <Download className="size-4" aria-hidden="true" />
          Vista mynd
        </button>
        <button type="button" aria-label="Loka mynd" className="order-2 flex size-11 items-center justify-center rounded-md text-stone-200 hover:bg-white/10 sm:order-3" onClick={onClose}>
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div ref={gamur} className="relative min-h-0 flex-1 overflow-hidden">
        {!sena ? <p className="p-6 text-sm text-stone-300">Teiknaðu útlínu hússins fyrst.</p> : null}
        {villa ? <p className="absolute inset-x-0 top-0 z-10 bg-[#14120f] p-6 text-sm text-red-300">{villa}</p> : null}
        {vinnur && sena ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center" role="status">
            <div className="w-56 rounded-lg bg-[#14120f]/85 px-3 py-2 text-center text-[12.5px] font-medium text-stone-100">
              {stada.texti || "Teikna"}
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/20">
                <div className="h-full bg-[#FE653F]" style={{ width: `${Math.round(stada.p * 100)}%` }} />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
