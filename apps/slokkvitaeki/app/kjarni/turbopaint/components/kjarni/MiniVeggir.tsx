"use client";

import { eydaVeggjum } from "../../lib/board/veggja-ritill-adgerdir";
import { useBoardStore } from "../../lib/board/store";
import { erVeggur, VEGG_LITIR } from "../../lib/board/veggja-leidretting";
import { useVeggjaRitill } from "../../lib/board/veggja-ritill-stada";
import type { VeggAfbrigdi, VeggTegund } from "../../lib/board/teikning-veggir";

const veggir: { texti: string; tegund: VeggTegund; afbrigdi?: VeggAfbrigdi }[] = [
  { texti: "Svalaveggur", tegund: "svalir" },
  { texti: "Lágur veggur", tegund: "svalir", afbrigdi: "lagur" },
  { texti: "Hurð", tegund: "hurd" },
  { texti: "Glerveggur", tegund: "gler" },
  { texti: "Gluggi", tegund: "gler", afbrigdi: "gluggi" },
];

const takki = "min-h-11 rounded-md border border-[#455977] px-1.5 text-xs font-semibold text-white aria-pressed:border-sky-300 aria-pressed:bg-sky-900";

export function MiniVeggir({ tilbuid, vistar, vista, passa }: {
  tilbuid: boolean;
  vistar: boolean;
  vista: () => void;
  passa: () => void;
}) {
  const tegund = useVeggjaRitill((s) => s.tegund);
  const afbrigdi = useVeggjaRitill((s) => s.afbrigdi);
  const virkur = useVeggjaRitill((s) => s.virkur);
  const tol = useVeggjaRitill((s) => s.tol);
  const tool = useBoardStore((s) => s.tool);
  const selected = useBoardStore((s) => s.selectedIds);
  const objects = useBoardStore((s) => s.objects);
  const valdir = objects.filter(erVeggur).filter((o) => selected.includes(o.id));
  const litur = valdir[0]?.stroke ?? "#dc2626";

  function velja(t: VeggTegund, a?: VeggAfbrigdi) {
    const r = useVeggjaRitill.getState();
    r.rjufaKedju();
    useBoardStore.getState().setSelected([]);
    r.kveikja("teikna");
    r.setTegund(t);
    useVeggjaRitill.setState({ afbrigdi: a });
  }

  return (
    <footer className="shrink-0 border-t border-[#344765] bg-[#10233a] p-2 pb-[max(.5rem,env(safe-area-inset-bottom))]" aria-label="Veggir og op">
      <fieldset disabled={!tilbuid || vistar} className="m-0 grid min-w-0 grid-cols-4 gap-1 border-0 p-0 disabled:opacity-50">
        <legend className="sr-only">Velja veggjategund</legend>
        <button type="button" className={takki} aria-pressed={virkur && tol === "teikna" && tegund === "veggur"}
          onClick={() => velja("veggur")}>
          <span className="mx-auto mb-1 block w-7 border-t-2" style={{ borderColor: VEGG_LITIR.veggur }} />
          Venjulegur
        </button>
        <label className={takki + " flex min-w-0 flex-col justify-center border-red-400 px-0 text-center"}>
          <span className="text-[10px]">Eldvarnarveggur</span>
          <select aria-label="Eldflokkur" className="w-full bg-[#10233a] px-0 text-center text-xs"
            value={virkur && tol === "teikna" && (tegund === "ei30" || tegund === "ei60") ? tegund : ""}
            onChange={(e) => { if (e.target.value === "ei30" || e.target.value === "ei60") velja(e.target.value); }}>
            <option value="" disabled>Veldu EI</option>
            <option value="ei30">EI-30</option>
            <option value="ei60">EI-60</option>
          </select>
        </label>
        {veggir.map(({ texti, tegund: t, afbrigdi: a }) => (
          <button key={texti} type="button" className={takki} aria-pressed={virkur && tol === "teikna" && tegund === t && afbrigdi === a}
            onClick={() => velja(t, a)}>
            <span className={"mx-auto mb-1 block w-7 border-t-2 " + (a === "lagur" ? "border-dashed" : "")}
              style={{ borderColor: VEGG_LITIR[t] }} />
            {texti}
          </button>
        ))}
        <label className={takki + " flex flex-col items-center justify-center gap-0.5"}>
          <input type="color" aria-label="Litur valins veggjar" disabled={!valdir.length}
            className="h-5 w-7 disabled:opacity-40" value={/^#[\da-f]{6}$/i.test(litur) ? litur : "#dc2626"}
            onChange={(e) => {
              const stroke = e.target.value;
              useBoardStore.getState().updateObjects(valdir.map((o) => o.id), (o) => erVeggur(o) ? { ...o, stroke } : o);
            }} />
          Litur
        </label>
      </fieldset>
      <p className="my-1 text-center text-xs text-slate-200">
        {virkur && tol === "teikna" ? "Dragðu frá upphafi að enda." : "Veldu vegg til að færa enda eða breyta lit."}
      </p>
      <div className="grid grid-cols-6 gap-1">
        <button type="button" disabled={!tilbuid || vistar} className={takki} aria-pressed={virkur && tol === "velja"}
          onClick={() => useVeggjaRitill.getState().kveikja("velja")}>Velja</button>
        <button type="button" disabled={!tilbuid || vistar} className={takki} aria-pressed={!virkur && tool === "hand"}
          onClick={() => {
            useVeggjaRitill.getState().slokkva();
            useBoardStore.getState().setTool("hand");
          }}>Færa</button>
        <button type="button" disabled={!tilbuid || vistar} className={takki} onClick={passa}>Passa</button>
        <button type="button" disabled={!tilbuid || vistar} className={takki}
          onClick={() => {
            useVeggjaRitill.getState().rjufaKedju();
            useBoardStore.getState().undo();
          }}>↶<span className="sr-only">Afturkalla</span></button>
        <button type="button" disabled={!tilbuid || vistar || !valdir.length} className={takki + " disabled:opacity-40"}
          onClick={() => eydaVeggjum(valdir.map((o) => o.id))}>Eyða</button>
        <button type="button" data-vista-uttekt-bordi className="min-h-11 rounded-md bg-[#bd490f] px-1 text-xs font-bold text-white disabled:opacity-50"
          disabled={!tilbuid || vistar} onClick={vista}>{vistar ? "Vistar…" : "Vista"}</button>
      </div>
    </footer>
  );
}
