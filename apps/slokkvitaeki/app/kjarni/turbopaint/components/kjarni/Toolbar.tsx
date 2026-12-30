"use client";

import { useEffect, useState, type ReactNode } from "react";

import {
  ArrowUpRight,
  ChevronUp,
  ChevronRight,
  Circle,
  Crosshair,
  Eraser,
  MoreHorizontal,
  Slash,
  Brush,
  SquareDashed,
  Hand,
  Minus,
  MousePointer2,
  PanelLeftClose,
  Pencil,
  PencilRuler,
  Pentagon,
  Ruler,
  Square,
  SquareCheckBig,
  StickyNote,
  Type,
} from "lucide-react";
import { getSymbol, symbolColors } from "../../lib/board/symbols";
import { SYMBOL_OPACITY_KEY, useBoardStore } from "../../lib/board/store";
import { CustomColorSwatch } from "./ColorPicker";
import { clearCustomColors, forgetCustomColor, useCustomColors } from "../../lib/board/custom-colors";
import {
  getStampSize,
  setStampSize,
  subscribeSymbolSettings,
  STAMP_SIZE_MAX,
  STAMP_SIZE_MIN,
} from "../../lib/board/symbol-settings";
import { lesaSulu, vistaSulu } from "../../lib/board/simi";
import type { Tool } from "../../lib/board/types";
import { useHamur, type HamurId } from "../../lib/board/hamir";
import { finnaTengduMynd, medStaerdUmMidju } from "../../lib/board/uttekt";
import { cn } from "../../lib/utils";

const TOOLS: { id: Tool; label: string; shortcut: string; icon: ReactNode }[] = [
  { id: "select", label: "Velja", shortcut: "V", icon: <MousePointer2 className="size-4" /> },
  { id: "hand", label: "Hönd / færa borð", shortcut: "H", icon: <Hand className="size-4" /> },
  { id: "rect", label: "Ferningur", shortcut: "R", icon: <Square className="size-4" /> },
  { id: "ellipse", label: "Hringur", shortcut: "O", icon: <Circle className="size-4" /> },
  { id: "line", label: "Lína", shortcut: "L", icon: <Minus className="size-4" /> },
  { id: "arrow", label: "Ör", shortcut: "A", icon: <ArrowUpRight className="size-4" /> },
  { id: "polyline", label: "Veggir / brotalína", shortcut: "W", icon: <Pentagon className="size-4" /> },
  { id: "pen", label: "Penni", shortcut: "P", icon: <Pencil className="size-4" /> },
  { id: "text", label: "Texti", shortcut: "T", icon: <Type className="size-4" /> },
  { id: "sticky", label: "Minnispunktur", shortcut: "N", icon: <StickyNote className="size-4" /> },
  { id: "symbol", label: "Tákn", shortcut: "S", icon: null },
  {
    id: "gegnumtak",
    label: "Setja gegnumtak — smelltu þar sem lögn fer í gegnum vegg; mm-málið er í lagnaspjaldinu",
    shortcut: "J",
    icon: <Crosshair className="size-4" />,
  },
  {
    id: "checkbox",
    label: "Gátreitur — hakreitur sem grænkar þegar hakað er",
    shortcut: "X",
    icon: <SquareCheckBig className="size-4" />,
  },
  { id: "measure", label: "Mæla", shortcut: "M", icon: <Ruler className="size-4" /> },
  {
    id: "calibrate",
    label: "Kvarði — dragðu eftir þekktri lengd (t.d. milli veggja) og stimplaðu inn metrana",
    shortcut: "K",
    icon: <PencilRuler className="size-4" />,
  },
  {
    id: "eraser",
    label: "Strokleður — smelltu eða strjúktu yfir það sem á að hverfa",
    shortcut: "E",
    icon: <Eraser className="size-4" />,
  },
  {
    id: "hvitta",
    label: "Hreinsa svæði — dragðu kassa yfir það sem á að hverfa af teikningunni (hvítast, ⌘Z afturkallar)",
    shortcut: "B",
    icon: <SquareDashed className="size-4" />,
  },
  {
    id: "hvitpensill",
    label: "Strokleður teikningar — strjúktu yfir það sem á að hverfa (stærð = línuþykkt, ⌘Z afturkallar)",
    shortcut: "G",
    icon: <Brush className="size-4" />,
  },
  {
    id: "eydalinu",
    label: "Eyða línu — smelltu á línu sem á að hverfa (vigur-PDF teikningar), öll línan fer, ⌘Z afturkallar",
    shortcut: "D",
    icon: <Slash className="size-4" />,
  },
];

/** Tólin sem hver hamur notar mest — hin fara undir „Fleiri tól" (Agnar 04.11.2026: „færa burt eða collapsa sem
 * maður notar sjaldan og hafa aðgengilegra takka sem maður notar"). Flýtilyklarnir virka áfram á öll tól. */
const HAM_TOL: Record<HamurId, Tool[]> = {
  teikning: ["select", "hand", "polyline", "measure", "calibrate", "eraser", "hvitta", "hvitpensill", "eydalinu", "text"],
  slokkvitaeki: ["select", "hand", "symbol", "text", "arrow", "measure"],
  brunathettingar: ["select", "hand", "gegnumtak", "polyline", "ellipse", "text", "measure"],
  brunakerfi: ["select", "hand", "symbol", "text", "arrow", "line"],
  rymi: ["select", "hand", "rect", "checkbox", "text", "measure"],
  // Veggir og Lagnir eru greiningarhamir (tólin búa í hægra spjaldinu) — á borðinu nægir að velja, færa og mæla.
  veggir: ["select", "hand", "polyline", "eydalinu", "measure"],
  lagnir: ["select", "hand", "gegnumtak", "ellipse", "text", "measure"],
  husgerd: ["select", "hand", "measure", "calibrate", "text"],
};

const FLEIRI_LYKILL = "tp_tol_fleiri";

export function Toolbar({ horizontal = false, onChoose }: { horizontal?: boolean; onChoose?: () => void } = {}) {
  const tool = useBoardStore((s) => s.tool);
  const setTool = useBoardStore((s) => s.setTool);
  const style = useBoardStore((s) => s.style);
  const hamur = useHamur((s) => s.hamur);
  const symbol = getSymbol(style.symbolId);
  const [fleiri, setFleiri] = useState(false);
  useEffect(() => {
    try {
      setFleiri(window.localStorage.getItem(FLEIRI_LYKILL) === "1");
    } catch {
      /* einkagluggi */
    }
  }, []);

  const oft = horizontal && hamur === "teikning" ? HAM_TOL.teikning.filter((id) => id !== "polyline") : HAM_TOL[hamur];
  // Virkt tól sést alltaf, þótt það sé ekki meðal „oft" í hamnum (t.d. valið með flýtilykli).
  const synileg = oft.map((id) => TOOLS.find((t) => t.id === id)!);
  const virkt = TOOLS.find((t) => t.id === tool);
  if (virkt && !synileg.includes(virkt)) synileg.push(virkt);
  const falin = TOOLS.filter((t) => !synileg.includes(t));
  const synaFalin = fleiri && falin.length > 0;

  const choose = (id: Tool) => {
    setTool(id);
    onChoose?.();
  };

  const takki = (item: (typeof TOOLS)[number]) =>
    item.id === "symbol" ? (
      <ToolButton key={item.id} active={tool === "symbol"} label={`Tákn — ${symbol.name} (S)`} onClick={() => choose("symbol")}>
        <span
          className="flex size-5 items-center justify-center rounded-sm text-[8px] font-bold"
          style={{ background: symbolColors(symbol.kind).bg, color: symbolColors(symbol.kind).fg }}
        >
          {symbol.short.slice(0, 2)}
        </span>
      </ToolButton>
    ) : (
      <ToolButton key={item.id} active={tool === item.id} label={`${item.label} (${item.shortcut})`} onClick={() => choose(item.id)}>
        {item.icon}
      </ToolButton>
    );

  // Samanbrot (Agnar 09.10.2026: „collapse takka fyrir hliðarstikuna"): í síma byrjar súlan samanbrotin í einn hnapp,
  // í tölvu opin — og vafrinn man síðasta val. Flýtilyklarnir virka áfram þó hún sé samanbrotin.
  const [samanbrotin, setSamanbrotin] = useState(lesaSulu);
  const breyta = (v: boolean) => {
    setSamanbrotin(v);
    vistaSulu(v);
  };

  if (samanbrotin && !horizontal) {
    return (
      <button
        type="button"
        data-sula-opna
        aria-expanded={false}
        aria-label="Opna verkfærasúluna"
        title={`Opna verkfærasúluna${virkt ? ` — núna: ${virkt.label}` : tool === "symbol" ? ` — núna: Tákn` : ""}`}
        onClick={() => breyta(false)}
        className="tp-sula-opna pointer-events-auto relative flex size-10 shrink-0 items-center justify-center self-start rounded-xl border border-white/10 bg-[#1a1d2e]/95 text-[#FE653F] shadow-2xl shadow-black/40 active:translate-y-px"
      >
        {tool === "symbol" ? (
          <span
            className="flex size-5 items-center justify-center rounded-sm text-[8px] font-bold"
            style={{ background: symbolColors(symbol.kind).bg, color: symbolColors(symbol.kind).fg }}
          >
            {symbol.short.slice(0, 2)}
          </span>
        ) : virkt ? (
          virkt.icon
        ) : (
          <MousePointer2 className="size-4" />
        )}
        <ChevronRight className="absolute right-0 bottom-0.5 size-3 text-white/55" aria-hidden />
      </button>
    );
  }

  return (
    <div className={horizontal ? "tp-toolbar-mobile" : "tp-toolbar pointer-events-auto flex flex-col gap-1 rounded-2xl border border-white/10 bg-[#1a1d2e]/95 p-1.5 shadow-2xl shadow-black/40"}>
      {!horizontal ? <button
        type="button"
        data-sula-loka
        aria-expanded
        aria-label="Fella verkfærasúluna saman"
        title="Fella verkfærasúluna saman í einn hnapp (teikningin fær plássið)"
        onClick={() => breyta(true)}
        className="tp-sula-loka flex h-6 w-full shrink-0 items-center justify-center rounded-lg text-stone-400 transition hover:bg-white/8 hover:text-white"
      >
        <PanelLeftClose className="size-3.5" />
      </button> : null}
      {synileg.map(takki)}
      {falin.length > 0 ? (
        <>
          {!horizontal ? <div className="tp-tooldiv mx-auto my-1 h-px w-6 bg-white/10" /> : null}
          <ToolButton
            active={false}
            label={synaFalin ? "Fela sjaldnotuð tól" : `Fleiri tól (${falin.length})`}
            onClick={() => {
              const next = !fleiri;
              setFleiri(next);
              try {
                window.localStorage.setItem(FLEIRI_LYKILL, next ? "1" : "0");
              } catch {
                /* einkagluggi */
              }
            }}
          >
            {synaFalin ? <ChevronUp className="size-4" /> : <MoreHorizontal className="size-4" />}
          </ToolButton>
          {synaFalin ? <div className={horizontal ? "contents" : "flex flex-col gap-1 opacity-75"}>{falin.map(takki)}</div> : null}
        </>
      ) : null}
    </div>
  );
}

function ToolButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      onClick={onClick}
      className={cn(
        "tp-toolbtn flex size-9 items-center justify-center rounded-xl text-stone-300 transition",
        active ? "bg-[#FE653F] text-white shadow-inner" : "hover:bg-white/8 hover:text-white"
      )}
    >
      {children}
    </button>
  );
}

/* Lag-veljarinn — birtist aðeins þegar lagnirnar eru opnar í hliðarstikunni. */
function LagPicker() {
  const layers = useBoardStore((s) => s.layers);
  const activeLayerId = useBoardStore((s) => s.activeLayerId);
  const setActiveLayer = useBoardStore((s) => s.setActiveLayer);
  return (
    <>
      <span className="hidden sm:inline text-stone-500">Lag</span>
      {layers
        .filter((l) => l.kind !== "background")
        .map((layer) => (
          <button
            key={layer.id}
            type="button"
            title={layer.name}
            onClick={() => setActiveLayer(layer.id)}
            className={cn(
              "size-5 rounded-full border",
              activeLayerId === layer.id ? "ring-2 ring-white" : "border-white/20",
              !layer.visible && "opacity-35"
            )}
            style={{ background: layer.color }}
          />
        ))}
    </>
  );
}

/* Stærðin á líka við tákn sem ERU valin — sama mynstur og litur/breidd nota. */
function resizeSelectedSymbols(next: number) {
  const { selectedIds, objects, updateObjects } = useBoardStore.getState();
  if (!selectedIds.length) return 0;
  const ids = objects.filter((o) => selectedIds.includes(o.id) && o.type === "symbol").map((o) => o.id);
  if (!ids.length) return 0;
  // Miðjan helst kyrr (líka á snúnu tákni) — annars hlypu táknin til því x/y er efra vinstra hornið.
  updateObjects(ids, (o) => (o.type !== "symbol" ? o : medStaerdUmMidju(o, next)));
  return ids.length;
}

/* Merkinga-stikan: stærð nýrra tákna og sameiginleg dofnun þeirra allra.
 * Agnar 02.09.2026 — stærðin á heima í plássinu sem Lagnir losuðu, og dofnunin
 * er til að geta „kíkt á merkingar bak við merkin á teikningunni".            */
function MerkingarStrip({ withSize }: { withSize: boolean }) {
  const [px, setPx] = useState(getStampSize());
  const commitSize = () => {
    void setStampSize(px);
    resizeSelectedSymbols(px);
  };
  const symbolOpacity = useBoardStore((s) => s.symbolOpacity);
  const setSymbolOpacity = useBoardStore((s) => s.setSymbolOpacity);
  // Borð tengt úttekt: stærð merkjanna fylgir hæðinni („Stærð allra merkja" í Tæki staðarins, stærð valinna í
  // eiginleikaspjaldinu) — stimpilstærð TurboPaint á ekki við þar, svo sleðinn hennar víkur.
  const tengt = useBoardStore((s) => !!finnaTengduMynd(s.objects));
  // Stimpilstærðin er sameiginleg öllum borðum og berst milli tækja, svo sláin
  // verður að endurteikna þegar hún kemur að utan.
  useEffect(() => subscribeSymbolSettings(() => setPx(getStampSize())), []);
  // Dofnunin er sjónstilling þessa tækis — lesin eftir hleðslu, ekki í store-inu
  // sjálfu, svo fyrsta teikning vafrans stangist ekki á við þjóninn.
  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(SYMBOL_OPACITY_KEY));
      if (saved > 0 && saved < 1) setSymbolOpacity(saved);
    } catch {
      /* privat gluggi — full skerpa */
    }
  }, [setSymbolOpacity]);

  return (
    <>
      <span className="hidden shrink-0 sm:inline text-stone-500">Merkingar</span>
      {withSize && tengt ? (
        <span
          data-staerd-fylgir-haed
          className="shrink-0 text-stone-500"
          title="Á úttektarteikningu fylgir stærð merkjanna hæðinni: „Stærð allra merkja“ í Tæki staðarins, eða stærð valinna tákna í eiginleikaspjaldinu."
        >
          Stærð fylgir hæðinni
        </span>
      ) : withSize ? (
        <label
          className="flex shrink-0 items-center gap-1.5"
          title="Stærð á nýjum táknum — líka á sjálfgerðum merkingum (E-30/E-60). Séu tákn valin breytast ÞAU líka; annars stendur borðið óbreytt."
        >
          <input
            type="range"
            min={STAMP_SIZE_MIN}
            max={STAMP_SIZE_MAX}
            step={2}
            value={px}
            aria-label="Stærð nýrra tákna"
            // Rennur mjúkt í viðmótinu, vistast þegar sleppt er.
            onChange={(e) => setPx(Number(e.target.value))}
            onPointerUp={commitSize}
            onKeyUp={commitSize}
            onBlur={commitSize}
            className="h-1 w-20 cursor-pointer accent-[#FE653F] sm:w-28"
          />
          <span className="w-9 shrink-0 tabular-nums text-stone-400">{px}px</span>
        </label>
      ) : null}
      <label
        className="flex shrink-0 items-center gap-1.5"
        title="Dofnar ÖLL tákn jafnt svo merkingar teikningarinnar sjáist undir þeim"
      >
        <span className="text-[13px] leading-none">◐</span>
        <input
          type="range"
          min={15}
          max={100}
          step={5}
          value={Math.round(symbolOpacity * 100)}
          aria-label="Skyggni tákna"
          onChange={(e) => setSymbolOpacity(Number(e.target.value) / 100)}
          className="h-1 w-20 cursor-pointer accent-[#FE653F] sm:w-24"
        />
        <span className="w-9 shrink-0 tabular-nums text-stone-400">
          {Math.round(symbolOpacity * 100)}%
        </span>
      </label>
    </>
  );
}

export function StyleStrip() {
  const style = useBoardStore((s) => s.style);
  const setStyle = useBoardStore((s) => s.setStyle);
  const tool = useBoardStore((s) => s.tool);
  const layers = useBoardStore((s) => s.layers);
  const activeLayerId = useBoardStore((s) => s.activeLayerId);
  const pipesOpen = useBoardStore((s) => s.pipesOpen);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const objects = useBoardStore((s) => s.objects);
  const symbolsSelected = objects.some((o) => o.type === "symbol" && selectedIds.includes(o.id));
  const activeLayer = layers.find((l) => l.id === activeLayerId);
  const customColors = useCustomColors();

  // Style choices also restyle whatever is selected (walls included), so an
  // existing eldveggur can be recoloured or thinned after the fact.
  const applyToSelection = (patch: {
    stroke?: string;
    strokeWidth?: number;
    dash?: "solid" | "dashed" | "dotted";
  }) => {
    const { selectedIds, objects, updateObjects } = useBoardStore.getState();
    if (!selectedIds.length) return;
    const keys = Object.keys(patch);
    const ids = objects
      .filter((o) => selectedIds.includes(o.id) && keys.every((k) => k in o))
      .map((o) => o.id);
    if (ids.length) {
      updateObjects(ids, (o) => ({ ...o, ...patch }) as typeof o);
    }
  };

  if (tool === "symbol") {
    return (
      <div className="tp-strip-skrun pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/10 bg-[#1a1d2e]/95 px-3 py-1.5 text-xs text-stone-300 shadow-2xl">
        {pipesOpen ? <LagPicker /> : null}
        <MerkingarStrip withSize />
      </div>
    );
  }

  return (
    <div className="tp-stylestrip tp-strip-skrun pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/10 bg-[#1a1d2e]/95 px-3 py-1.5 text-xs text-stone-300 shadow-2xl">
      {pipesOpen ? (
        <>
          <LagPicker />
          <span className="hidden max-w-[7rem] truncate sm:inline text-stone-400">
            {activeLayer?.name ?? "Almennt"}
          </span>
          <div className="mx-1 h-4 w-px bg-white/10" />
        </>
      ) : null}
      <MerkingarStrip withSize={symbolsSelected} />
      <div className="mx-1 h-4 w-px bg-white/10" />
      <span className="hidden sm:inline text-stone-500">Litur</span>
      {[
        ...["#1c1917", "#FE653F", "#16a34a", "#2563eb", "#ca8a04", "#ffffff"],
        ...customColors.filter(
          (c) => !["#1c1917", "#fe653f", "#16a34a", "#2563eb", "#ca8a04", "#ffffff"].includes(c)
        ),
      ].map((color) => (
        <button
          key={color}
          type="button"
          title={customColors.includes(color.toLowerCase()) ? "Hægri smellur eða löng snerting fjarlægir þennan lit" : undefined}
          onContextMenu={(e) => {
            if (!customColors.includes(color.toLowerCase())) return;
            e.preventDefault();
            forgetCustomColor(color);
          }}
          onClick={() => {
            setStyle({ stroke: color });
            applyToSelection({ stroke: color });
          }}
          className={cn(
            "size-5 rounded-full border",
            style.stroke.toLowerCase() === color.toLowerCase() ? "ring-2 ring-white" : "border-white/20"
          )}
          style={{ background: color }}
        />
      ))}
      {customColors.length ? (
        <button
          type="button"
          data-hreinsa-liti
          title="Fjarlægja alla sérsniðna liti úr stikunni"
          aria-label="Fjarlægja sérsniðna liti"
          onClick={clearCustomColors}
          className="grid size-5 place-items-center rounded-full border border-white/20 text-[11px] leading-none text-stone-300 hover:bg-white/10"
        >
          ×
        </button>
      ) : null}
      <CustomColorSwatch
        value={style.stroke}
        className="size-5"
        title="Sérsniðinn strokulitur"
        onPreview={(stroke) => applyToSelection({ stroke })}
        onChange={(stroke) => {
          setStyle({ stroke });
          applyToSelection({ stroke });
        }}
      />
      <div className="mx-1 h-4 w-px bg-white/10" />
      {[2, 4, 8, 12].map((w) => (
        <button
          key={w}
          type="button"
          onClick={() => {
            setStyle({ strokeWidth: w });
            applyToSelection({ strokeWidth: w });
          }}
          className={cn("rounded-md px-1.5 py-0.5", style.strokeWidth === w ? "bg-white/15 text-white" : "hover:bg-white/8")}
        >
          {w}px
        </button>
      ))}
      <div className="mx-1 h-4 w-px bg-white/10" />
      {(["solid", "dashed", "dotted"] as const).map((dash) => (
        <button
          key={dash}
          type="button"
          onClick={() => {
            setStyle({ dash });
            applyToSelection({ dash });
          }}
          className={cn("rounded-md px-1.5 py-0.5 capitalize", style.dash === dash ? "bg-white/15 text-white" : "hover:bg-white/8")}
        >
          {dash === "solid" ? "heil" : dash === "dashed" ? "strik" : "punktar"}
        </button>
      ))}
    </div>
  );
}
