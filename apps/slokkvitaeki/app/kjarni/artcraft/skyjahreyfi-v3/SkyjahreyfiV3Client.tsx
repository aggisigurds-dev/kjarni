"use client";

import { useEffect, useRef, useState } from "react";
import { StationChrome } from "../../StationChrome";
import { artcraftHubHref, artcraftToolsHref } from "../apps";
import "../artcraft.css";
import SafetyMark from "../SafetyMark";
import StagingPicker from "../StagingPicker";
import { uploadForReplicate } from "../uploadToStorage";
import { addToStaging } from "../artcraftStaging";
import { useStagedSource } from "../useStagedSource";
import { clearResult, formatSavedTime, loadResult, saveResult } from "../savedResults";
import { formatEta } from "../replicateProgress";
import FramePicker from "../video/FramePicker";
import FrameSave from "../video/FrameSave";
import { extractFrameAt, formatMediaBytes, loadVideoMeta, stitchSegments } from "../video/frames";
import { taplausSaumur } from "../video/taplausSaumur";
import { formatSeconds } from "../video/timeline";
import {
  DEFAULT_WAN_PROMPT,
  DEFAULT_WAN_SETTINGS,
  generateWanVideo,
  WAN_A14B_MAX_FRAMES,
  WAN_ASPECT_RATIOS,
  WAN_MAX_FRAMES,
  WAN_RESOLUTIONS,
  type WanAspectRatio,
  type WanEngine,
  type WanResolution,
  type WanSettings,
} from "../skyjahreyfi-v2/wan";
import { LORA_PRESETS, loraPreset, type LoraPresetId } from "../skyjahreyfi-v2/lora";
import { createBodyDetector } from "../../myndvinnsla/body-detector";
import { DEFAULT_POSU_VEL, isPosuVel, POSU_VEL_LABELS, POSU_VELAR, type PosuVel } from "../breyta/editQuality";
import Lysingar from "./Lysingar";
import PosuGalleri, { type PosuGreining } from "./PosuGalleri";
import { fraMediapipe, radaEftirNaelgd, type PosuSamsvorun } from "./posuMatcher";
import { buaTilPosumynd } from "./posuMynd";
import { festaUrLidamotum, type Festa } from "./beinagrindTeikning";
import { gildPosurod, lysingMedPosu, posaFyrirBut, POSUR } from "./posur";
import {
  butarEftir,
  gildBreyting,
  gildRod,
  LYSINGAR_FJOLDI,
  lysingFyrirBut,
  markFyrirButa,
  clampKedjuLengd,
  KEDJA_MAX_SEK,
  KEDJA_MIN_SEK,
  kedjuAaetlun,
  kedjuLengd,
  saumaPunktar,
} from "./kedja";

const SAVED_KEY = "skyjahreyfi-v3";
const SETTINGS_KEY = "kjarni_private_skyjahreyfi_v3_settings";
/** Klippipunktar vistaðra búta (sek, null = til enda), í sömu röð og bútarnir. */
const KLIPP_KEY = "kjarni_private_skyjahreyfi_v3_klipp";
/** Minnismiði um ramma sem er í Myndvinnslu og á að koma til baka sem framhald keðjunnar. */
const BREYTA_KEY = "kjarni_private_skyjahreyfi_v3_breyta";
const MYNDVINNSLA = "/kjarni/myndvinnsla";
const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
const FPS = 16;

/** Tilbúnu pörin úr V2; sérsniðin slóð er aðeins í V2. */
type V3Lora = Exclude<LoraPresetId, "custom">;
const V3_LORA = LORA_PRESETS.filter((p) => p.id !== "custom");

type V3Settings = {
  /** Lýsingareitirnir sex. */
  lysingar: string[];
  /** Röð lýsinga í myndbandinu (vísar í reitina); ein lýsing = sama lýsing á alla búta. */
  rod: number[];
  negativePrompt: string;
  markSek: number;
  wanEngine: WanEngine;
  resolution: WanResolution;
  aspectRatio: WanAspectRatio;
  disableSafetyChecker: boolean;
  /** LoRA-par úr V2 (aðeins hraðlíkanið); sama par og styrkur á alla búta keðjunnar. */
  loraPreset: V3Lora;
  loraScale: number;
  /** Hámarkslengd búts í stað 5 sek: færri greidd köll, en hreyfingin snýr oftar til baka. */
  langirButar: boolean;
  /** Stöðva eftir hvern bút svo notandi velji rammann sem næsti bútur byrjar á. */
  velja: boolean;
  /** Pósuröðin (auðkenni úr galleríinu): bútur i endar í i-tu pósunni. Aðeins hraðlíkanið. */
  posur: string[];
  /** Líkanið sem býr til kyrrmyndina af pósunni (lokaramma bútsins). */
  posuVel: PosuVel;
};

const DEFAULT_V3: V3Settings = {
  lysingar: Array.from({ length: LYSINGAR_FJOLDI }, (_, i) => (i === 0 ? DEFAULT_WAN_PROMPT : "")),
  rod: [0],
  negativePrompt: DEFAULT_WAN_SETTINGS.negativePrompt,
  markSek: 15,
  wanEngine: "fast",
  resolution: "720p",
  aspectRatio: "9:16",
  disableSafetyChecker: false,
  loraPreset: "none",
  loraScale: 1,
  langirButar: false,
  velja: false,
  posur: [],
  posuVel: DEFAULT_POSU_VEL,
};

function readSettings(): V3Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null") as
      | (Partial<V3Settings> & { prompt?: unknown })
      | null;
    if (!raw) return DEFAULT_V3;
    // Eldri vistun hafði eina lýsingu (`prompt`): hún fer í reit 1.
    const gomul = typeof raw.prompt === "string" ? raw.prompt : DEFAULT_WAN_PROMPT;
    const vistadar = Array.isArray(raw.lysingar) ? raw.lysingar : [];
    const lysingar = Array.from({ length: LYSINGAR_FJOLDI }, (_, i) =>
      typeof vistadar[i] === "string" ? (vistadar[i] as string) : i === 0 ? gomul : "",
    );
    const rod = Array.isArray(raw.rod)
      ? raw.rod.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < LYSINGAR_FJOLDI).slice(0, 24)
      : [0];
    return {
      lysingar,
      rod,
      negativePrompt: typeof raw.negativePrompt === "string" ? raw.negativePrompt : DEFAULT_V3.negativePrompt,
      markSek: clampKedjuLengd(Number(raw.markSek)),
      wanEngine: raw.wanEngine === "a14b" ? "a14b" : "fast",
      resolution: WAN_RESOLUTIONS.includes(raw.resolution as WanResolution) ? (raw.resolution as WanResolution) : "720p",
      aspectRatio: WAN_ASPECT_RATIOS.includes(raw.aspectRatio as WanAspectRatio)
        ? (raw.aspectRatio as WanAspectRatio)
        : DEFAULT_V3.aspectRatio,
      disableSafetyChecker: raw.disableSafetyChecker === true,
      loraPreset: V3_LORA.some((p) => p.id === (raw.loraPreset as unknown)) ? (raw.loraPreset as V3Lora) : "none",
      loraScale:
        typeof raw.loraScale === "number" && Number.isFinite(raw.loraScale)
          ? Math.min(1.5, Math.max(0.2, raw.loraScale))
          : 1,
      langirButar: raw.langirButar === true,
      velja: raw.velja === true,
      posur: gildPosurod(raw.posur),
      posuVel: isPosuVel(raw.posuVel) ? raw.posuVel : DEFAULT_POSU_VEL,
    };
  } catch {
    return DEFAULT_V3;
  }
}

/** Wan 2.2 er þjálfað á 81 ramma (um 5 sek). Lengri bútar hneigjast til að enda aftur í
 * upphafsstöðunni („búmerang“), sem festir keðju í sama stað. */
const RAMMAR_STUTT = 81;

function rammarFyrir(s: Pick<V3Settings, "wanEngine" | "langirButar">): number {
  if (!s.langirButar) return RAMMAR_STUTT;
  return s.wanEngine === "a14b" ? WAN_A14B_MAX_FRAMES : WAN_MAX_FRAMES;
}

function wanSettings(s: V3Settings, prompt: string): WanSettings {
  const fast = s.wanEngine === "fast";
  return {
    ...DEFAULT_WAN_SETTINGS,
    prompt,
    negativePrompt: s.negativePrompt,
    numFrames: rammarFyrir(s),
    framesPerSecond: FPS,
    resolution: s.resolution,
    aspectRatio: s.aspectRatio,
    wanEngine: s.wanEngine,
    disableSafetyChecker: fast && s.disableSafetyChecker,
    loraPreset: fast ? s.loraPreset : "none",
    loraScale: s.loraScale,
    loraScale2: s.loraScale,
    sampleShift: fast ? 12 : 5,
  };
}

/** Íslensk tala: komma sem aukastafamerki. */
function tala(n: number, aukastafir: number): string {
  return n.toFixed(aukastafir).replace(".", ",");
}

/** Tímastimpill í skráarnöfn (ÁÁÁÁMMDD-KKMMSS), svo niðurhal úr tveimur keðjum skrifi ekki hvort yfir annað. */
function nafnStimpill(ms: number): string {
  const d = new Date(ms);
  const tvo = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${tvo(d.getMonth() + 1)}${tvo(d.getDate())}-${tvo(d.getHours())}${tvo(d.getMinutes())}${tvo(d.getSeconds())}`;
}

function downloadBlob(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

/** `outT`: bútnum lýkur hér í saumnum, því næsti bútur tók við á þeim ramma. Sleppt = til enda. */
type Clip = { url: string; blob: Blob; outT?: number };

function vistaKlipp(list: readonly Clip[]) {
  try {
    localStorage.setItem(KLIPP_KEY, JSON.stringify(list.map((c) => c.outT ?? null)));
  } catch {
    // full geymsla: klippipunktarnir gilda samt í þessari lotu
  }
}

function lesaKlipp(): Array<number | null> {
  try {
    const raw = JSON.parse(localStorage.getItem(KLIPP_KEY) || "[]") as unknown;
    return Array.isArray(raw) ? raw.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null)) : [];
  } catch {
    return [];
  }
}

/** Raunlengd keðjunnar, mæld á bútunum sjálfum (þeir geta verið úr annarri vél en nú er valin). */
async function maelaLengd(list: readonly Clip[]): Promise<number> {
  if (list.length === 0) return 0;
  const lengdir = await Promise.all(
    // Klipptur bútur heldur rammanum sem klippt er á, svo hann nær einn ramma fram yfir outT.
    list.map(async (c) =>
      Math.min(c.outT != null ? c.outT + 1 / FPS : Number.POSITIVE_INFINITY, (await loadVideoMeta(c.blob)).duration),
    ),
  );
  return kedjuLengd(lengdir);
}
type Stada = { butur: number; alls: number; texti: string };

/** Pósumynd sem búið er að greiða fyrir í þessari lotu (aðeins í minni vafrans). */
type PosuMynd = { lykill: string; butur: number; nafn: string; blob: Blob; url: string };

/** Númer á hvern Blob, svo pósumynd þekkist á rammanum sem hún var gerð úr. */
const blobNumer = new WeakMap<Blob, number>();
let naestaBlobNumer = 1;
function blobId(blob: Blob): number {
  let n = blobNumer.get(blob);
  if (!n) {
    n = naestaBlobNumer++;
    blobNumer.set(blob, n);
  }
  return n;
}

export default function SkyjahreyfiV3Client() {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<V3Settings>(DEFAULT_V3);
  const [source, setSource] = useState<{ url: string; name: string } | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [merged, setMerged] = useState<{
    url: string;
    blob: Blob;
    mimeType: string;
    fjoldi: number;
    taplaust: boolean;
  } | null>(null);
  /** Lengd síðasta búts og ramminn sem næsti bútur á að byrja á (handvirkt val). */
  const [sidastaLengd, setSidastaLengd] = useState(0);
  const [takaVid, setTakaVid] = useState(0);
  /** Bútur sem verið er að velja ramma úr til að laga í Myndvinnslu. */
  const [laga, setLaga] = useState<{ i: number; t: number; duration: number } | null>(null);
  /** Rammi sem kom lagaður úr Myndvinnslu: næsti bútur byrjar á honum. */
  const [breyttur, setBreyttur] = useState<{ butur: number; outT: number; blob: Blob; url: string } | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [stada, setStada] = useState<Stada | null>(null);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  /** Mæld lengd bútanna sem til eru (sek); null á meðan hún er mæld. */
  const [komidSek, setKomidSek] = useState<number | null>(null);
  const sourceUploadRef = useRef("");
  /** Upphafsmyndin sjálf: pósumynd fyrsta búts er gerð úr henni. */
  const sourceBlobRef = useRef<Blob | null>(null);
  /** Stellingin á upphafsmyndinni borin saman við galleríið (greint í vafranum, ókeypis). */
  const [greining, setGreining] = useState<PosuGreining>("engin");
  const [naelgd, setNaelgd] = useState<PosuSamsvorun[]>([]);
  const greinirRef = useRef<ReturnType<typeof createBodyDetector> | null>(null);
  /** Búkur manneskjunnar á upphafsmyndinni (hlutfall af rammanum): beinagrindin fylgir sömu innrömmun. */
  const festaRef = useRef<Festa | null>(null);
  /** Lýkur þegar greining upphafsmyndarinnar er búin (tókst eða ekki): keyrsla bíður eftir henni
   * áður en greitt er fyrir pósumynd, annars færi beinagrindin út án festu. */
  const greiningLokidRef = useRef<Promise<void>>(Promise.resolve());
  /** Pósumyndir sem þegar er greitt fyrir: „Halda áfram“ eftir bilun borgar ekki aftur. */
  const [posuMyndir, setPosuMyndir] = useState<PosuMynd[]>([]);
  const posuMyndirRef = useRef<PosuMynd[]>([]);
  const clipsRef = useRef<Clip[]>([]);
  const mergedUrlRef = useRef("");
  const abortRef = useRef<AbortController | null>(null);
  /** Samstilltur lás: `busy` uppfærist ekki fyrr en við næstu teikningu, svo tvísmellur slyppi annars í gegn. */
  const lasRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    clipsRef.current = clips;
    let virkt = true;
    setKomidSek(null);
    void maelaLengd(clips).then((sek) => {
      if (virkt) setKomidSek(sek);
    });
    const sidasti = clips[clips.length - 1];
    setSidastaLengd(0);
    if (sidasti) {
      void loadVideoMeta(sidasti.blob).then(({ duration }) => {
        if (!virkt) return;
        setSidastaLengd(duration);
        setTakaVid(duration);
      });
    }
    return () => {
      virkt = false;
    };
  }, [clips]);

  useEffect(() => {
    setSettings(readSettings());
    void (async () => {
      const saved = await loadResult(SAVED_KEY);
      if (saved && saved.blobs.length > 0) {
        const klipp = lesaKlipp();
        setClips(
          saved.blobs.map((blob, i) => ({ blob, url: URL.createObjectURL(blob), outT: klipp[i] ?? undefined })),
        );
        setSavedAt(saved.timestamp);
      }
      setReady(true);
    })();
    return () => {
      abortRef.current?.abort();
      clipsRef.current.forEach((c) => URL.revokeObjectURL(c.url));
      if (mergedUrlRef.current) URL.revokeObjectURL(mergedUrlRef.current);
      posuMyndirRef.current.forEach((m) => URL.revokeObjectURL(m.url));
      void greinirRef.current?.then((g) => g.close()).catch(() => {});
    };
  }, []);

  useEffect(() => {
    posuMyndirRef.current = posuMyndir;
  }, [posuMyndir]);

  // Stellingin á upphafsmyndinni: liðamót fundin í vafranum (MediaPipe), engin mynd send neitt.
  useEffect(() => {
    if (!source) {
      festaRef.current = null;
      greiningLokidRef.current = Promise.resolve();
      setGreining("engin");
      setNaelgd([]);
      return;
    }
    let virkt = true;
    festaRef.current = null;
    setGreining("greini");
    setNaelgd([]);
    greiningLokidRef.current = (async () => {
      try {
        const img = new Image();
        img.src = source.url;
        await img.decode();
        const greinir = await (greinirRef.current ??= createBodyDetector());
        const { landmarks } = greinir.detect(img);
        if (!virkt) return;
        festaRef.current = landmarks ? festaUrLidamotum(fraMediapipe(landmarks, 1, 1)) : null;
        const rod = landmarks ? radaEftirNaelgd(fraMediapipe(landmarks, img.naturalWidth, img.naturalHeight), POSUR) : [];
        setNaelgd(rod);
        setGreining(rod.length > 0 ? "tokst" : "fannst-ekki");
      } catch {
        greinirRef.current = null;
        if (virkt) setGreining("villa");
      }
    })();
    return () => {
      virkt = false;
    };
  }, [source]);

  function update(next: Partial<V3Settings>) {
    setSettings((prev) => {
      const merged = { ...prev, ...next };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
      } catch {
        // full geymsla: stillingarnar gilda samt í þessari lotu
      }
      return merged;
    });
  }

  function hreinsaSaum() {
    if (mergedUrlRef.current) URL.revokeObjectURL(mergedUrlRef.current);
    mergedUrlRef.current = "";
    setMerged(null);
  }

  async function addFile(file: File) {
    setError("");
    try {
      const url = URL.createObjectURL(file);
      sourceUploadRef.current = await uploadForReplicate(file, "reference-images");
      sourceBlobRef.current = file;
      setSource((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { url, name: file.name };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gat ekki opnað myndina.");
    }
  }

  function gleymaBreytingu() {
    try {
      localStorage.removeItem(BREYTA_KEY);
    } catch {
      // einkahamur: ekkert að hreinsa
    }
    setBreyttur((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  }

  /** Sendir valinn ramma í Myndvinnslu. Þegar hann kemur til baka („Senda í… Skýjahreyfi V3“)
   * er búturinn klipptur þar og allt á eftir teiknað upp á nýtt frá lagaða rammanum. */
  async function opnaIMyndvinnslu(i: number, t: number) {
    setError("");
    try {
      const clip = clipsRef.current[i];
      const { duration } = await loadVideoMeta(clip.blob);
      const rammi = await extractFrameAt(clip.blob, Math.min(t, Math.max(0, duration - 0.01)), "image/png");
      const id = await addToStaging(rammi, {
        mediaType: "image",
        sourceTool: "skyjahreyfi-v3",
        sourceToolName: "Skýjahreyfi V3",
        name: `rammi-butur-${i + 1}.png`,
      });
      localStorage.setItem(BREYTA_KEY, JSON.stringify({ butur: i, outT: t, kedja: savedAt, timi: Date.now() }));
      window.location.href = `${MYNDVINNSLA}?use=${encodeURIComponent(id)}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gat ekki sent rammann í Myndvinnslu.");
    }
  }

  useStagedSource(async (blob, item) => {
    // Mynd úr Myndvinnslu er lagaður rammi ef minnismiðinn á við keðjuna sem er vistuð;
    // annars er hún venjuleg upphafsmynd.
    let midi: unknown = null;
    try {
      midi = JSON.parse(localStorage.getItem(BREYTA_KEY) ?? "null");
      localStorage.removeItem(BREYTA_KEY);
    } catch {
      midi = null;
    }
    if (midi && item.sourceTool === "myndvinnsla") {
      const saved = await loadResult(SAVED_KEY);
      const gild = gildBreyting(midi, saved?.blobs.length ?? 0, saved?.timestamp ?? null, Date.now());
      if (gild) {
        setBreyttur({ ...gild, blob, url: URL.createObjectURL(blob) });
        return;
      }
    }
    await addFile(new File([blob], item.name || `from-${item.sourceTool}.png`, { type: blob.type || "image/png" }));
  });

  const aaetlun = kedjuAaetlun(settings.markSek, rammarFyrir(settings), FPS);
  // Eftir endurhleðslu er upphafsmyndin ekki til og nafnið yrði alltaf „myndband“: stimpill
  // síðustu vistunar gerir nafnið einkvæmt fyrir hverja keðju.
  const baseName = `${source?.name?.replace(/\.[^.]+$/, "") || "myndband"}-${nafnStimpill(savedAt ?? Date.now())}`;

  async function sauma(list: Clip[]) {
    hreinsaSaum();
    if (list.length < 2) return;
    setStada({ butur: list.length, alls: list.length, texti: "skeyti saman…" });
    let ut: { blob: Blob; mimeType: string };
    let taplaust = true;
    try {
      // Taplaust: þjöppuðu rammarnir eru afritaðir óbreyttir, ekkert er endurþjappað.
      ut = await taplausSaumur(list.map((c) => ({ blob: c.blob, outT: c.outT })));
    } catch {
      // Varaleið ef bútarnir eru ekki þjappaðir eins (t.d. hvor úr sinni vélinni):
      // tekið upp í vafranum, sama upplausn en endurþjappað.
      taplaust = false;
      const punktar = saumaPunktar(list.length, FPS);
      ut = await stitchSegments(
        list.map((c, i) => ({ blob: c.blob, inT: punktar[i].inT, outT: c.outT ?? punktar[i].outT })),
        (f) => setStada({ butur: list.length, alls: list.length, texti: `sauma saman… ${Math.round(f * 100)}%` }),
        0,
        FPS,
      );
    }
    const url = URL.createObjectURL(ut.blob);
    mergedUrlRef.current = url;
    setMerged({ url, blob: ut.blob, mimeType: ut.mimeType, fjoldi: list.length, taplaust });
  }

  /** Keyrir keðjuna. `halda` = bæta við þá búta sem þegar eru komnir; `fra` = ramminn (sek) í
   * síðasta bút sem næsti bútur byrjar á, þegar notandi velur hann sjálfur. */
  async function run(halda: boolean, fra?: number, breytt?: { butur: number; outT: number; blob: Blob; adeinsEinn?: boolean }) {
    // Með „aðeins næsta bút“ haldast bútarnir þar á eftir og nýi búturinn er teiknaður að þeim.
    const hali: Clip[] =
      breytt?.adeinsEinn && settings.wanEngine === "fast" ? clipsRef.current.slice(breytt.butur + 2) : [];
    let upphaf: Clip[] = halda
      ? clipsRef.current.map((c, i, all) => (fra != null && i === all.length - 1 ? { ...c, outT: fra } : c))
      : [];
    if (!halda && !sourceUploadRef.current) {
      setError("Hladdu upp mynd fyrst.");
      return;
    }
    const rod = gildRod(settings.rod, settings.lysingar);
    // Aðeins hraðlíkanið tekur lokaramma, svo pósur gilda ekki með A14B.
    const posurod = settings.wanEngine === "fast" ? gildPosurod(settings.posur) : [];
    if (rod.length === 0 && posurod.length === 0) {
      setError("Skrifaðu lýsingu á hreyfingu og bættu henni við röðina með +, eða veldu pósu.");
      return;
    }
    // Lásinn er tekinn ÁÐUR en nokkuð er beðið eftir: annar smellur á meðan lengdin er mæld
    // má ekki ræsa aðra greidda keðju.
    if (lasRef.current) return;
    lasRef.current = true;
    setBusy(true);
    setError("");
    const sleppa = (bod: string) => {
      lasRef.current = false;
      setBusy(false);
      setError(bod);
    };
    let vantar: number;
    try {
      if (breytt) {
        // Keðjan er klippt við lagaða rammann; bútarnir á eftir eru teiknaðir upp á nýtt.
        const haldid = clipsRef.current.slice(0, breytt.butur + 1);
        const { duration } = await loadVideoMeta(haldid[haldid.length - 1].blob);
        const outT = breytt.outT >= duration - 0.5 / FPS ? undefined : breytt.outT;
        upphaf = haldid.map((c, i) => (i === haldid.length - 1 ? { ...c, outT } : c));
      }
      vantar = butarEftir(
        settings.markSek,
        await maelaLengd(upphaf),
        upphaf.length,
        rammarFyrir(settings),
        FPS,
      );
    } catch (err) {
      sleppa(err instanceof Error ? err.message : "Gat ekki mælt lengd bútanna.");
      return;
    }
    // Með handvirku vali er gerður einn bútur í einu, svo notandi velji rammann fyrir þann næsta.
    const teiknaTil = upphaf.length + (hali.length > 0 ? 1 : settings.velja ? Math.min(1, vantar) : vantar);
    // Talan sem sést telur líka bútana sem haldið er aftan við nýja bútinn.
    const alls = teiknaTil + hali.length;
    // Lýsingunum er skipt eftir áætluninni sem lengdarsleðinn sýnir, ekki eftir mældri lengd:
    // klipping við valinn ramma styttir keðjuna og bætti annars við bút sem hliðraði skiptingunni.
    // Bútar umfram áætlun fá síðustu lýsinguna.
    const aaetladir = kedjuAaetlun(settings.markSek, rammarFyrir(settings), FPS).butar;
    const notadar: string[] = [];
    if (halda && vantar === 0 && hali.length === 0) {
      sleppa("Keðjan er þegar orðin jafn löng og markið. Hækkaðu lengdina til að bæta við.");
      return;
    }
    hreinsaSaum();
    if (!halda) {
      clipsRef.current.forEach((c) => URL.revokeObjectURL(c.url));
      setClips([]);
      gleymaBreytingu();
      // Pósumyndir gerðar úr römmum bútanna sem nú er hent nýtast ekki aftur; þær sem voru
      // gerðar úr upphafsmyndinni sjálfri gera það.
      const urelt = posuMyndirRef.current.filter((m) => !m.lykill.startsWith("mynd"));
      urelt.forEach((m) => URL.revokeObjectURL(m.url));
      posuMyndirRef.current = posuMyndirRef.current.filter((m) => m.lykill.startsWith("mynd"));
      setPosuMyndir(posuMyndirRef.current);
    }
    // Eldri bútarnir sem víkja standa á síðunni þar til nýr bútur er kominn: bregðist
    // teikningin hefur engu verið hent.
    const hent = breytt ? clipsRef.current.slice(upphaf.length).filter((c) => !hali.includes(c)) : [];
    if (breytt) setLaga(null);
    const abort = new AbortController();
    abortRef.current = abort;
    let list = [...upphaf];
    try {
      for (let i = list.length; i < teiknaTil; i++) {
        const nr = lysingFyrirBut(rod, i, aaetladir);
        // Bútur sem á að tengjast bútunum sem haldið er endar á ramma þeirra, ekki í pósu.
        const posa = hali.length > 0 ? null : posaFyrirBut(posurod, i);
        const lysing = nr >= 0 ? settings.lysingar[nr] : "";
        const texti = posa ? lysingMedPosu(lysing, posa) : lysing || DEFAULT_WAN_PROMPT;
        const merki = `${rod.length > 1 ? ` · lýsing ${nr + 1}` : ""}${posa ? ` · pósa: ${posa.nafn}` : ""}`;
        const wan = wanSettings(settings, texti);
        if (!notadar.includes(texti)) notadar.push(texti);
        let image = sourceUploadRef.current;
        // Ramminn sem búturinn byrjar á, og auðkenni hans: pósumyndin er gerð úr honum.
        let byrjun: Blob | null = sourceBlobRef.current;
        let byrjunLykill = byrjun ? `mynd${blobId(byrjun)}` : "";
        let lastImage: string | undefined;
        if (hali.length > 0) {
          // Nýi búturinn endar á fyrsta ramma bútsins sem haldið er, svo skeytin gangi upp.
          const endi = await extractFrameAt(hali[0].blob, 0, "image/png");
          lastImage = await uploadForReplicate(endi, "reference-images");
        }
        if (breytt && i === upphaf.length) {
          setStada({ butur: i + 1, alls, texti: `sendi lagaða rammann…${merki}` });
          image = await uploadForReplicate(breytt.blob, "reference-images");
          byrjun = breytt.blob;
          byrjunLykill = `lagad${blobId(breytt.blob)}`;
        } else if (i > 0) {
          setStada({ butur: i + 1, alls, texti: `sæki síðasta ramma…${merki}` });
          const fyrri = list[i - 1];
          const { duration } = await loadVideoMeta(fyrri.blob);
          // PNG: ramminn fer óþjappaður inn í næsta bút, annars safnast JPEG-suð upp í keðjunni.
          // Valinn rammi er sóttur nákvæmlega; án vals er farið rétt inn fyrir endann svo
          // síðasti ramminn náist örugglega.
          const rammi = await extractFrameAt(
            fyrri.blob,
            fyrri.outT != null ? Math.min(fyrri.outT, duration) : Math.max(0, duration - 0.01),
            "image/png",
          );
          image = await uploadForReplicate(rammi, "reference-images");
          byrjun = rammi;
          byrjunLykill = `butur${blobId(fyrri.blob)}@${fyrri.outT ?? "endi"}`;
        }
        if (posa) {
          if (!byrjun) throw new Error("Upphafsramma vantar fyrir pósumyndina. Hladdu upphafsmyndinni upp aftur.");
          // Pósan verður að kyrrmynd af sömu manneskju (eitt greitt kall) og hún er lokarammi bútsins.
          const oryggi = settings.disableSafetyChecker ? "an-siu" : "sia";
          const lykill = `${byrjunLykill}|${posa.id}|${settings.posuVel}|${oryggi}`;
          let mynd = posuMyndirRef.current.find((m) => m.lykill === lykill)?.blob;
          if (!mynd) {
            setStada({ butur: i + 1, alls, texti: `bý til pósumynd…${merki}` });
            // Greiningin tekur fáeinar sekúndur; hangi hún er haldið áfram án festu eftir 20 sek.
            await Promise.race([greiningLokidRef.current, new Promise<void>((r) => setTimeout(r, 20_000))]);
            if (abort.signal.aborted) throw new DOMException("Hætt við", "AbortError");
            mynd = await buaTilPosumynd({
              upphaf: byrjun,
              upphafUrl: image,
              posa,
              vel: settings.posuVel,
              festa: festaRef.current,
              disableSafetyChecker: settings.disableSafetyChecker,
              signal: abort.signal,
            });
            const ny: PosuMynd = { lykill, butur: i, nafn: posa.nafn, blob: mynd, url: URL.createObjectURL(mynd) };
            // Ref-ið er uppfært strax: næsta umferð lykkjunnar les það áður en React teiknar.
            posuMyndirRef.current = [...posuMyndirRef.current, ny];
            setPosuMyndir(posuMyndirRef.current);
          }
          // Wan tekur aðeins lokaramma úr eigin geymslu: slóð frá Replicate væri hljóðlaust sleppt.
          lastImage = await uploadForReplicate(mynd, "reference-images");
        }
        setStada({ butur: i + 1, alls, texti: `ræsing${merki}` });
        const blob = await generateWanVideo(wan, image, {
          signal: abort.signal,
          lastImage,
          onStatus: (p) =>
            setStada({
              butur: i + 1,
              alls,
              texti:
                (typeof p.percent === "number"
                  ? `${p.percent}%${p.etaSeconds ? ` · ~${formatEta(p.etaSeconds)} eftir` : ""}`
                  : `${p.status === "starting" ? "ræsing" : p.status === "processing" ? "vinnsla" : p.status} · ${p.elapsedSeconds}s`) +
                merki,
            }),
        });
        list = [...list, { blob, url: URL.createObjectURL(blob) }];
        const heild = [...list, ...hali];
        setClips(heild);
        // Lagaði ramminn er kominn inn í keðjuna: hann á ekki að ræsa aðra endurteikningu.
        if (breytt && i === upphaf.length) {
          gleymaBreytingu();
          hent.forEach((c) => URL.revokeObjectURL(c.url));
        }
        vistaKlipp(heild);
        // Vistað eftir HVERN bút: greiddur bútur tapast ekki þótt næsti bregðist.
        const now = Date.now();
        setSavedAt(now);
        void saveResult({
          key: SAVED_KEY,
          timestamp: now,
          mediaType: "video",
          blobs: heild.map((c) => c.blob),
          prompt: notadar.join(" | "),
          mode: "wan",
          sourceName: source?.name,
        });
      }
      await sauma([...list, ...hali]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Skýjahreyfi V3 mistókst.";
      const stodvad = abort.signal.aborted;
      setError(
        `${stodvad ? "Stöðvað." : msg.replace(/^LOCAL_TIMEOUT:\s*/, "")}${
          list.length > 0 ? ` ${list.length} af ${alls} bútum eru vistaðir; „Halda áfram“ bætir við þaðan.` : ""
        }`,
      );
    } finally {
      abortRef.current = null;
      lasRef.current = false;
      setBusy(false);
      setStada(null);
    }
  }

  /** Handvirkur saumur læsir síðunni eins og keðjan, svo hreinsun eða ný keðja keyri ekki samhliða. */
  async function saumaHandvirkt() {
    if (lasRef.current) return;
    lasRef.current = true;
    setBusy(true);
    setError("");
    try {
      await sauma(clipsRef.current);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Saumur mistókst.");
    } finally {
      lasRef.current = false;
      setBusy(false);
      setStada(null);
    }
  }

  async function hreinsa() {
    clipsRef.current.forEach((c) => URL.revokeObjectURL(c.url));
    setClips([]);
    vistaKlipp([]);
    hreinsaSaum();
    setSavedAt(null);
    setLaga(null);
    gleymaBreytingu();
    posuMyndirRef.current.forEach((m) => URL.revokeObjectURL(m.url));
    posuMyndirRef.current = [];
    setPosuMyndir([]);
    await clearResult(SAVED_KEY);
  }

  /** Hendir pósumynd sem tókst illa: næsta keyrsla býr til nýja (nýtt greitt kall). */
  function hendaPosumynd(lykill: string) {
    const mynd = posuMyndirRef.current.find((m) => m.lykill === lykill);
    if (mynd) URL.revokeObjectURL(mynd.url);
    posuMyndirRef.current = posuMyndirRef.current.filter((m) => m.lykill !== lykill);
    setPosuMyndir(posuMyndirRef.current);
  }

  if (!ready) {
    return (
      <StationChrome tool="artcraft">
        <div className="ac-hub">
          <p className="ac-lead">Hleð Skýjahreyfi V3…</p>
        </div>
      </StationChrome>
    );
  }

  const fast = settings.wanEngine === "fast";
  const vantarButa =
    clips.length > 0 && komidSek !== null
      ? butarEftir(settings.markSek, komidSek, clips.length, rammarFyrir(settings), FPS)
      : 0;
  const maHalda = vantarButa > 0;
  const rodGild = gildRod(settings.rod, settings.lysingar);
  const skipting = Array.from({ length: aaetlun.butar }, (_, i) => lysingFyrirBut(rodGild, i, aaetlun.butar));
  const posurod = gildPosurod(settings.posur);
  /** Pósumyndir sem keðjan þarf: ein á hvern bút sem endar í pósu. */
  const posuKoll = fast ? Math.min(posurod.length, aaetlun.butar) : 0;
  const posuVerd = POSU_VEL_LABELS[settings.posuVel].verd;

  return (
    <StationChrome tool="artcraft">
      <div className="ac-hub">
        <div className="ac-hub-in ac-studio">
          <p className="ac-kicker">
            <a href={artcraftHubHref()}>ArtCraft</a>
            {" · "}
            <a href={artcraftToolsHref()}>Tól</a>
            {" · Skýjahreyfi V3"}
          </p>
          <div className="ac-title-row">
            <h1>Skýjahreyfi V3</h1>
            <SafetyMark kind="toggle" />
          </div>
          <p className="ac-lead">
            Langt myndband úr einni mynd. Þú velur lengdina og V3 býr til Wan 2.2-búta hvern á fætur
            öðrum: hver bútur byrjar á síðasta ramma þess fyrri (eða ramma sem þú velur), og í lokin er
            þeim skeytt saman án endurþjöppunar, svo gæðin eru þau sömu og í bútunum.
          </p>

          {!source && (
            <section
              className={`ac-drop ${drag ? "on" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void addFile(file);
              }}
            >
              <p>Slepptu upphafsmynd hér, eða</p>
              <button type="button" className="ac-btn" onClick={() => inputRef.current?.click()}>
                Velja mynd
              </button>
              <StagingPicker
                accepts="image"
                onPick={async (blob, item) => {
                  await addFile(
                    new File([blob], item.name || `from-${item.sourceTool}.png`, { type: blob.type || "image/png" }),
                  );
                }}
              />
            </section>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={PHOTO_ACCEPT}
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void addFile(file);
              e.target.value = "";
            }}
          />

          {source && (
            <section className="ac-panel">
              <h2>Upphafsmynd</h2>
              <p className="ac-hint">{source.name}</p>
              <img src={source.url} alt={source.name} style={{ maxWidth: "100%", maxHeight: 420, borderRadius: 8 }} />
              <div className="ac-row">
                <button type="button" className="ac-btn ghost" disabled={busy} onClick={() => inputRef.current?.click()}>
                  Ný mynd
                </button>
              </div>
            </section>
          )}

          <section className="ac-panel">
            <h2>Lýsing á hreyfingu</h2>
            <Lysingar lysingar={settings.lysingar} rod={settings.rod} disabled={busy} onChange={(n) => update(n)} />
            <p className="ac-hint">
              {rodGild.length === 0 && posurod.length > 0 && fast
                ? "Engin lýsing í röðinni: pósurnar einar stýra hreyfingunni."
                : rodGild.length <= 1
                ? "Ein lýsing í röðinni er notuð á alla búta. Bættu fleiri við með + til að skipta um lýsingu á leiðinni."
                : `Bútarnir skiptast á milli lýsinganna í þessari röð: ${skipting.map((n) => n + 1).join(" · ")}.`}
              {" Lýstu hreyfingu sem má halda áfram (ganga, snúast, myndavél sem færist), ekki einu atviki sem klárast."}
            </p>
            {rodGild.length > aaetlun.butar && (
              <p className="ac-hint" role="note">
                <b>
                  {rodGild.length} lýsingar en aðeins {aaetlun.butar} {aaetlun.butar === 1 ? "bútur" : "bútar"}:
                </b>{" "}
                þær síðustu komast ekki að.{" "}
                <button
                  type="button"
                  className="ac-btn ghost"
                  disabled={busy}
                  onClick={() => update({ markSek: markFyrirButa(rodGild.length, rammarFyrir(settings), FPS) })}
                >
                  Lengja í {markFyrirButa(rodGild.length, rammarFyrir(settings), FPS)} sek
                </button>
              </p>
            )}
            {fast && (
              <label>
                <span>Forðast (negative prompt)</span>
                <input
                  type="text"
                  value={settings.negativePrompt}
                  disabled={busy}
                  onChange={(e) => update({ negativePrompt: e.target.value })}
                />
              </label>
            )}
          </section>

          <section className="ac-panel">
            <h2>Pósur</h2>
            <p className="ac-hint" style={{ marginTop: 0 }}>
              Veldu pósur og manneskjan tekur þær í röð: hver bútur endar í næstu pósu. Fyrir hvern bút er
              búin til kyrrmynd af sömu manneskju í pósunni (eitt greitt kall) og búturinn teiknaður að henni.
            </p>
            {!fast && (
              <p className="ac-hint" role="note">
                <b>Pósur þurfa hraðlíkanið.</b> A14B tekur ekki lokaramma, svo pósuröðin er ekki notuð með því.
              </p>
            )}
            <PosuGalleri
              rod={posurod}
              disabled={busy || !fast}
              greining={greining}
              naelgd={naelgd}
              onChange={(posur) => update({ posur })}
            />
            {fast && posurod.length > 0 && (
              <>
                <p className="ac-hint">
                  {posurod.length > aaetlun.butar ? (
                    <>
                      <b>
                        {posurod.length} pósur en aðeins {aaetlun.butar} {aaetlun.butar === 1 ? "bútur" : "bútar"}:
                      </b>{" "}
                      þær síðustu komast ekki að.{" "}
                      <button
                        type="button"
                        className="ac-btn ghost"
                        disabled={busy}
                        onClick={() => update({ markSek: markFyrirButa(posurod.length, rammarFyrir(settings), FPS) })}
                      >
                        Lengja í {markFyrirButa(posurod.length, rammarFyrir(settings), FPS)} sek
                      </button>
                    </>
                  ) : posurod.length < aaetlun.butar ? (
                    aaetlun.butar - posurod.length === 1 ? (
                      `Bútur ${aaetlun.butar} kemur á eftir síðustu pósunni og er teiknaður frjálst eftir lýsingunni.`
                    ) : (
                      `Bútar ${posurod.length + 1}–${aaetlun.butar} koma á eftir síðustu pósunni og eru teiknaðir frjálst eftir lýsingunni.`
                    )
                  ) : (
                    "Ein pósa á hvern bút."
                  )}
                </p>
                <label>
                  <span>Líkan fyrir pósumyndina</span>
                  <select
                    value={settings.posuVel}
                    disabled={busy}
                    onChange={(e) => update({ posuVel: e.target.value as PosuVel })}
                  >
                    {POSU_VELAR.map((v) => (
                      <option key={v} value={v}>
                        {POSU_VEL_LABELS[v].label}
                      </option>
                    ))}
                  </select>
                  <small className="ac-rec">
                    {POSU_VEL_LABELS[settings.posuVel].hint} Um {tala(posuVerd, 3)} $ á mynd.
                  </small>
                </label>
              </>
            )}
            {posuMyndir.length > 0 && (
              <>
                <p className="ac-prompt-slots-label" style={{ marginTop: 10 }}>
                  Pósumyndir í þessari lotu
                </p>
                <div className="ac-row" style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
                  {posuMyndir.map((m) => (
                    <figure key={m.lykill} style={{ margin: 0, width: 132 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={m.url}
                        alt={`Pósumynd: ${m.nafn}, bútur ${m.butur + 1}`}
                        style={{ width: "100%", borderRadius: 8 }}
                      />
                      <figcaption className="ac-hint" style={{ marginTop: 4 }}>
                        Bútur {m.butur + 1}: {m.nafn}
                      </figcaption>
                      <button
                        type="button"
                        className="ac-btn ghost"
                        disabled={busy}
                        onClick={() => hendaPosumynd(m.lykill)}
                        title="Næsta keyrsla býr til nýja pósumynd (nýtt greitt kall)"
                      >
                        Henda
                      </button>
                    </figure>
                  ))}
                </div>
                <p className="ac-hint">
                  Pósumynd sem er til er notuð aftur án nýs kalls ef sami bútur er teiknaður aftur frá sama
                  ramma. Hentu mynd sem tókst illa til að fá nýja. Myndirnar eru aðeins í minni síðunnar.
                </p>
              </>
            )}
          </section>

          <section className="ac-panel">
            <h2>Lengd og vél</h2>
            <label>
              <span>
                Lengd: um {settings.markSek} sek
              </span>
              <input
                type="range"
                min={KEDJA_MIN_SEK}
                max={KEDJA_MAX_SEK}
                step={1}
                value={settings.markSek}
                disabled={busy}
                onChange={(e) => update({ markSek: clampKedjuLengd(Number(e.target.value)) })}
              />
            </label>
            <div className="ac-modes" role="radiogroup" aria-label="Vél">
              <button
                type="button"
                role="radio"
                aria-checked={fast}
                className={fast ? "on" : undefined}
                disabled={busy}
                onClick={() => update({ wanEngine: "fast" })}
              >
                Hraðlíkan
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!fast}
                className={!fast ? "on" : undefined}
                disabled={busy}
                onClick={() => update({ wanEngine: "a14b" })}
              >
                A14B (gæði)
              </button>
            </div>
            <p className="ac-hint">
              {fast
                ? "Hraðlíkanið er eina vélin þar sem slökkva má á öryggissíunni."
                : "A14B er fullt Wan 2.2: betri gæði, hægara, og öryggissían er alltaf á."}
            </p>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                checked={settings.langirButar}
                disabled={busy}
                onChange={(e) => update({ langirButar: e.target.checked })}
              />
              <span>
                Langir bútar ({tala((fast ? WAN_MAX_FRAMES : WAN_A14B_MAX_FRAMES) / FPS, 1)} sek í stað{" "}
                {tala(RAMMAR_STUTT / FPS, 1)} sek)
              </span>
            </label>
            <p className="ac-hint">
              Mælt: af. Wan 2.2 er þjálfað á 5 sek bútum; í lengri bútum snýr hreyfingin oft aftur í
              upphafsstöðuna, svo myndbandið kemst ekki áfram. Langir bútar eru færri greidd köll fyrir sömu lengd.
            </p>
            <div className="ac-settings">
              <label>
                <span>Upplausn</span>
                <select
                  value={settings.resolution}
                  disabled={busy}
                  onChange={(e) => update({ resolution: e.target.value as WanResolution })}
                >
                  {WAN_RESOLUTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              {fast && (
                <label>
                  <span>Hlutfall</span>
                  <select
                    value={settings.aspectRatio}
                    disabled={busy}
                    onChange={(e) => update({ aspectRatio: e.target.value as WanAspectRatio })}
                  >
                    {WAN_ASPECT_RATIOS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {fast && (
              <label>
                <span>Aukalíkan (LoRA)</span>
                <select
                  value={settings.loraPreset}
                  disabled={busy}
                  onChange={(e) => {
                    const id = e.target.value as V3Lora;
                    update({ loraPreset: id, loraScale: loraPreset(id).defaultScale });
                  }}
                >
                  {V3_LORA.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <small className="ac-rec">
                  {loraPreset(settings.loraPreset).hint}
                  {settings.loraPreset !== "none" ? " Sama par er notað á alla búta." : ""}
                </small>
              </label>
            )}
            {fast && settings.loraPreset !== "none" && (
              <label>
                <span>Styrkur LoRA: {tala(settings.loraScale, 2)}</span>
                <input
                  type="range"
                  min={0.2}
                  max={1.5}
                  step={0.05}
                  value={settings.loraScale}
                  disabled={busy}
                  onChange={(e) => update({ loraScale: Number(e.target.value) })}
                />
              </label>
            )}
            {fast && (
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={settings.disableSafetyChecker}
                  disabled={busy}
                  onChange={(e) => update({ disableSafetyChecker: e.target.checked })}
                />
                <span>Slökkva á öryggissíu (aðeins eigið efni og fullorðið fólk sem hefur samþykkt)</span>
              </label>
            )}
            <p className="ac-hint">
              <b>
                {aaetlun.butar} {aaetlun.butar === 1 ? "bútur" : "bútar"} · um {tala(aaetlun.heildarLengd, 1)} sek
              </b>
              {". Hver bútur er eitt greitt kall á Replicate"}
              {fast ? `, um 0,05–0,11 $ hver (alls um ${tala(aaetlun.butar * 0.05, 2)}–${tala(aaetlun.butar * 0.11, 2)} $).` : "."}
              {posuKoll > 0
                ? ` Við bætast ${posuKoll} ${posuKoll === 1 ? "pósumynd" : "pósumyndir"}, um ${tala(posuKoll * posuVerd, 2)} $.`
                : ""}
              {" Hafðu síðuna opna á meðan keðjan keyrir."}
            </p>

            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                checked={settings.velja}
                disabled={busy}
                onChange={(e) => update({ velja: e.target.checked })}
              />
              <span>Velja sjálfur hvar næsti bútur tekur við (einn bútur í einu)</span>
            </label>

            {error && <p className="ac-error">{error}</p>}
            {busy && stada && (
              <p className="ac-hint" role="status">
                Bútur {stada.butur} af {stada.alls} · {stada.texti}
              </p>
            )}
            <div className="ac-row">
              <button type="button" className="ac-btn" disabled={busy || !source} onClick={() => void run(false)}>
                {busy ? "Teikna keðju…" : clips.length > 0 ? "Byrja upp á nýtt" : "Teikna myndband"}
              </button>
              {maHalda && !busy && !settings.velja && (
                <button type="button" className="ac-btn ghost" onClick={() => void run(true)}>
                  Halda áfram ({vantarButa} {vantarButa === 1 ? "bútur" : "bútar"} í viðbót)
                </button>
              )}
              {busy && (
                <button type="button" className="ac-btn ghost" onClick={() => abortRef.current?.abort()}>
                  Stöðva
                </button>
              )}
            </div>
          </section>

          {breyttur && breyttur.butur < clips.length && !busy && (
            <section className="ac-panel">
              <h2>Lagaður rammi tilbúinn</h2>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={breyttur.url} alt="Lagaður rammi úr Myndvinnslu" style={{ maxWidth: 360, width: "100%", borderRadius: 8 }} />
              <p className="ac-hint">
                Bútur {breyttur.butur + 1} er klipptur við {formatSeconds(breyttur.outT)} s og næsti bútur byrjar á
                lagaða rammanum.
                {clips.length > breyttur.butur + 1
                  ? ` ${clips.length - breyttur.butur - 1 === 1 ? `Bútur ${breyttur.butur + 2} verður teiknaður` : `Bútar ${breyttur.butur + 2}–${clips.length} verða teiknaðir`} upp á nýtt og eldri útgáfu hent.`
                  : ""}{" "}
                Skilin sjást í myndbandinu: ramminn á undan er ólagaður.
                {fast && clips.length > breyttur.butur + 2
                  ? ` „Endurgera aðeins bút ${breyttur.butur + 2}“ heldur bútunum þar á eftir og teiknar nýja bútinn að þeim; þeir eru ólagaðir, svo breyting á vexti gengur þá til baka í lok bútsins.`
                  : ""}
              </p>
              <div className="ac-row">
                <button type="button" className="ac-btn" onClick={() => void run(true, undefined, breyttur)}>
                  Teikna áfram frá lagaða rammanum
                </button>
                {/* Aðeins hraðlíkanið tekur lokaramma; án hans næði nýi búturinn ekki að bútunum sem haldið er. */}
                {fast && clips.length > breyttur.butur + 2 && (
                  <button
                    type="button"
                    className="ac-btn ghost"
                    onClick={() => void run(true, undefined, { ...breyttur, adeinsEinn: true })}
                  >
                    Endurgera aðeins bút {breyttur.butur + 2}
                  </button>
                )}
                <button type="button" className="ac-btn ghost" onClick={gleymaBreytingu}>
                  Hætta við
                </button>
              </div>
            </section>
          )}

          {settings.velja && maHalda && !busy && sidastaLengd > 0 && (
            <section className="ac-panel">
              <h2>Hvar tekur næsti bútur við?</h2>
              <p className="ac-hint">
                Veldu rammann í bút {clips.length} sem næsti bútur byrjar á. Það sem kemur á eftir honum
                í þessum bút er klippt frá í saumnum.
              </p>
              <FramePicker
                blob={clips[clips.length - 1].blob}
                duration={sidastaLengd}
                value={takaVid}
                onChange={setTakaVid}
                fps={FPS}
              />
              <div className="ac-row">
                <button
                  type="button"
                  className="ac-btn"
                  onClick={() => void run(true, takaVid >= sidastaLengd - 0.5 / FPS ? undefined : takaVid)}
                >
                  Halda áfram frá {formatSeconds(takaVid)} s
                </button>
              </div>
            </section>
          )}

          {merged && (
            <section className="ac-panel">
              <h2>Saumað myndband</h2>
              <video src={merged.url} controls loop playsInline style={{ maxWidth: "100%", borderRadius: 8 }} />
              <p className="ac-hint">
                {merged.fjoldi} bútar · {formatMediaBytes(merged.blob.size)}.{" "}
                {merged.taplaust
                  ? "Skeytt saman án endurþjöppunar: nákvæmlega sömu myndgæði og í bútunum."
                  : "Bútarnir eru ekki þjappaðir eins, svo saumurinn var tekinn upp í vafranum: sama upplausn en endurþjappað. Frumgæðin eru í bútunum hér að neðan."}
              </p>
              <div className="ac-row">
                <button
                  type="button"
                  className="ac-btn"
                  onClick={() =>
                    downloadBlob(
                      merged.url,
                      `skyjahreyfi-v3-${baseName}.${merged.mimeType.includes("mp4") ? "mp4" : "webm"}`,
                    )
                  }
                >
                  Sækja saumað myndband
                </button>
              </div>
            </section>
          )}

          {clips.length > 0 && (
            <section className="ac-panel">
              <h2>Bútar</h2>
              {savedAt && <p className="ac-hint">Vistað {formatSavedTime(savedAt)} í þessum vafra.</p>}
              {clips.map((clip, i) => (
                <div key={clip.url} style={{ marginBottom: 16 }}>
                  <video src={clip.url} controls playsInline style={{ maxWidth: "100%", borderRadius: 8 }} />
                  <div className="ac-row">
                    <button
                      type="button"
                      className="ac-btn ghost"
                      onClick={() =>
                        downloadBlob(clip.url, `skyjahreyfi-v3-${baseName}-${String(i + 1).padStart(2, "0")}.mp4`)
                      }
                    >
                      Sækja bút {i + 1} ({formatMediaBytes(clip.blob.size)})
                    </button>
                    <button
                      type="button"
                      className="ac-btn ghost"
                      disabled={busy}
                      onClick={() => {
                        if (laga?.i === i) return setLaga(null);
                        void loadVideoMeta(clip.blob).then(({ duration }) => setLaga({ i, t: duration, duration }));
                      }}
                    >
                      {laga?.i === i ? "Loka" : "Laga ramma og teikna áfram héðan"}
                    </button>
                  </div>
                  {laga?.i === i && (
                    <div style={{ margin: "8px 0 12px" }}>
                      <p className="ac-hint">
                        Veldu rammann og opnaðu hann í Myndvinnslu. Lagaðu þar (t.d. Líkami) og veldu „Senda í…
                        Skýjahreyfi V3“. Þá er þessi bútur klipptur við rammann og allt á eftir teiknað upp á nýtt.
                      </p>
                      <FramePicker
                        blob={clip.blob}
                        duration={laga.duration}
                        value={laga.t}
                        onChange={(t) => setLaga((prev) => (prev && prev.i === i ? { ...prev, t } : prev))}
                        fps={FPS}
                      />
                      <div className="ac-row">
                        <button type="button" className="ac-btn" onClick={() => void opnaIMyndvinnslu(i, laga.t)}>
                          Opna rammann við {formatSeconds(laga.t)} s í Myndvinnslu
                        </button>
                      </div>
                    </div>
                  )}
                  <FrameSave
                    blob={clip.blob}
                    fps={FPS}
                    filenameBase={`skyjahreyfi-v3-${baseName}-${String(i + 1).padStart(2, "0")}`}
                    clipIndex={i}
                    sourceTool="skyjahreyfi-v3"
                    sourceToolName="Skýjahreyfi V3"
                  />
                </div>
              ))}
              <div className="ac-row">
                {clips.length > 1 && !merged && !busy && (
                  <button type="button" className="ac-btn" onClick={() => void saumaHandvirkt()}>
                    Sauma saman
                  </button>
                )}
                <button type="button" className="ac-btn ghost" disabled={busy} onClick={() => void hreinsa()}>
                  Hreinsa
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </StationChrome>
  );
}
