"use client";

// Innréttingin og útlitið í hamnum „Hús og breytingar": raða öllu upp með einum takka, bæta við stökum hlut, breyta þeim sem
// er valinn. Skráin yfir hlutina og uppröðunin eru í lib/board/innretting.ts.

import { AlertTriangle, Plus, RotateCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { BILAR, tala, type BilTegund, type HerbergiObj, type HlutObj, type Husid } from "../../lib/board/husgerd";
import { baetaHlut, radaUppVerkstaedi, setjaUtlit } from "../../lib/board/husgerd-stada";
import { HLUTIR, LITIR, arekstrar, einingar, innrettingMal, type HlutTegund, type Stefna, type Utlit } from "../../lib/board/innretting";
import { useBoardStore } from "../../lib/board/store";
import type { BoardObject } from "../../lib/board/types";

const TAKKI = "flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/6 px-3 text-[12.5px] font-medium text-stone-100 hover:bg-white/12 disabled:opacity-40";
const REITUR = "h-11 min-w-0 rounded-md border border-white/15 bg-[#1b1e29] px-2 text-[13px] text-white outline-none focus-visible:border-[#FE653F]";

/** Raðar upp og segir frá því sem komst ekki fyrir. Notað hér og í leiðsögninni. */
export function radaOgSegja() {
  const fyrir = useBoardStore.getState().objects.some((o) => o.husgerd?.gerd === "hlutur" || o.husgerd?.gerd === "herbergi");
  const a = radaUppVerkstaedi();
  if (!a) return toast.error("Það vantar útlínu hússins eða kvarða.");
  const texti = fyrir ? "Raðað upp á nýtt" : "Verkstæðið er uppraðað";
  toast.success(texti, { description: a.join(" ") || undefined, duration: a.length ? 9000 : 5000, ...(fyrir ? { action: { label: "Afturkalla", onClick: () => useBoardStore.getState().undo() } } : {}) });
}

function snuaKassa(o: { x: number; y: number; width: number; height: number }) {
  return { x: o.x + (o.width - o.height) / 2, y: o.y + (o.height - o.width) / 2, width: o.height, height: o.width };
}

function Valinn({ o, ppm }: { o: HlutObj | HerbergiObj; ppm: number }) {
  const g = o.husgerd, m = g.gerd === "hlutur" ? HLUTIR[g.tegund] : null, bord = useBoardStore.getState();
  const n = g.gerd === "hlutur" && m?.teygjanlegt ? einingar(o as HlutObj, ppm) : 0;
  const breyta = (husgerd: typeof g, auka: Partial<BoardObject> = {}) => bord.patchObject(o.id, { husgerd, ...auka } as Partial<BoardObject>);
  /** Röð rekka lengist um miðju. */
  const fjoldi = (k: number) => {
    if (!m || k < 1 || k > 40) return;
    const L = k * m.b * ppm, langs = g.stefna % 180 !== 0;
    breyta(g, (langs ? { x: o.x + (o.width - L) / 2, width: L } : { y: o.y + (o.height - L) / 2, height: L }) as Partial<BoardObject>);
  };
  return (
    <div className="mt-2 rounded-md border border-[#FE653F] bg-white/4 p-2" data-innretting-valinn={g.gerd === "hlutur" ? g.tegund : g.hlutverk}>
      <p className="pb-1.5 text-[12.5px] font-semibold text-white">{o.name}</p>
      {g.gerd === "hlutur" && m?.fyrirBil ? (
        <label className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px] text-stone-300">
          Bíll á lyftunni
          <select value={g.bill ?? ""} onChange={(e) => breyta({ ...g, bill: (e.target.value || null) as BilTegund | null })} className={REITUR}>
            <option value="">Enginn</option>
            {(Object.keys(BILAR) as BilTegund[]).map((t) => (
              <option key={t} value={t}>
                {BILAR[t].heiti}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {n ? (
        <div className="mb-1.5 flex items-center justify-between text-[12.5px] text-stone-300">
          Fjöldi í röð
          <span className="flex items-center gap-1">
            <button type="button" aria-label="Fækka um einn" className={`${TAKKI} w-11`} onClick={() => fjoldi(n - 1)}>
              −
            </button>
            <span className="w-8 text-center text-[13px] font-semibold text-white tabular-nums">{n}</span>
            <button type="button" aria-label="Fjölga um einn" className={`${TAKKI} w-11`} onClick={() => fjoldi(n + 1)}>
              +
            </button>
          </span>
        </div>
      ) : null}
      <div className="flex gap-1.5">
        <button type="button" className={`${TAKKI} flex-1`} onClick={() => breyta({ ...g, stefna: ((g.stefna + 90) % 360) as Stefna }, snuaKassa(o) as Partial<BoardObject>)}>
          <RotateCw className="size-4" aria-hidden="true" />
          Snúa
        </button>
        <button type="button" className={`${TAKKI} flex-1`} onClick={() => bord.deleteIds([o.id])}>
          <Trash2 className="size-4" aria-hidden="true" />
          Eyða
        </button>
      </div>
    </div>
  );
}

export function InnrettingSpjald({ h, ppm, valdir }: { h: Husid; ppm: number; valdir: string[] }) {
  const [tegund, setTegund] = useState<HlutTegund>("lyfta");
  const m = innrettingMal(h, ppm), rek = arekstrar(h, ppm), valinn = [...h.hlutir, ...h.herbergi].find((o) => valdir.includes(o.id));
  const linur: [string, string][] = [];
  if (m.lyftur) linur.push(["Lyftur og hjólastilling", String(m.lyftur)]);
  if (m.rekkar) linur.push(["Dekk í rekkum", `um ${tala(Math.round(m.dekk / 10) * 10, 0)}`]);
  if (m.afgreidsla) linur.push(["Afgreiðsla", `${tala(m.afgreidsla, 0)} m²`]);
  if (m.kaffistofa) linur.push(["Kaffistofa", `${tala(m.kaffistofa, 0)} m²`]);
  return (
    <section className="border-t border-white/8 py-3" data-innretting>
      <h3 className="flex min-h-9 items-center text-[13px] font-semibold text-white">Innrétting</h3>
      {linur.map(([a, b]) => (
        <div key={a} className="flex items-baseline justify-between gap-2 py-0.5 text-[12.5px] text-stone-300">
          <span>{a}</span>
          <span className="tabular-nums">{b}</span>
        </div>
      ))}
      <button type="button" data-innretting-rada disabled={!h.hus} className={`${TAKKI} mt-1.5 w-full`} onClick={radaOgSegja}>
        {h.hlutir.length ? "Raða upp aftur" : "Raða upp verkstæði"}
      </button>
      <div className="mt-1.5 flex gap-1.5">
        <select aria-label="Hlutur til að bæta við" value={tegund} onChange={(e) => setTegund(e.target.value as HlutTegund)} className={`${REITUR} flex-1`}>
          {(Object.keys(HLUTIR) as HlutTegund[]).map((t) => (
            <option key={t} value={t}>
              {HLUTIR[t].heiti}
            </option>
          ))}
        </select>
        <button type="button" data-innretting-baeta disabled={!h.hus} className={TAKKI} onClick={() => baetaHlut(tegund) || toast.message(`${HLUTIR[tegund].heiti} kemst hvergi fyrir. Færðu eitthvað til fyrst.`)}>
          <Plus className="size-4" aria-hidden="true" />
          Bæta við
        </button>
      </div>
      {valinn ? <Valinn key={valinn.id} o={valinn} ppm={ppm} /> : null}
      {rek.slice(0, 3).map((r) => (
        <p key={`${r.a}-${r.b}`} className="flex items-start gap-1.5 pt-1 text-[12px] leading-snug text-amber-300">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{r.b ? `${r.a} rekst á: ${r.b.toLowerCase()}.` : `${r.a} stendur út úr rýminu.`}</span>
        </p>
      ))}
    </section>
  );
}

/** Nafn, undirtexti, litur og klæðning. */
export function UtlitReitir({ utlit }: { utlit: Utlit | undefined }) {
  const u = utlit ?? {};
  const reitur = (lykill: "skilti" | "undirskilti", heiti: string, daemi: string) => (
    <label className="flex flex-col gap-1 text-[12px] text-stone-400">
      {heiti}
      <input
        key={u[lykill] ?? ""}
        defaultValue={u[lykill] ?? ""}
        placeholder={daemi}
        maxLength={40}
        data-utlit={lykill}
        onBlur={(e) => e.target.value.trim() !== (u[lykill] ?? "") && setjaUtlit({ [lykill]: e.target.value.trim() || undefined })}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className={`${REITUR} placeholder:text-stone-500`}
      />
    </label>
  );
  return (
    <div className="flex flex-col gap-2">
      {reitur("skilti", "Nafn á skilti", "Nafn verkstæðisins")}
      {reitur("undirskilti", "Undir nafninu", "Dekkjaþjónusta")}
      <div className="flex items-center gap-1.5" role="group" aria-label="Litur">
        {LITIR.map((l) => (
          <button key={l} type="button" aria-label={`Litur ${l}`} aria-pressed={(u.litur ?? LITIR[0]) === l} onClick={() => setjaUtlit({ litur: l })} className={`size-11 rounded-md border-2 ${(u.litur ?? LITIR[0]) === l ? "border-white" : "border-transparent"}`} style={{ background: l }} />
        ))}
        <input type="color" aria-label="Annar litur" value={u.litur ?? LITIR[0]} onChange={(e) => setjaUtlit({ litur: e.target.value })} className="h-11 w-11 cursor-pointer rounded-md border border-white/15 bg-transparent p-1" />
      </div>
      <label className="flex items-center justify-between gap-2 text-[12.5px] text-stone-300">
        Klæðning
        <select value={u.klaedning ?? "stal"} onChange={(e) => setjaUtlit({ klaedning: e.target.value as Utlit["klaedning"] })} className={REITUR}>
          <option value="stal">Grá bylgjuklæðning</option>
          <option value="hvit">Hvít slétt</option>
          <option value="dokk">Dökk slétt</option>
        </select>
      </label>
    </div>
  );
}
