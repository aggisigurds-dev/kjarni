"use client";

// Leiðin til baka í Slökkvitæki-appið (24.12.2026). TurboPaint opnast í nýjum flipa úr Teikning-glugganum og engin leið var til
// baka: í síma þurfti að finna flipann sjálfur, og óvistaðar breytingar fóru aldrei í úttektina án þess að neitt segði frá því.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { APPID, appGluggi } from "../../lib/board/app-bru";
import { useSkodun } from "../../lib/board/skodun";
import { useBoardStore } from "../../lib/board/store";
import { erOvistadIUttekt, useUttektVistad } from "../../lib/board/uttekt-vistad";

/** Er eitthvað á borðinu sem úttektin fær ekki nema ýtt sé á „Vista í úttekt"? */
function useOvistadIUttekt(bord: string | null) {
  const objects = useBoardStore((s) => s.objects);
  const grunnur = useSkodun((s) => s.grunnur);
  const vistad = useUttektVistad();
  const [opnun, setOpnun] = useState<{ bord: string | null; objects: unknown } | null>(null);
  useEffect(() => {
    if (opnun?.bord !== bord) setOpnun({ bord, objects: useBoardStore.getState().objects });
  }, [bord, opnun]);
  return erOvistadIUttekt(objects, vistad, bord, grunnur, opnun && opnun.bord === bord ? opnun.objects : null);
}

export function TilBakaIApp({ companyId, myndId, vista }: { companyId: number | null; /** tengda myndin: auðkenni borðsins hér */ myndId: string | null; vista: () => Promise<{ ok: boolean }> }) {
  const ovistad = useOvistadIUttekt(myndId);
  const [spyr, setSpyr] = useState(false);
  const [gengur, setGengur] = useState(false);
  const ok = useRef<HTMLButtonElement>(null);
  const takki = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (spyr) ok.current?.focus();
  }, [spyr]);
  if (!companyId) return null;

  const fara = () => {
    const app = appGluggi();
    if (app && app !== window.parent) {
      // Flipinn sem opnaði okkur er enn opinn: þessi lokast og sá fyrri kemur fram, með teikninguna opna
      try {
        app.focus();
      } catch {
        /* vafrinn leyfir það ekki alltaf; lokunin dugar */
      }
      window.close();
    }
    window.setTimeout(() => {
      if (!window.closed) window.location.assign(`${APPID}/#company/${companyId}`);
    }, 250);
  };

  return (
    <>
      <button ref={takki} type="button" className="tp-tengi tp-til-baka" onClick={() => (ovistad ? setSpyr(true) : fara())} aria-label="Til baka í Slökkvitæki-appið">
        ← Slökkvitæki
      </button>
      {/* Út úr stikunni: hún er stækkuð (zoom) og spurningin varð þá tvöfalt stækkuð í síma */}
      {spyr ? createPortal(
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Óvistaðar breytingar" onKeyDown={(e) => e.key === "Escape" && setSpyr(false)}>
          <div className="tp-ui-scale w-full max-w-sm rounded-xl border border-white/10 bg-[#1b1a18] p-4 text-stone-100 shadow-2xl">
            <div className="text-[15px] font-semibold">Breytingarnar eru ekki komnar í úttektina</div>
            <p className="mt-1.5 text-[13px] leading-snug text-stone-300">Teikningin í appinu sýnir þær fyrst þegar þær eru vistaðar þangað.</p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                ref={ok}
                type="button"
                disabled={gengur}
                className="min-h-12 rounded-lg bg-[#FE653F] px-4 text-[14px] font-semibold text-[#1b1a18] disabled:opacity-60"
                onClick={async () => {
                  setGengur(true);
                  const r = await vista();
                  setGengur(false);
                  setSpyr(false);
                  if (r.ok) fara();
                }}
              >
                {gengur ? "Vista…" : "Vista í úttekt og fara til baka"}
              </button>
              <button type="button" className="min-h-12 rounded-lg bg-white/10 px-4 text-[14px]" onClick={fara}>
                Fara án þess að vista
              </button>
              <button type="button" className="min-h-12 rounded-lg px-4 text-[14px] text-stone-300" onClick={() => setSpyr(false)}>
                Halda áfram að teikna
              </button>
            </div>
          </div>
        </div>,
        takki.current?.closest(".tp-root") ?? document.body
      ) : null}
    </>
  );
}
