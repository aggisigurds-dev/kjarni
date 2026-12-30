"use client";

import "../../lib/board/polyfills";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Hand, Maximize, Settings2, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import {
  downloadBlob,
  exportBoardJson,
  exportPdf,
  exportPngBlob,
  exportTiledPdf,
  slug,
  tiledAreaMm,
  type TileLayout,
  type TileOrientation,
} from "../../lib/board/export-board";
import { boardBounds, cameraFit, objectsOnDocument, screenFromWorld, worldFromScreen } from "../../lib/board/geometry";
import {
  canvasToAsset,
  lesaPdfSidu,
  type PdfSida,
  isFirewallLabelWord,
  isNameWord,
  siaTeikningu,
  whiteOutWords,
} from "../../lib/board/strip";
import { cropPlanAsset, hvitPensillPlanAsset, hvittaPlanAsset, hvittaStrik } from "../../lib/board/crop";
import { classifyFile, importFiles, importSkonnun } from "../../lib/board/import-files";
import { skonnunarLykill } from "../../lib/board/eignalykill";
import { erSkonnunarSlod, saekjaSkarpaSkonnun, tifBorgarSig } from "../../lib/board/skonnun";
import { IMPORT_SIZE_HINT } from "../../lib/board/import-limits";
import { makeSymbol, markupKitForPlan, SYMBOL_DRAG_TYPE } from "../../lib/board/markup-kit";
import { getStampSize } from "../../lib/board/symbol-settings";
import * as symbolSettingsApi from "../../lib/board/symbol-settings";
import * as symbolsApi from "../../lib/board/symbols";
import { detectFirewallsOnPlan, eiYfirlitsmidi, isFirewallMark, lesaTextaTeikningar, loadPlanCanvas } from "../../lib/board/detect-firewalls";
import { iMyndardila, merkiUrBru } from "../../lib/board/merki-ocr";
import { DRAEGI_LYKILL, sltBrslOrd, sltBrslStadir } from "../../lib/board/slt-brsl";
import { sltBrslUrTexta } from "../../lib/board/slt-brsl-lestur";
import { beitaSltBrsl, type SltBrslTeikning } from "../../lib/board/slt-brsl-bord";
import { nyttTexti, TEGUND_HEITI, type TaekjaTegund } from "../../lib/board/sjalftenging";
import type { EiMidi, FestiVeggur } from "../../lib/board/ei-festing";
import { beitaEi, veggirTeikningar } from "../../lib/board/ei-beiting";
import { sjalfvirkirVeggir } from "../../lib/board/ei-greining";
import { replaceCrossingMarks } from "../../lib/board/crossings";
import { ritillDilarAMetra } from "../../lib/board/veggja-ritill-adgerdir";
import { rymiFylgiVeggjum } from "../../lib/board/rymi-fylgja";
import { lesaMetra, useMaelistikur } from "../../lib/board/maelistikur-stada";
import { StikuLeidrettingGluggi } from "./StikuLeidrettingGluggi";
import { nyGreiningarLota } from "../../lib/board/veggja-ritill";
import { drawingScaleFromWords, pixelsPerMeterFromScale } from "../../lib/board/mvs165";
import type { FirewallHit, OcrWord } from "../../lib/board/firewall-rating";
import {
  clearBoard,
  createBoard,
  getCurrentBoardId,
  haettaBidOgHlada,
  listBoards,
  loadBoard,
  veljaBordVidRaesingu,
  migrateBoardObjects,
  opnaSkodun,
  persistBoard,
  schedulePersist,
  lesaBordDoc,
  vistaSkodunSemBord,
} from "../../lib/board/persistence";
import { opnaBordMedSkilabodum } from "../../lib/opnaBord";
import { appGluggi, saekjaSkjalUrAppi } from "../../lib/board/app-bru";
import { eiginHlutirBords } from "../../lib/board/eigin-hlutir";
import { TilBakaIApp } from "./TilBakaIApp";
import { useUttektVistad } from "../../lib/board/uttekt-vistad";
import {
  DROG_BREYTA,
  drogIBord,
  drogFingur,
  erSkjalasafnsSlod,
  erSkodun,
  heitiUrSlod,
  lesaDrog,
  lesaSkodunarBeidni,
  skodunBreytt,
  useSkodun,
  SKODUN_BREYTA,
  TITILL_BREYTA,
} from "../../lib/board/skodun";
import {
  erBladHaedar,
  finnaTengduMynd,
  giskaFrumStaerd,
  breyttFra,
  samstillaTakn,
  veggjaFingrafar,
  innanSvaedis,
  innflutningsSlod,
  sidaHaedar,
  merkiLykill,
  myndUndir,
  saekjaUttekt,
  skurdurIBord,
  stimpilDef,
  stimpilStaerdBords,
  stimpilStaerdMyndar,
  stimpilStaerdTengingar,
  stuttNumer,
  svaediMyndar,
  symbolFyrirTegund,
  taknEiningABladi,
  taknFyrirMerki,
  uttektBordNafn,
  utlinaIBord,
  veggirIBord,
  veljaUttektHaed,
  vistaIUttekt,
  vistaVeggiIUttekt,
  vorpunMyndar,
  NYTT_MIDI,
  OTENGT_MIDI,
  type LeidrettAf,
  type UttektHaed,
  type UttektTaeki,
} from "../../lib/board/uttekt";
import { aetlaHluta, beitaFjolcrop, bladMyndar, finnaGrunnmyndir, rodAnSkorunar, skurdurEftirCrop } from "../../lib/board/margar-haedir";
import { raesaFjolcrop, useFjolcrop } from "../../lib/board/fjolcrop";
import { afvopna, useTaekjaVal, useUttektGogn, type TaekjaVal } from "../../lib/board/uttekt-gogn";
import { adgerdVidSetningu } from "../../lib/board/taekjalisti";
import { grunnStaerdHaedar } from "../../lib/board/merkjasafn";
import { dilarAMetraGisk, veggirHaedar } from "../../lib/board/teikning-veggir";
import { dataUrlToBlob, getAssetBlob, putAsset } from "../../lib/board/assets";
import { getRegisteredStage } from "../../lib/board/stage-ref";
import {
  isDrawnLocked,
  isDrawnVisible,
  LAYER_ALMENNT,
  LAYER_VEGGIR,
  selectableIds,
  withLayerId,
} from "../../lib/board/layers";
import { lesaUtlit3D } from "../../lib/board/golfaferdir";
import { newId, useBoardStore } from "../../lib/board/store";
import { parseClipboard, serializeClipboard } from "../../lib/board/clipboard";
import type { BoardDocument, BoardObject, ImageObject, UttektTenging } from "../../lib/board/types";
import { BoardCanvas } from "./BoardCanvas";
import { CountTable } from "./CountTable";
import { RightPanel } from "./RightPanel";
import { RymiTillagaSpjald, byrjaAdFinnaRymi } from "./RymiTillaga";
import { StadurOgHaed, useStadurOgHaed } from "./StadurOgHaed";
import { StyleStrip, Toolbar } from "./Toolbar";
import { SymbolTray } from "./SymbolTray";
import { TopBar } from "./TopBar";
import { WorkspaceModes } from "./WorkspaceModes";
import { UiScale, lesaUiScale, vistaUiScale } from "./UiScale";
import { Verkefni } from "./Verkefni";
import { VeggjaYfirlit } from "./VeggjaYfirlit";
import Hus3D from "./Hus3D";
import HusgerdRaunmynd from "./HusgerdRaunmynd";
import HusgerdThrividd from "./HusgerdThrividd";
import { LEIDBEINING, haettaTeikningu, useHusgerd } from "../../lib/board/husgerd-stada";
import { finnaLinu } from "../../lib/board/pdf-linur";
import { getHamur, HAMIR, useHamur, type HamAdgerd, type HamurId } from "../../lib/board/hamir";
import { GreiningTolSpjald } from "./GreiningTolSpjald";
import { SIMA_VEGGJA_HAMIR, VeggjaStika, VeggjaTegundSimaStika } from "./VeggjaStika";
import { RitilThettStika, VeggjaRitill } from "./VeggjaRitill";
import { MiniVeggir } from "./MiniVeggir";
import { erSimi, useErSimi } from "../../lib/board/simi";
import { SjalfvirktSpjald } from "./SjalfvirktSpjald";
import { keyraSjalfvirkt, type GaediLysing } from "../../lib/board/sjalfvirkt";
import { useSjalfvirkt, type SkrefId } from "../../lib/board/sjalfvirkt-stada";
import { useRymiTillaga } from "../../lib/board/rymi-tillaga-stada";
import { teiknaEldvegg, useVeggjaRitill } from "../../lib/board/veggja-ritill-stada";
import { teikningTilGreiningar } from "../../lib/board/greining-teikning";
import { Button } from "@kjarni/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kjarni/ui/components/dialog";
import { Input } from "@kjarni/ui/components/input";

type ExportScale = 1 | 2 | 3 | 4;

function isTyping(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable;
}

/** EI-greining einnar teikningar: miðar (badges, eldhurðir, 165.BR1-tæki) og staðir EI-miðanna. */
type EiNidurstada = { plan: ImageObject; merki: BoardObject[]; hits: FirewallHit[]; midar: EiMidi[] };

/** Beitir EI-greiningu á borðið í EINU skrefi (⌘Z tekur allt): gamlar merkingar (`fjarlaegja`) fara, miðarnir koma, og
 * hver EI-miði verður eldveggur á veggnum sem hann stendur við (ei-beiting). Eigi teikningin enga veggi eru þeir greindir
 * sjálfkrafa fyrst og aðeins eldveggjabútarnir bætast við. */
async function beitaEiNidurstodum(nidurstodur: EiNidurstada[], fjarlaegja: (o: BoardObject) => boolean) {
  const st0 = useBoardStore.getState();
  const dpm = ritillDilarAMetra(st0.objects, st0.pixelsPerMeter);
  const sjalf = new Map<string, FestiVeggur[]>();
  for (const n of nidurstodur) {
    if (!n.midar.some((m) => !m.reyk)) continue;
    if (veggirTeikningar(useBoardStore.getState().objects, n.plan).length) continue;
    useBoardStore.getState().setImportProgress({ fileName: n.plan.name, percent: 90, message: "Engir veggir á teikningunni — greini þá fyrst (eins og Teikning)…" });
    try {
      sjalf.set(n.plan.id, await sjalfvirkirVeggir(n.plan, dpm));
    } catch (err) {
      console.warn("[EI] sjálfvirk veggjagreining mistókst — miðarnir standa án eldveggja", err);
    }
  }
  const lota = nyGreiningarLota();
  const st = useBoardStore.getState();
  st.commitHistory();
  let objs = st.objects.filter((o) => !fjarlaegja(o));
  const t = { hits: 0, eldveggir: 0, breyttir: 0, nyir: 0, lausir: 0 };
  for (const n of nidurstodur) {
    const kvardi = dpm ?? dilarAMetraGisk({ b: n.plan.width, h: n.plan.height });
    const b = beitaEi(objs, n.plan, n.midar, { seiling: 1.1 * kvardi, sjalf: sjalf.get(n.plan.id) ?? null, lota, nyttId: newId });
    objs = b.objects;
    t.hits += n.hits.length;
    t.eldveggir += b.eldveggir;
    t.breyttir += b.breyttir;
    t.nyir += b.nyir;
    t.lausir += b.festing.lausir.length;
    console.info(
      "[EI] " +
        JSON.stringify({
          teikning: n.plan.name,
          midar: n.midar.map((m) => [Math.round(m.x), Math.round(m.y), m.lodrett ? 1 : 0, m.minutur, m.reyk ? 1 : 0]),
          festir: b.festing.festingar.map((f) => [f.veggId, f.butur, Math.round(f.s0), Math.round(f.s1), f.minutur]),
          lausir: b.festing.lausir,
          sjalf: sjalf.get(n.plan.id)?.length ?? 0,
        })
    );
    const midi = eiYfirlitsmidi(n.plan, n.hits, b.eldveggir, b.festing.lausir.length);
    objs = [...objs, ...withLayerId([...n.merki, ...(midi ? [midi] : [])], LAYER_ALMENNT)];
  }
  useBoardStore.setState({ objects: replaceCrossingMarks(objs), selectedIds: [] });
  return t;
}

export function WhiteboardApp() {
  const shellRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1200, height: 800 });
  // Viðmótsstærð (+/- hnappur, UiScale.tsx) — munuð í símanum, lesin eftir hydrun.
  const [uiScale, setUiScale] = useState(1);
  useEffect(() => {
    setUiScale(lesaUiScale());
  }, []);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportTarget, setExportTarget] = useState<"board" | "viewport" | "selection">("board");
  const [helpOpen, setHelpOpen] = useState(false);
  const [calibrateDraft, setCalibrateDraft] = useState<{ px: number; points: number[] } | null>(null);
  const [calibrateMeters, setCalibrateMeters] = useState("10");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  // Eiginleika-panellinn sem yfirlag á síma/spjaldtölvu (< lg) — á desktop er
  // hann fastur dálkur til hægri eins og áður.
  const [panelOpen, setPanelOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const activeTool = useBoardStore((s) => s.tool);
  // Veggir-hamur í síma: skúffan (hægra spjaldið) víkur þegar tól er valið eða „Finna veggi" opnast — annars skyggir
  // hún (og bakgrunnur hennar) á teikninguna og greiningarspjaldið.
  useEffect(
    () =>
      useVeggjaRitill.subscribe((s, p) => {
        if ((s.greining && !p.greining) || (s.virkur && (s.tol !== p.tol || s.tegund !== p.tegund))) setPanelOpen(false);
      }),
    []
  );
  // „Hús og breytingar" í síma: spjaldið liggur yfir teikningunni, svo það víkur á meðan teiknað er og opnast aftur þegar
  // hluturinn er kominn (þá á að skrá hæðirnar).
  useEffect(
    () =>
      useHusgerd.subscribe((s, p) => {
        if (s.bida && s.bida !== p.bida) {
          setPanelOpen(false);
          setMobileToolsOpen(false);
          if (erSimi()) toast.message(LEIDBEINING[s.bida], { id: "husgerd", duration: 5000 });
        }
        if (!s.bida && p.bida) toast.dismiss("husgerd");
        if (s.sidasti && s.sidasti !== p.sidasti && erSimi()) setPanelOpen(true);
      }),
    []
  );
  const markBusyRef = useRef(false);
  const hydrated = useBoardStore((s) => s.hydrated);
  const importProgress = useBoardStore((s) => s.importProgress);
  const rymiTillagaOpin = useRymiTillaga((s) => s.stig !== "lokad");
  const objects = useBoardStore((s) => s.objects);
  const pixelsPerMeter = useBoardStore((s) => s.pixelsPerMeter);
  const hamur = useHamur((s) => s.hamur);
  // Hliðarspjaldið má leggja saman (útlitsval vafrans).
  const [spjaldFalid, setSpjaldFalidState] = useState(false);
  useEffect(() => {
    try {
      setSpjaldFalidState(localStorage.getItem("tp_spjald_falid") === "1");
    } catch {
      /* ekkert */
    }
  }, []);
  const setSpjaldFalid = useCallback((v: boolean) => {
    setSpjaldFalidState(v);
    try {
      localStorage.setItem("tp_spjald_falid", v ? "1" : "0");
    } catch {
      /* ekkert */
    }
  }, []);
  const camera = useBoardStore((s) => s.camera);
  const selectedIds = useBoardStore((s) => s.selectedIds);
  // Skoðunarhamur (`?skoda=<slóð teikningar>&titill=<heiti>`, lib/board/skodun.ts): teikningin opnast í minni, ekkert
  // borð verður til fyrr en „Vista sem borð". Lesið einu sinni við ræsingu (síðan er aðeins teiknuð í vafranum).
  const [skodunBeidni] = useState(() => (typeof window === "undefined" ? null : lesaSkodunarBeidni(window.location.search, window.location.hash)));
  // `?uttekt=<félag>&haed=<hæð>` (eða &plan=): lesið einu sinni við ræsingu — opnunarleiðin hreinsar slóðina á eftir.
  const [uttektBeidni] = useState(() => {
    if (typeof window === "undefined") return false;
    const q = new URLSearchParams(window.location.search);
    return Number(q.get("uttekt") || 0) > 0 && !!(q.get("haed") || q.get("plan"));
  });
  // Forsíða (Verkefni, Agnar 2026-11-14): opnast sjálfkrafa á síma við venjulega ræsingu — EKKI þegar djúptengill
  // (?skoda=/?uttekt=) opnar tiltekna teikningu. Verkefni-hnappurinn opnar hana líka hvenær sem er.
  // `?bord=<id>&ham=<hamur>` (Agnar 25.12.2026, „Hús og breytingar"): slóð sem opnar tiltekið borð beint í tilteknum ham, með
  // allri teikningunni á skjánum. `&syn=3d` opnar þrívíddina strax og `&syn=mynd` raunmyndina (í síma eru þær annars undir „Verkfæri").
  const [bordBeidni] = useState(() => {
    if (typeof window === "undefined") return null;
    const q = new URLSearchParams(window.location.search);
    const id = q.get("bord") || "";
    return /^[\w-]{6,40}$/.test(id) ? { id, ham: q.get("ham") || "", thrividd: q.get("syn") === "3d", raunmynd: q.get("syn") === "mynd" } : null;
  });
  // `?nytt=verkstaedi`: nýtt autt borð með leiðsögnina „Frá teikningu að mynd" opna. Borðið vistast fyrst þegar eitthvað er gert.
  const [nyttBeidni] = useState(() => typeof window !== "undefined" && !bordBeidni && new URLSearchParams(window.location.search).get("nytt") === "verkstaedi");
  const [heimaOpin, setHeimaOpin] = useState(() => !skodunBeidni && !uttektBeidni && !bordBeidni && !nyttBeidni && erSimi());
  const skodunVirk = useSkodun((s) => s.virk);
  // Úttektarhæð opnuð án borðs (skoðun með `uttekt`): viðmótið er eins og á venjulegu úttektarborði — „Vista í úttekt“ sést
  // og skoðunarborðinn („Vista sem borð“) ekki. Borðið verður til við fyrstu breytingu eða vistun.
  const skodunUttekt = useSkodun((s) => s.virk && s.uttekt);
  const skodunVidBreytingu = useSkodun((s) => s.virk && s.vidBreytingu);
  const skodunVistar = useSkodun((s) => s.vistar);

  useEffect(() => {
    if (skodunBeidni) opnaSkodun(skodunBeidni.titill, skodunBeidni.slod);
    // Úttektarhæð úr Slökkvitæki-appinu: síðasta borðið er EKKI hlaðið fyrst (mælt 10.11.2026 á framleiðslu: 3,2 s frost á
    // aðalþræðinum + niðurhal mynda borðs sem er svo hent). Biðstaða í minni; opnunarleiðin hér að neðan skiptir yfir á borð
    // hæðarinnar (switchBoard) eða opnar hana í skoðun — og hleður síðasta borðinu aðeins ef opnunin bregst.
    else if (uttektBeidni) opnaSkodun("Opna teikningu…", "");
    else if (bordBeidni) {
      void (async () => {
        const til = await veljaBordVidRaesingu(bordBeidni.id).catch(() => true);
        if (til && HAMIR.some((x) => x.id === bordBeidni.ham)) useHamur.getState().setHamur(bordBeidni.ham as HamurId);
        const hrein = new URL(window.location.href);
        ["bord", "ham", "syn"].forEach((k) => hrein.searchParams.delete(k));
        window.history.replaceState({}, "", hrein.pathname + hrein.search);
        await loadBoard();
        if (getCurrentBoardId() !== bordBeidni.id || !useBoardStore.getState().objects.length) {
          toast.error(til ? "Náði ekki í borðið. Athugaðu netið og opnaðu slóðina aftur." : "Borðið fannst ekki. Síðasta borð er opið í staðinn.");
          return;
        }
        const bord = useBoardStore.getState(), teikningar = bord.objects.filter((o) => o.type === "image");
        const flotur = document.querySelector(".tp-drawing-surface")?.getBoundingClientRect();
        if (flotur?.width) bord.setCamera(cameraFit(boardBounds(teikningar.length ? teikningar : bord.objects), flotur.width, flotur.height));
        if (bordBeidni.thrividd && bord.objects.some((o) => o.husgerd?.gerd === "hus")) useHusgerd.getState().setThrividd(true);
        if (bordBeidni.raunmynd && bord.objects.some((o) => o.husgerd?.gerd === "hus")) useHusgerd.getState().setRaunmynd(true);
      })();
    } else if (nyttBeidni) {
      void (async () => {
        const hrein = new URL(window.location.href);
        hrein.searchParams.delete("nytt");
        window.history.replaceState({}, "", hrein.pathname + hrein.search);
        await loadBoard();
        await createBoard("Nýtt verkstæði");
        useHamur.getState().setHamur("husgerd");
        if (erSimi()) setPanelOpen(true);
      })();
    } else void loadBoard();
    // Prófunar-krókur: reykprófin (tools/turbopaint-smoke.cjs) lesa raun-stöðu
    // borðsins gegnum window.__tpStore í stað þess að giska út frá DOM.
    // Táknin fylgja með svo hægt sé að sanna litina, stimpilstærðina og
    // endurnefninguna á raunverulegu stillingunum en ekki afriti af þeim.
    const w = window as unknown as Record<string, unknown>;
    w.__tpStore = useBoardStore;
    w.__tpFjolcrop = useFjolcrop;
    w.__tpSjalfvirkt = useSjalfvirkt;
    w.__tpSymbols = symbolsApi;
    w.__tpSettings = symbolSettingsApi;
    w.__tpKit = { makeSymbol, exportTiledPdf, getRegisteredStage, detectFirewallsOnPlan, loadPlanCanvas, lesaTextaTeikningar, sltBrslOrd, sltBrslStadir };
    // Skoðunarprófið (tools/turbopaint-skodun.cjs) les stöðu skoðunar og mælir upplausn myndarinnar sjálfrar.
    w.__tpSkodun = useSkodun;
    w.__tpEign = getAssetBlob;
  }, [skodunBeidni]);

  // Forsíða (Verkefni): opna valið verkefni / búa til nýtt. Bíður eftir grunnhleðslu (loadBoard) svo switchBoard eigi
  // gilt núverandi borð — annars gæti persistBoard búið til draugaborð úr tómu ástandi.
  const bidaHydrunar = useCallback(async () => {
    for (let i = 0; i < 200 && !useBoardStore.getState().hydrated; i++) await new Promise((r) => setTimeout(r, 50));
  }, []);
  const opnaVerkefni = useCallback(
    async (id: string) => {
      await bidaHydrunar();
      // Náist borðið ekki er forsíðan áfram opin með skilaboðum — fyrra borð er óbreytt undir henni
      if (id !== getCurrentBoardId() && !(await opnaBordMedSkilabodum(id))) return;
      setHeimaOpin(false);
    },
    [bidaHydrunar]
  );
  const nyttVerkefni = useCallback(async () => {
    await bidaHydrunar();
    await createBoard();
    setHeimaOpin(false);
  }, [bidaHydrunar]);

  // Lag-smellur á hlut utan skjás: miðja myndavélina á hann (sama zoom).
  const focusObject = useCallback(
    (id: string) => {
      const st = useBoardStore.getState();
      const obj = st.objects.find((o) => o.id === id);
      if (!obj) return;
      const b = boardBounds([obj]);
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const cam = st.camera;
      const sx = cx * cam.scale + cam.x;
      const sy = cy * cam.scale + cam.y;
      const margin = 40;
      const inView =
        sx >= margin && sy >= margin && sx <= size.width - margin && sy <= size.height - margin;
      if (inView) return;
      st.setCamera({
        scale: cam.scale,
        x: size.width / 2 - cx * cam.scale,
        y: size.height / 2 - cy * cam.scale,
      });
    },
    [size.width, size.height]
  );

  useEffect(() => {
    if (!hydrated) return;
    const unsub = useBoardStore.subscribe(schedulePersist);
    // Breytingar sem notandinn gerði MEÐAN hleðslan stóð yfir (t.d. skírði
    // borðið á hægu neti) gerðust fyrir áskriftina — grípum þær núna.
    schedulePersist();
    return unsub;
  }, [hydrated]);

  // Rými úr veggjum fylgja veggjunum, og sýnileiki mælistikanna er munaður í tækinu.
  useEffect(() => {
    if (!hydrated) return;
    useMaelistikur.getState().lesa();
    return rymiFylgiVeggjum();
  }, [hydrated]);

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    const measure = () => {
      setSize({ width: el.clientWidth, height: el.clientHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hydrated]);

  const markFirewalls = useCallback(
    async (
      plans: typeof objects,
      textByObjectId: Record<string, OcrWord[]> = {}
    ) => {
      const images = plans.filter((o): o is Extract<typeof o, { type: "image" }> => o.type === "image");
      if (!images.length) {
        toast.message("Ekkert gólfplön á borðinu til að merkja");
        return;
      }
      // Tvísmellur á E-30/E-60 meðan greining keyrir tvöfaldaði minnisálagið
      // og átti sinn þátt í frystingunni — ein keyrsla í einu.
      if (markBusyRef.current) {
        toast.message("Eldveggja-greining er þegar í gangi — augnablik…");
        return;
      }
      markBusyRef.current = true;
      try {
        const nidurstodur: EiNidurstada[] = [];
        for (let i = 0; i < images.length; i++) {
          const plan = images[i];
          useBoardStore.getState().setImportProgress({
            fileName: plan.name,
            percent: 8,
            message: `Les EI-merkingar teikningarinnar (${i + 1}/${images.length})…`,
          });
          const res = await detectFirewallsOnPlan(plan, {
            extraWords: textByObjectId[plan.id],
            onProgress: (message, percent) =>
              useBoardStore.getState().setImportProgress({
                fileName: plan.name,
                percent,
                message,
              }),
          });
          // Kvarði úr „1:100" á blaðinu ef borðið hefur engan (PDF-síða: borðeiningar á pt)
          const kvardi = drawingScaleFromWords(res.words);
          if (kvardi && plan.pixelsPerPdfPoint && !useBoardStore.getState().pixelsPerMeter) {
            useBoardStore.getState().setPixelsPerMeter(pixelsPerMeterFromScale(kvardi, plan.pixelsPerPdfPoint));
          }
          // EI-greiningin gerir AÐEINS eldveggi — SLT/BRSL á sinn eigin takka (Agnar 07.10.2026: „slt/brsl lesturinn er
          // ekki að lesa það heldur ei-60")
          nidurstodur.push({ plan, merki: res.objects, hits: res.hits, midar: res.midar });
          // Öndun milli teikninga — látum React mála framvinduna og GC hreinsa
          await new Promise((resolve) => setTimeout(resolve, 60));
        }
        const t = await beitaEiNidurstodum(nidurstodur, (o) => isFirewallMark(o));
        useBoardStore.getState().setImportProgress(null);
        if (t.hits) {
          toast.success(
            `${t.hits} EI-merki: ${t.eldveggir} eldveggir festir á veggi` +
              (t.nyir ? ` (${t.nyir} nýir — teikningin átti enga veggi)` : t.breyttir ? ` (${t.breyttir} veggir fengu eldflokk)` : "") +
              (t.lausir ? ` · ${t.lausir} miðar fundu engan vegg — engin lína` : "") +
              " · ⌘Z afturkallar",
            { duration: 6000 }
          );
        } else {
          toast.message("Fann engin EI-30 / EI-60 merki á teikningunni");
        }
      } catch (err) {
        useBoardStore.getState().setImportProgress(null);
        toast.error(err instanceof Error ? err.message : "Gat ekki merkt eldveggi");
      } finally {
        markBusyRef.current = false;
      }
    },
    []
  );

  // „SLT / BRSL af teikningu" (Slökkvitæki-hamur) — AÐEINS slökkvitæki, slöngur og skilti; eldveggir eiga sinn takka
  // („EI-30 / EI-60"). Agnar 07.10.2026, Álfaborg 1. hæð: „slt/brsl lesturinn er ekki að lesa það heldur ei-60". Hver
  // BRSL-merking verður slanga Á TÁKNI slöngukeflisins (ekki á textanum), SLT við hliðina eða þar sem textinn stendur;
  // hvert tæki tengist óstaðsettu tæki staðarins af réttri tegund, annars „ótengt" (Nýtt við vistun). Eitt ⌘Z-skref.
  const sltBusyRef = useRef(false);
  const merkjaSltBrsl = useCallback(async () => {
    const st0 = useBoardStore.getState();
    const allar = st0.objects.filter((o): o is ImageObject => o.type === "image" && !o.hidden);
    const valdar = allar.filter((o) => st0.selectedIds.includes(o.id));
    const images = valdar.length ? valdar : allar;
    if (!images.length) {
      toast.message("Engin teikning á borðinu til að lesa");
      return;
    }
    if (sltBusyRef.current || markBusyRef.current) {
      toast.message("Lestur teikningar er þegar í gangi — augnablik…");
      return;
    }
    sltBusyRef.current = true;
    const t0 = performance.now();
    try {
      const teikningar: SltBrslTeikning[] = [];
      for (let i = 0; i < images.length; i++) {
        const plan = images[i];
        const framvinda = (message: string, percent: number) =>
          useBoardStore.getState().setImportProgress({ fileName: plan.name, percent, message });
        framvinda(`Les SLT / HSL / BRSL af teikningunni (${i + 1}/${images.length})…`, 8);
        // Skrifstofutölvan (RapidOCR, luna-bridge merki-ocr) les SAMHLIÐA — líka lóðrétt og í ramma (Agnar 11.10.2026, DRA
        // ehf: „HSL" upp á rönd við veggi, sem tesseract les ekki). Vafrinn les aðeins lárétt (⅓ tímans); náist ekki í
        // brúna stendur lestur vafrans einn.
        let bruStada = "";
        const bruP = merkiUrBru(plan.assetId, (t) => {
          bruStada = t;
        }).catch(() => null);
        // Allar fjórar áttir (0°, 90°, 270°, 180°) í vafranum: blöð eru teiknuð á hlið og merki standa á hvolfi (Agnar 26.10.2026:
        // „það þarf að lesa úr nokkrum angles“; Bríetartún 9 / Höfðatorg: texti lóðréttur, HST ekki lesið). Mælt: lárétt eitt og sér
        // fann 0 HST/BS á blaðinu, lóðrétt lestur 2 101 orð. Skrifstofutölvan bætir RapidOCR við ef hún svarar.
        const r = await lesaTextaTeikningar(plan, { medBlek: true, lodrett: true, hvolf: true, onProgress: framvinda });
        framvinda(bruStada ? "Skrifstofutölvan: " + bruStada : "Bíð eftir skrifstofutölvunni (RapidOCR)…", 96);
        const bru = await bruP;
        if (bru && bru.ord.length) r.words = r.words.concat(iMyndardila(bru, r.srcW, r.srcH));
        if (!bru) toast.message("Skrifstofutölvan svaraði ekki — lestur vafrans úr öllum fjórum áttum stendur einn");
        const { teikning, log } = await sltBrslUrTexta(plan, r, framvinda);
        console.info("[SLT] " + JSON.stringify(log));
        teikningar.push(teikning);
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
      // Tæki staðarins — FERSK úr úttektinni (tæki sem eru merki á einhverri hæð eru staðsett og ekki tekin)
      const cid = images.find((p) => p.uttekt)?.uttekt?.companyId ?? null;
      let taeki: UttektTaeki[] | null = null;
      let haedir: UttektHaed[] = [];
      if (cid) {
        useBoardStore.getState().setImportProgress({ fileName: images[0].name, percent: 96, message: "Sæki tæki staðarins…" });
        try {
          const u = await saekjaUttekt(cid);
          taeki = u.taekiThekkt ? u.taeki : null;
          haedir = u.haedir;
          useUttektGogn.getState().setGogn({ companyId: cid, nafn: u.nafn, haedir: u.haedir, taeki: u.taeki, taekiThekkt: u.taekiThekkt, taekiVilla: u.taekiVilla });
          if (!u.taekiThekkt) toast.message(`Tækin verða ótengd. ${u.taekiVilla ?? ""}`.trim(), { duration: 7000 });
        } catch (err) {
          toast.error("Gat ekki sótt tæki staðarins — tækin verða ótengd: " + (err instanceof Error ? err.message : String(err)));
        }
      }
      let draegi = false;
      try {
        draegi = localStorage.getItem(DRAEGI_LYKILL) === "1";
      } catch {
        /* einkagluggi */
      }
      const st = useBoardStore.getState();
      st.commitHistory();
      const b = beitaSltBrsl(st.objects, teikningar, { taeki, haedir, draegi });
      useBoardStore.setState({ objects: b.objects, selectedIds: [] });
      useBoardStore.getState().setImportProgress(null);
      const brsl = b.samantekt.reduce((s, x) => s + x.brsl, 0);
      const slt = b.samantekt.reduce((s, x) => s + x.slt, 0);
      const tengd = b.samantekt.reduce((s, x) => s + x.tengd.length, 0);
      const fyrir = b.samantekt.reduce((s, x) => s + x.fyrir, 0);
      const otengdT: Partial<Record<TaekjaTegund, number>> = {};
      for (const x of b.samantekt) {
        for (const [k, n] of Object.entries(x.otengdTegundir) as [TaekjaTegund, number][]) otengdT[k] = (otengdT[k] ?? 0) + n;
      }
      const otengd = Object.values(otengdT).reduce((s, n) => s + (n ?? 0), 0);
      // 15.10.2026: búnaður í römmum (R / S / H / B) og skilti (BO / ÚT) — talið með (Agnar: „sjá hvað það eru margir
      // reykskynjarar og búnaður í húsinu")
      const bunadurT: Partial<Record<TaekjaTegund, number>> = {};
      for (const x of b.samantekt) {
        for (const [k, n] of Object.entries(x.bunadur) as [TaekjaTegund, number][]) bunadurT[k] = (bunadurT[k] ?? 0) + n;
      }
      const bunadur = Object.values(bunadurT).reduce((s, n) => s + (n ?? 0), 0);
      const bunadurFyrir = b.samantekt.reduce((s, x) => s + x.bunadurFyrir, 0);
      const skilti = b.samantekt.reduce((s, x) => s + (x.skilti.bjorgunarop ?? 0) + (x.skilti.ut ?? 0), 0);
      console.info(
        "[SLT] " +
          JSON.stringify({
            ms: Math.round(performance.now() - t0),
            brsl,
            slt,
            tengd: b.samantekt.flatMap((x) => x.tengd.map((t) => [t.hvad, t.unitId, t.serial])),
            otengd: otengdT,
            fyrir,
            bunadur: bunadurT,
            bunadurFyrir,
            skilti: b.samantekt.map((x) => x.skilti),
            fjarlaegd: b.fjarlaegd,
          })
      );
      if (!brsl && !slt && !bunadur && !skilti) {
        toast.message(
          "Fann engin SLT / BRSL, búnað í römmum né skilti á teikningunni" +
            (bunadurFyrir ? ` · ${bunadurFyrir} rammar áttu tákn fyrir` : "") +
            (b.fjarlaegd ? ` · ${b.fjarlaegd} eldri 165.BR1-merki fjarlægð` : "")
        );
        return;
      }
      toast.success(
        `${brsl} BRSL · ${slt} SLT á teikningunni` +
          (tengd ? ` · ${tengd} tengd við tæki staðarins (bráðabirgða — tákn með tegund ganga fyrir við „Vista í úttekt“)` : "") +
          (otengd
            ? ` · ${otengd} ótengd (${(Object.keys(otengdT) as TaekjaTegund[]).map((k) => `${TEGUND_HEITI[k]} ${otengdT[k]}`).join(", ")}) — verða „Nýtt“ við vistun`
            : "") +
          (fyrir ? ` · ${fyrir} áttu tæki fyrir` : "") +
          (bunadur
            ? ` · búnaður: ${(Object.keys(bunadurT) as TaekjaTegund[]).map((k) => `${bunadurT[k]} ${TEGUND_HEITI[k].toLowerCase()}`).join(", ")} (tengist tækjum við vistun, annars Nýtt)`
            : "") +
          (bunadurFyrir ? ` · ${bunadurFyrir} rammar áttu tákn fyrir` : "") +
          (skilti ? ` · ${skilti} skilti (BO / ÚT)` : "") +
          (b.fjarlaegd ? ` · ${b.fjarlaegd} eldri 165.BR1-merki fjarlægð` : "") +
          " · ⌘Z afturkallar",
        { duration: 9000 }
      );
    } catch (err) {
      useBoardStore.getState().setImportProgress(null);
      toast.error(err instanceof Error ? err.message : "Gat ekki lesið SLT / BRSL");
    } finally {
      sltBusyRef.current = false;
    }
  }, []);

  const runImport = useCallback(async (
    files: File[],
    world?: { x: number; y: number },
    opts?: {
      asPlan?: boolean;
      skonnun?: { blob: Blob; nafn: string; b: number; h: number; lykill?: string };
      /** Skoðun: teikningin ein — enginn 165.BR1-miði við hliðina. */
      anMerkja?: boolean;
      /** PDF: aðeins þessi síða settsins. */
      sida?: number;
      /** Skjáskot úr klippiborði (hluti af teikningu): miðjuð á `world`, minnkuð ef hún er stór, valin — og myndavélin hreyfist EKKI. */
      hluti?: boolean;
    }
  ): Promise<BoardObject[]> => {
    const json = files.find((f) => f.name.endsWith(".kjarni.json") || f.name.endsWith(".json"));
    if (json) {
      await importKjarniJson(json);
      return [];
    }
    const supported = files.filter((f) => classifyFile(f) !== "unknown");
    if (!supported.length && !opts?.skonnun) {
      toast.error("Stuðningur er við PDF, TIF, PNG, JPG og SVG.");
      return [];
    }
    const origin = world ?? {
      x: boardBounds(useBoardStore.getState().objects).x,
      y: boardBounds(useBoardStore.getState().objects).y + boardBounds(useBoardStore.getState().objects).height + 80,
    };
    try {
      // Skörp skönnun: myndin er þegar tilbúin (TIF-frumritið í ramma JPEG skjalasafnsins).
      const { objects: incoming, warnings } = opts?.skonnun
        ? await importSkonnun(opts.skonnun, origin)
        : await importFiles(
            supported,
            useBoardStore.getState().importQuality,
            origin,
            (fileName, percent, message) =>
              useBoardStore.getState().setImportProgress({ fileName, percent, message }),
            { sida: opts?.sida }
          );
      useBoardStore.getState().setImportProgress(null);
      if (!incoming.length) {
        toast.error(warnings[0] || "Ekkert kom inn");
        return [];
      }
      const isPlan = opts?.asPlan || supported.some((f) => {
        const kind = classifyFile(f);
        return kind === "pdf" || kind === "tiff";
      });
      if (opts?.hluti) {
        // Skjáskot af litlum hluta teikningar (Agnar 23.10.2026: „paste að skjáskot inn á turboprint … af svona litlum pörtum"):
        // lendir MIÐJUÐ í sjónsviðinu og er minnkuð niður í 60 % af því ef hún er stærri, svo hún sé á skjánum og hægt sé að draga hana á
        // réttan stað og stilla stærðina. Hún er valin; myndavélin helst kyrr (annars hoppar borðið út af hverju límdu broti).
        const view = shellRef.current;
        const cam = useBoardStore.getState().camera;
        const vw = view ? view.clientWidth / cam.scale : 0;
        const vh = view ? view.clientHeight / cam.scale : 0;
        const stillt = incoming.map((img) => {
          const k = vw > 0 && vh > 0 ? Math.min(1, (vw * 0.6) / img.width, (vh * 0.6) / img.height) : 1;
          const w = img.width * k;
          const h = img.height * k;
          return { ...img, width: w, height: h, x: origin.x - w / 2, y: origin.y - h / 2 };
        });
        useBoardStore.getState().addObjects(stillt, false);
        useBoardStore.getState().setTool("select");
        useBoardStore.getState().setSelected(stillt.map((o) => o.id));
        useBoardStore.getState().setImportProgress(null);
        toast.success("Skjáskotið er á borðinu — dragðu það á réttan stað og stilltu stærðina");
        warnings.forEach((w) => toast.message(w));
        return stillt;
      }
      const kit = isPlan && !opts?.anMerkja ? withLayerId(incoming.flatMap((img) => markupKitForPlan(img)), LAYER_ALMENNT) : [];
      useBoardStore.getState().addObjects([...incoming, ...kit], false);
      useBoardStore.getState().setTool("select");
      const bounds = boardBounds([...incoming, ...kit]);
      const view = shellRef.current;
      if (view) {
        useBoardStore.getState().setCamera(cameraFit(bounds, view.clientWidth, view.clientHeight));
      }
      useBoardStore.getState().setImportProgress(null);
      toast.success(
        isPlan
          ? "Gólfplön á borðinu — smelltu E-30 / E-60 til að merkja eldveggi"
          : incoming.length === 1
            ? `${incoming[0].name} er á borðinu`
            : `${incoming.length} síður settar á borðið`
      );
      warnings.forEach((w) => toast.message(w));
      // Ekki keyra OCR sjálfkrafa. Á TIF (og JPEG af skjalasafninu) tók
      // Tesseract svo langan tíma að innflutningurinn virtist stoppa.
      return incoming;
    } catch (err) {
      useBoardStore.getState().setImportProgress(null);
      toast.error(err instanceof Error ? err.message : "Innflutningur mistókst");
      return [];
    }
  }, []);

  const dropSymbol = useCallback((symbolId: string, world: { x: number; y: number }) => {
    if (symbolId === "firewall") {
      // Eldveggur er VEGGUR með tegund EI-60, dreginn eins og veggur — ekki stimplaður sem merki.
      teiknaEldvegg("ei60");
      toast.message("Eldveggur EI-60: haltu inni og dragðu eftir veggnum — slepptu til að ljúka");
      return;
    }
    // Miðjar á stimpilstærðinni, ekki fastri 32 — annars lenti táknið út undan
    // bendlinum um leið og stærðin var stillt.
    const px = stimpilStaerdBords(useBoardStore.getState().objects, getStampSize(), world);
    const half = px / 2;
    // Engin grind-festing: táknið lendir þar sem því var sleppt (sbr. dráttinn).
    const spot = { x: world.x - half, y: world.y - half };
    const obj = makeSymbol(symbolId, spot.x, spot.y, undefined, px);
    useBoardStore.getState().addObjects([obj], true);
    useBoardStore.getState().setTool("select");
  }, []);

  const [stripPlanId, setStripPlanId] = useState<string | null>(null);
  const [thrividd, setThrividd] = useState(false);
  const husThrividd = useHusgerd((s) => s.thrividd);
  const husRaunmynd = useHusgerd((s) => s.raunmynd);
  const bordNafn = useBoardStore((s) => s.name);

  const resolvePlan = useCallback(() => {
    const state = useBoardStore.getState();
    const images = state.objects.filter(
      (o): o is Extract<typeof o, { type: "image" }> => o.type === "image" && !o.hidden
    );
    const selected = images.find((img) => state.selectedIds.includes(img.id));
    if (selected) return selected;
    if (state.selectedIds.length) {
      const chosen = state.objects.filter((o) => state.selectedIds.includes(o.id));
      // Valinn hlutur sem er festur við teikningu (t.d. greindur veggur) vísar á hana beint — líka þótt lagið „Teikning" sé falið
      const foreldri = images.find((img) => chosen.some((o) => o.parentId === img.id));
      if (foreldri) return foreldri;
      const host = images.find((img) => objectsOnDocument(img, chosen).length > 0);
      if (host) return host;
    }
    return images.length === 1 ? images[0] : null;
  }, []);

  const runStrip = useCallback(
    async (planId: string, opts: StripOpts) => {
      const plan = useBoardStore.getState().objects.find((o) => o.id === planId);
      if (!plan || plan.type !== "image") return;
      try {
        useBoardStore.getState().setImportProgress({
          fileName: plan.name,
          percent: 4,
          message: "Hreinsa bakgrunn — geri hvítt á bak við…",
        });
        const { canvas, fjoldi } = await siaTeikningu(
          plan,
          { ...opts.sia, naemi: opts.threshold },
          (p) =>
            useBoardStore.getState().setImportProgress({
              fileName: plan.name,
              percent: Math.round(p * 0.55),
              message: "Síur — greini veggi, blek og liti…",
            })
        );
        // Valinn flokkur sem fannst hvergi: segja það, ekki skila hljóðlaust hvítri síðu
        const tomt = (["veggir", "thunnt", "rautt", "bleikt"] as const).filter((k) => opts.sia[k] && fjoldi[k] === 0);
        if (tomt.length) {
          const heiti = { veggir: "veggir", thunnt: "þunnt blek", rautt: "rauðar merkingar", bleikt: "bleikar línur" };
          toast.message("Fannst ekki á teikningunni: " + tomt.map((k) => heiti[k]).join(", "));
        }
        let assetId = await canvasToAsset(canvas);
        // Eitt ⌘Z skilar upprunalegu myndinni (asset-skipti í einni sögufærslu).
        useBoardStore.getState().patchObject(plan.id, { assetId }, true);
        const needOcr = opts.keepFw || !opts.keepNames;
        if (needOcr) {
          const updated = useBoardStore.getState().objects.find((o) => o.id === plan.id);
          if (updated && updated.type === "image") {
            const res = await detectFirewallsOnPlan(updated, {
              onProgress: (message, percent) =>
                useBoardStore.getState().setImportProgress({
                  fileName: plan.name,
                  percent: 55 + Math.round(percent * 0.4),
                  message,
                }),
            });
            const toErase = res.words.filter(
              (w) =>
                (!opts.keepNames && isNameWord(w.text) && !isFirewallLabelWord(w.text)) ||
                (!opts.keepFw && isFirewallLabelWord(w.text))
            );
            if (toErase.length) {
              whiteOutWords(canvas, toErase);
              assetId = await canvasToAsset(canvas);
              useBoardStore.getState().patchObject(plan.id, { assetId }, false);
            }
            if (opts.keepFw && res.objects.length) {
              await beitaEiNidurstodum(
                [{ plan: updated, merki: res.objects, hits: res.hits, midar: res.midar }],
                (o) => isFirewallMark(o) && o.parentId === plan.id
              );
            }
          }
        }
        canvas.width = 0;
        canvas.height = 0;
        useBoardStore.getState().setImportProgress(null);
        toast.success(
          (opts.keepFw ? "Teikningin síuð — eldveggir merktir" : "Teikningin síuð") + " · ⌘Z skilar upprunalegu myndinni"
        );
      } catch (err) {
        useBoardStore.getState().setImportProgress(null);
        toast.error(err instanceof Error ? err.message : "Hreinsun mistókst");
      }
    },
    []
  );

  // Veggjagreiningin („Veggir") býr í VeggjaGreining (veggjaritillinn): línuflokkar PDF valdir, forskoðun, og
  // Bæta við / Skipta út / Hætta við — veggjum sem fyrir eru er aldrei hent hljóðlaust.

  // Sameiginlegar aðgerðir efstu stikunnar og hamstikunnar (HamStika) — ein útgáfa af hverri.
  const merkjaEldveggi = useCallback(() => {
    // Sé teikning valin er AÐEINS hún greind — annars allar á borðinu.
    const st = useBoardStore.getState();
    const chosen = st.objects.filter((o) => o.type === "image" && st.selectedIds.includes(o.id));
    void markFirewalls(chosen.length ? chosen : st.objects);
  }, [markFirewalls]);
  const hreinsaTeikningu = useCallback(() => {
    const plan = resolvePlan();
    if (!plan) {
      toast.error("Engin teikning fannst — veldu teikninguna fyrst");
      return;
    }
    setStripPlanId(plan.id);
  }, [resolvePlan]);
  const greinaVeggi = useCallback(() => {
    // sama regla og „Greina veggi…" / „Finna veggi" í ritlinum (greining-teikning.ts)
    const st = useBoardStore.getState();
    const plan = teikningTilGreiningar(st.objects, st.selectedIds);
    if (!plan) {
      toast.error("Engin teikning fannst — veldu teikninguna fyrst");
      return;
    }
    if (plan.rotation) {
      toast.error("Teikningunni hefur verið snúið — veggjagreining styður aðeins óbreytta stefnu enn");
      return;
    }
    useVeggjaRitill.getState().opnaGreiningu(plan.id);
  }, []);
  const hamAdgerd = useCallback(
    (a: HamAdgerd) => {
      const st = useBoardStore.getState();
      switch (a) {
        case "eyda-linu":
          st.setTool("eydalinu");
          toast.message("Eyða línu: smelltu á línu sem á að hverfa (vigur-PDF) — öll línan fer, ⌘Z afturkallar · Esc hættir");
          return;
        case "strokledur":
          st.setTool("hvitpensill");
          toast.message("Strokleður: strjúktu yfir það sem á að hverfa — stærðin fylgir línuþykktinni neðst · Esc hættir");
          return;
        case "hreinsa-svaedi":
          st.setTool("hvitta");
          toast.message("Hreinsa svæði: dragðu kassa yfir það sem á að hverfa af teikningunni — Esc hættir");
          return;
        case "kvarda":
          st.setTool("calibrate");
          toast.message("Kvarði: dragðu línu eftir þekktri lengd á teikningunni og sláðu inn metrana");
          return;
        case "hreinsa":
          return hreinsaTeikningu();
        case "veggir":
          return greinaVeggi();
        case "teikna-vegg":
        case "teikna-hurd":
        case "teikna-gler": {
          const tg = a === "teikna-hurd" ? "hurd" : a === "teikna-gler" ? "gler" : "veggur";
          useVeggjaRitill.getState().kveikja("teikna");
          useVeggjaRitill.getState().setTegund(tg);
          toast.message(
            tg === "hurd" ? "Hurð: haltu inni og dragðu á milli karmanna — slepptu til að ljúka" : tg === "gler" ? "Gler: haltu inni og dragðu yfir gluggann — slepptu til að ljúka" : "Haltu inni vinstri músartakkanum og dragðu vegginn — slepptu til að ljúka",
            { duration: 2500 }
          );
          return;
        }
        case "thrividd":
          return setThrividd(true);
        case "slt-brsl":
          return void merkjaSltBrsl();
        case "ei":
          return merkjaEldveggi();
        case "eldveggur":
        case "teikna-ei60":
        case "teikna-ei30": {
          const tg = a === "teikna-ei30" ? "ei30" : "ei60";
          teiknaEldvegg(tg);
          toast.message(
            `Eldveggur ${tg === "ei60" ? "EI-60" : "EI-30"}: haltu inni og dragðu — slepptu til að ljúka. Núverandi vegg: veldu hann og ýttu á ${tg === "ei60" ? "4" : "5"}.`,
            { duration: 3000 }
          );
          return;
        }
        case "gegnumtok": {
          const n = st.refreshCrossings();
          toast.message(n ? `Gegnumtök: ${n} krossar vegg` : "Engin lögn krossar vegg");
          return;
        }
        case "rymi":
          st.startRoomDraft();
          toast.message("Rými: dragðu ferninga sem mynda rýmið — Enter lýkur, svo nafn og staða í hægra spjaldinu");
          return;
        case "finna-rymi":
          // Í síma er hliðarspjaldið ofan á teikningunni — tillagan sést ekki undir því.
          setPanelOpen(false);
          setMobileToolsOpen(false);
          void byrjaAdFinnaRymi();
          return;
        case "rymi-horn":
          st.startRoomPoly();
          toast.message("Rými með hornum: smelltu á hvert horn og lokaðu á fyrsta horninu — nafnið kemur í hægra spjaldinu");
          return;
        case "croppa-oft":
          raesaFjolcrop();
          toast.message("Croppa oft: dragðu kassa yfir hverja grunnmynd (1, 2, 3 …) — Enter sker, Esc hættir");
          return;
        case "gatreitur":
          st.setTool("checkbox");
          toast.message("Gátreitur: smelltu þar sem hann á að vera — hakaðu þegar verkið er klárt");
          return;
      }
    },
    [greinaVeggi, hreinsaTeikningu, merkjaEldveggi, merkjaSltBrsl]
  );

  const runCrop = useCallback(
    async (rect: { x: number; y: number; width: number; height: number }) => {
      const state = useBoardStore.getState();
      const images = state.objects.filter(
        (o): o is Extract<typeof o, { type: "image" }> => o.type === "image" && !o.hidden
      );
      // Efsta planið sem ramminn sker (aftar í listanum = ofar á borðinu).
      const plan = [...images]
        .reverse()
        .find(
          (img) =>
            rect.x < img.x + img.width &&
            rect.x + rect.width > img.x &&
            rect.y < img.y + img.height &&
            rect.y + rect.height > img.y
        );
      if (!plan) {
        toast.error("Ramminn nær ekki yfir neina teikningu");
        return;
      }
      if (Math.abs(plan.rotation % 360) > 0.5) {
        toast.error("Snúðu teikningunni í 0° áður en croppað er");
        return;
      }
      try {
        const res = await cropPlanAsset(plan, rect);
        // Tengd úttektarmynd / hluti blaðs: skurðurinn fylgir myndinni svo hnit merkja og veggja haldist rétt.
        useBoardStore.getState().patchObject(plan.id, { ...res, ...skurdurEftirCrop(plan, res) } as Partial<BoardObject>, true);
        toast.success("Króppað — ⌘Z afturkallar");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Cropp mistókst");
      }
    },
    []
  );

  // „Croppa oft" (Agnar 06.10.2026): margar grunnmyndir á einu blaði — einn kassi á hverja, allar skornar í einu á
  // nativum dílum og raðað hlið við hlið; hver hluti man svæðið sitt á blaðinu (dílar frummyndar) og fær „Tengja við hæð".
  const fjolcropBid = useRef(false);
  const runFjolcrop = useCallback(async () => {
    if (fjolcropBid.current) return;
    const kassar = useFjolcrop.getState().kassar;
    if (!kassar.length) {
      toast.message("Dragðu fyrst kassa yfir grunnmyndirnar");
      return;
    }
    const state = useBoardStore.getState();
    const myndir = state.objects.filter((o): o is ImageObject => o.type === "image" && !o.hidden);
    // Myndin sem kassarnir ná mest yfir (efsta ef jafnt).
    const skorun = (m: ImageObject) =>
      kassar.reduce((s, k) => {
        const w = Math.min(k.x + k.width, m.x + m.width) - Math.max(k.x, m.x);
        const h = Math.min(k.y + k.height, m.y + m.height) - Math.max(k.y, m.y);
        return s + (w > 0 && h > 0 ? w * h : 0);
      }, 0);
    let plan: ImageObject | null = null;
    for (const m of myndir) if (skorun(m) > 0 && (!plan || skorun(m) >= skorun(plan))) plan = m;
    if (!plan) {
      toast.error("Kassarnir ná ekki yfir neina teikningu");
      return;
    }
    if (Math.abs(plan.rotation % 360) > 0.5) {
      toast.error("Snúðu teikningunni í 0° áður en croppað er");
      return;
    }
    const gogn = useUttektGogn.getState().gogn;
    const cid = plan.uttekt?.companyId ?? plan.bladhluti?.companyId ?? gogn?.companyId ?? null;
    const rettGogn = gogn && cid && gogn.companyId === cid ? gogn : null;
    const imageUrlHaedar = plan.uttekt ? rettGogn?.haedir.find((h) => h.id === plan!.uttekt!.haedId)?.image_url ?? null : null;
    const blad = bladMyndar(plan, imageUrlHaedar, cid);
    // Hlið við hlið þar sem blaðið var — eða neðan við allt borðið ef röðin lenti ofan á því sem situr eftir.
    const hlutar = rodAnSkorunar(state.objects, plan, aetlaHluta(plan, blad, kassar));
    if (!hlutar.length) {
      toast.error("Kassarnir eru of litlir eða utan teikningarinnar");
      return;
    }
    if (hlutar.length < kassar.length) toast.message(`${kassar.length - hlutar.length} kassi náði ekki inn á teikninguna og var sleppt`);
    fjolcropBid.current = true;
    try {
      const eignir: string[] = [];
      for (const h of hlutar) eignir.push((await cropPlanAsset(plan, h.rammi)).assetId);
      const st = useBoardStore.getState();
      const r = beitaFjolcrop(st.objects, plan, blad, hlutar, eignir);
      st.commitHistory();
      useBoardStore.setState({ objects: r.objects, selectedIds: [] });
      useBoardStore.getState().setTool("select");
      const view = shellRef.current;
      if (view) useBoardStore.getState().setCamera(cameraFit(boardBounds(r.myndir), view.clientWidth, view.clientHeight));
      const erfd = r.erfingi != null ? r.myndir[r.erfingi] : null;
      toast.success(
        `${hlutar.length} hlutar skornir úr blaðinu — ⌘Z afturkallar.` +
          (erfd ? ` Hluti ${erfd.bladhluti?.nr} heldur tengingunni við hæðina sem var opnuð.` : "") +
          " Veldu hvern hluta og „Tengja við hæð“." +
          (r.eftir
            ? ` ${r.eftir} hlutir stóðu utan kassanna og sitja eftir` +
              (r.taekiEftir ? ` (${r.taekiEftir} tæki/merki — staða þeirra í úttektinni helst óbreytt)` : "") +
              "."
            : ""),
        { duration: 6000 }
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Croppa oft mistókst");
    } finally {
      fjolcropBid.current = false;
    }
  }, []);

  // „Finna sjálfkrafa": kassar utan um aðskildar grunnmyndir (blekþyrpingar með veggjalínum) á teikningunni.
  const finnaGrunnmyndirAMynd = useCallback(async () => {
    const st = useBoardStore.getState();
    const myndir = st.objects.filter((o): o is ImageObject => o.type === "image" && !o.hidden && !o.rotation);
    const plan =
      myndir.find((m) => st.selectedIds.includes(m.id)) ??
      myndir.find((m) => m.uttekt) ??
      [...myndir].sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (!plan) {
      toast.error("Engin teikning á borðinu");
      return;
    }
    const blob = getAssetBlob(plan.assetId);
    if (!blob) {
      toast.error("Teikningin er ekki í minni — opnaðu borðið aftur");
      return;
    }
    try {
      const bmp = await createImageBitmap(blob);
      const k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      // Smækkað í helmingsskrefum: ein stór smækkun tekur sýni og mjóar veggjalínur slitna (fannst ekkert á Ægisgötu 4).
      let src: CanvasImageSource = bmp, sw = bmp.width, sh = bmp.height;
      const tmp: HTMLCanvasElement[] = [];
      while (sw > w * 2) {
        const nw = Math.max(w, Math.round(sw / 2)), nh = Math.max(h, Math.round(sh / 2));
        const t = document.createElement("canvas");
        t.width = nw;
        t.height = nh;
        const tc = t.getContext("2d");
        if (!tc) break;
        tc.imageSmoothingQuality = "high";
        tc.fillStyle = "#fff";
        tc.fillRect(0, 0, nw, nh);
        tc.drawImage(src, 0, 0, nw, nh);
        tmp.push(t);
        src = t;
        sw = nw;
        sh = nh;
      }
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Gat ekki opnað canvas");
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(src, 0, 0, w, h);
      bmp.close();
      for (const t of tmp) {
        t.width = 0;
        t.height = 0;
      }
      const d = ctx.getImageData(0, 0, w, h).data;
      const gra = new Uint8Array(w * h);
      for (let i = 0, j = 0; i < w * h; i++, j += 4) gra[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
      c.width = 0;
      c.height = 0;
      const fundnir = finnaGrunnmyndir(gra, w, h);
      if (!fundnir.length) {
        toast.message("Fann engar aðskildar grunnmyndir — dragðu kassana sjálfur");
        return;
      }
      const sp = 0.01;
      useFjolcrop.getState().setjaAlla(
        fundnir.map((f) => ({
          x: plan.x + Math.max(0, f.x - sp) * plan.width,
          y: plan.y + Math.max(0, f.y - sp) * plan.height,
          width: Math.min(1, f.w + 2 * sp) * plan.width,
          height: Math.min(1, f.h + 2 * sp) * plan.height,
        }))
      );
      toast.message(`${fundnir.length} grunnmyndir fundust — lagaðu kassana, eyddu þeim sem eiga ekki við og ýttu á Croppa`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Leitin mistókst");
    }
  }, []);

  // „Hreinsa svæði": hvítar kassann á öllum teikningum sem hann sker (Agnar 04.10.2026).
  const runHvitta = useCallback(async (rect: { x: number; y: number; width: number; height: number }) => {
    const plon = useBoardStore
      .getState()
      .objects.filter(
        (o): o is Extract<typeof o, { type: "image" }> =>
          o.type === "image" &&
          !o.hidden &&
          rect.x < o.x + o.width &&
          rect.x + rect.width > o.x &&
          rect.y < o.y + o.height &&
          rect.y + rect.height > o.y
      );
    if (!plon.length) {
      toast.error("Kassinn nær ekki yfir neina teikningu");
      return;
    }
    try {
      for (const plan of plon) {
        if (Math.abs(plan.rotation % 360) > 0.5) {
          toast.error("Snúðu teikningunni í 0° áður en svæði er hreinsað");
          continue;
        }
        const res = await hvittaPlanAsset(plan, rect);
        useBoardStore.getState().patchObject(plan.id, res, true);
      }
      toast.success("Svæðið hreinsað — ⌘Z afturkallar · dragðu fleiri kassa eða Esc til að hætta");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Hreinsun mistókst");
    }
  }, []);

  // „Eyða línu": smellt á línu í vigur-PDF teikningu → hún og samliggjandi bútar hennar hvítast (Agnar 04.10.2026).
  // Sveimi: línan undir músinni lýsist rauð áður en smellt er (síðan lesin einu sinni, svo samstillt leit).
  const eydaLinuBid = useRef(false);
  const [ljosLina, setLjosLina] = useState<number[][] | null>(null);
  const sidurIMinni = useRef(new Map<string, PdfSida | null | "les">());
  const sveimaEydaLinu = useCallback((pt: { x: number; y: number }, vik: number) => {
    const plan = [...useBoardStore.getState().objects]
      .reverse()
      .find(
        (o): o is Extract<typeof o, { type: "image" }> =>
          o.type === "image" && !o.hidden && !o.rotation && pt.x >= o.x && pt.x <= o.x + o.width && pt.y >= o.y && pt.y <= o.y + o.height
      );
    if (!plan) return setLjosLina(null);
    const lykill = plan.id + "|" + plan.width + "x" + plan.height;
    const til = sidurIMinni.current.get(lykill);
    if (til === undefined) {
      sidurIMinni.current.set(lykill, "les");
      void lesaPdfSidu(plan)
        .then((s) => sidurIMinni.current.set(lykill, s))
        .catch(() => sidurIMinni.current.set(lykill, null));
      return;
    }
    if (!til || til === "les") return setLjosLina(null);
    const kx = til.breidd / plan.width;
    const f = finnaLinu(til.flokkar, [(pt.x - plan.x) * kx, (pt.y - plan.y) * kx], vik * kx);
    setLjosLina(f ? f.strik.map((s) => [plan.x + s[0] / kx, plan.y + s[1] / kx, plan.x + s[2] / kx, plan.y + s[3] / kx]) : null);
  }, []);
  const runEydaLinu = useCallback(async (pt: { x: number; y: number }, vik: number) => {
    if (eydaLinuBid.current) return;
    const plan = [...useBoardStore.getState().objects]
      .reverse()
      .find(
        (o): o is Extract<typeof o, { type: "image" }> =>
          o.type === "image" && !o.hidden && pt.x >= o.x && pt.x <= o.x + o.width && pt.y >= o.y && pt.y <= o.y + o.height
      );
    if (!plan) return;
    if (plan.rotation) {
      toast.error("Snúðu teikningunni í 0° fyrst");
      return;
    }
    eydaLinuBid.current = true;
    try {
      const sida = await lesaPdfSidu(plan);
      if (!sida) {
        toast.error("„Eyða línu\" virkar á teikningum úr vigur-PDF — notaðu strokleðrið (G) eða „Hreinsa svæði\" (B) á skannanir");
        return;
      }
      const kx = sida.breidd / plan.width;
      const fundin = finnaLinu(sida.flokkar, [(pt.x - plan.x) * kx, (pt.y - plan.y) * kx], vik * kx);
      if (!fundin) {
        toast.message("Engin lína akkúrat hér — smelltu beint á línuna");
        return;
      }
      const res = await hvittaStrik(plan, fundin.strik, sida.breidd, sida.haed, Number(fundin.flokkur) || 0.3);
      useBoardStore.getState().patchObject(plan.id, res, true);
      setLjosLina(null);
      toast.success(`Línu eytt (${fundin.strik.length} ${fundin.strik.length === 1 ? "bútur" : "bútar"}) — ⌘Z afturkallar`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gat ekki eytt línu");
    } finally {
      eydaLinuBid.current = false;
    }
  }, []);

  // Hvítur pensill: strokan máluð hvít á þær teikningar sem hún snertir.
  const runHvitPensill = useCallback(async (points: number[], breidd: number) => {
    const plon = useBoardStore
      .getState()
      .objects.filter((o): o is Extract<typeof o, { type: "image" }> => o.type === "image" && !o.hidden && !o.rotation);
    try {
      let n = 0;
      for (const plan of plon) {
        const res = await hvitPensillPlanAsset(plan, points, breidd);
        if (!res) continue;
        useBoardStore.getState().patchObject(plan.id, res, true);
        n++;
      }
      if (!n) toast.error("Strokan snerti enga teikningu");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Strokleður mistókst");
    }
  }, []);

  // Hvaðan síðasta teikning kom (TIF-frumrit, vigur-PDF, JPEG) — skref a) sjálfvirka verkferlisins segir frá því.
  const gaediRef = useRef<GaediLysing | null>(null);
  // Sækja teikningu beint af permalink (FotoWeb Reykjavíkur eða PDF
  // Hafnarfjarðar) gegnum /api/turbopaint/fetch-plan — CORS bannar beina sókn.
  const runUrlImport = useCallback(
    async (
      raw: string,
      opts?: { throwOnError?: boolean; asPlan?: boolean; fokus?: { x: number; y: number; w: number; h: number } | null; anMerkja?: boolean; sida?: number }
    ) => {
      const trimmed = raw.trim();
      const anMerkja = opts?.anMerkja === true;
      if (!/^https?:\/\//i.test(trimmed)) {
        const msg = "Þetta lítur ekki út eins og slóð";
        if (opts?.throwOnError) throw new Error(msg);
        toast.error(msg);
        return;
      }
      const merkjaHeimild = (komnar: BoardObject[]) => {
        // Hvaðan blaðið kom og stærð þess á borðinu — 3D les þá blaðstærðina (teikn-blad) og fær raunkvarða.
        for (const o of komnar) {
          if (o.type !== "image") continue;
          useBoardStore.getState().patchObject(o.id, { heimild: { slod: trimmed, b: o.width, h: o.height } } as Partial<BoardObject>, false);
        }
      };
      try {
        useBoardStore.getState().setImportProgress({
          fileName: "skjalasafn",
          percent: 10,
          message: "Sæki teikningu…",
        });
        const quality = useBoardStore.getState().importQuality;
        // SKÖNNUÐ TEIKNING (.tif.info): taplausa TIF-frumritið á borðið, stillt við JPEG skjalasafnsins svo hnit merkja
        // haldist (lib/board/skonnun.ts). Mistakist það kemur JPEG-ið eins og áður.
        if (erSkonnunarSlod(trimmed) && tifBorgarSig(quality)) {
          const framvinda = (percent: number, message: string) =>
            useBoardStore.getState().setImportProgress({ fileName: "skjalasafn", percent, message });
          const sk = await saekjaSkarpaSkonnun(trimmed, quality, { fokus: opts?.fokus, framvinda });
          useBoardStore.getState().setImportProgress(null);
          gaediRef.current = sk.ok
            ? { gerd: "tif", b: sk.upplausn.w, h: sk.upplausn.h, texti: `TIF-frumrit ${sk.upplausn.w}×${sk.upplausn.h} dílar (JPEG skjalasafnsins ${sk.frum.b}×${sk.frum.h})` }
            : { gerd: "jpeg", b: 0, h: 0, texti: `JPEG skjalasafnsins — TIF-frumritið fékkst ekki (${sk.villa})` };
          if (sk.ok) {
            const komnar = await runImport([], undefined, {
              asPlan: opts?.asPlan !== false,
              anMerkja,
              // Fast auðkenni (slóð + gæði + fókus + stærð JPEG-sins): sama teikning hleðst ekki upp aftur við hverja opnun
              skonnun: {
                blob: sk.blob,
                nafn: sk.nafn,
                b: sk.frum.b,
                h: sk.frum.h,
                lykill: skonnunarLykill(trimmed, quality, opts?.fokus, sk.frum, sk.skerpt ? undefined : "anskerpu"),
              },
            });
            merkjaHeimild(komnar);
            toast.message(
              `Skönnunin úr TIF-frumritinu: ${sk.upplausn.w}×${sk.upplausn.h} dílar (JPEG skjalasafnsins ${sk.frum.b}×${sk.frum.h})`,
              { duration: 4000 }
            );
            return;
          }
          if (sk.jpeg) {
            toast.message(sk.villa, { duration: 5000 });
            const file = new File([sk.jpeg], sk.nafn + ".jpg", { type: sk.jpeg.type || "image/jpeg" });
            merkjaHeimild(await runImport([file], undefined, { asPlan: opts?.asPlan !== false, anMerkja }));
            return;
          }
          // JPEG-ið náðist ekki heldur — venjulega leiðin hér að neðan reynir aftur
        }
        // „Há gæði" (sjálfgefið): upprunalega skjalið (vigur-PDF) á undan 6006 px cache-JPEG safnsins
        // Skönnun fær aldrei hrátt TIF hér: snúningur og hliðrun eru aðeins leyst í skörpu leiðinni hér að ofan.
        const prefer = quality === "print" && !erSkonnunarSlod(trimmed) ? "&prefer=original" : "";
        let blob: Blob;
        let name = trimmed.split("/").pop() || "teikning";
        const res = await fetch(`/api/turbopaint/fetch-plan?url=${encodeURIComponent(trimmed)}${prefer}`).catch(() => null);
        if (res?.ok) {
          blob = await res.blob();
          const encoded = res.headers.get("x-plan-filename");
          if (encoded) name = decodeURIComponent(encoded);
        } else {
          const body = (await res?.json().catch(() => null)) as { error?: string } | null;
          const villa = body?.error || (res ? `Gat ekki sótt af slóðinni (${res.status})` : "Gat ekki sótt af slóðinni");
          if (!appGluggi()) throw new Error(villa);
          // Safnið hleypir Kjarna ekki að (Hafnarfjörður): appið á spegil af blaðinu og sendir það hingað
          useBoardStore.getState().setImportProgress({ fileName: "skjalasafn", percent: 25, message: "Sæki teikningu um Slökkvitæki-appið…" });
          try {
            const s = await saekjaSkjalUrAppi(trimmed);
            blob = s.blob;
            name = s.nafn;
          } catch (err) {
            throw new Error(err instanceof Error && err.message ? err.message : villa);
          }
        }
        useBoardStore.getState().setImportProgress(null);
        const file = new File([blob], name, { type: blob.type || "image/tiff" });
        const komnar = await runImport([file], undefined, { asPlan: opts?.asPlan !== false, anMerkja, sida: opts?.sida });
        merkjaHeimild(komnar);
        const fyrsta = komnar.find((o) => o.type === "image") as ImageObject | undefined;
        const pdf = /pdf/i.test(blob.type) || /\.pdf$/i.test(name);
        gaediRef.current = {
          gerd: pdf ? "pdf" : "mynd",
          b: fyrsta?.width ?? 0,
          h: fyrsta?.height ?? 0,
          texti: (pdf ? "PDF-frumskjalið" : "Mynd skjalasafnsins") + (fyrsta ? ` ${fyrsta.width}×${fyrsta.height} dílar á borðinu` : ""),
        };
      } catch (err) {
        useBoardStore.getState().setImportProgress(null);
        if (opts?.throwOnError) throw err;
        toast.error(err instanceof Error ? err.message : "Gat ekki sótt af slóðinni");
      }
    },
    [runImport]
  );

  // Verkefni → „Teikningar eftir heimilisfangi" → hakaðar teikningar saman á NÝJU borði (Agnar 17.11.2026: „haka kannski
  // við nokkrar teikningar og þær opnist saman á einu borði"). Hver teikning sótt eins og úr heimilisfangaleitinni (sama
  // gæðaleið, heimild merkt) og raðast undir þá síðustu; myndavélin rammar þær allar í lokin. Opnunin ein býr ekki til
  // borð (Agnar 05.11.2026): teikningarnar lifa í minni þar til eitthvað er teiknað/fært/merkt eða „Vista sem borð".
  const opnaTeikningar = useCallback(
    async (val: { infoUrl: string; titill: string }[], nafn: string) => {
      if (!val.length) return;
      await bidaHydrunar();
      if (skodunBreytt(useBoardStore.getState().objects) && !window.confirm("Skoðunin er ekki vistuð — henda því sem var teiknað á hana?")) return;
      await persistBoard();
      opnaSkodun(nafn, val[0].infoUrl);
      setHeimaOpin(false);
      let komnar = 0;
      const villur: string[] = [];
      for (const [i, t] of val.entries()) {
        useBoardStore.getState().setImportProgress({ fileName: t.titill, percent: Math.round((i / val.length) * 100), message: `Sæki ${i + 1} af ${val.length}: ${t.titill}` });
        try {
          await runUrlImport(t.infoUrl, { throwOnError: true });
          komnar++;
        } catch (err) {
          villur.push(`${t.titill}: ${err instanceof Error ? err.message : "náðist ekki"}`);
        }
      }
      useBoardStore.getState().setImportProgress(null);
      const view = shellRef.current;
      const allt = useBoardStore.getState().objects;
      if (view && allt.length) useBoardStore.getState().setCamera(cameraFit(boardBounds(allt), view.clientWidth, view.clientHeight));
      if (komnar) {
        toast.success(`${komnar} ${komnar === 1 ? "teikning" : "teikningar"} opnaðar — „${nafn}“ verður borð við fyrstu breytingu`);
        // Grunnlínan: það sem kom inn. Fyrsta breyting eftir þetta býr til borðið (áhrifið „vidBreytingu" hér neðar).
        if (erSkodun()) useSkodun.setState({ grunnur: useBoardStore.getState().objects, vidBreytingu: true });
      } else if (erSkodun()) void haettaBidOgHlada(); // ekkert náðist: aftur í síðasta borð í stað tómrar skoðunar
      for (const v of villur) toast.error(v, { duration: 8000 });
    },
    [bidaHydrunar, runUrlImport]
  );

  // ── Úttektarteikning úr Slökkvitæki-appinu: ?uttekt=<fyrirtæki>&haed=<hæð>[&plan=] ─────────────────────
  // FloorPlan er sannleikurinn: blaðið og merkin eru alltaf sótt úr teikning_bord, ekki úr gömlu TurboPaint-borði.
  // Eitt borð per stað+hæð er endurnýtt (svo listinn fyllist ekki) en innihaldið er endurbyggt. Vista í úttekt
  // skrifar merkin til baka í sömu röð.
  const [uttektVistar, setUttektVistar] = useState(false);
  const tengdMynd = useBoardStore((st) => finnaTengduMynd(st.objects));
  const hefurMyndGr = useBoardStore((st) => st.objects.some((o) => o.type === "image"));
  // „Keyra valin" í Greining-flipanum: sjálfvirka verkferlið á opnu úttektarhæðinni, aðeins valdir hópar (veggir · ei · taeki).
  const keyraGreiningu = useCallback((valin: SkrefId[]) => {
    const m = finnaTengduMynd(useBoardStore.getState().objects);
    if (!m) {
      toast.error("Opnaðu hæð úr úttekt fyrst — combo vistar til baka á hæðina");
      return;
    }
    void keyraSjalfvirkt(m.id, {
      valin,
      vista: (o) => vistaRef.current(o),
      gaedi: gaediRef.current,
      ramma: (r) => {
        const v = shellRef.current;
        if (v) useBoardStore.getState().setCamera(cameraFit(r, v.clientWidth, v.clientHeight));
      },
    });
  }, []);
  // „Croppa oft": hlutar blaðs á borðinu og hve margir eru tengdir hæð.
  const hlutarABordi = useBoardStore((st) => st.objects.filter((o) => o.type === "image" && o.bladhluti).length);
  const tengdirHlutar = useBoardStore((st) => st.objects.filter((o) => o.type === "image" && o.bladhluti && o.uttekt).length);
  // „Vista í úttekt" (Agnar 09.10.2026: „gera vista gluggann minni"): í síma aðeins lítill hnappur í hægra horni borðsins
  // (ofan við magntöfluna) — borðinn með textanum fyllti breiddina og lá ofan á veggjaritlinum og verkfærasúlunni.
  const [miniUttekt] = useState(() => {
    if (typeof window === "undefined") return false;
    const q = new URLSearchParams(window.location.search);
    return q.get("mini") === "1" && Number(q.get("uttekt")) > 0 && !!q.get("haed") && !q.has("skoda");
  });
  const [miniTilbuid, setMiniTilbuid] = useState(false);
  const [miniVilla, setMiniVilla] = useState("");
  const simi = useErSimi() || miniUttekt;
  const mobileWallMode = hamur === "veggir" || hamur === "brunathettingar";
  const equipmentMode = hamur === "slokkvitaeki" || hamur === "brunakerfi";
  const magntaflaSyn = equipmentMode || hamur === "rymi";
  useEffect(() => {
    setMobileToolsOpen(false);
    if (hamur !== "husgerd") haettaTeikningu();
  }, [hamur]);
  // Í skoðun er „Vista í úttekt" falið — skoðun skrifar hvergi (aðeins „Vista sem borð").
  const vistaSyn = (!skodunVirk || skodunUttekt) && (!!tengdMynd?.uttekt || hlutarABordi > 0);
  // „Staður og hæð" (Agnar 17.11.2026): borðinn býður hann fram — áberandi þegar eitthvað er ótengt.
  const otengtABordi = !tengdMynd?.uttekt || tengdirHlutar < hlutarABordi;
  const uttektFromQuery = useRef(false);
  const planFromQuery = useRef(false);
  useEffect(() => {
    // Skoðun (`?skoda=`) gengur fyrir: hún opnar aldrei úttektarborð né skrifar í úttekt.
    if (uttektFromQuery.current || skodunBeidni) return;
    const q = new URLSearchParams(window.location.search);
    const cid = Number(q.get("uttekt") || 0);
    const haedId = q.get("haed") || "";
    const planUrl = q.get("plan") || "";
    if (!cid) return;
    if (!haedId && !planUrl) return;
    uttektFromQuery.current = true;
    planFromQuery.current = true;
    // Úttektarteikning úr Slökkvitæki-appinu = tækin raðast: byrja í Slökkvitækjaham. `&ham=teikning` (t.d. „Leiðrétta
    // veggi" í Teikning-glugganum) opnar beint í Teikning-ham þar sem veggjastikan er.
    const hamQ = q.get("ham") || "";
    // `&sjalfvirkt=1` („Sjálfvirkt" í Teikning-glugganum, Agnar 08.10.2026): sjálfvirka verkferlið keyrir eftir opnun —
    // hæstu gæði, skurður að húsinu, veggir, hreinsun, hurðir, EI, SLT/BRSL og vistun (lib/board/sjalfvirkt.ts).
    const sjalfvirkt = !miniUttekt && q.get("sjalfvirkt") === "1";
    // `&rod=<hæð>,<hæð>` (Agnar 11.10.2026 — „Veggjavél" í 3D Teikningar: sömu vél og vinnuaðferð og TurboPaint): næstu
    // hæðir sem fá verkferlið. Að lokinni vistun opnast sú næsta sjálfkrafa.
    const rod = sjalfvirkt ? (q.get("rod") || "").split(",").map((x) => x.trim()).filter(Boolean) : [];
    useHamur.getState().setHamur(miniUttekt ? "veggir" : HAMIR.some((x) => x.id === hamQ) ? (hamQ as HamurId) : sjalfvirkt ? "teikning" : "slokkvitaeki");
    if (sjalfvirkt) useBoardStore.getState().setImportQuality("print");
    const hrein = new URL(window.location.href);
    ["uttekt", "haed", "b", "h", "plan", "ham", "sjalfvirkt", "rod"].forEach((k) => hrein.searchParams.delete(k));
    if (!miniUttekt) window.history.replaceState({}, "", hrein.pathname + hrein.search);
    const urlFrum = { b: Number(q.get("b") || 0), h: Number(q.get("h") || 0) };
    void (async () => {
      try {
        // BÍÐA eftir að síðasta borð sé hlaðið. Án þessa keppti createBoard() við loadBoard() í ræsingu: nýja borðið
        // varð til, svo skipti ræsingin yfir á síðasta borð og teikningin lenti ÞAR (fannst á framleiðslu 20.09.2026 —
        // Skútuvogur fór inn á borð Bílabúðar Benna). Staðbundið vann createBoard kapphlaupið og villan sást ekki.
        for (let i = 0; i < 200 && !useBoardStore.getState().hydrated; i++) await new Promise((r) => setTimeout(r, 100));
        if (!useBoardStore.getState().hydrated) throw new Error("Borðið hlóðst ekki — reyndu aftur.");
        const u = await saekjaUttekt(cid);
        const haed = miniUttekt ? u.haedir.find((h) => h.id === haedId) : veljaUttektHaed(u.haedir, haedId, planUrl);
        // Blað sem er ekki blað hæðarinnar (annað blað valið í „Sækja teikningu"): opnast til skoðunar, ótengt. Áður tengdist það
        // hæðinni og tækin hennar lentu á röngu blaði.
        if (planUrl && !miniUttekt && (!haed || !erBladHaedar(haed, planUrl))) {
          const n = new URL(window.location.href);
          n.searchParams.set(SKODUN_BREYTA, planUrl);
          n.searchParams.set(TITILL_BREYTA, `${u.nafn} — ${heitiUrSlod(planUrl)}`.slice(0, 80));
          window.location.replace(n.toString());
          return;
        }
        if (!haed) throw new Error("Hæðin fannst ekki í úttektinni.");
        const nafn = uttektBordNafn(u.nafn, haed);
        const slod = planUrl || innflutningsSlod(haed.image_url);
        if (!slod) throw new Error("Teikning hæðarinnar er upphlaðin mynd, ekki úr skjalasafni — flyttu hana inn handvirkt.");
        // Borð sem er til fyrir hæðina (24.12.2026): það var áður TÆMT hér, á undan því að blaðið náðist. Brygðist sóknin stóð það
        // tómt eftir, og mælingar og minnispunktar á því hurfu við hverja opnun. Nú opnast hæðin alltaf í minni, það sem notandinn
        // setti sjálfur á borðið fylgir með, og borðið er fyrst skrifað (sama röð) þegar einhverju er breytt eða „Vista í úttekt".
        const til = miniUttekt ? undefined : (await listBoards()).find((b) => b.name === nafn);
        const lesid = til ? await lesaBordDoc(til.id) : null;
        const eldra = lesid?.doc ?? null;
        // Náist eldra borðið ekki er ekki vitað hvað er á því: hæðin opnast, en breytingar fara á nýtt borð í stað þess að skrifa yfir hitt
        const naed = !til || !!lesid?.naed;
        const eldriMyndir = (eldra?.objects ?? []).filter((o): o is ImageObject => o.type === "image" && !!o.uttekt);
        const samaBord = !!til && naed && eldriMyndir.length <= 1 && (!eldriMyndir.length || (eldriMyndir[0].uttekt!.companyId === cid && eldriMyndir[0].uttekt!.haedId === haed.id));
        {
          // 10.11.2026: ekkert borð við opnun (Agnar 06.11.2026: „helling af vistast af teikningunum sem á ekkert að vistast …
          // ef maður opnar eitthvað, þá verður borð sem er bara þarna“). Hæðin opnast í SKOÐUN (skodun.ts): borðið er aðeins í
          // minni, engin röð í turbopaint_boards, engin mynd í geymsluna. Fyrsta breytingin (teiknað, fært, merkt) eða
          // „Vista í úttekt“ gerir skoðunina að borði — sjá vistaUttekt og áhrifið hér að neðan.
          opnaSkodun(nafn, slod);
          useSkodun.setState({ uttekt: true, vidBreytingu: !miniUttekt, bordId: samaBord && til ? til.id : null });
        }
        // Hliðrun skarprar skönnunar mæld á húsinu sjálfu (skurður hæðarinnar, dílar JPEG-sins)
        await runUrlImport(slod, { throwOnError: true, asPlan: true, fokus: haed.skurdur ?? null, sida: sidaHaedar(haed.image_url) });
        const myndir = useBoardStore.getState().objects.filter((o) => o.type === "image");
        const mynd = myndir[myndir.length - 1];
        if (!mynd || mynd.type !== "image") throw new Error("Teikningin kom ekki inn á borðið.");
        const frum =
          haed.frum && haed.frum.b > 0 ? haed.frum : urlFrum.b > 0 && urlFrum.h > 0 ? urlFrum : giskaFrumStaerd(mynd);
        const sk = haed.skurdur && haed.skurdur.w > 8 && haed.skurdur.h > 8 ? haed.skurdur : null;
        // Táknin miðast við húsið (skurð hæðarinnar), eins og í Teikning-glugganum — ekki allt blaðið — og stærð
        // hæðarinnar í Teikning („Stærð tákna" = stimpilStaerd) gildir: sjálfgefið tákn er stimpilStaerd · taknEining
        // borðdílar, merki með eigin stærð í sama hlutfalli. „Stærð allra merkja" breytir T og vistast á hæðina.
        const T = grunnStaerdHaedar(haed);
        const taknEining = taknEiningABladi(mynd, sk, frum);
        const staerd = T * taknEining;
        const takn = (haed.markers || []).map((m) => taknFyrirMerki(m, u.taeki, mynd, frum, staerd, T, null, haed.id));
        // `merki` = það sem borðið sýnir af hæðinni: tæki/merki sem hverfa af borðinu fara úr hæðinni við vistun.
        useBoardStore.getState().patchObject(
          mynd.id,
          {
            uttekt: {
              companyId: cid,
              haedId: haed.id,
              frumB: frum.b,
              frumH: frum.h,
              skurdur: sk,
              merki: takn.map((s) => merkiLykill(s.uttektUnitId)),
              stimpilStaerd: T,
              stimpilStaerdVid: T,
              taknEining,
              // Húsið og hallinn sem Agnar setti sjálfur lifa milli lota: útlínan er vistuð í dílum frummyndar og fer hér
              // um SÖMU vörpun og veggirnir (veggirIBord) — borðið er byggt upp á nýtt í hvert sinn sem hæðin er opnuð.
              ...(lesaUtlit3D(haed.utlit3d) ? { utlit3d: lesaUtlit3D(haed.utlit3d) } : {}),
              ...(Array.isArray(haed.husUtlina) && haed.husUtlina.length >= 6
                ? { husUtlina: utlinaIBord(haed.husUtlina, mynd, frum) }
                : {}),
              ...(haed.skekkjaHandvirk === true && typeof haed.skekkja === "number" && Number.isFinite(haed.skekkja)
                ? { skekkja: haed.skekkja, skekkjaHandvirk: true }
                : {}),
            },
          } as Partial<BoardObject>,
          false
        );
        useUttektGogn.getState().setGogn({ companyId: cid, nafn: u.nafn, haedir: u.haedir, taeki: u.taeki, taekiThekkt: u.taekiThekkt, taekiVilla: u.taekiVilla });
        if (samaBord && eldra && eldriMyndir[0]) {
          const eigin = eiginHlutirBords(eldra.objects, eldriMyndir[0], mynd);
          if (eigin.length) useBoardStore.getState().addObjects(eigin, false);
          if (eldra.pixelsPerMeter) useBoardStore.setState({ pixelsPerMeter: (eldra.pixelsPerMeter * mynd.width) / eldriMyndir[0].width });
        }
        if (takn.length) useBoardStore.getState().addObjects(withLayerId(takn, LAYER_ALMENNT), false);
        // Veggir hæðarinnar á lagið „Veggir": þeir sem TurboPaint vistaði áður (veggjaLinur), annars veggir
        // Teikning-gluggans (PDF-veggflatir paraðir í miðlínur + handdregnir) — ritanlegir, til leiðréttingar.
        const vh = veggirHaedar(haed, frum);
        const veggir = veggirIBord(vh.veggir, mynd, frum);
        if (veggir.length) useBoardStore.getState().addObjects(withLayerId(veggir, LAYER_VEGGIR), false);
        // Opnast rammað á húsið (skurð hæðarinnar) — myndin sjálf er ekki skorin, svo hnitin haldast.
        const view = shellRef.current;
        if (view) {
          const ramma = skurdurIBord(sk, mynd, frum) ?? boardBounds(useBoardStore.getState().objects);
          useBoardStore.getState().setCamera(cameraFit(ramma, view.clientWidth, view.clientHeight));
        }
        const inni = useBoardStore.getState().objects.find((o): o is ImageObject => o.type === "image" && o.id === mynd.id);
        if (inni?.uttekt) {
          useBoardStore.getState().patchObject(inni.id, { uttekt: { ...inni.uttekt, veggirVid: veggjaFingrafar(useBoardStore.getState().objects, inni) } } as Partial<BoardObject>, false);
        }
        // Grunnlínan í skoðun: allt sem kom inn við opnun. Breytist `objects` eftir þetta hefur notandinn gert eitthvað.
        if (erSkodun()) useSkodun.setState({ grunnur: useBoardStore.getState().objects });
        if (miniUttekt) {
          setMiniTilbuid(true);
          return;
        }
        if (!naed) toast.warning("Eldra borð hæðarinnar náðist ekki. Það er ósnert; breytingar hér fara á nýtt borð.", { duration: 9000 });
        toast.success(
          `${nafn}: ${takn.length} merki á teikningunni` +
            (u.taekiThekkt ? "" : " · tækjalistinn fylgir aðeins þegar opnað er úr appinu") +
            (vh.heimild === "teikning"
              ? ` · ${veggir.length} veggir úr Teikning — leiðréttu þá í Teikning-ham`
              : vh.heimild === "turbopaint"
                ? ` · ${veggir.length} veggir`
                : "") +
            (sjalfvirkt ? ". Sjálfvirka verkferlið byrjar…" : `. Ýttu á „Vista í úttekt" til að skrifa til baka.`)
        );
        if (sjalfvirkt) {
          await keyraSjalfvirkt(mynd.id, {
            vista: (o) => vistaRef.current(o),
            gaedi: gaediRef.current,
            ramma: (r) => {
              const v = shellRef.current;
              if (v) useBoardStore.getState().setCamera(cameraFit(r, v.clientWidth, v.clientHeight));
            },
          });
          const st = useSjalfvirkt.getState();
          if (rod.length && !st.stodva && st.vistun === "vistad") {
            const n = new URL(window.location.href);
            n.searchParams.set("uttekt", String(cid));
            n.searchParams.set("haed", rod[0]);
            n.searchParams.set("ham", "teikning");
            n.searchParams.set("sjalfvirkt", "1");
            if (rod.length > 1) n.searchParams.set("rod", rod.slice(1).join(","));
            toast.message(`Næsta hæð eftir 3 s — ${rod.length} ${rod.length === 1 ? "hæð eftir" : "hæðir eftir"}`, { duration: 3000 });
            await new Promise((r) => setTimeout(r, 3000));
            if (!useSjalfvirkt.getState().stodva) window.location.assign(n.toString());
          }
        }
      } catch (err) {
        const villa = err instanceof Error ? err.message : "Gat ekki opnað úttektina";
        if (miniUttekt) {
          setMiniVilla(villa);
          return;
        }
        toast.error(villa);
        // Opnunin brást áður en hæðin kom á borðið: biðstaðan lögð niður og síðasta borðið hlaðið (ekki tómt „Opna teikningu…“).
        if (erSkodun() && !useBoardStore.getState().objects.some((o) => o.type === "image")) void haettaBidOgHlada();
        if (sjalfvirkt) useSjalfvirkt.getState().set({ synilegt: true, keyrir: false, yfirlit: "Gat ekki opnað hæðina: " + (err instanceof Error ? err.message : String(err)) });
      }
    })();
  }, [miniUttekt, runUrlImport, skodunBeidni]);

  // ── Skoðun: `?skoda=<slóð teikningar>&titill=<heiti>` (Greining fasteignar í Slökkvitæki-appinu) ──────────────────
  // Teikningin kemur á skoðunarborðið (aðeins í minni) í HÆSTU gæðum: skönnun úr TIF-frumritinu, PDF teiknað með pdf.js í
  // allt að 12.500 px / 40 MP (og skarpa PDF-lagið við aðdrátt). Ekkert vistast fyrr en ýtt er á „Vista sem borð".
  const skodunHafin = useRef(false);
  useEffect(() => {
    if (!skodunBeidni || !hydrated || skodunHafin.current) return;
    skodunHafin.current = true;
    useBoardStore.getState().setImportQuality("print");
    void (async () => {
      const { slod, titill } = skodunBeidni;
      if (erSkjalasafnsSlod(slod)) {
        await runUrlImport(slod, { asPlan: true, anMerkja: true });
      } else {
        // Ekki skjalasafn (t.d. upphlaðin mynd í Supabase-geymslunni) — sótt beint; CORS þeirrar slóðar ræður.
        try {
          useBoardStore.getState().setImportProgress({ fileName: titill, percent: 10, message: "Sæki teikningu…" });
          const res = await fetch(slod);
          if (!res.ok) throw new Error(`Gat ekki sótt teikninguna (${res.status})`);
          const blob = await res.blob();
          const ending = /pdf/i.test(blob.type) ? ".pdf" : /tiff/i.test(blob.type) ? ".tif" : /png/i.test(blob.type) ? ".png" : ".jpg";
          useBoardStore.getState().setImportProgress(null);
          await runImport([new File([blob], heitiUrSlod(slod) + ending, { type: blob.type })], undefined, { asPlan: true, anMerkja: true });
        } catch (err) {
          useBoardStore.getState().setImportProgress(null);
          toast.error(err instanceof Error ? err.message : "Gat ekki sótt teikninguna");
        }
      }
      // Drög (`&drog=`, þjálfunargögn veggjavélarinnar sem bíða yfirferðar): veggir / hurðir / gler sem TILLÖGUR í
      // Veggir-ham — Agnar samþykkir (smellur / kassi / allar), hafnar (Shift+smellur) og vistar með „Vista sem borð".
      const drog = lesaDrog(skodunBeidni.drog);
      if (drog) {
        const myndir = useBoardStore.getState().objects.filter((o): o is ImageObject => o.type === "image" && !o.hidden);
        const plan = myndir.find((o) => o.uttekt) ?? myndir[myndir.length - 1];
        if (plan && !plan.rotation) {
          useVeggjaRitill.getState().setTillogur({ planId: plan.id, lota: nyGreiningarLota(), veggir: drogIBord(drog, plan) });
          // „Vista sem borð" merkir þessa mynd `thjalfun` (yfirfarin drög → þjálfunargögn veggjavélarinnar).
          useSkodun.setState({ drog: { fingur: drogFingur(skodunBeidni.drog ?? ""), planId: plan.id } });
          useHamur.getState().setHamur("veggir");
          if (!useVeggjaRitill.getState().virkur) useVeggjaRitill.getState().kveikja("velja");
          const n = (t: string) => drog.filter((l) => l.tegund === t).length;
          toast.message(`Drög: ${n("veggur") + n("ei60") + n("ei30")} veggir · ${n("hurd")} hurðir · ${n("gler")} gler sem tillögur — samþykktu / hafnaðu og „Vista sem borð"`, { duration: 6000 });
        }
      }
      // Grunnlínan: það sem kom inn. Teikni/merki notandinn eitthvað er varað við áður en skoðuninni er hent.
      if (erSkodun()) useSkodun.setState({ grunnur: useBoardStore.getState().objects });
    })();
  }, [skodunBeidni, hydrated, runUrlImport, runImport]);

  // Úttektarteikning eða teikningar af forsíðunni í skoðun: FYRSTA breytingin (teiknað, fært, merkt) gerir skoðunina að
  // borði — fyrr er ekkert til.
  useEffect(() => {
    if (!skodunVidBreytingu) return;
    let iGangi = false;
    return useBoardStore.subscribe((st) => {
      if (iGangi || !erSkodun() || !useSkodun.getState().vidBreytingu || !skodunBreytt(st.objects)) return;
      iGangi = true;
      void vistaSkodunSemBord()
        .then(() => toast.message("Borðið varð til við fyrstu breytingu — vistast héðan í frá", { duration: 2500 }))
        .catch((err) => {
          iGangi = false;
          toast.error(err instanceof Error ? err.message : "Gat ekki búið til borðið");
        });
    });
  }, [skodunVidBreytingu]);

  // Lokun/endurhleðsla: ekkert er eftir á þjóninum — en hafi eitthvað verið teiknað spyr vafrinn fyrst.
  useEffect(() => {
    if (!skodunVirk) return;
    const vid = (e: BeforeUnloadEvent) => {
      if (!skodunBreytt(useBoardStore.getState().objects)) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", vid);
    return () => window.removeEventListener("beforeunload", vid);
  }, [skodunVirk]);

  const vistaSemBord = useCallback(async () => {
    try {
      const r = await vistaSkodunSemBord();
      // Endurhleðsla opnar nú nýja borðið, ekki nýja skoðun.
      const hrein = new URL(window.location.href);
      [SKODUN_BREYTA, TITILL_BREYTA, DROG_BREYTA].forEach((k) => hrein.searchParams.delete(k));
      window.history.replaceState({}, "", hrein.pathname + hrein.search);
      const nafn = useBoardStore.getState().name;
      if (r.sky === "synced") toast.success(`Vistað sem borð „${nafn}" — opnast á öllum tækjum`);
      else toast.message(`„${nafn}" er vistað á þessu tæki — skýið reynir aftur sjálfkrafa`, { duration: 6000 });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gat ekki vistað borðið");
    }
  }, []);

  // `leidrettAf`: „Vista í úttekt"-takkinn = turbopaint (Agnar lagaði); sjálfvirka verkferlið vistar með „sjalfvirkt".
  const vistaUttekt = useCallback(async (opts?: { leidrettAf?: LeidrettAf }): Promise<{ ok: true; texti: string } | { ok: false; villa: string }> => {
    // Ekkert tengt (t.d. eftir „Croppa oft"): beint í „Staður og hæð" í stað villu — þar festist Agnar áður.
    if (!finnaTengduMynd(useBoardStore.getState().objects)) {
      useStadurOgHaed.getState().opna();
      const villa = "Veldu stað og hæð fyrir teikninguna — svo vistast hún.";
      toast.message(villa);
      return { ok: false, villa };
    }
    setUttektVistar(true);
    try {
      // Opnað í skoðun (ekkert borð enn): „Vista í úttekt“ festir borðið líka — vistun þýðir vistað, líka borðið.
      if (erSkodun()) await vistaSkodunSemBord();
      const send = useBoardStore.getState().objects;
      const r = await vistaIUttekt(send, getStampSize(), { leidrettAf: opts?.leidrettAf });
      const st = useBoardStore.getState();
      // Striginn er opinn á meðan beðið er: það sem var hreyft síðan er ekki vistað og fer ekki til baka
      const hreyfd = breyttFra(send, st.objects);
      if (r.farinTakn.length) {
        const burt = new Set(r.farinTakn);
        useBoardStore.setState({ objects: useBoardStore.getState().objects.filter((o) => !burt.has(o.id)) });
      }
      // Nýir stimplar fá unitId sitt á borðinu — næsta vistun færir þá í stað þess að bæta öðrum við.
      for (const n of r.nyirStimplar) {
        st.patchObject(n.objId, { uttektUnitId: n.unitId, uttektKind: "sign", uttektSign: n.sign } as Partial<BoardObject>, false);
      }
      // Sjálftengd tækjatákn fá tækið (verða græn, raðnúmer undir) og ný Nýtt-tákn n:-lykilinn — næsta vistun færir þau í
      // stað þess að tengja / bæta við aftur (tæki eru fjöldi: aldrei tvítalið).
      // Tæki lestursins (SLT / BRSL) fá endanlega tækið hér — bráðabirgðamerkið (`sltLestur`) fer af þeim.
      for (const n of r.sjalftengd) {
        const o = st.objects.find((x) => x.id === n.objId);
        st.patchObject(
          n.objId,
          {
            uttektUnitId: n.unitId,
            label: stuttNumer(n.serial),
            uttektPx: o && o.type === "symbol" ? o.size : undefined,
            ...(n.symbolId ? { symbolId: n.symbolId } : {}),
            sltLestur: undefined,
          } as Partial<BoardObject>,
          false
        );
      }
      for (const n of r.nyttMerki) {
        st.patchObject(
          n.objId,
          {
            uttektUnitId: n.unitId,
            label: NYTT_MIDI,
            name: `Nýtt · ${n.tegund} (í bið)`,
            ...(n.symbolId ? { symbolId: n.symbolId } : {}),
            sltLestur: undefined,
          } as Partial<BoardObject>,
          false
        );
      }
      for (const id of r.slepptBradabirgda) {
        st.patchObject(id, { uttektUnitId: undefined, label: OTENGT_MIDI } as Partial<BoardObject>, false);
      }
      // Merki sem bættust við í appinu eftir opnun (eða eldra borð án `merki`) eru í hæðinni en ekki á borðinu:
      // sett á borðið svo það sýni úttektina eins og hún er — hver hæð á sína mynd (margar hæðir: „Croppa oft").
      let sott = 0;
      for (const hl of r.hlutar) {
        const mynd = useBoardStore.getState().objects.find((o): o is ImageObject => o.type === "image" && o.id === hl.myndId);
        if (!mynd?.uttekt) continue;
        const v = vorpunMyndar(mynd);
        if (!v) continue;
        // Stærð hæðarinnar: „Stærð allra merkja" tengingarinnar (ný regla), annars eldri reglan.
        const staerd = stimpilStaerdMyndar(mynd, getStampSize());
        const haedNu = r.haedir.find((h) => h.id === hl.haedId);
        const grunnT = stimpilStaerdTengingar(mynd.uttekt) ?? grunnStaerdHaedar(haedNu);
        const svaediM = svaediMyndar(v.frum, v.svaedi);
        // Skorinn hluti sýnir aðeins sitt svæði — merki hæðarinnar utan þess (t.d. á gamalli teikningu) fara ekki á hann.
        const inni = hl.utanBords.filter((m) => !v.svaedi || innanSvaedis(m, svaediM));
        const ny = inni.map((m) => taknFyrirMerki(m, r.taeki, mynd, v.frum, staerd, grunnT, v.svaedi, hl.haedId));
        if (ny.length) st.addObjects(withLayerId(ny, LAYER_ALMENNT), false);
        sott += ny.length;
        const tenging: UttektTenging = { ...mynd.uttekt, merki: [...hl.merkiABordi, ...ny.map((s) => merkiLykill(s.uttektUnitId))] };
        delete tenging.nyHaed; // hæðin er nú til í úttektinni
        const sendMynd = send.find((o): o is ImageObject => o.type === "image" && o.id === hl.myndId);
        if (sendMynd && !r.veggirAnnars) tenging.veggirVid = veggjaFingrafar(send, sendMynd);
        delete tenging.skurdurSjalfvirkt; // sjálfvirki skurðurinn er nú skurður hæðarinnar
        // Vistaða stærðin er nú viðmiðið: næsta vistun skrifar stimpilStaerd aðeins ef henni er breytt aftur.
        if (tenging.stimpilStaerd) tenging.stimpilStaerdVid = tenging.stimpilStaerd;
        st.patchObject(mynd.id, { uttekt: tenging } as Partial<BoardObject>, false);
      }
      // Stærðin sem var vistuð er nú viðmiðið: næsta vistun skrifar `staerd` aðeins ef táknið er stækkað aftur.
      const tengd = useBoardStore
        .getState()
        .objects.filter((o) => o.type === "symbol" && o.uttektUnitId != null && o.uttektUnitId !== "" && o.uttektPx !== o.size);
      if (tengd.length) {
        useBoardStore.getState().updateObjects(
          tengd.map((o) => o.id),
          (o) => (o.type === "symbol" ? { ...o, uttektPx: o.size } : o),
          false
        );
      }
      // Staðirnir í röðinni eru nú viðmið næstu vistunar; tákn sem appið færði á meðan fer á sinn nýja stað hér líka
      for (const b of samstillaTakn(useBoardStore.getState().objects, r.haedir, hreyfd)) st.patchObject(b.id, b.patch as Partial<BoardObject>, false);
      useUttektGogn.getState().setGogn({ companyId: r.tenging.companyId, nafn: r.nafn, haedir: r.haedir, taeki: r.taeki, taekiThekkt: r.taekiThekkt });
      const eftir = useBoardStore.getState();
      useUttektVistad.setState({ bord: finnaTengduMynd(eftir.objects)?.id ?? null, objects: hreyfd.size ? send : eftir.objects });
      // Borð með mörgum hæðum fær nafn allra hæðanna — annars endurbyggði „Opna í TurboPaint" á 1. hæð það (eitt borð
      // á hverja stað+hæð er endurnýtt) og hlutarnir og tengingarnar hyrfu.
      if (r.hlutar.length > 1) {
        const bordNafn = `${r.nafn} — ${r.hlutar.map((h) => h.nafn).join(", ")}`.slice(0, 80);
        if (useBoardStore.getState().name !== bordNafn) useBoardStore.getState().setName(bordNafn);
      }
      const auka = [
        r.sjalftengd.length ? `${r.sjalftengd.length} tæki tengd sjálfkrafa við skráð tæki staðarins` : "",
        nyttTexti(r.nytt),
        r.otengd ? `${r.otengd} tákn án tengingar vistast ekki í úttekt` : "",
        r.utan ? `${r.utan} tæki standa utan teikningar og voru ekki færð` : "",
        r.tvitekin ? `${r.tvitekin} afrit af tæki vistast ekki (tæki er á einum stað)` : "",
        sott ? `${sott} merki úr appinu sett á borðið` : "",
        r.farinTakn.length ? `${r.farinTakn.length} merki sem voru tekin af eða flutt í appinu fóru líka héðan` : "",
        r.veggirAnnars ? "veggirnir voru lagaðir annars staðar og standa þannig; opnaðu hæðina aftur til að sjá þá" : "",
        hreyfd.size ? "breytingar sem þú gerðir á meðan eru óvistaðar" : "",
        r.taekiThekkt ? "" : "ný tákn vistuðust sem „Nýtt“ því tækjalistinn náðist ekki",
      ].filter(Boolean);
      const haedaTexti =
        r.hlutar.length > 1
          ? ` · ${r.hlutar.length} hæðir (${r.hlutar.map((h) => h.nafn + (h.ny ? " ný" : "")).join(", ")})`
          : r.nyjarHaedir.length
            ? ` · ný hæð „${r.hlutar[0].nafn}“`
            : "";
      const texti =
        `${r.nafn}: ${r.fjoldi} merki vistuð (${r.breytt} færð, ${r.ny} ný, ${r.tekin} tekin af)` +
        haedaTexti +
        (r.veggir ? ` · ${r.veggir} veggir fylgja í 3D` : "") +
        (auka.length ? " · " + auka.join(" · ") : "");
      toast.success(texti);
      return { ok: true, texti };
    } catch (err) {
      const villa = err instanceof Error ? err.message : "Vistun í úttekt mistókst";
      toast.error(villa);
      return { ok: false, villa };
    } finally {
      setUttektVistar(false);
    }
  }, []);
  const vistaRef = useRef(vistaUttekt);
  vistaRef.current = vistaUttekt;

  // Tæki eða stimpill úr tækjalistanum sett á teikninguna (smellur eða dráttur). Tæki sem er á hæðinni færist (aldrei
  // tvítekið); tæki á annarri hæð er fært hingað eftir staðfestingu (það fer af hinni hæðinni við vistun).
  const setjaVal = useCallback((world: { x: number; y: number }, gefid?: TaekjaVal) => {
    const val = gefid ?? useTaekjaVal.getState().val;
    if (!val) return false;
    const st = useBoardStore.getState();
    if (!finnaTengduMynd(st.objects)) {
      afvopna();
      toast.error(
        st.objects.some((o) => o.type === "image" && o.bladhluti)
          ? "Tengdu hlutana við hæðir fyrst („Tengja við hæð“)."
          : "Borðið er ekki tengt úttektarteikningu."
      );
      return true;
    }
    // Margar hæðir á borðinu („Croppa oft"): tækið fer á hæðina sem smellt var á.
    const mynd = myndUndir(st.objects, world);
    if (!mynd?.uttekt) {
      const hluti = st.objects.find(
        (o): o is ImageObject =>
          o.type === "image" && !!o.bladhluti && world.x >= o.x && world.y >= o.y && world.x <= o.x + o.width && world.y <= o.y + o.height
      );
      toast.message(hluti ? `Hluti ${hluti.bladhluti!.nr} er ótengdur — veldu hann og „Tengja við hæð“ fyrst` : "Smelltu á teikninguna sjálfa");
      return true;
    }
    const t = mynd.uttekt;
    const staerd = stimpilStaerdMyndar(mynd, getStampSize());
    const ljuka = (id: string) => {
      afvopna();
      useBoardStore.getState().setTool("select");
      useBoardStore.getState().setSelected([id]);
    };
    if (val.teg === "stimpill") {
      const def = stimpilDef(val.sign);
      // Eins og í Teikning-glugganum: platan ein, enginn merkimiði á merkjum.
      const obj = makeSymbol(def?.symbolId ?? val.symbolId, world.x - staerd / 2, world.y - staerd / 2, "", staerd);
      st.addObjects(
        [{ ...obj, parentId: mynd.id, layerId: LAYER_ALMENNT, uttektKind: "sign", uttektSign: val.sign, uttektPx: staerd }],
        true
      );
      ljuka(obj.id);
      return true;
    }
    const gogn = useUttektGogn.getState().gogn;
    const haedir = gogn && gogn.companyId === t.companyId ? gogn.haedir : [];
    const taeki = gogn?.taeki.find((x) => merkiLykill(x.id) === merkiLykill(val.unitId));
    const a = adgerdVidSetningu(st.objects, haedir, t.haedId, val.unitId);
    if (a.teg === "faera") {
      const s = st.objects.find((o) => o.id === a.objId);
      const size = s && s.type === "symbol" ? s.size : staerd;
      st.patchObject(a.objId, { x: world.x - size / 2, y: world.y - size / 2, hidden: false, parentId: mynd.id } as Partial<BoardObject>);
      ljuka(a.objId);
      return true;
    }
    if (a.annarriHaed && !window.confirm(`Tækið er á ${a.annarriHaed} — færa það hingað?`)) {
      afvopna();
      useBoardStore.getState().setTool("select");
      return true;
    }
    const obj = makeSymbol(symbolFyrirTegund(taeki?.type), world.x - staerd / 2, world.y - staerd / 2, stuttNumer(taeki?.serial), staerd);
    st.addObjects([{ ...obj, parentId: mynd.id, layerId: LAYER_ALMENNT, uttektUnitId: val.unitId, uttektPx: staerd }], true);
    ljuka(obj.id);
    return true;
  }, []);

  const taekiDregid = useCallback(
    (data: string, world: { x: number; y: number }) => {
      try {
        const v = JSON.parse(data) as TaekjaVal;
        if (v && (v.teg === "taeki" || v.teg === "stimpill")) setjaVal(world, v);
      } catch {
        /* ekki okkar */
      }
    },
    [setjaVal]
  );

  useEffect(() => {
    if (planFromQuery.current || skodunBeidni) return;
    const q = new URLSearchParams(window.location.search);
    if (q.get("uttekt")) return;
    const raw = q.get("plan");
    if (!raw) return;
    planFromQuery.current = true;
    const url = new URL(window.location.href);
    url.searchParams.delete("plan");
    window.history.replaceState({}, "", url.pathname + url.search);
    void runUrlImport(raw);
  }, [runUrlImport, skodunBeidni]);

  // ⌘C / ⌘X / ⌘V on the board itself. The browser's own copy/cut/paste
  // events carry the data (no clipboard permission prompts); the keydown
  // fallbacks below cover a browser that does not fire them without a text
  // selection, and stand down as soon as the real event shows up.
  const nativeClipboardSeen = useRef({ copy: 0, cut: 0, paste: 0 });
  useEffect(() => {
    const announce = (verb: string, n: number) =>
      toast.message(`${verb} ${n} hlut${n === 1 ? "" : "i"}`, { duration: 1500 });
    const onCopyOrCut = (e: ClipboardEvent) => {
      const kind = e.type === "cut" ? "cut" : "copy";
      nativeClipboardSeen.current[kind] = Date.now();
      if (isTyping(e.target)) return;
      const store = useBoardStore.getState();
      const copied = kind === "cut" ? store.cutSelected() : store.copySelected();
      if (!copied.length) return;
      e.preventDefault();
      e.clipboardData?.setData("text/plain", serializeClipboard(copied));
      announce(kind === "cut" ? "Klippti" : "Afritaði", copied.length);
    };
    window.addEventListener("copy", onCopyOrCut);
    window.addEventListener("cut", onCopyOrCut);
    return () => {
      window.removeEventListener("copy", onCopyOrCut);
      window.removeEventListener("cut", onCopyOrCut);
    };
  }, []);

  // Copy → paste permalink beint á borðið — og ⌘V á afritaða hluti.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      nativeClipboardSeen.current.paste = Date.now();
      // Skjáskot (eða afrituð mynd) í klippiborðinu → hluti á borðið. Ekki þegar skrifað er í reit; skrár (t.d. afrituð PDF) fara áfram um
      // dragðu-og-slepptu / „Hlaða upp".
      const mynd = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/") && !/tiff?$/i.test(f.type));
      if (mynd && !isTyping(e.target)) {
        e.preventDefault();
        const nu = new Date();
        const stimpill = [nu.getHours(), nu.getMinutes(), nu.getSeconds()].map((n) => String(n).padStart(2, "0")).join(".");
        const ending = mynd.type === "image/jpeg" ? "jpg" : mynd.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "png";
        const skra = new File([mynd], `Skjáskot ${stimpill}.${ending}`, { type: mynd.type });
        const shell = shellRef.current;
        const cam = useBoardStore.getState().camera;
        const mid = shell
          ? worldFromScreen({ x: shell.clientWidth / 2, y: shell.clientHeight / 2 }, cam)
          : undefined;
        void runImport([skra], mid, { hluti: true });
        return;
      }
      const text = e.clipboardData?.getData("text")?.trim() ?? "";
      const copiedObjects = text ? parseClipboard(text) : null;
      if (copiedObjects) {
        // Our own JSON never belongs in a text field — paste the objects even
        // when the focus happens to sit in the name box.
        e.preventDefault();
        const pasted = useBoardStore.getState().pasteObjects(copiedObjects);
        toast.message(`Límdi ${pasted.length} hlut${pasted.length === 1 ? "" : "i"}`, { duration: 1500 });
        return;
      }
      if (!text) {
        // Empty (or hidden) system clipboard — fall back to what was copied here.
        if (isTyping(e.target)) return;
        const pasted = useBoardStore.getState().pasteObjects();
        if (pasted.length) {
          e.preventDefault();
          toast.message(`Límdi ${pasted.length} hlut${pasted.length === 1 ? "" : "i"}`, { duration: 1500 });
        }
        return;
      }
      if (!/^https?:\/\//i.test(text)) return;
      let host = "";
      try {
        host = new URL(text).hostname;
      } catch {
        return;
      }
      const archive = [
        "skjalasafn.reykjavik.is",
        "teikningar.hafnarfjordur.is",
        "teikningar.gardabaer.is",
        "gagnasja.kopavogur.is",
      ].includes(host);
      // Skjalasafns-permalink er ALLTAF innflutningur — líka þótt fókusinn
      // sitji óvart í nafnareitnum (slóðin límdist þar inn og skemmdi nafnið).
      if (isTyping(e.target) && !archive) return;
      const fileLike = /\.(tiff?|pdf|png|jpe?g|webp|info)([?#]|$)/i.test(text);
      if (archive || fileLike) {
        e.preventDefault();
        void runUrlImport(text);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [runUrlImport, runImport]);

  const openSamplePlan = useCallback(async () => {
    try {
      useBoardStore.getState().setImportProgress({
        fileName: "golfplan.pdf",
        percent: 4,
        message: "Sæki gólfplön…",
      });
      const res = await fetch("/samples/golfplan.pdf");
      if (!res.ok) throw new Error("Gat ekki sótt PDF skrána");
      const blob = await res.blob();
      const file = new File([blob], "golfplan.pdf", { type: "application/pdf" });
      await clearBoard();
      await runImport([file], { x: 80, y: 80 });
      useBoardStore.getState().setName("Gólfplön");
    } catch (err) {
      useBoardStore.getState().setImportProgress(null);
      toast.error(err instanceof Error ? err.message : "Gat ekki opnað PDF");
    }
  }, [runImport]);

  const sampleOpened = useRef(false);
  useEffect(() => {
    if (!hydrated || sampleOpened.current) return;
    if (new URLSearchParams(window.location.search).get("open") !== "golfplan") return;
    sampleOpened.current = true;
    window.history.replaceState({}, "", window.location.pathname);
    void openSamplePlan();
  }, [hydrated, openSamplePlan]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      // ⌘Z / ⌘Y virka líka strax eftir drátt á sleða („Stærð allra merkja") — sleðinn heldur fókus en er ekki textareitur.
      const sledi = e.target instanceof HTMLInputElement && e.target.type === "range";
      if (isTyping(e.target) && !(sledi && meta && /^[zy]$/i.test(e.key))) return;
      const store = useBoardStore.getState();
      if (e.code === "Space") {
        e.preventDefault();
        store.setSpacePan(true);
      }
      if (meta && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      }
      if (meta && e.key.toLowerCase() === "y") {
        e.preventDefault();
        store.redo();
      }
      if (meta && e.key.toLowerCase() === "d") {
        e.preventDefault();
        store.duplicateSelected();
      }
      if (meta && !e.altKey && ["c", "x", "v"].includes(e.key.toLowerCase())) {
        // Do not preventDefault: the native copy/cut/paste event must follow.
        const kind = e.key.toLowerCase() === "c" ? "copy" : e.key.toLowerCase() === "x" ? "cut" : "paste";
        const pressedAt = Date.now();
        window.setTimeout(() => {
          if (nativeClipboardSeen.current[kind] >= pressedAt) return; // the browser handled it
          const s = useBoardStore.getState();
          if (kind === "paste") {
            const pasted = s.pasteObjects();
            if (pasted.length) toast.message(`Límdi ${pasted.length} hlut${pasted.length === 1 ? "" : "i"}`, { duration: 1500 });
            return;
          }
          const copied = kind === "cut" ? s.cutSelected() : s.copySelected();
          if (!copied.length) return;
          toast.message(`${kind === "cut" ? "Klippti" : "Afritaði"} ${copied.length} hlut${copied.length === 1 ? "" : "i"}`, { duration: 1500 });
          void navigator.clipboard?.writeText(serializeClipboard(copied)).catch(() => {});
        }, 250);
      }
      if (meta && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (e.shiftKey) store.ungroupSelected();
        else store.groupSelected();
      }
      if (meta && e.key.toLowerCase() === "a") {
        e.preventDefault();
        store.setSelected(selectableIds(store.objects, store.layers));
      }
      if (meta && e.key === "0") {
        e.preventDefault();
        const view = shellRef.current;
        if (view) store.setCamera(cameraFit(boardBounds(store.objects), view.clientWidth, view.clientHeight));
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        if (store.tool === "fjolcrop") return; // Croppa oft: Delete eyðir völdum kassa (BoardCanvas)
        if (store.tool === "roomPoly") return; // Fjölhyrningsrými: Delete tekur síðasta hornið (BoardCanvas)
        const ids = store.selectedIds.filter((id) => {
          const obj = store.objects.find((o) => o.id === id);
          return obj && !isDrawnLocked(obj, store.layers);
        });
        // Tengt tæki/merki: Delete = „Taka af teikningu" — tækið sjálft er áfram í tækjalistanum.
        const tengd = ids.filter((id) => {
          const o = store.objects.find((x) => x.id === id);
          return o?.type === "symbol" && o.uttektUnitId != null && o.uttektUnitId !== "";
        }).length;
        store.deleteIds(ids);
        if (tengd) {
          toast.message(
            `${tengd === 1 ? "Tekið" : tengd + " tekin"} af teikningunni — tækin eru áfram í tækjalistanum. Vistast með „Vista í úttekt“.`,
            { duration: 2500 }
          );
        }
      }
      if (!meta && !e.altKey) {
        const map: Record<string, Parameters<typeof store.setTool>[0]> = {
          v: "select",
          h: "hand",
          r: "rect",
          o: "ellipse",
          l: "line",
          a: "arrow",
          w: "polyline",
          p: "pen",
          t: "text",
          n: "sticky",
          m: "measure",
          s: "symbol",
          k: "calibrate",
          e: "eraser",
          b: "hvitta",
          g: "hvitpensill",
          d: "eydalinu",
          x: "checkbox",
          j: "gegnumtak",
        };
        const tool = map[e.key.toLowerCase()];
        if (tool) store.setTool(tool);
      }
      if (e.key === "?") setHelpOpen(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === "Space") useBoardStore.getState().setSpacePan(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  const editing = objects.find((o) => o.id === editingId);

  return (
    <div
      className="tp-root dark relative flex h-full min-h-0 flex-1 flex-col bg-[#0f1117] text-stone-100"
      data-tp-mobile={simi || undefined}
      data-tp-throngt={(simi && uiScale > 1 && typeof window !== "undefined" && window.innerWidth / uiScale < 640) || undefined}
      data-tp-mini={miniUttekt || undefined}
      style={{ "--tp-ui": uiScale } as CSSProperties}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (miniUttekt) return;
        setDragOver(false);
        const symbolId = e.dataTransfer.getData(SYMBOL_DRAG_TYPE);
        if (symbolId) {
          const shell = shellRef.current;
          if (!shell) return;
          const rect = shell.getBoundingClientRect();
          const world = worldFromScreen(
            { x: e.clientX - rect.left, y: e.clientY - rect.top },
            useBoardStore.getState().camera
          );
          dropSymbol(symbolId, world);
          return;
        }
        const files = [...e.dataTransfer.files];
        if (files.length) void runImport(files);
      }}
    >
      {miniUttekt ? <>
        <style>{'.stn[data-tool="turbopaint"]:has([data-tp-mini]) > .stn-bar { display: none; }'}</style>
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#344765] bg-[#10233a] px-3 py-1">
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-white">TurboPrint · Veggir</h1>
            {miniTilbuid ? <p className="truncate text-xs text-slate-300">{useBoardStore.getState().name}</p> : null}
          </div>
          <button type="button" className="min-h-11 shrink-0 px-2 text-sm text-white" onClick={() => {
            if (window.opener) window.close();
            else window.history.back();
          }}>Loka</button>
        </header>
      </> : <>
      <TopBar
        onImport={(files) => void runImport(files)}
        onVeljaTeikningu={(infoUrl) => void runUrlImport(infoUrl)}
        onImportUrl={() => {
          const raw = window.prompt(
            "Límdu inn permalink af skjalasafn.reykjavik.is (…tif.info) eða PDF-slóð úr kortasjá Hafnarfjarðar, Garðabæjar eða Kópavogs:"
          );
          if (raw) void runUrlImport(raw);
        }}
        onExport={() => {
          setExportTarget("board");
          setExportOpen(true);
        }}
        onHelp={() => setHelpOpen(true)}
        onOpenSample={() => void openSamplePlan()}
        onMarkFirewalls={merkjaEldveggi}
        onStrip={hreinsaTeikningu}
        onWalls={greinaVeggi}
        on3d={() => setThrividd(true)}
        onHamAdgerd={hamAdgerd}
        onOpenLayers={() => setPanelOpen(true)}
        onOpenHome={() => setHeimaOpin(true)}
        viewSize={size}
        submission={vistaSyn ? (
          <button type="button" data-vista-uttekt-bordi className="tp-save-action"
            disabled={uttektVistar} onClick={() => void vistaUttekt()}
            title="Vista tæki, merki og veggi á hæðinni í Slökkvitæki">
            {uttektVistar ? "Vistar…" : "Vista í úttekt"}
          </button>
        ) : null}
      />
      <WorkspaceModes onAction={hamAdgerd} analysis={hefurMyndGr ? (
        <GreiningTolSpjald onAdgerd={hamAdgerd} keyraCombo={keyraGreiningu} uttekt={!!tengdMynd?.uttekt} />
      ) : null} />
      <VeggjaYfirlit
        fremst={vistaSyn ? <TilBakaIApp companyId={tengdMynd?.uttekt?.companyId ?? null} myndId={tengdMynd?.id ?? null} vista={vistaUttekt} /> : null}
        tenging={vistaSyn ? (hlutarABordi > 0 ? `${tengdirHlutar} af ${hlutarABordi} hlutum tengdir hæðum` : "Tengd úttektarteikning") : undefined}
        aftast={vistaSyn ? (
          <button type="button" className="tp-tengi" data-stadur-og-haed-takki onClick={() => useStadurOgHaed.getState().opna()}>
            {otengtABordi ? "Velja stað og hæð" : "Staður og hæð"}
          </button>
        ) : null}
      />
      </>}
      {!miniUttekt && skodunVirk && !skodunUttekt ? (
        <div
          data-skodun-bordi
          className="flex shrink-0 items-center gap-2 border-b border-amber-300/25 bg-[#2b2513] py-1.5 pr-1.5 pl-3 text-[12.5px] text-amber-100"
        >
          <span aria-hidden>👁</span>
          <span className="min-w-0 flex-1 truncate">
            <b className="font-semibold">Skoðun — ekki vistað</b>
            <span className="text-amber-100/70 max-sm:hidden">
              {" "}
              {skodunVidBreytingu ? "· borðið verður til við fyrstu breytingu" : "· teikningin hverfur þegar glugganum er lokað nema hún sé vistuð sem borð"}
            </span>
          </span>
          <button
            type="button"
            data-vista-sem-bord
            disabled={skodunVistar || !!importProgress || !objects.length}
            onClick={() => void vistaSemBord()}
            title="Býr til venjulegt TurboPaint-borð úr þessari skoðun (teikningin hleðst upp í skýið) og skiptir yfir í það"
            className="shrink-0 rounded-full bg-[#FE653F] px-3 py-1 font-semibold whitespace-nowrap text-white shadow-md hover:bg-[#ff7a58] active:translate-y-px disabled:opacity-50"
          >
            {skodunVistar ? "Vistar…" : "💾 Vista sem borð"}
          </button>
        </div>
      ) : null}
      {thrividd ? (
        <Hus3D objects={objects} pixelsPerMeter={pixelsPerMeter} onClose={() => setThrividd(false)} />
      ) : null}
      {husThrividd ? (
        <HusgerdThrividd objects={objects} pixelsPerMeter={pixelsPerMeter} titill={bordNafn} onClose={() => useHusgerd.getState().setThrividd(false)} />
      ) : null}
      {husRaunmynd ? (
        <HusgerdRaunmynd objects={objects} pixelsPerMeter={pixelsPerMeter} titill={bordNafn} onClose={() => useHusgerd.getState().setRaunmynd(false)} />
      ) : null}
      <StadurOgHaed />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          ref={shellRef}
          className="tp-drawing-surface relative min-w-0 flex-1"
          onDragEnter={(e) => {
            if (e.dataTransfer?.types?.includes("Files")) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
        >
          {hydrated && (!miniUttekt || miniTilbuid) ? (
            <BoardCanvas
              width={size.width}
              height={size.height}
              subtleGrid={simi}
              onEditText={setEditingId}
              onFilesDropped={(files, world) => {
                setDragOver(false);
                void runImport(files, world);
              }}
              onSymbolDropped={(symbolId, world) => {
                setDragOver(false);
                dropSymbol(symbolId, world);
              }}
              onCalibrate={(px, points) => setCalibrateDraft({ px, points })}
              onCropRect={(rect) => void runCrop(rect)}
              onHvittaRect={(rect) => void runHvitta(rect)}
              onHvitPensill={(pts, b) => void runHvitPensill(pts, b)}
              onEydaLinu={(pt, vik) => void runEydaLinu(pt, vik)}
              onEydaLinuSveima={sveimaEydaLinu}
              ljosLina={ljosLina}
              onRequestStrip={(planId) => setStripPlanId(planId)}
              onSetjaVal={(world) => setjaVal(world)}
              onTaekiDropped={taekiDregid}
              onFjolcrop={() => void runFjolcrop()}
              onFinnaGrunnmyndir={() => void finnaGrunnmyndirAMynd()}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-stone-500">
              <div className="text-center">
                <div className="mb-3 text-3xl font-bold text-[#FE653F]">T</div>
                <div className="text-lg font-medium text-stone-700">TurboPaint</div>
                <div className="mt-1 px-4 text-sm" role={miniVilla ? "alert" : "status"}>{miniVilla || (miniUttekt ? "Hleð teikningu…" : "Hleð borði…")}</div>
              </div>
            </div>
          )}
          {hydrated && (!miniUttekt || miniTilbuid) ? <VeggjaRitill mini={miniUttekt} /> : null}
          <SjalfvirktSpjald />
          {!miniUttekt ? <RymiTillagaSpjald simi={simi} onGreinaVeggi={greinaVeggi} /> : null}
          {!simi ? <div className="pointer-events-none absolute inset-0">
            {/* Verkfærasúlan var lóðrétt MIÐJUÐ (top-1/2 + -translate-y-1/2).
                Á síma er hún hærri en borðið, svo hún klipptist af að ofan OG
                lenti ofan í Táknaborðinu + Stílborðinu neðst (Agnar 27.08).
                Núna: bundin milli topps og neðri borðanna og miðjuð INNAN þess
                bils — hún getur því hvorki farið upp fyrir né niður í borðin.
                Súlan sjálf skrunar ef hún kemst enn ekki fyrir (sjá styles.css). */}
            <div className="tp-ui-scale absolute top-2 bottom-28 left-2 flex items-center sm:left-3">
              <Toolbar />
            </div>
            <div className="tp-ui-scale absolute top-3 right-3 flex flex-col items-end gap-2">
              {magntaflaSyn && !rymiTillagaOpin ? (
                <div className="pointer-events-auto" data-magntafla>
                  <CountTable />
                </div>
              ) : null}
            </div>
            {selectedIds.length ? (
              <div className="pointer-events-auto absolute right-3 bottom-28 lg:hidden">
                <button
                  type="button"
                  title="Eiginleikar valins hlutar"
                  onClick={() => setPanelOpen(true)}
                  className="flex size-11 items-center justify-center rounded-full bg-[#FE653F] text-white shadow-xl shadow-black/40 active:translate-y-px"
                >
                  <Settings2 className="size-5" />
                </button>
              </div>
            ) : null}
            {/* Undir „Vista í úttekt"-borðanum þegar hann er uppi — annars skyggði hann á stikurnar. */}
            <div
              className="tp-ui-scale absolute top-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5"
            >
              <SelectionBar
                onExportSelection={() => {
                  setExportTarget("selection");
                  setExportOpen(true);
                }}
              />
              <VeggjaStika />
            </div>
            <div className="tp-ui-scale absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
              <RitilThettStika />
              <SymbolTray />
              {/* Veggjahamir (tölva líka — Agnar 05.11.2026: „litakóðinn niðri mætti vera val á veggjum eins og í Teikningu"): neðsta stikan er
                  veggjategund + þykkt í stað litapallettunnar. */}
              {SIMA_VEGGJA_HAMIR.includes(hamur) ? <VeggjaTegundSimaStika /> : <StyleStrip />}
            </div>
          </div> : null}
          {dragOver ? (
            <div className="pointer-events-none absolute inset-4 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-[#FE653F] bg-[#FE653F]/10">
              <div className="rounded-xl bg-[#1a1d2e] px-6 py-4 text-center text-sm text-white shadow-xl">
                Sleppið PDF, TIF eða mynd hér
                <div className="mt-1 text-xs text-stone-400">{IMPORT_SIZE_HINT}</div>
              </div>
            </div>
          ) : null}
          {importProgress ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0f1117]/50 backdrop-blur-[2px]">
              <div className="w-[min(92vw,420px)] rounded-2xl border border-white/10 bg-[#1a1d2e] p-5 shadow-2xl">
                <div className="text-sm font-medium">
                  {/165\.BR1|Les teikningu|eldvegg/i.test(importProgress.message)
                    ? `Greini ${importProgress.fileName}`
                    : `Flyt inn ${importProgress.fileName}`}
                </div>
                <div className="mt-1 text-xs text-stone-400">{importProgress.message}</div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#FE653F] transition-all"
                    style={{ width: `${importProgress.percent}%` }}
                  />
                </div>
              </div>
            </div>
          ) : null}
          {editing && (editing.type === "text" || editing.type === "sticky") ? (
            <TextEditor obj={editing} camera={camera} onClose={() => setEditingId(null)} />
          ) : null}
          {!miniUttekt && !objects.length && hydrated ? (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <button
                type="button"
                className="pointer-events-auto rounded-2xl border border-stone-300 bg-white/90 px-8 py-6 text-center shadow-lg"
                onClick={() => document.getElementById("tp-import-input")?.click()}
              >
                <div className="text-base font-medium text-stone-800">Flytja inn teikningu</div>
                <div className="mt-1 max-w-sm text-sm text-stone-500">
                  Veldu PDF, TIF eða mynd.
                </div>
              </button>
            </div>
          ) : null}
        </div>
        {!simi ? <div className="tp-ui-scale hidden lg:block">
          {spjaldFalid ? (
            // Saman lagt spjald: mjó rönd — teikningin fær skjáinn (Agnar 03.10.2026: „spara pláss á skjánum").
            <button
              type="button"
              title="Opna hliðarspjaldið (hamur, hlutir, eiginleikar)"
              onClick={() => setSpjaldFalid(false)}
              className="flex h-full w-7 flex-col items-center gap-2 border-l border-white/8 bg-[#12141c] pt-3 text-stone-400 hover:text-white"
            >
              <span className="text-sm leading-none">‹</span>
              <span className="text-[10px] font-semibold tracking-widest [writing-mode:vertical-rl]">{getHamur(hamur).stutt}</span>
            </button>
          ) : (
            <RightPanel onFocusObject={focusObject} onHamAdgerd={hamAdgerd} onFela={() => setSpjaldFalid(true)} />
          )}
        </div> : null}
      </div>
      {miniUttekt ? (
        <MiniVeggir tilbuid={miniTilbuid && vistaSyn} vistar={uttektVistar}
          passa={() => {
            const view = shellRef.current;
            const board = useBoardStore.getState();
            const mynd = finnaTengduMynd(board.objects);
            if (!view || !mynd?.uttekt) return;
            const t = mynd.uttekt;
            const ramma = skurdurIBord(t.skurdur, mynd, { b: t.frumB, h: t.frumH }) ?? boardBounds([mynd]);
            board.setCamera(cameraFit(ramma, view.clientWidth, view.clientHeight));
          }}
          vista={async () => {
            setUttektVistar(true);
            const st = useBoardStore.getState();
            try {
              const fjoldi = await vistaVeggiIUttekt(st.objects);
              useSkodun.setState({ grunnur: st.objects });
              toast.success(fjoldi === 1 ? "Einn veggur vistaður." : `${fjoldi} veggir vistaðir.`);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Ekki tókst að vista veggina.");
            } finally {
              setUttektVistar(false);
            }
          }} />
      ) : simi ? (
        <footer className="tp-mobile-dock" aria-label="Verkfæri teikningar">
          {mobileWallMode ? (
            <div className="tp-mobile-context">
              <RitilThettStika auka={{ onAdgerd: hamAdgerd }} />
              <VeggjaTegundSimaStika />
            </div>
          ) : equipmentMode ? (
            <div className="tp-mobile-context">
              <SymbolTray />
            </div>
          ) : hamur === "rymi" && !rymiTillagaOpin && !mobileToolsOpen && objects.some((o) => o.type === "rect" && o.isRoom) ? (
            <div className="tp-mobile-context">
              <CountTable simi />
            </div>
          ) : null}
          {mobileToolsOpen ? (
            <div className="tp-mobile-tools" id="tp-mobile-tools">
              <Toolbar horizontal onChoose={() => setMobileToolsOpen(false)} />
              <div className="tp-mobile-options">
                <UiScale value={uiScale} onChange={(v) => {
                  setUiScale(v);
                  vistaUiScale(v);
                }} />
                {!mobileWallMode ? <StyleStrip /> : null}
                {equipmentMode ? <CountTable /> : null}
                <SelectionBar onExportSelection={() => {
                  setExportTarget("selection");
                  setExportOpen(true);
                }} />
              </div>
            </div>
          ) : null}
          <div className="tp-mobile-controls">
            <button type="button" className="tp-action-button"
              aria-controls={mobileToolsOpen ? "tp-mobile-tools" : undefined}
              aria-expanded={mobileToolsOpen} onClick={() => setMobileToolsOpen(!mobileToolsOpen)}>
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              Verkfæri
            </button>
            <button type="button" className="tp-action-button" aria-pressed={activeTool === "hand"}
              onClick={() => useBoardStore.getState().setTool(activeTool === "hand" ? "select" : "hand")}>
              <Hand className="size-4" aria-hidden="true" />
              Færa
            </button>
            <button type="button" className="tp-action-button" disabled={!objects.length} onClick={() => {
              const board = useBoardStore.getState();
              const drawings = board.objects.filter((object) => object.type === "image");
              board.setCamera(cameraFit(boardBounds(drawings.length ? drawings : board.objects), size.width, size.height));
            }}>
              <Maximize className="size-4" aria-hidden="true" />
              Fylla skjá
            </button>
          </div>
        </footer>
      ) : null}
      {panelOpen ? (
        <div className={simi ? undefined : "lg:hidden"}>
          <div
            className="fixed inset-0 z-40"
            aria-label="Loka eiginleikum"
            onClick={() => setPanelOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 z-40 flex w-[236px] max-w-[72vw] flex-col shadow-2xl shadow-black/60 [&>aside]:h-full [&>aside]:w-full">
            <button
              type="button"
              className="absolute left-0 top-3 z-10 -translate-x-full rounded-l-md bg-[#12141c] px-2 py-2 text-xs text-stone-300"
              onClick={() => setPanelOpen(false)}
            >
              Loka
            </button>
            <RightPanel onFocusObject={focusObject} onHamAdgerd={hamAdgerd} />
          </div>
        </div>
      ) : null}
      {heimaOpin ? (
        <Verkefni
          onOpen={opnaVerkefni}
          onNew={nyttVerkefni}
          onOpnaTeikningar={(val, nafn) => void opnaTeikningar(val, nafn)}
          onClose={() => setHeimaOpin(false)}
          maLoka={hydrated}
        />
      ) : null}
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} initialTarget={exportTarget} />
      <StripDialog
        planId={stripPlanId}
        planName={
          stripPlanId
            ? (objects.find((o) => o.id === stripPlanId)?.name ?? "teikning")
            : ""
        }
        onClose={() => setStripPlanId(null)}
        onRun={(opts) => {
          const id = stripPlanId;
          setStripPlanId(null);
          if (id) void runStrip(id, opts);
        }}
      />
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
      <StikuLeidrettingGluggi />
      <Dialog open={calibrateDraft !== null} onOpenChange={(o) => !o && setCalibrateDraft(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Kvarða gólfplön</DialogTitle>
            <DialogDescription>
              Sláðu inn raunlengdina sem þú mældir (t.d. 4,28 eða 4280 mm) — línan vistast á
              teikninguna með tölunni og allar mælingar sýnast í millimetrum.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={calibrateMeters}
            onChange={(e) => setCalibrateMeters(e.target.value)}
            inputMode="decimal"
            placeholder="Lengd í metrum (eða mm)"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCalibrateDraft(null)}>
              Hætta við
            </Button>
            <Button
              onClick={() => {
                if (!calibrateDraft) return;
                const meters = lesaMetra(calibrateMeters);
                if (!meters) return;
                useBoardStore.getState().setPixelsPerMeter(calibrateDraft.px / meters);
                // Innslegna mælingin HELST á teikningunni — merkt raun-lengdinni
                useBoardStore.getState().addObjects(
                  [
                    {
                      id: newId(),
                      type: "measure",
                      x: 0,
                      y: 0,
                      points: calibrateDraft.points,
                      stroke: "#2563eb",
                      strokeWidth: 2,
                      dash: "solid",
                      meters,
                      rotation: 0,
                      opacity: 1,
                      locked: false,
                      hidden: false,
                      name: "Mæling (innslegin)",
                    },
                  ],
                  false
                );
                toast.success("Kvarði stilltur — mælingin vistuð á teikninguna");
                setCalibrateDraft(null);
              }}
            >
              Vista kvarða
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type StripOpts = {
  threshold: number;
  keepNames: boolean;
  keepFw: boolean;
  sia: { veggir: boolean; thunnt: boolean; rautt: boolean; bleikt: boolean; veggStudull: number };
};
const SJALFGEFIN_GLUGGI: StripOpts["sia"] = { veggir: true, thunnt: true, rautt: false, bleikt: false, veggStudull: 1 };

function StripDialog({
  planId,
  planName,
  onClose,
  onRun,
}: {
  planId: string | null;
  planName: string;
  onClose: () => void;
  onRun: (opts: StripOpts) => void;
}) {
  const [threshold, setThreshold] = useState(0.62);
  const [keepNames, setKeepNames] = useState(true);
  const [keepFw, setKeepFw] = useState(true);
  const [sia, setSia] = useState<StripOpts["sia"]>({ ...SJALFGEFIN_GLUGGI });
  const rofi = (k: "veggir" | "thunnt" | "rautt" | "bleikt", texti: string, skyring: string) => (
    <label className="flex items-start gap-2">
      <input
        type="checkbox"
        className="mt-0.5"
        checked={sia[k]}
        onChange={(e) => setSia((s) => ({ ...s, [k]: e.target.checked }))}
      />
      <span>
        {texti} <span className="text-muted-foreground">— {skyring}</span>
      </span>
    </label>
  );
  const ekkert = !sia.veggir && !sia.thunnt && !sia.rautt && !sia.bleikt;
  return (
    <Dialog open={planId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Hreinsa og sía teikningu</DialogTitle>
          <DialogDescription>
            „{planName}" fær hvítan grunn og aðeins það sem þú velur stendur eftir. ⌘Z skilar
            upprunalegu myndinni.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 text-sm">
          <div className="grid gap-2 rounded-lg border p-3">
            <span className="font-medium">Sýna</span>
            {rofi("veggir", "Veggir", "þykkar línur")}
            {rofi("thunnt", "Þunnt blek og texti", "málsetningar, hurðir, innréttingar, heiti")}
            {rofi("rautt", "Rauðar merkingar", "ÚT-örvar, flóttaleiðir")}
            {rofi("bleikt", "Bleikar línur", "skýjalínur breytinga, merkingar teiknara")}
            {sia.veggir || sia.thunnt ? (
              <label className="grid gap-1.5 pt-1">
                <span className="text-muted-foreground">
                  Veggþykkt — hærra telur aðeins þykkari línur veggi ({sia.veggStudull.toFixed(1)}×)
                </span>
                <input
                  type="range"
                  min={5}
                  max={30}
                  value={Math.round(sia.veggStudull * 10)}
                  onChange={(e) => setSia((s) => ({ ...s, veggStudull: Number(e.target.value) / 10 }))}
                />
              </label>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Skönnun er mynd, ekki teikning með lögum: veggur þekkist á þykkt, merking á lit. Veggir
              teiknaðir sem tvær þunnar línur teljast þunnt blek.
            </p>
          </div>
          <label className="grid gap-1.5">
            <span className="text-muted-foreground">
              Næmi — hærra heldur fleiri daufum línum ({Math.round(threshold * 100)}%)
            </span>
            <input
              type="range"
              min={35}
              max={80}
              value={Math.round(threshold * 100)}
              onChange={(e) => setThreshold(Number(e.target.value) / 100)}
            />
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={keepNames}
              onChange={(e) => setKeepNames(e.target.checked)}
            />
            <span>Halda rýmisheitum (annars strokast fundin heiti út)</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={keepFw}
              onChange={(e) => setKeepFw(e.target.checked)}
            />
            <span>Brunaveggir — lesa E-30 / E-60 og merkja þá á teikninguna</span>
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Hætta við
          </Button>
          <Button disabled={ekkert} onClick={() => onRun({ threshold, keepNames, keepFw, sia })}>
            Sía
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SelectionBar({ onExportSelection }: { onExportSelection: () => void }) {
  const selectedIds = useBoardStore((s) => s.selectedIds);
  const objects = useBoardStore((s) => s.objects);
  const selected = objects.filter((o) => selectedIds.includes(o.id));
  const hasGroup = selected.some((o) => o.groupId);
  if (selected.length < 2 && !hasGroup) return null;
  const btn =
    "rounded-lg px-2 py-1 text-[11px] text-stone-200 hover:bg-white/10";
  return (
    <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-white/10 bg-[#1a1d2e]/95 px-1.5 py-1 shadow-xl">
      <span className="px-1.5 text-[11px] text-white/45">{selected.length} valin</span>
      {selected.length >= 2 ? (
        <button type="button" className={btn} onClick={() => useBoardStore.getState().groupSelected()}>
          Hópa (⌘G)
        </button>
      ) : null}
      {hasGroup ? (
        <button type="button" className={btn} onClick={() => useBoardStore.getState().ungroupSelected()}>
          Afhópa
        </button>
      ) : null}
      <button type="button" className={btn} onClick={onExportSelection}>
        Flytja út val
      </button>
    </div>
  );
}

function TextEditor({
  obj,
  camera,
  onClose,
}: {
  obj: Extract<BoardObject, { type: "text" | "sticky" }>;
  camera: { x: number; y: number; scale: number };
  onClose: () => void;
}) {
  const pos = screenFromWorld({ x: obj.x, y: obj.y }, camera);
  const [value, setValue] = useState(obj.text);
  return (
    <textarea
      autoFocus
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        useBoardStore.getState().patchObject(obj.id, { text: e.target.value }, false);
      }}
      onBlur={onClose}
      className="absolute z-20 resize-none rounded-md border border-[#FE653F] bg-white p-2 text-stone-900 shadow-xl outline-none"
      style={{
        left: pos.x,
        top: pos.y,
        width: Math.max(160, obj.width * camera.scale),
        height: obj.type === "sticky" ? obj.height * camera.scale : 80,
        fontSize: (obj.type === "sticky" ? obj.fontSize : obj.fontSize) * camera.scale,
        background: obj.type === "sticky" ? obj.fill : "#fff",
      }}
    />
  );
}

function ExportDialog({
  open,
  onOpenChange,
  initialTarget = "board",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTarget?: "board" | "viewport" | "selection";
}) {
  const [target, setTarget] = useState<"board" | "viewport" | "selection">("board");
  // Sjálfgefið 4× hámark og valið (Agnar 11.10.2026: „hafa default valinn hlut og full gæði")
  const [scale, setScale] = useState<ExportScale>(4);
  const [busy, setBusy] = useState(false);
  // A4-flísar: hve mörg blöð og hvernig þau snúa. Sjálfgefið 2 lárétt hlið við
  // hlið — það sem hentar löngu hústeikningunum sem Agnar prentar mest.
  const [tiles, setTiles] = useState<TileLayout>({ cols: 2, rows: 1, orientation: "landscape" });
  const name = useBoardStore((s) => s.name);
  const hasSelection = useBoardStore((s) => s.selectedIds.length > 0);
  const area = tiledAreaMm(tiles);

  useEffect(() => {
    if (!open) return;
    setTarget(hasSelection ? "selection" : initialTarget === "selection" ? "board" : initialTarget);
    setScale(4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTarget]);

  async function run(kind: "png" | "pdf" | "json" | "tiles") {
    const stage = getRegisteredStage();
    const state = useBoardStore.getState();
    const exportObjects =
      target === "selection"
        ? state.objects.filter((o) => state.selectedIds.includes(o.id) && isDrawnVisible(o, state.layers))
        : state.objects;
    if (target === "selection" && !exportObjects.length) {
      toast.error("Ekkert valið til að flytja út");
      return;
    }
    setBusy(true);
    try {
      if (kind === "json") {
        await exportBoardJson(
          {
            version: 1,
            name: state.name,
            objects: state.objects,
            camera: state.camera,
            pixelsPerMeter: state.pixelsPerMeter,
            grid: state.grid,
            snap: state.snap,
            assetIds: [],
          },
          state.objects
        );
      } else if (!stage) {
        toast.error("Borðið er ekki tilbúið");
      } else if (kind === "png") {
        const blob = await exportPngBlob(stage, exportObjects, target, scale);
        downloadBlob(blob, `${slug(name)}.png`);
      } else if (kind === "tiles") {
        const { blob, pages } = await exportTiledPdf(stage, exportObjects, target, scale, name, tiles);
        downloadBlob(blob, `${slug(name)}-a4-${tiles.cols}x${tiles.rows}-${tiles.orientation === "landscape" ? "larett" : "lodrett"}.pdf`);
        toast.success(`${pages} A4-blöð tilbúin — prentaðu 100% (ekki „fit to page"), skerðu eftir merkjunum`);
        onOpenChange(false);
        return;
      } else {
        await exportPdf(stage, exportObjects, target, scale, name);
      }
      toast.success("Útflutningur tilbúinn");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Útflutningur mistókst");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Þéttur (Agnar 11.10.2026: „þarf að zooma út í desktop til að geta ýtt á neðstu takkana"): aldrei hærri en
          skjárinn, svæði og upplausn hlið við hlið, A4-skiptingin felld saman. */}
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] gap-3 overflow-y-auto p-4 sm:max-w-md">
        <DialogHeader className="gap-1">
          <DialogTitle>Flytja út í háum gæðum</DialogTitle>
          <DialogDescription className="text-xs">PNG / PDF af völdu, sýnilegu svæði eða öllu borðinu · JSON vistar borðið.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2.5 text-sm">
          <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1">
            <span className="text-muted-foreground">Svæði</span>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value as typeof target)}
              className="h-8 rounded-lg border bg-background px-2"
            >
              <option value="board">Allt borðið</option>
              <option value="viewport">Sýnilegt svæði</option>
              <option value="selection" disabled={!hasSelection}>
                Valið (hópur / valdir hlutir)
              </option>
            </select>
          </label>
          <label className="grid gap-1">
            <span className="text-muted-foreground">Upplausn</span>
            <select
              value={scale}
              onChange={(e) => setScale(Number(e.target.value) as ExportScale)}
              className="h-8 rounded-lg border bg-background px-2"
            >
              <option value={1}>1× skjár</option>
              <option value={2}>2× skörp</option>
              <option value={3}>3× prentgæði</option>
              <option value={4}>4× hámark</option>
            </select>
          </label>
          </div>

          <details className="group rounded-lg border px-3 py-2">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
              <span className="font-medium">Skipta á A4-blöð</span>
              <span className="text-xs text-muted-foreground">
                {tiles.cols * tiles.rows} blöð · {Math.round(area.w)} × {Math.round(area.h)} mm
              </span>
            </summary>
            <div className="mt-2 grid gap-2">
            <p className="text-xs text-muted-foreground">
              Hvert blað prentast sér með skurðarmerkjum og yfirlitsreit — plastar og límir saman.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["2 lárétt hlið við hlið", { cols: 2, rows: 1, orientation: "landscape" }],
                  ["3 lóðrétt hlið við hlið", { cols: 3, rows: 1, orientation: "portrait" }],
                  ["2×2 lárétt", { cols: 2, rows: 2, orientation: "landscape" }],
                ] as [string, TileLayout][]
              ).map(([label, preset]) => {
                const active =
                  preset.cols === tiles.cols && preset.rows === tiles.rows && preset.orientation === tiles.orientation;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setTiles(preset)}
                    className={
                      "rounded-md border px-2 py-1 text-xs " +
                      (active ? "border-foreground bg-foreground text-background" : "hover:bg-muted")
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="grid gap-1">
                <span className="text-xs text-muted-foreground">Dálkar</span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={tiles.cols}
                  aria-label="Dálkar A4-blaða"
                  onChange={(e) => setTiles({ ...tiles, cols: Math.max(1, Math.min(6, Number(e.target.value) || 1)) })}
                  className="h-8 rounded-lg border bg-background px-2"
                />
              </label>
              <label className="grid gap-1">
                <span className="text-xs text-muted-foreground">Raðir</span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={tiles.rows}
                  aria-label="Raðir A4-blaða"
                  onChange={(e) => setTiles({ ...tiles, rows: Math.max(1, Math.min(6, Number(e.target.value) || 1)) })}
                  className="h-8 rounded-lg border bg-background px-2"
                />
              </label>
              <label className="grid gap-1">
                <span className="text-xs text-muted-foreground">Snúningur</span>
                <select
                  value={tiles.orientation}
                  aria-label="Snúningur A4-blaða"
                  onChange={(e) => setTiles({ ...tiles, orientation: e.target.value as TileOrientation })}
                  className="h-8 rounded-lg border bg-background px-2"
                >
                  <option value="landscape">Lárétt</option>
                  <option value="portrait">Lóðrétt</option>
                </select>
              </label>
            </div>
            <Button variant="secondary" disabled={busy} onClick={() => void run("tiles")}>
              Prenta á {tiles.cols * tiles.rows} A4-blöð (PDF)
            </Button>
            </div>
          </details>
        </div>
        <DialogFooter className="sm:justify-between">
          <Button variant="outline" disabled={busy} onClick={() => void run("json")}>
            JSON afrit
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" disabled={busy} onClick={() => void run("pdf")}>
              PDF
            </Button>
            <Button disabled={busy} onClick={() => void run("png")}>
              PNG
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HelpDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Flýtilyklar</DialogTitle>
          <DialogDescription>Sama hugsun og á Miro — borðið er óendanlegt, hold space til að færa.</DialogDescription>
        </DialogHeader>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
          {[
            ["V", "Velja"],
            ["H / space", "Færa borð (✋: vinstri velur)"],
            ["Hægri-drag", "Færa borð í allar áttir (í öllum tólum)"],
            ["R / O", "Ferningur / hringur"],
            ["+ rými", "Rými: kassar, Enter = búa til, Esc = hætta"],
            ["L / A", "Lína / ör"],
            ["W", "Veggir (smelltu, Enter til að loka) — í Teikning-ham opnar W veggjaritilinn (? þar = flýtilyklar hans)"],
            ["P / T / N", "Penni / texti / minnismiði"],
            ["X", "Gátreitur — hakreitur; smelltu á ✓ í horninu og reiturinn grænkar"],
            ["S", "Brunavarnatákn"],
            ["M / K", "Mæla / kvarða (stimpla inn raunlengd)"],
            ["E", "Strokleður — strjúka yfir til að eyða"],
            ["Esc", "Hætta í tóli (veggur í vinnslu helst)"],
            ["⌘Z / ⌘⇧Z", "Afturkalla / endurtaka"],
            ["⌘C / ⌘X / ⌘V", "Afrita / klippa / líma val (líka milli borða)"],
            ["⌘D", "Tvöfalda val"],
            ["⌘G / ⌘⇧G", "Hópa / afhópa val"],
            ["Delete", "Eyða"],
            ["⌘0", "Passa á skjá"],
            ["Hjól", "Aðdráttur"],
            ["Velja + draga", "Færa innflutt skjal"],
          ].map(([k, v]) => (
            <li key={k} className="flex justify-between gap-3">
              <span className="font-mono text-xs text-muted-foreground">{k}</span>
              <span>{v}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          Við innflutning merkir TurboPaint E-30/E-60 eldveggi og staðsetur slökkvitæki, brunaslöngur og
          skilti skv. leiðbeiningum Brunamálastofnunar{" "}
          <a className="underline" href="/docs/MVS-165_BR1.pdf" target="_blank" rel="noreferrer">
            165.BR1
          </a>
          : nærri útgöngum, mest 25&nbsp;m göngufjarlægð, varnarstaður (slanga + tæki), og skilti ef tæki
          sést ekki. Handfang í 70–80&nbsp;cm hæð frá gólfi, aldrei ofar en 90&nbsp;cm (rg. 1068/2011, 5.&nbsp;gr.).
        </p>
        <DialogFooter>
          <Button onClick={() => {
            useBoardStore.getState().setTool("calibrate");
            onOpenChange(false);
            toast.message("Teiknaðu línu á þekkta lengd á gólfplaninu");
          }}>
            Stilltu kvarða
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

async function importKjarniJson(file: File) {
  const data = JSON.parse(await file.text()) as BoardDocument & {
    images?: Record<string, string>;
  };
  if (!Array.isArray(data.objects)) throw new Error("Ógild borðskrá");
  if (data.images) {
    for (const [id, url] of Object.entries(data.images)) {
      await putAsset(id, await dataUrlToBlob(url));
    }
  }
  useBoardStore.getState().replaceBoard({
    name: data.name || file.name,
    objects: (data.version ?? 1) < 2 ? migrateBoardObjects(data.objects) : data.objects,
    camera: data.camera,
    pixelsPerMeter: data.pixelsPerMeter,
    grid: data.grid ?? true,
    snap: data.snap ?? true,
    layers: data.layers,
    activeLayerId: data.activeLayerId,
  });
  toast.success("Borð opnað");
}
