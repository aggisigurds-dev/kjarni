"use client";

// Hamurinn „Hús og breytingar" (Agnar 25.12.2026): frí lofthæð, milliloft, brunaveggir sem hækka um flokk og stærð
// brunahólfsins, reiknað af því sem er teiknað á borðið. Hægra spjaldið; þrívíddin er í HusgerdThrividd. Reiknikjarninn og
// reglurnar með greinanúmerum eru í lib/board/husgerd.ts.

import { AlertTriangle, Box, Calculator, Check, Plus, RotateCw, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  ALAG_REGLUR,
  BILAR,
  EI_FLOKKAR,
  EI_LITIR,
  LAGMARKS_LOFTHAED,
  PALLUR_ER_HAED_M2,
  VINNUBIL,
  bilKemstInn,
  bilMal,
  bilTexti,
  butarLinu,
  eiHeiti,
  eiSamantekt,
  friHaed,
  holfMal,
  hornABordi,
  innkeyrslur,
  lesaHusid,
  lesaTolu,
  loftMal,
  skorunVidKassa,
  tala,
  veggMal,
  type Alag,
  type BilTegund,
  type BillObj,
  type EiFlokkur,
  type HusGerd,
  type HusHlutur,
  type Husid,
  type LoftObj,
  type OpObj,
  type Stada,
  type VeggObj,
} from "../../lib/board/husgerd";
import { LEIDBEINING, baetaBil, baetaInnkeyrslu, bilaKassi, byrjaTeikningu, haettaTeikningu, useHusgerd } from "../../lib/board/husgerd-stada";
import { useBoardStore } from "../../lib/board/store";
import type { BoardObject } from "../../lib/board/types";
import { HusgerdLeidsogn } from "./HusgerdLeidsogn";
import { InnrettingSpjald } from "./InnrettingSpjald";

const STODUR: { id: Stada; texti: string }[] = [
  { id: "til", texti: "Er fyrir" },
  { id: "nytt", texti: "Nýtt" },
  { id: "burt", texti: "Fer" },
];

function breyta(id: string, husgerd: HusHlutur, auka: Partial<BoardObject> = {}) {
  useBoardStore.getState().patchObject(id, { husgerd, ...auka } as Partial<BoardObject>);
}

/** Tölureitur í metrum: komma eða punktur, vistast þegar reiturinn er yfirgefinn eða Enter er slegið. */
function Metrar({ heiti, gildi, onGildi, tomt }: { heiti: string; gildi: number | null; onGildi: (n: number | null) => void; tomt?: string }) {
  const [texti, setTexti] = useState<string | null>(null);
  const synt = texti ?? (gildi == null ? "" : tala(gildi));
  const ljuka = () => {
    if (texti == null) return;
    const n = lesaTolu(texti);
    if (n != null && n >= 0 && n < 100) onGildi(n);
    else if (!texti.trim() && tomt) onGildi(null);
    setTexti(null);
  };
  return (
    <label className="flex min-h-9 items-center justify-between gap-2 text-[12.5px] text-stone-300">
      <span>{heiti}</span>
      <span className="flex items-center gap-1">
        <input
          inputMode="decimal"
          aria-label={heiti}
          value={synt}
          placeholder={tomt}
          onChange={(e) => setTexti(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={ljuka}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          className="h-9 w-[68px] rounded-md border border-white/15 bg-white/6 px-2 text-right text-[13px] text-white tabular-nums outline-none placeholder:text-stone-500 focus-visible:border-[#FE653F]"
        />
        <span className="w-3 text-stone-400">m</span>
      </span>
    </label>
  );
}

function Kafli({ titill, hnappur, children }: { titill: string; hnappur?: ReactNode; children?: ReactNode }) {
  return (
    <section className="border-t border-white/8 py-3 first:border-t-0 first:pt-0">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold text-white">{titill}</h3>
        {hnappur}
      </div>
      {children}
    </section>
  );
}

function Teikna({ gerd, texti }: { gerd: HusGerd; texti: string }) {
  return (
    <button
      type="button"
      data-husgerd-teikna={gerd}
      onClick={() => byrjaTeikningu(gerd)}
      className="flex min-h-9 items-center gap-1 rounded-md border border-white/15 bg-white/6 px-2 text-[12px] font-medium text-stone-100 hover:bg-white/12"
    >
      <Plus className="size-3.5" aria-hidden="true" />
      {texti}
    </button>
  );
}

function Lina({ a, b, sterk }: { a: ReactNode; b: ReactNode; sterk?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-2 py-0.5 text-[12.5px] ${sterk ? "font-semibold text-white" : "text-stone-300"}`}>
      <span>{a}</span>
      <span className="shrink-0 text-right whitespace-nowrap tabular-nums">{b}</span>
    </div>
  );
}

function Mat({ gott, children }: { gott: boolean; children: ReactNode }) {
  return (
    <p className={`flex items-start gap-1.5 pt-1 text-[12px] leading-snug ${gott ? "text-emerald-300" : "text-amber-300"}`}>
      {gott ? <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> : <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </p>
  );
}

function StoduVal({ gildi, onVal }: { gildi: Stada; onVal: (s: Stada) => void }) {
  return (
    <div className="mb-1 flex gap-1" role="group" aria-label="Staða">
      {STODUR.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={gildi === s.id}
          onClick={() => onVal(s.id)}
          className={`min-h-9 flex-1 rounded-md text-[12px] font-medium ${gildi === s.id ? "bg-[#0f766e] text-white" : "bg-white/6 text-stone-300 hover:bg-white/12"}`}
        >
          {s.texti}
        </button>
      ))}
    </div>
  );
}

function Loft({ o, hus, ppm }: { o: LoftObj; hus: ReturnType<typeof lesaHusid>["hus"]; ppm: number }) {
  const r = o.husgerd;
  const m = loftMal(o, hus, ppm);
  const pallur = r.hlutverk === "milliloft";
  const valid = useBoardStore((s) => s.selectedIds.includes(o.id));
  // Það sem er fyrir í húsinu er ein lína; málin opnast þegar pallurinn er valinn. Nýtt milliloft er alltaf opið.
  const opid = valid || r.stada === "nytt";
  return (
    <div className={`mt-2 rounded-md border p-2 ${valid ? "border-[#FE653F]" : "border-white/10"} bg-white/4`} data-husgerd-loft={o.id}>
      <button type="button" className="flex min-h-9 w-full items-center justify-between text-left" aria-expanded={opid} onClick={() => useBoardStore.getState().setSelected(valid ? [] : [o.id])}>
        <span className="text-[12.5px] font-semibold text-white">{o.name}</span>
        <span className="shrink-0 text-right text-[12.5px] text-stone-200 tabular-nums">
          {tala(m.m2, 0)} m²{opid ? "" : <span className="block text-[11.5px] text-stone-400">{r.stada === "burt" ? "fer" : `undir ${tala(m.undir)} m`}</span>}
        </span>
      </button>
      {!opid ? null : <>
      {pallur ? <StoduVal gildi={r.stada} onVal={(stada) => breyta(o.id, { ...r, stada })} /> : null}
      <Metrar heiti="Gólf í hæð" gildi={r.golf} onGildi={(n) => n != null && breyta(o.id, { ...r, golf: n })} />
      <Metrar heiti="Þykkt gólfs" gildi={r.thykkt} onGildi={(n) => n != null && breyta(o.id, { ...r, thykkt: n })} />
      <Lina a="Frí hæð undir" b={`${tala(m.undir)} m`} sterk />
      {pallur && m.yfir ? (
        <>
          {m.yfir.undirBitum ? <Lina a="Ofan á, undir bita" b={bilTexti(m.yfir.undirBitum, 2)} sterk /> : null}
          <Lina a={m.yfir.undirBitum ? "Ofan á, milli bita" : "Frí hæð ofan á"} b={bilTexti(m.yfir.milliBita, 2)} sterk={!m.yfir.undirBitum} />
          {r.stada === "nytt" ? (
            <Mat gott={m.undirNaegir && m.yfirNaegir}>
              {m.undirNaegir && m.yfirNaegir
                ? `Nær ${tala(LAGMARKS_LOFTHAED)} m undir og ofan á.`
                : `Nær ekki ${tala(LAGMARKS_LOFTHAED)} m ${!m.undirNaegir && !m.yfirNaegir ? "undir né ofan á" : m.undirNaegir ? "ofan á" : "undir"}, sem vinnurými þarf.`}
            </Mat>
          ) : null}
        </>
      ) : null}
      </>}
    </div>
  );
}

function FlokksVal({ heiti, gildi, onVal }: { heiti: string; gildi: EiFlokkur; onVal: (f: EiFlokkur) => void }) {
  return (
    <label className="flex flex-1 flex-col gap-0.5 text-[11.5px] text-stone-400">
      {heiti}
      <select
        value={gildi}
        onChange={(e) => onVal(Number(e.target.value) as EiFlokkur)}
        className="h-9 rounded-md border border-white/15 bg-[#1b1e29] px-1.5 text-[12.5px] text-white"
      >
        {EI_FLOKKAR.map((f) => (
          <option key={f} value={f}>
            {eiHeiti(f)}
          </option>
        ))}
      </select>
    </label>
  );
}

function ValinnVeggur({ o, hus, ppm }: { o: VeggObj; hus: ReturnType<typeof lesaHusid>["hus"]; ppm: number }) {
  const r = o.husgerd;
  const m = veggMal(o, hus, ppm);
  const setja = (n: typeof r) => breyta(o.id, n, { stroke: EI_LITIR[n.verdur || n.nu] } as Partial<BoardObject>);
  return (
    <div className="mt-2 rounded-md border border-[#FE653F] bg-white/4 p-2">
      <Lina a={o.name} b={`${tala(m.lengd, 1)} m · ${tala(m.m2, 0)} m²`} sterk />
      <div className="mt-1 flex gap-2">
        <FlokksVal heiti="Í dag" gildi={r.nu} onVal={(nu) => setja({ ...r, nu })} />
        <FlokksVal heiti="Verður" gildi={r.verdur} onVal={(verdur) => setja({ ...r, verdur })} />
      </div>
      <Metrar heiti="Neðri brún" gildi={r.fra ?? 0} onGildi={(n) => setja({ ...r, fra: n ?? 0 })} />
      <Metrar heiti="Efri brún" gildi={r.upp ?? null} tomt="í þak" onGildi={(n) => setja({ ...r, upp: n })} />
    </div>
  );
}

const BIL_TEGUNDIR = Object.keys(BILAR) as BilTegund[];

function ValinHurd({ o, ppm }: { o: OpObj; ppm: number }) {
  const r = o.husgerd;
  const b = butarLinu(o)[0];
  const breidd = b ? Math.hypot(b.bx - b.ax, b.by - b.ay) / ppm : 0;
  /** Breiddin breytist um miðju, svo hurðin situr áfram á sínum stað. */
  const breidka = (n: number) => {
    if (!b || !(n > 0.5) || !breidd) return;
    const k = n / breidd, mx = (b.ax + b.bx) / 2, my = (b.ay + b.by) / 2, dx = (b.bx - b.ax) * k, dy = (b.by - b.ay) * k;
    breyta(o.id, r, { x: mx - dx / 2, y: my - dy / 2, points: [0, 0, dx, dy] } as Partial<BoardObject>);
  };
  return (
    <div className="mt-2 rounded-md border border-[#FE653F] bg-white/4 p-2">
      <p className="pb-1 text-[12.5px] font-semibold text-white">{o.name}</p>
      <StoduVal gildi={r.stada ?? "til"} onVal={(stada) => breyta(o.id, { ...r, stada })} />
      <Metrar heiti="Breidd ops" gildi={breidd} onGildi={(n) => n && breidka(n)} />
      <Metrar heiti="Hæð ops" gildi={r.haed} onGildi={(n) => n && breyta(o.id, { ...r, haed: n })} />
    </div>
  );
}

function ValinnBill({ o, h, ppm }: { o: BillObj; h: Husid; ppm: number }) {
  const r = o.husgerd, t = BILAR[r.tegund];
  const m = bilMal(o, h, ppm);
  const setja = (tegund: BilTegund, stefna: number) =>
    breyta(o.id, { gerd: "bill", tegund, stefna: (stefna % 360) as typeof r.stefna }, { ...bilaKassi(o, tegund, stefna, ppm), rotation: 0, ...(o.name === t.heiti ? { name: BILAR[tegund].heiti } : {}) } as Partial<BoardObject>);
  return (
    <div className="mt-2 rounded-md border border-[#FE653F] bg-white/4 p-2">
      <div className="flex gap-2">
        <select
          aria-label="Tegund bíls"
          value={r.tegund}
          onChange={(e) => setja(e.target.value as BilTegund, r.stefna)}
          className="h-9 flex-1 rounded-md border border-white/15 bg-[#1b1e29] px-1.5 text-[12.5px] text-white"
        >
          {BIL_TEGUNDIR.map((x) => (
            <option key={x} value={x}>
              {BILAR[x].heiti}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setja(r.tegund, r.stefna + 90)} className="flex min-h-9 items-center gap-1 rounded-md border border-white/15 bg-white/6 px-2 text-[12px] font-medium text-stone-100 hover:bg-white/12">
          <RotateCw className="size-3.5" aria-hidden="true" />
          Snúa
        </button>
      </div>
      <Lina a="Lengd × breidd × hæð" b={`${tala(t.lengd, 1)} × ${tala(t.breidd, 1)} × ${tala(t.haed, 1)} m`} />
      {Number.isFinite(m.friHaed) ? <Lina a="Frí hæð yfir honum" b={`${tala(m.friHaed)} m`} /> : null}
      {m.naesti != null ? <Lina a="Í næsta bíl" b={`${tala(m.naesti, 1)} m`} /> : null}
    </div>
  );
}

/** Innkeyrsluhurðir og bílar: hvað er komið, hvað rekst á, og takkar sem setja næstu hurð og næsta bíl á lausan stað. */
function Innkeyrsla({ h, ppm, validOp, valinnBill }: { h: Husid; ppm: number; validOp?: OpObj; valinnBill?: BillObj }) {
  const inn = innkeyrslur(h, ppm);
  const nyjar = inn.filter((i) => i.stada === "nytt").length;
  const bilar = h.bilar.map((b) => bilMal(b, h, ppm, inn));
  const vandi: string[] = [];
  for (const i of inn) {
    if (i.undir && !bilKemstInn("jeppi", i)) vandi.push(`${i.undir.name} liggur yfir hurð. Þar eru ${tala(i.friHaed)} m undir, ${bilKemstInn("folksbill", i) ? "nóg fyrir fólksbíl en ekki jeppa." : "of lágt fyrir bíl."}`);
  }
  const telja = (n: number, eitt: string, fleiri: string) => n && vandi.push(n === 1 ? `1 bíll ${eitt}` : `${n} bílar ${fleiri}`);
  telja(bilar.filter((b) => !b.inni).length, "stendur út úr rýminu.", "standa út úr rýminu.");
  telja(bilar.filter((b) => !b.haedNaegir).length, "rekst upp undir.", "rekast upp undir.");
  telja(bilar.filter((b) => !b.hurdir).length, "kemst ekki um neina hurð.", "komast ekki um neina hurð.");
  telja(bilar.filter((b) => b.naesti != null && b.naesti < VINNUBIL - 0.05).length, `er nær næsta bíl en ${tala(VINNUBIL, 0)} m.`, `eru nær næsta bíl en ${tala(VINNUBIL, 0)} m.`);
  const takki = "flex min-h-9 items-center gap-1 rounded-md border border-white/15 bg-white/6 px-2 text-[12px] font-medium text-stone-100 hover:bg-white/12 disabled:opacity-40";
  return (
    <Kafli
      titill="Innkeyrsla"
      hnappur={
        <button type="button" data-husgerd-innkeyrsla disabled={!h.hus} className={takki} onClick={() => baetaInnkeyrslu() || toast.message("Hvergi er laust bil á útveggnum. Teiknaðu hurðina með „Hurð“.")}>
          <Plus className="size-3.5" aria-hidden="true" />
          Innkeyrsluhurð
        </button>
      }
    >
      {inn.length ? <Lina a="Innkeyrsluhurðir" b={nyjar ? `${inn.length}, þar af ${nyjar} ${nyjar === 1 ? "ný" : "nýjar"}` : inn.length} sterk /> : null}
      {bilar.length ? <Lina a="Bílar inni" b={bilar.length} sterk /> : null}
      <div className="flex flex-wrap gap-1.5 pt-1.5" role="group" aria-label="Bæta við bíl">
        {BIL_TEGUNDIR.map((t) => (
          <button key={t} type="button" data-husgerd-bill={t} disabled={!inn.length} className={takki} onClick={() => baetaBil(t) || toast.message(`${BILAR[t].heiti} kemst hvergi fyrir innan við hurð sem er laus.`)}>
            <Plus className="size-3.5" aria-hidden="true" />
            {BILAR[t].heiti}
          </button>
        ))}
      </div>
      {valinnBill ? <ValinnBill key={valinnBill.id} o={valinnBill} h={h} ppm={ppm} /> : null}
      {validOp ? <ValinHurd key={validOp.id} o={validOp} ppm={ppm} /> : null}
      {vandi.map((v) => (
        <Mat key={v} gott={false}>{v}</Mat>
      ))}
      {bilar.length && !vandi.length ? <Mat gott>Allir komast inn og {tala(VINNUBIL, 0)} m eða meira er á milli þeirra.</Mat> : null}
    </Kafli>
  );
}

export function HusgerdHamSpjald() {
  const objects = useBoardStore((s) => s.objects);
  const ppm = useBoardStore((s) => s.pixelsPerMeter);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const bida = useHusgerd((s) => s.bida);
  const h = useMemo(() => lesaHusid(objects), [objects]);

  if (!ppm) {
    return (
      <div className="max-h-[70%] shrink-0 overflow-y-auto border-b border-white/8 px-4 py-3" data-husgerd-spjald>
        <HusgerdLeidsogn h={h} />
      </div>
    );
  }

  const r = h.hus?.husgerd ?? null;
  const fri = h.hus ? friHaed(h.hus, h.holf ?? h.hus, ppm) : null;
  const hm = holfMal(h, ppm);
  const ei = eiSamantekt(h, ppm);
  const pallar = h.loft.filter((l) => l.husgerd.hlutverk === "milliloft");
  const haedir = h.loft.filter((l) => l.husgerd.hlutverk === "haed");
  // Hluti rýmisins er undir næstu hæð: þar er lofthæðin miklu minni en undir þakinu.
  const undirHaed = hm && hm.haedYfir > 0.5 ? Math.min(...haedir.filter((l) => skorunVidKassa(hornABordi(h.holf!), l) > 0).map((l) => l.husgerd.golf - l.husgerd.thykkt)) : 0;
  const valinn = h.veggir.find((v) => selectedIds.includes(v.id));
  const validOp = h.op.find((v) => selectedIds.includes(v.id));
  const valinnBill = h.bilar.find((v) => selectedIds.includes(v.id));
  const regla = h.holf ? ALAG_REGLUR[h.holf.husgerd.alag] : null;
  const vantarFlokk = regla ? ei.filter((g) => g.verdur < regla.ei) : [];

  return (
    <div className={`${selectedIds.length ? "max-h-[62%] shrink-0" : "min-h-0 flex-[40]"} overflow-y-auto border-b border-white/8 px-4 py-3`} data-husgerd-spjald>
      {bida ? (
        <div className="mb-3 flex items-start gap-2 rounded-md bg-[#FE653F] p-2 text-[12.5px] leading-snug font-medium text-[#1a0d08]">
          <span className="flex-1">{LEIDBEINING[bida]}</span>
          <button type="button" aria-label="Hætta við" className="-m-1 p-1" onClick={() => { haettaTeikningu(); useBoardStore.getState().setTool("select"); }}>
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <HusgerdLeidsogn h={h} />

      <button
        type="button"
        data-husgerd-3d
        disabled={!h.hus}
        onClick={() => useHusgerd.getState().setThrividd(true)}
        className="mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-white/6 text-[13px] font-semibold text-stone-100 hover:bg-white/12 disabled:opacity-40"
      >
        <Box className="size-4" aria-hidden="true" />
        Hæðir og brunaveggir í 3D
      </button>
      <a
        href="/kjarni/apex-constructions"
        target="_blank"
        rel="noopener"
        className="mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-white/6 text-[13px] font-semibold text-stone-100 hover:bg-white/12"
      >
        <Calculator className="size-4" aria-hidden="true" />
        Kostnaður og efnislisti
      </a>

      <Kafli titill="Lofthæð" hnappur={h.hus ? null : <Teikna gerd="hus" texti="Útlína húss" />}>
        {r && h.hus && fri ? (
          <>
            {h.holf ? <p className="text-[12px] text-stone-400">{h.holf.name}</p> : null}
            {fri.undirBitum ? <Lina a="Undir bita" b={bilTexti(fri.undirBitum)} sterk /> : null}
            <Lina a={fri.undirBitum ? "Milli bita" : "Frí hæð"} b={bilTexti(fri.milliBita)} sterk={!fri.undirBitum} />
            {undirHaed ? <Lina a={`Undir efri hæð, ${tala(hm!.haedYfir, 0)} m²`} b={`${tala(undirHaed)} m`} sterk /> : null}
            <details className="mt-1">
              <summary className="min-h-9 cursor-pointer py-2 text-[12.5px] font-medium text-stone-200">Mál af sniði</summary>
              <p className="pb-1 text-[11.5px] leading-snug text-stone-400">Salarhæð er gólf að efri brún þaks, eins og í skráningartöflu.</p>
              <Metrar heiti="Salarhæð við vegg" gildi={r.vegghaed} onGildi={(n) => n && breyta(h.hus!.id, { ...r, vegghaed: n })} />
              <Metrar heiti="Salarhæð í mæni" gildi={r.maenir} onGildi={(n) => n && breyta(h.hus!.id, { ...r, maenir: n })} />
              <Metrar heiti="Þykkt þaks" gildi={r.thak} onGildi={(n) => n != null && breyta(h.hus!.id, { ...r, thak: n })} />
              <label className="flex min-h-9 items-center justify-between text-[12.5px] text-stone-300">
                Bitar undir þaki
                <input
                  type="checkbox"
                  className="size-5"
                  checked={!!r.bitar}
                  onChange={(e) => breyta(h.hus!.id, { ...r, bitar: e.target.checked ? { vidVegg: Math.max(0, r.vegghaed - 1), iMaeni: Math.max(0, r.maenir - 0.8) } : null })}
                />
              </label>
              {r.bitar ? (
                <>
                  <Metrar heiti="Undir bita við vegg" gildi={r.bitar.vidVegg} onGildi={(n) => n != null && breyta(h.hus!.id, { ...r, bitar: { ...r.bitar!, vidVegg: n } })} />
                  <Metrar heiti="Undir bita í mæni" gildi={r.bitar.iMaeni} onGildi={(n) => n != null && breyta(h.hus!.id, { ...r, bitar: { ...r.bitar!, iMaeni: n } })} />
                  <Metrar heiti="Bil milli bita" gildi={r.bitabil ?? null} tomt="–" onGildi={(n) => breyta(h.hus!.id, { ...r, bitabil: n ?? undefined })} />
                </>
              ) : null}
              <div className="pt-2">
                <Teikna gerd="hus" texti="Teikna útlínuna aftur" />
              </div>
            </details>
          </>
        ) : (
          <p className="text-[12.5px] leading-snug text-stone-400">Teiknaðu útlínu hússins og skráðu hæðirnar af sniðinu.</p>
        )}
      </Kafli>

      <Kafli titill="Milliloft" hnappur={<Teikna gerd="milliloft" texti="Milliloft" />}>
        {pallar.map((o) => (
          <Loft key={o.id} o={o} hus={h.hus} ppm={ppm} />
        ))}
      </Kafli>

      <Innkeyrsla h={h} ppm={ppm} validOp={validOp} valinnBill={valinnBill} />

      <InnrettingSpjald h={h} ppm={ppm} valdir={selectedIds} />

      <Kafli titill="Brunaveggir" hnappur={<Teikna gerd="veggur" texti="Veggur" />}>
        {ei.map((g) => (
          <div key={`${g.nu}-${g.verdur}`} className="py-1">
            <button
              type="button"
              className="flex min-h-9 w-full items-center gap-2 text-left"
              title="Velja þessa veggi á teikningunni"
              onClick={() => useBoardStore.getState().setSelected(g.veggir.map((v) => v.id))}
            >
              <span className="h-1.5 w-5 shrink-0 rounded-full" style={{ background: EI_LITIR[g.verdur || g.nu] }} aria-hidden="true" />
              <span className={`flex-1 text-[12.5px] ${g.nu === g.verdur ? "text-stone-400" : "font-semibold text-white"}`}>
                {g.nu === g.verdur ? `${eiHeiti(g.nu)} óbreytt` : `${eiHeiti(g.nu)} → ${g.verdur || "enginn"}`}
              </span>
              <span className="text-[12.5px] text-stone-200 tabular-nums">
                {tala(g.lengd, 0)} m · {tala(g.m2, 0)} m²
              </span>
            </button>
            {g.op && g.nu !== g.verdur ? <p className="pl-7 text-[12px] text-stone-400">{g.op === 1 ? "1 hurð í þeim þarf" : `${g.op} hurðir í þeim þurfa`} sama flokk.</p> : null}
          </div>
        ))}
        {hm && hm.haedYfir > 0.5 && regla ? (
          <Lina a={`Gólf efri hæðar → REI ${regla.ei}`} b={`${tala(hm.haedYfir, 0)} m²`} />
        ) : null}
        {valinn ? <ValinnVeggur key={valinn.id} o={valinn} hus={h.hus} ppm={ppm} /> : ei.length ? <p className="pt-1 text-[11.5px] text-stone-400">Veldu vegg á teikningunni til að breyta flokki.</p> : null}
        {vantarFlokk.length && regla ? <Mat gott={false}>Brunaálagið kallar á EI {regla.ei} allan hringinn. {tala(vantarFlokk.reduce((s, g) => s + g.lengd, 0), 0)} m eru lægri.</Mat> : null}
      </Kafli>

      <Kafli titill="Brunahólfið" hnappur={<Teikna gerd="holf" texti={h.holf ? "Afmarka aftur" : "Afmarka"} />}>
        {hm && h.holf && regla ? (
          <>
            <Lina a="Gólf" b={`${tala(hm.golf, 0)} m²`} />
            <Lina a="Milliloft" b={`${tala(hm.loft, 0)} m²`} />
            <Lina a="Samtals" b={`${tala(hm.samtals, 0)} m²`} sterk />
            <label className="mt-1 flex min-h-9 items-center justify-between gap-2 text-[12.5px] text-stone-300">
              Brunaálag, MJ/m²
              <select
                value={h.holf.husgerd.alag}
                onChange={(e) => breyta(h.holf!.id, { gerd: "holf", alag: e.target.value as Alag })}
                className="h-9 rounded-md border border-white/15 bg-[#1b1e29] px-1.5 text-[12.5px] text-white"
              >
                {(Object.keys(ALAG_REGLUR) as Alag[]).map((a) => (
                  <option key={a} value={a}>
                    {ALAG_REGLUR[a].stutt}
                  </option>
                ))}
              </select>
            </label>
            <Lina a="Veggir · burður" b={`EI ${regla.ei} · R ${regla.r}`} />
            <Lina a="Hámark án úðakerfis" b={`${tala(regla.hamark, 0)} m²`} />
            <Mat gott={hm.eftir >= 0}>
              {hm.eftir >= 0
                ? `${tala(hm.eftir, 0)} m² eftir að hámarkinu.`
                : `${tala(-hm.eftir, 0)} m² yfir hámarkinu. Þarf úðakerfi, brunahönnun eða minna hólf.`}
            </Mat>
            {hm.loftErHaed ? <Mat gott={false}>Milliloftið telst sérstök hæð: yfir {PALLUR_ER_HAED_M2} m² eða helmingi gólfsins.</Mat> : null}
          </>
        ) : (
          <p className="text-[12.5px] leading-snug text-stone-400">Afmarkaðu rýmið eftir miðjum brunaveggjum.</p>
        )}
      </Kafli>

      <Kafli titill="Hurðir og efri hæð" hnappur={<Teikna gerd="op" texti="Hurð" />}>
        {haedir.map((o) => (
          <Loft key={o.id} o={o} hus={h.hus} ppm={ppm} />
        ))}
        <div className="mt-2">
          <Teikna gerd="haed" texti="Hæð yfir rýminu" />
        </div>
      </Kafli>

      <p className="pt-1 text-[11.5px] leading-snug text-stone-400">
        Lesið af teikningu og reiknað eftir byggingarreglugerð 112/2012 (6.8.2, 9.6.11, 9.6.12, 9.9.3). Hæðir mælast á staðnum og
        brunahönnuður staðfestir.
      </p>
    </div>
  );
}
