"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { formatM2, objectsOnDocument } from "../../lib/board/geometry";
import { newId } from "../../lib/board/ids";
import { LAYER_ALMENNT } from "../../lib/board/layers";
import { rectAreaPx } from "../../lib/board/room-polygon";
import { listRooms, roomAreaPx } from "../../lib/board/rooms";
import { useBoardStore } from "../../lib/board/store";
import { NOTKUNARFLOKKAR, greinaTharfir, type Notkunarflokkur } from "../../lib/board/krofur";
import { getSymbol } from "../../lib/board/symbols";
import { erStimpil } from "../../lib/board/uttekt";
import { erNyttLykill } from "../../lib/board/merkjasafn";
import type { ImageObject } from "../../lib/board/types";

/** `skrad` = þar af tengd tæki úr tækjalista staðarins (uttaeki) — hin eru tákn sett án tækis (t.d. í tilboði). */
type Row = { key: string; label: string; count: number; group: number; skrad: number };

const GENERIC_LABELS: Record<string, string> = {
  rect: "Ferningar",
  ellipse: "Hringir",
  line: "Línur",
  arrow: "Örvar",
  polyline: "Fjöllínur",
  pen: "Fríhendisteikning",
  text: "Textar",
  sticky: "Minnismiðar",
  measure: "Mælingar",
};

/** `simi`: heil breidd og 44 px línur — í Rými-hamnum stendur taflan ofan við botnstikuna, ekki inni í „Verkfæri". */
export function CountTable({ simi }: { simi?: boolean } = {}) {
  const objects = useBoardStore((s) => s.objects);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const pixelsPerMeter = useBoardStore((s) => s.pixelsPerMeter);
  // Á síma/spjaldtölvu (< 1024px eða snertiskjár) byrjar spjaldið samanfellt svo
  // það þeki ekki teikninguna. matchMedia má ekki keyra í SSR-prerender — guarded.
  const [open, setOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      window.matchMedia("(min-width: 1024px)").matches &&
      !window.matchMedia("(pointer: coarse)").matches
    );
  });

  const images = useMemo(
    () => objects.filter((o): o is ImageObject => o.type === "image" && !o.hidden),
    [objects]
  );

  const plan = useMemo(() => {
    const selected = images.find((img) => selectedIds.includes(img.id));
    if (selected) return selected;
    if (selectedIds.length) {
      const chosen = objects.filter((o) => selectedIds.includes(o.id));
      const host = images.find((img) => objectsOnDocument(img, chosen).length > 0);
      if (host) return host;
    }
    return images.length === 1 ? images[0] : null;
  }, [images, objects, selectedIds]);

  const rows = useMemo(() => {
    if (!plan) return [] as Row[];
    const on = objectsOnDocument(plan, objects).filter(
      (o) => !o.hidden && o.name !== "Magntafla"
    );
    const map = new Map<string, Row>();
    const bump = (key: string, label: string, group: number, skrad = 0) => {
      const row = map.get(key);
      if (row) {
        row.count += 1;
        row.skrad += skrad;
      } else map.set(key, { key, label, count: 1, group, skrad });
    };
    for (const o of on) {
      if (o.type === "symbol") {
        // Tæki úr tækjalistanum bera tákn sinnar tegundar (Léttvatn, Duft, CO₂, Brunaslanga …) — talin eftir tegund.
        // Nýtt (n:…) er EKKI skráð tæki — telst ekki með skráðum (tvítalning er versta villan)
        const taeki =
          o.uttektUnitId != null &&
          o.uttektUnitId !== "" &&
          !erStimpil({ unitId: o.uttektUnitId, kind: o.uttektKind }) &&
          !erNyttLykill(o.uttektUnitId);
        bump(`sym:${o.symbolId}`, getSymbol(o.symbolId).name, 0, taeki ? 1 : 0);
        continue;
      }
      const fireName =
        o.name.startsWith("Eldveggur") ||
        o.name.startsWith("EI-veggur") ||
        o.name.startsWith("Eldhurð");
      if (fireName) {
        // Only the drawn stroke counts as the wall/door — the rect+text label
        // badges and the auto-summary sticky share the same name prefixes.
        if (o.type === "polyline") bump(`fw:${o.name}`, o.name, 1);
        continue;
      }
      if (o.name.startsWith("Eldveggir")) continue;
      if (o.name.startsWith("Gegnumtak")) continue;
      // 🏠 rými eiga sinn eigin RÝMI-kafla — ekki telja þau sem "Ferningar"
      if (o.type === "rect" && o.isRoom) continue;
      if (o.type === "rect" && o.isCheckbox) {
        bump(o.checked ? "t:checkbox:on" : "t:checkbox:off", o.checked ? "Gátreitir — hakað ☑" : "Gátreitir — óhakað ☐", 2);
        continue;
      }
      const label = GENERIC_LABELS[o.type];
      if (label) bump(`t:${o.type}`, label, 2);
    }
    return [...map.values()].sort(
      (a, b) => a.group - b.group || a.label.localeCompare(b.label, "is")
    );
  }, [plan, objects]);

  // Samtalan er BÚNAÐARTALA (tákn + eldveggir/-hurðir, hópar 0–1) — form,
  // textar og minnismiðar eru vinnugögn og standa sér undir „Annað".
  const equipmentRows = rows.filter((r) => r.group < 2);
  const otherRows = rows.filter((r) => r.group === 2);
  const total = equipmentRows.reduce((sum, r) => sum + r.count, 0);

  // Fermetrarnir: 🏠 rými fara í RÝMI-listann (hak = telst í nettó);
  // gegnsæir ferningar án rýmis-merkingar teljast beint (eldra lagið);
  // "Frádráttur…" dregst frá hvoru tveggja. Nettó = hakað; brúttó = öll rými.
  const { rooms, netM2, grossM2, uncalibratedRooms } = useMemo(() => {
    const empty = {
      rooms: [] as { id: string; name: string; m2: number; excluded: boolean }[],
      netM2: 0,
      grossM2: 0,
      uncalibratedRooms: false,
    };
    if (!plan) return empty;
    const onPlan = objectsOnDocument(plan, objects).filter((o) => !o.hidden);
    const grouped = listRooms(onPlan).filter((r) => r.counted);
    if (!pixelsPerMeter || pixelsPerMeter <= 0) {
      return { ...empty, uncalibratedRooms: grouped.length > 0 };
    }
    const ppm2 = pixelsPerMeter * pixelsPerMeter;
    const roomList = grouped.map((r, i) => ({
      id: r.key,
      name: `${i + 1} · ${r.name}`,
      m2: roomAreaPx(onPlan, r.ids) / ppm2,
      excluded: r.excluded,
    }));
    let net = roomList.reduce((s, r) => s + (r.excluded ? 0 : r.m2), 0);
    let gross = roomList.reduce((s, r) => s + r.m2, 0);
    for (const o of onPlan) {
      if (o.type !== "rect" || o.isRoom || o.isCheckbox || o.fill !== "transparent") continue;
      const a = rectAreaPx(o) / ppm2;
      if (o.name.startsWith("Frádráttur")) {
        net -= a;
        gross -= a;
      } else {
        net += a;
        gross += a;
      }
    }
    return { rooms: roomList, netM2: net, grossM2: gross, uncalibratedRooms: false };
  }, [plan, objects, pixelsPerMeter]);
  const areaM2 = netM2;
  // Rými ein og sér (veggirnir faldir, engin tæki) eiga líka erindi í töfluna.
  const hefurRymi = rooms.length > 0 || uncalibratedRooms;

  /* ÞARFAGREINING — hvað þarf húsnæðið (Agnar 28.08). Telur búnaðinn sem er á
   * borðinu og ber saman við reglukröfuna; sjá lib/board/krofur.ts. */
  const [flokkur, setFlokkur] = useState<Notkunarflokkur>(1);
  const tharfir = useMemo(() => {
    if (!plan) return null;
    const on = objectsOnDocument(plan, objects).filter((o) => !o.hidden);
    const telja = (...ids: string[]) =>
      on.filter((o) => o.type === "symbol" && ids.includes(o.symbolId)).length;
    // Tákn merkjasafns Teikning-gluggans (teikn:…) teljast með sínum jafngildu eldri táknum. „Annað tæki" telst ekki
    // slökkvitæki (þar lenda líka reykskynjarar og teppi, sbr. 434 fjold).
    const kefli = telja("hose", "teikn:slanga", "teikn:hose");
    return greinaTharfir({
      m2: netM2 || grossM2,
      flokkur,
      // Kefli eða úðakerfi á hæðinni helmingar slökkviþörfina (165.BR1).
      keflaEdaUdakerfi: kefli > 0 || telja("sprinkler") > 0,
      komid: {
        // Tegundirnar þrjár (Léttvatn/Duft/CO₂) eru líka slökkvitæki — áður taldist aðeins almenna táknið.
        slokkvitaeki: telja(
          "extinguisher",
          "extinguisher-lettvatn",
          "extinguisher-duft",
          "extinguisher-co2",
          "teikn:lettvatn",
          "teikn:duft",
          "teikn:co2"
        ),
        kefli,
        skiltiSlokkvitaekis: telja("sign-extinguisher", "teikn:skilti_slt"),
        skiltiKeflis: telja("sign-hose", "teikn:skilti_slanga"),
        flottaskilti: telja("route", "e-light"),
        utgangar: telja("exit", "teikn:neydarutgangur", "teikn:ut"),
        reykskynjarar: telja("detector", "teikn:reykskynjari"),
      },
    });
  }, [plan, objects, netM2, grossM2, flokkur]);


  if (!plan) {
    if (images.length < 2) return null;
    return (
      <div className="rounded-xl border border-white/10 bg-[#1a1d2e]/95 px-3 py-2 text-[11px] text-stone-300 shadow-2xl">
        Magntafla: veldu teikningu
      </div>
    );
  }

  const stamp = () => {
    if (!rows.length && !hefurRymi) return;
    const lines = [
      `MAGNTAFLA — ${plan.name}`,
      "".padEnd(24, "—"),
      ...equipmentRows.map((r) => `${r.count}× ${r.label}${r.skrad ? ` (${r.skrad} skráð tæki)` : ""}`),
      "".padEnd(24, "—"),
      `Samtals búnaður: ${total}`,
      ...(rooms.length
        ? [
            "",
            "RÝMI:",
            ...rooms.map((r) => `${r.excluded ? "✗" : "✓"} ${r.name}: ${formatM2(r.m2)}${r.excluded ? " (frátalið)" : ""}`),
          ]
        : []),
      ...(areaM2 !== 0 || rooms.length
        ? Math.abs(grossM2 - netM2) > 0.05
          ? [`Nýtanlegt (nettó): ${formatM2(netM2)}`, `Brúttó (öll rými): ${formatM2(grossM2)}`]
          : [`Nýtanlegt flatarmál: ${formatM2(netM2)}`]
        : []),
      ...(otherRows.length
        ? ["", "Annað:", ...otherRows.map((r) => `${r.count}× ${r.label}`)]
        : []),
    ];
    useBoardStore.getState().addObjects(
      [
        {
          id: newId(),
          type: "text",
          x: plan.x + plan.width + 48,
          y: plan.y + 190,
          text: lines.join("\n"),
          fontSize: 15,
          fill: "#1c1917",
          width: 320,
          fontStyle: "normal",
          align: "left",
          rotation: 0,
          opacity: 1,
          locked: false,
          hidden: false,
          name: "Magntafla",
          parentId: plan.id,
          layerId: LAYER_ALMENNT,
        },
      ],
      true
    );
    toast.success("Magntafla sett á borðið — fylgir teikningunni og fer með í útflutning");
  };

  return (
    <div className={`${simi ? "w-[min(100%,24rem)]" : "w-44 lg:w-[224px]"} rounded-xl border border-white/10 bg-[#1a1d2e]/95 text-stone-100 shadow-2xl`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex ${simi ? "min-h-11" : "min-h-9"} w-full items-center justify-between px-3 py-2`}
        title={open ? "Fella saman" : "Opna magntöflu"}
      >
        <span className="text-[11px] font-semibold tracking-wide">MAGNTAFLA</span>
        <span className="text-[11px] text-white/50">{open ? "−" : `· ${total || !netM2 ? total : formatM2(netM2)}`}</span>
      </button>
      {open ? (
        <div className={`px-3 pb-2.5 ${simi ? "max-h-[45dvh] overflow-y-auto" : ""}`}>
          <div className="mb-1.5 truncate text-[10px] text-white/45" title={plan.name}>
            {plan.name}
          </div>
          {rows.length ? (
            <div className="max-h-[38vh] overflow-y-auto lg:max-h-[50vh]">
              <table className="w-full border-collapse text-[11px]">
                <tbody>
                  {equipmentRows.map((r) => (
                    <tr key={r.key} className="border-b border-white/5 last:border-0">
                      <td className="py-0.5 pr-2">
                        {r.label}
                        {r.skrad ? (
                          <span
                            className="block text-[10px] text-white/40"
                            title="Tengd tæki úr tækjalista staðarins — hin eru tákn án tækis"
                          >
                            {r.skrad === r.count ? "öll skráð tæki" : `${r.skrad} skráð tæki`}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-0.5 text-right align-top font-semibold tabular-nums">{r.count}</td>
                    </tr>
                  ))}
                  {otherRows.length ? (
                    <tr>
                      <td colSpan={2} className="pb-0.5 pt-1.5 text-[10px] font-medium tracking-wide text-white/35">
                        ANNAÐ Á TEIKNINGUNNI
                      </td>
                    </tr>
                  ) : null}
                  {otherRows.map((r) => (
                    <tr key={r.key} className="border-b border-white/5 text-white/55 last:border-0">
                      <td className="py-0.5 pr-2">{r.label}</td>
                      <td className="py-0.5 text-right tabular-nums">{r.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : hefurRymi ? null : (
            <div className="text-[11px] text-white/40">Ekkert á teikningunni enn</div>
          )}
          {rows.length || hefurRymi ? (
            <>
              <div className="mt-1.5 flex items-center justify-between border-t border-white/15 pt-1.5 text-[11px] font-semibold">
                <span>Samtals búnaður</span>
                <span className="tabular-nums">{total}</span>
              </div>
              {rooms.length ? (
                <div className="mt-1.5 border-t border-white/15 pt-1">
                  <div className="pb-0.5 text-[10px] font-medium tracking-wide text-white/35">
                    RÝMI — hak = telst í nettó
                  </div>
                  <div className={simi ? "" : "max-h-[30vh] overflow-y-auto"} data-magntafla-rymi>
                  {rooms.map((r) => (
                    <label
                      key={r.id}
                      className={`flex cursor-pointer items-center gap-1.5 ${simi ? "min-h-11" : "py-0.5"} text-[11px] ${r.excluded ? "text-white/40" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={!r.excluded}
                        onChange={() =>
                          useBoardStore.getState().setRoomExcluded(r.id, !r.excluded)
                        }
                      />
                      <span className="min-w-0 flex-1 truncate">{r.name}</span>
                      <span className="tabular-nums">{formatM2(r.m2)}</span>
                    </label>
                  ))}
                  </div>
                </div>
              ) : null}
              {uncalibratedRooms ? (
                <div className="pt-1 text-[10px] text-amber-300">Rými á borðinu — kvarðaðu fyrst (K)</div>
              ) : null}
              {areaM2 !== 0 || rooms.length ? (
                <div className="flex items-center justify-between pt-1 text-[11px] font-semibold text-emerald-300">
                  <span>{Math.abs(grossM2 - netM2) > 0.05 ? "Nýtanlegt (nettó)" : "Nýtanlegt flatarmál"}</span>
                  <span className="tabular-nums" data-magntafla-netto>{formatM2(netM2)}</span>
                </div>
              ) : null}
              {Math.abs(grossM2 - netM2) > 0.05 ? (
                <div className="flex items-center justify-between text-[11px] text-white/55">
                  <span>Brúttó (öll rými)</span>
                  <span className="tabular-nums">{formatM2(grossM2)}</span>
                </div>
              ) : null}
              {tharfir && (netM2 || grossM2) > 0 ? (
                <div className="mt-2 border-t border-white/15 pt-1.5">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-[10px] font-medium tracking-wide text-white/35">
                      ÞARFAGREINING
                    </span>
                    <select
                      value={flokkur}
                      onChange={(e) => setFlokkur(Number(e.target.value) as Notkunarflokkur)}
                      className="rounded bg-white/10 px-1 py-0.5 text-[10px] text-stone-200 outline-none"
                      title="Notkunarflokkur ræður kröfunni — verslun/skrifstofa 1–2, íbúðir 3, gisting 4+"
                    >
                      {NOTKUNARFLOKKAR.map((f) => (
                        <option key={f.gildi} value={f.gildi} className="text-stone-900">
                          {f.heiti}
                        </option>
                      ))}
                    </select>
                  </div>
                  {tharfir.krofur.map((k) => (
                    <div
                      key={k.bunadur}
                      className="flex items-start justify-between gap-2 py-0.5 text-[11px]"
                      title={`${k.rokstudningur}

Heimild: ${k.heimild}`}
                    >
                      <span className="min-w-0 flex-1 truncate text-white/70">{k.bunadur}</span>
                      <span className="shrink-0 tabular-nums text-white/45">
                        {k.komid}/{k.þarf ?? "—"}
                      </span>
                      <span
                        className={`shrink-0 text-[10px] font-semibold ${
                          k.stada === "í lagi"
                            ? "text-emerald-400"
                            : k.stada === "vantar"
                              ? "text-red-400"
                              : "text-amber-400"
                        }`}
                      >
                        {k.stada === "í lagi" ? "✓" : k.stada === "vantar" ? "vantar" : "?"}
                      </span>
                    </div>
                  ))}
                  <div className="pt-1 text-[10px] leading-snug text-white/35">
                    Slökkvigildi ≥ {tharfir.slokkvigildi}A á {formatM2(tharfir.m2)}. Leiðbeinandi —
                    endanlegt samþykki er hjá hönnuði og slökkviliði.
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                onClick={stamp}
                className="mt-2 w-full rounded-lg bg-white/10 px-2 py-1.5 text-[11px] text-stone-200 hover:bg-white/15"
                title="Setur töfluna sem texta við hlið teikningarinnar — fylgir henni og fer með í PDF/PNG útflutning"
              >
                ＋ Setja á borðið
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
