"use client";

// „Finna rými": spjaldið (framvinda, kvarði, tillaga, samþykkt) og hólfin sjálf á teikningunni. Ekkert fer á borðið fyrr
// en ýtt er á „Samþykkja". Staðan er í lib/board/rymi-tillaga-stada.ts.

import { Ruler, SquareDashedMousePointer, X } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { Group, Line, Text as KonvaText } from "react-konva";
import type Konva from "konva";
import { toast } from "sonner";
import { formatM2 } from "../../lib/board/geometry";
import { useHamur } from "../../lib/board/hamir";
import { labelPoint } from "../../lib/board/room-polygon";
import { samtalsTillogu } from "../../lib/board/rymi-tillaga";
import {
  finnaRymi,
  haettaVidRymi,
  nuverandiFar,
  samthykkjaRymi,
  stilltKvardi,
  useRymiTillaga,
  veljaOllHolf,
  vixlaHolfi,
} from "../../lib/board/rymi-tillaga-stada";
import { useBoardStore } from "../../lib/board/store";

const MED = "#0f766e";
const AN = "#78716c";

/** Takkinn „Finna rými", sama hvaðan ýtt er. Önnur leit byrjar aldrei ofan í þá sem stendur. */
export async function byrjaAdFinnaRymi() {
  const st = useBoardStore.getState();
  if (st.importProgress) return void toast.message("Teikning er í vinnslu, reyndu aftur þegar því er lokið");
  if (useRymiTillaga.getState().stig === "tillaga") return void toast.message("Tillagan er opin: samþykktu hana eða hættu við");
  const svar = await finnaRymi();
  if (svar === "upptekinn") toast.message("Verið er að finna rými, augnablik");
  else if (svar === "engin-teikning") toast.error("Veldu fyrst teikninguna sem á að finna rými á");
}

const adaltakki =
  "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#c2410c] px-2.5 text-[13px] font-semibold text-white hover:bg-[#9a3412] active:translate-y-px disabled:opacity-40";
const aukatakki =
  "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg bg-white/10 px-2.5 text-[13px] font-medium text-stone-100 hover:bg-white/15 active:translate-y-px";

const metrar = (m: number) => m.toFixed(1).replace(".", ",");
const holfFjoldi = (n: number) => (n === 1 ? "1 hólfi" : `${n} hólfum`);

export function RymiTillagaSpjald({ simi, onGreinaVeggi }: { simi: boolean; onGreinaVeggi: () => void }) {
  const t = useRymiTillaga();
  const objects = useBoardStore((s) => s.objects);
  const pixelsPerMeter = useBoardStore((s) => s.pixelsPerMeter);
  const tool = useBoardStore((s) => s.tool);
  const opid = t.stig !== "lokad";
  const alls = useMemo(() => samtalsTillogu(t.holf), [t.holf]);
  // Teikningin var fjarlægð eða annað borð opnað: tillagan á ekkert undir sér lengur.
  const planTil = !t.planId || objects.some((o) => o.id === t.planId);
  const urelt = useMemo(
    () => t.stig === "tillaga" && planTil && nuverandiFar(t.planId) !== t.far,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nuverandiFar les borðið; þetta er það sem getur breytt því
    [t.stig, t.planId, t.far, planTil, objects, pixelsPerMeter]
  );

  useEffect(() => {
    if (opid && !planTil) haettaVidRymi();
  }, [opid, planTil]);

  // Kvarðinn kom: reikna strax, það var það sem beðið var um.
  const kvardi = stilltKvardi(pixelsPerMeter);
  useEffect(() => {
    if (t.stig === "vantar-kvarda" && kvardi) void finnaRymi(t.planId);
  }, [t.stig, t.planId, kvardi]);

  // Skilaboðin birtast neðst í síma, ofan á spjaldinu: þau víkja þegar það skiptir um efni, nema villur og viðvaranir.
  useEffect(() => {
    if (!simi || !opid) return;
    for (const b of toast.getToasts()) {
      if (!("type" in b && (b.type === "error" || b.type === "warning"))) toast.dismiss(b.id);
    }
  }, [simi, opid, t.stig]);

  useEffect(() => {
    if (!opid) return;
    const esc = (e: KeyboardEvent) => {
      const verkfaeri = useBoardStore.getState().tool;
      // Esc í kvörðun eða öðru tóli hættir í TÓLINU, ekki í tillögunni.
      if (e.key !== "Escape" || (verkfaeri !== "hand" && verkfaeri !== "select")) return;
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      haettaVidRymi();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [opid]);

  if (!opid) return null;

  const samthykkja = () => {
    const n = samthykkjaRymi();
    if (!n) return;
    // Nöfn, litir og Magntafla rýmanna eru í Rými-hamnum; búnaðarhamirnir sýna Magntöfluna þegar.
    const h = useHamur.getState();
    if (h.hamur !== "slokkvitaeki" && h.hamur !== "brunakerfi") h.setHamur("rymi");
    const skref = useBoardStore.getState().past.length;
    toast.success(`${n.fjoldi} rými sett inn, ${formatM2(n.m2)}`, {
      duration: 8000,
      // Í síma er Afturkalla falið í „Meira". Hafi borðið breyst síðan tæki þetta annað skref til baka en rýmin.
      action: {
        label: "Afturkalla",
        onClick: () => {
          const st = useBoardStore.getState();
          if (st.past.length === skref) st.undo();
          else toast.message("Borðið hefur breyst síðan. Notaðu Afturkalla til að fara skref fyrir skref til baka.");
        },
      },
      actionButtonStyle: { minHeight: 44, padding: "0 14px" },
    });
  };
  const oll = alls.fjoldi === t.holf.length;
  const kvardar = tool === "calibrate";

  return (
    <div
      role="dialog"
      aria-label="Finna rými"
      data-rymi-tillaga={urelt ? "urelt" : t.stig}
      data-rymi-hvar={t.hvar ?? undefined}
      data-rymi-ms={t.ms || undefined}
      onPointerDown={(e) => e.stopPropagation()}
      className={`tp-ui-scale pointer-events-auto absolute z-30 flex flex-col rounded-xl border border-white/10 bg-[#1a1d2e]/97 p-3 text-stone-100 shadow-2xl ${
        simi ? "right-2 bottom-2 max-h-[60%] w-[min(calc(100%-1rem),26rem)]" : "top-3 right-3 max-h-[calc(100%-8rem)] w-[372px]"
      }`}
    >
      <div className="flex items-center gap-2">
        <SquareDashedMousePointer className="size-4 text-teal-300" aria-hidden="true" />
        <h2 className="text-[14px] font-semibold">Finna rými</h2>
        <button
          type="button"
          aria-label="Loka"
          onClick={haettaVidRymi}
          className="-my-2 -mr-2 ml-auto flex size-11 items-center justify-center rounded-lg text-stone-300 hover:bg-white/10"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-1 min-h-0 flex-1 overflow-y-auto text-[13px] leading-snug text-stone-300" aria-live="polite">
        {t.stig === "reiknar" ? (
          <>
            <p>Leita að lokuðum hólfum milli veggjanna…</p>
            <div
              role="progressbar"
              aria-label="Framvinda"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(t.framvinda * 100)}
              className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
            >
              <div className="h-full rounded-full bg-[#FE653F] transition-[width]" style={{ width: `${Math.max(4, t.framvinda * 100)}%` }} />
            </div>
          </>
        ) : null}
        {t.stig === "vantar-kvarda" ? (
          kvardar ? (
            <p>Dragðu línu eftir þekktri lengd á teikningunni og sláðu inn metrana. Rýmin reiknast svo sjálf.</p>
          ) : (
            <p>
              <b className="text-amber-300">Kvarðinn er ekki stilltur á þessari teikningu.</b> Án hans yrðu fermetrarnir rangir, svo hér er
              engin tala sýnd. Stilltu hann á einni þekktri lengd, til dæmis máli sem stendur á teikningunni.
            </p>
          )
        ) : null}
        {t.stig === "engir-veggir" ? <p>Engir veggir eru á teikningunni enn. Greindu þá fyrst, svo verða hólfin milli þeirra að rýmum.</p> : null}
        {t.stig === "villa" ? (
          <p role="alert" className="text-red-300">
            Ekki tókst að finna rýmin: {t.villa}
          </p>
        ) : null}
        {t.stig === "tillaga" && urelt ? <p>Veggir, rými eða kvarði breyttust eftir að þessi tillaga var reiknuð.</p> : null}
        {t.stig === "tillaga" && !urelt ? (
          t.holf.length ? (
            <>
              <p className="text-[17px] font-semibold text-white" data-rymi-samtals>
                {alls.fjoldi} rými · {formatM2(alls.m2)}
              </p>
              <p className="mt-1">Berðu saman við teikninguna og smelltu á hólf til að sleppa því eða taka það aftur með.</p>
              {t.umfang ? (
                <p className="mt-1 text-stone-400" data-rymi-umfang>
                  Hólfin ná yfir {metrar(t.umfang.b)} × {metrar(t.umfang.h)} m. Stemmi það ekki er kvarðinn rangur.
                </p>
              ) : null}
              {alls.iStad ? <p className="mt-1 text-stone-400">{alls.iStad} eldri rými úr veggjum víkja og nöfn þeirra haldast.</p> : null}
            </>
          ) : (
            <p>
              {t.thegar || t.sleppt
                ? "Engin ný hólf: rými eru þegar komin alls staðar þar sem veggirnir lokast."
                : "Ekkert lokað hólf fannst milli veggjanna. Lokaðu götum í veggjum eða teiknaðu hurðir í dyrnar og reyndu aftur."}
            </p>
          )
        ) : null}
        {t.stig === "tillaga" && !urelt && t.sleppt ? (
          <p className="mt-1 text-stone-400" data-rymi-sleppt={t.sleppt}>
            {holfFjoldi(t.sleppt)} var sleppt þar sem þú átt þegar rými.
          </p>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {t.stig === "tillaga" && !urelt && t.holf.length ? (
          <button type="button" className={adaltakki} disabled={!alls.fjoldi} onClick={samthykkja} data-rymi-samthykkja>
            Samþykkja {alls.fjoldi} rými
          </button>
        ) : null}
        {t.stig === "tillaga" && urelt ? (
          <button type="button" className={adaltakki} onClick={() => void finnaRymi(t.planId)}>
            Reikna aftur
          </button>
        ) : null}
        {t.stig === "vantar-kvarda" && !kvardar ? (
          <button type="button" className={adaltakki} onClick={() => useBoardStore.getState().setTool("calibrate")} data-rymi-kvarda>
            <Ruler className="size-4" aria-hidden="true" />
            Stilla kvarða
          </button>
        ) : null}
        {t.stig === "engir-veggir" ? (
          <button
            type="button"
            className={adaltakki}
            onClick={() => {
              haettaVidRymi();
              onGreinaVeggi();
            }}
          >
            Greina veggi
          </button>
        ) : null}
        {t.stig === "tillaga" && !urelt && t.holf.length > 1 ? (
          <button type="button" className={aukatakki} onClick={() => veljaOllHolf(!oll)} data-rymi-oll>
            {oll ? "Velja ekkert" : "Velja öll"}
          </button>
        ) : null}
        <button type="button" className={aukatakki} onClick={haettaVidRymi} data-rymi-haetta>
          {t.stig === "villa" || (t.stig === "tillaga" && !t.holf.length) ? "Loka" : "Hætta við"}
        </button>
      </div>
    </div>
  );
}

/** Hólfin á teikningunni meðan tillagan er opin. „ui-only": fara aldrei í útflutning. `virk` = smellur skiptir um val. */
export function RymiTillaguSyn({ skali, virk }: { skali: number; virk: boolean }) {
  const stig = useRymiTillaga((s) => s.stig);
  const holf = useRymiTillaga((s) => s.holf);
  // Bendill sem færist er að draga borðið, ekki velja hólf; annar fingur (klípa) ógildir smellinn líka.
  const nidri = useRef<{ x: number; y: number; id: number } | null>(null);
  if (stig !== "tillaga") return null;
  return (
    <Group name="ui-only" listening={virk}>
      {holf.map((h, i) => {
        const litur = h.med ? MED : AN;
        const xs = h.punktar.filter((_, n) => n % 2 === 0);
        const breidd = Math.max(...xs) - Math.min(...xs);
        const m = labelPoint(h.punktar);
        // Merkingin er jafn stór á skjánum hvernig sem þysjað er, nema hólfið sé orðið of lítið fyrir hana.
        const letur = Math.min(14 / skali, breidd / 6);
        const linur = letur * skali < 6 ? [] : [h.med ? formatM2(h.m2) : "sleppt", h.med && breidd * skali > 140 ? h.mal : ""].filter(Boolean);
        return (
          <Group key={i}>
            <Line
              name="rymi-tillaga"
              points={h.punktar}
              closed
              fill={h.med ? "rgba(13,148,136,0.26)" : "rgba(120,113,108,0.10)"}
              stroke={litur}
              strokeWidth={2 / skali}
              dash={h.med ? undefined : [6 / skali, 5 / skali]}
              perfectDrawEnabled={false}
              onPointerDown={(e: Konva.KonvaEventObject<PointerEvent>) => {
                nidri.current = nidri.current || e.evt.button !== 0 ? null : { x: e.evt.clientX, y: e.evt.clientY, id: e.evt.pointerId };
              }}
              onPointerUp={(e: Konva.KonvaEventObject<PointerEvent>) => {
                const n = nidri.current;
                nidri.current = null;
                const vik = e.evt.pointerType === "mouse" ? 5 : 12;
                if (n && n.id === e.evt.pointerId && Math.hypot(e.evt.clientX - n.x, e.evt.clientY - n.y) <= vik) vixlaHolfi(i);
              }}
            />
            {linur.length ? (
              <KonvaText
                x={m.x - letur * 10}
                y={m.y - (letur * 1.15 * linur.length) / 2}
                width={letur * 20}
                align="center"
                text={linur.join("\n")}
                fontSize={letur}
                lineHeight={1.15}
                fontStyle="bold"
                fontFamily="Inter, sans-serif"
                fill={h.med ? "#134e4a" : "#57534e"}
                stroke="#ffffff"
                strokeWidth={letur / 4}
                fillAfterStrokeEnabled
                listening={false}
                perfectDrawEnabled={false}
              />
            ) : null}
          </Group>
        );
      })}
    </Group>
  );
}
