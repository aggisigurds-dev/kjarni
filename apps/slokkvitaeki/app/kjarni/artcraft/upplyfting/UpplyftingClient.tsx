"use client";

import { useEffect, useRef, useState } from "react";
import { StationChrome } from "../../StationChrome";
import { artcraftHubHref, artcraftToolsHref } from "../apps";
import "../artcraft.css";
import ImageZoom from "../ImageZoom";
import SendTo from "../SendTo";
import StagingPicker from "../StagingPicker";
import VerkhringirHint from "../VerkhringirHint";
import { clearPending, loadPending, savePending } from "../pendingPredictions";
import { uploadForReplicate } from "../uploadToStorage";
import { formatEta } from "../replicateProgress";
import { clearResult, formatSavedTime, loadResult, saveResult } from "../savedResults";
import { useStagedSource } from "../useStagedSource";
import SafetyMark from "../SafetyMark";
import { faceProtectNotice, protectOriginalFaces } from "../faceProtect";
import {
  CLARITY_OUTPUT_FORMATS,
  CLARITY_SCALES,
  CLARITY_SETTINGS_KEY,
  DEFAULT_CLARITY_SETTINGS,
  normalizeClaritySettings,
  readStoredClaritySettings,
  resumeClarity,
  type ClarityOutputFormat,
  type ClarityScale,
  type ClaritySettings,
  upscaleWithClarity,
} from "./clarity";

const SAVED_KEY = "upplyfting";
import {
  DEFAULT_TOPAZ_SETTINGS,
  normalizeTopazSettings,
  readStoredTopazSettings,
  TOPAZ_ENHANCE_MODELS,
  TOPAZ_OUTPUT_FORMATS,
  TOPAZ_SETTINGS_KEY,
  TOPAZ_SUBJECT_DETECTIONS,
  TOPAZ_UPSCALE_FACTORS,
  type TopazSettings,
  upscaleFactorNumber,
  upscaleWithTopaz,
} from "./topaz";
import {
  DEFAULT_REALESRGAN_SETTINGS,
  normalizeRealEsrganSettings,
  readStoredRealEsrganSettings,
  REALESRGAN_SCALES,
  REALESRGAN_SETTINGS_KEY,
  type RealEsrganScale,
  type RealEsrganSettings,
  upscaleWithRealEsrgan,
} from "./realesrgan";
import { upscaleWithRecraft } from "./recraft";
import {
  DEFAULT_ULTRASHARP_SETTINGS,
  normalizeUltraSharpSettings,
  readStoredUltraSharpSettings,
  ULTRASHARP_NEGATIVE,
  ULTRASHARP_PROMPT,
  ULTRASHARP_SCALES,
  ULTRASHARP_SETTINGS_KEY,
  type UltraSharpScale,
  type UltraSharpSettings,
} from "./ultrasharp";
import {
  DEFAULT_FLUXUP_SETTINGS,
  FLUXUP_PROMPT,
  FLUXUP_SCALES,
  FLUXUP_SETTINGS_KEY,
  normalizeFluxUpSettings,
  readStoredFluxUpSettings,
  type FluxUpScale,
  type FluxUpSettings,
} from "./fluxup";
import {
  DEFAULT_SUPIR_SETTINGS,
  normalizeSupirSettings,
  readStoredSupirSettings,
  SUPIR_SCALES,
  SUPIR_SETTINGS_KEY,
  type SupirScale,
  type SupirSettings,
} from "./supir";
import {
  DEFAULT_INVSR_SETTINGS,
  INVSR_CHOPS,
  INVSR_SCALE,
  INVSR_SETTINGS_KEY,
  normalizeInvsrSettings,
  readStoredInvsrSettings,
  type InvsrChop,
  type InvsrSettings,
} from "./invsr";
import {
  CRYSTAL_SCALES,
  CRYSTAL_SETTINGS_KEY,
  DEFAULT_CRYSTAL_SETTINGS,
  normalizeCrystalSettings,
  readStoredCrystalSettings,
  type CrystalScale,
  type CrystalSettings,
} from "./crystal";
import {
  resumeAsyncUpscale,
  submitAndPollUpscale,
  type AsyncUpscaleProgress,
} from "./asyncUpscale";
import { resolveUpscaleMode, type UpscaleMode } from "./mode";

const UPSCALE_MODE_KEY = "kjarni_private_upplyfting_mode";
const KEEP_FACE_KEY = "kjarni_private_upplyfting_keep_face";

function readStoredMode(): UpscaleMode {
  if (typeof window === "undefined") return "realesrgan";
  return resolveUpscaleMode(window.location.search, window.localStorage.getItem(UPSCALE_MODE_KEY));
}

function readStoredKeepFace(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(KEEP_FACE_KEY) === "1";
}

const ASYNC_MODES: UpscaleMode[] = ["clarity", "ultrasharp", "flux", "supir", "invsr", "crystal"];

/** Vélar sem fara um sameiginlegu poll-leiðina (asyncUpscale) og heiti þeirra í villum. */
const POLLED_LABELS: Partial<Record<string, string>> = {
  ultrasharp: "UltraSharp",
  flux: "Flux-upscaler",
  supir: "SUPIR",
  invsr: "InvSR",
  crystal: "Crystal Upscaler",
};

const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gat ekki opnað myndina"));
    img.src = src;
  });
}

// Topaz/Clarity eru upscalerar svo inntakið á að vera eins hátt upplaust og
// hægt er — EN Replicate's eigin inntaks-fetch fyrir topazlabs/image-upscale
// mistekst með "upstream request failed" langt yfir þessu marki, staðfest
// beint með endurteknum köllum (ekki giskað): 3500px/8.2MP tókst í hvert sinn,
// 4000px/10.7MP mistókst alltaf (bæði við mismunandi skráarstærðir, svo þetta
// er upplausnar-mark hjá Replicate/Topaz, ekki transport-þakið sem þessi PR
// annars fjarlægir). 3200px heldur öruggu bili undir þeim mörkum.
const MAX_UPSCALE_INPUT_DIM = 3200;

async function clampForUpscaleInput(
  img: HTMLImageElement,
  file: File,
): Promise<{ blob: Blob; width: number; height: number; originalWidth: number; originalHeight: number; clamped: boolean }> {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const longest = Math.max(w, h);
  if (longest <= MAX_UPSCALE_INPUT_DIM) {
    return { blob: file, width: w, height: h, originalWidth: w, originalHeight: h, clamped: false };
  }
  const scale = MAX_UPSCALE_INPUT_DIM / longest;
  const tw = Math.round(w * scale);
  const th = Math.round(h * scale);
  const canvas = document.createElement("canvas");
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { blob: file, width: w, height: h, originalWidth: w, originalHeight: h, clamped: false };
  ctx.drawImage(img, 0, 0, tw, th);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gat ekki vistað mynd"))), "image/jpeg", 1);
  });
  return { blob, width: tw, height: th, originalWidth: w, originalHeight: h, clamped: true };
}

function downloadBlob(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

export default function UpplyftingClient() {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<UpscaleMode>("realesrgan");
  const [settings, setSettings] = useState<TopazSettings>(DEFAULT_TOPAZ_SETTINGS);
  const [clarity, setClarity] = useState<ClaritySettings>(DEFAULT_CLARITY_SETTINGS);
  const [esrgan, setEsrgan] = useState<RealEsrganSettings>(DEFAULT_REALESRGAN_SETTINGS);
  const [ultra, setUltra] = useState<UltraSharpSettings>(DEFAULT_ULTRASHARP_SETTINGS);
  const [flux, setFlux] = useState<FluxUpSettings>(DEFAULT_FLUXUP_SETTINGS);
  const [supir, setSupir] = useState<SupirSettings>(DEFAULT_SUPIR_SETTINGS);
  const [invsr, setInvsr] = useState<InvsrSettings>(DEFAULT_INVSR_SETTINGS);
  const [crystal, setCrystal] = useState<CrystalSettings>(DEFAULT_CRYSTAL_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{
    status: string;
    elapsed: number;
    percent?: number;
    current?: number;
    total?: number;
    etaSeconds?: number;
    logTail?: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [source, setSource] = useState<{
    url: string;
    name: string;
    width: number;
    height: number;
    originalWidth?: number;
    originalHeight?: number;
    clamped?: boolean;
  } | null>(null);
  const [result, setResult] = useState<string>("");
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [savedMeta, setSavedMeta] = useState<{ timestamp: number; mode?: string } | null>(null);
  const resultUrlRef = useRef<string>("");
  const sourceUrlRef = useRef<string>("");
  const sourceDataUrlRef = useRef<string>("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [keepFace, setKeepFace] = useState(false);

  useEffect(() => {
    setSettings(readStoredTopazSettings());
    const storedClarity = readStoredClaritySettings();
    setClarity(storedClarity);
    setEsrgan(readStoredRealEsrganSettings());
    setUltra(readStoredUltraSharpSettings());
    setFlux(readStoredFluxUpSettings());
    setSupir(readStoredSupirSettings());
    setInvsr(readStoredInvsrSettings());
    setCrystal(readStoredCrystalSettings());
    const nextMode = readStoredMode();
    setMode(nextMode);
    try {
      window.localStorage.setItem(UPSCALE_MODE_KEY, nextMode);
    } catch {
      // Storage is optional in browsers that block it.
    }
    setKeepFace(readStoredKeepFace());
    setReady(true);
    void (async () => {
      const saved = await loadResult(SAVED_KEY);
      if (saved) {
        if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
        const url = URL.createObjectURL(saved.blobs[0]);
        resultUrlRef.current = url;
        setResult(url);
        setResultBlob(saved.blobs[0]);
        setSavedMeta({ timestamp: saved.timestamp, mode: saved.mode });
      }
      const pending = await loadPending(SAVED_KEY);
      if (pending) {
        setBusy(true);
        setError("");
        setProgress({ status: "ræsing úr vistun", elapsed: 0 });
        try {
          const onStatus = (p: AsyncUpscaleProgress) =>
            setProgress({
              status: p.status,
              elapsed: p.elapsedSeconds,
              percent: p.percent,
              current: p.current,
              total: p.total,
              etaSeconds: p.etaSeconds,
              logTail: p.logTail,
            });
          const resumeMode = pending.mode || "clarity";
          const blob =
            POLLED_LABELS[resumeMode]
              ? await resumeAsyncUpscale(pending.predictionId, pending.submittedAt, POLLED_LABELS[resumeMode]!, { onStatus })
              : await resumeClarity(pending.predictionId, pending.submittedAt, { onStatus });
          if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
          const url = URL.createObjectURL(blob);
          resultUrlRef.current = url;
          setResult(url);
          setResultBlob(blob);
          const now = Date.now();
          setSavedMeta({ timestamp: now, mode: pending.mode });
          void saveResult({
            key: SAVED_KEY,
            timestamp: now,
            mediaType: "image",
            blobs: [blob],
            mode: pending.mode,
            sourceName: pending.sourceName,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Resume mistókst";
          setError(msg.replace(/^LOCAL_TIMEOUT:\s*/, ""));
          const isRecoverable = msg.startsWith("LOCAL_TIMEOUT:") || /^(Failed to fetch|NetworkError|TypeError:)/i.test(msg);
          if (!isRecoverable) await clearPending(SAVED_KEY);
        } finally {
          setBusy(false);
          setProgress(null);
        }
      }
    })();
  }, []);

  function selectMode(next: UpscaleMode) {
    setMode(next);
    window.localStorage.setItem(UPSCALE_MODE_KEY, next);
    setError("");
  }

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
    };
  }, []);

  // ?use=<id> — hleður mynd úr staging þegar notandi smellti "Senda í
  // Upplyftingu" á öðru tóli. Keyrir aðeins einu sinni per mount.
  useStagedSource(async (blob, item) => {
    const file = new File([blob], item.name || `from-${item.sourceTool}.png`, {
      type: blob.type || "image/png",
    });
    await addFile(file);
  });

  function updateSettings(next: Partial<TopazSettings>) {
    setSettings((s) => {
      const merged = normalizeTopazSettings({ ...s, ...next });
      window.localStorage.setItem(TOPAZ_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  function updateClarity(next: Partial<ClaritySettings>) {
    setClarity((s) => {
      const merged = normalizeClaritySettings({ ...s, ...next });
      window.localStorage.setItem(CLARITY_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  function updateEsrgan(next: Partial<RealEsrganSettings>) {
    setEsrgan((s) => {
      const merged = normalizeRealEsrganSettings({ ...s, ...next });
      window.localStorage.setItem(REALESRGAN_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  function updateUltra(next: Partial<UltraSharpSettings>) {
    setUltra((s) => {
      const merged = normalizeUltraSharpSettings({ ...s, ...next });
      window.localStorage.setItem(ULTRASHARP_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  function updateFlux(next: Partial<FluxUpSettings>) {
    setFlux((s) => {
      const merged = normalizeFluxUpSettings({ ...s, ...next });
      window.localStorage.setItem(FLUXUP_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  function updateSupir(next: Partial<SupirSettings>) {
    setSupir((s) => {
      const merged = normalizeSupirSettings({ ...s, ...next });
      window.localStorage.setItem(SUPIR_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  function updateInvsr(next: Partial<InvsrSettings>) {
    setInvsr((s) => {
      const merged = normalizeInvsrSettings({ ...s, ...next });
      window.localStorage.setItem(INVSR_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  function updateCrystal(next: Partial<CrystalSettings>) {
    setCrystal((s) => {
      const merged = normalizeCrystalSettings({ ...s, ...next });
      window.localStorage.setItem(CRYSTAL_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  async function addFile(file: File) {
    setError("");
    try {
      // Upscaler-tól eins og Topaz/Clarity fá raunverulegan ávinning af
      // hárri upprunaupplausn sem inntaki (öfugt við að skala niður fyrst
      // og "upscale-a" þá þjappaða útgáfu) — image/mask-uploadið fer nú í
      // gegnum Supabase Storage (sjá ../uploadToStorage.ts) í stað þess að
      // niðurskala í data: URL fyrir Vercel's 4.5MB þak. clampForUpscaleInput
      // skalar bara niður fyrir OFAN Replicate's eigin staðfesta mark (sjá
      // skýringu við MAX_UPSCALE_INPUT_DIM) — langt yfir gamla 2048px þakinu.
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      const url = URL.createObjectURL(file);
      sourceUrlRef.current = url;
      const img = await loadImage(url);
      const clamped = await clampForUpscaleInput(img, file);
      sourceDataUrlRef.current = await uploadForReplicate(clamped.blob, "reference-images");
      setSource({
        url,
        name: file.name,
        width: clamped.width,
        height: clamped.height,
        originalWidth: clamped.originalWidth,
        originalHeight: clamped.originalHeight,
        clamped: clamped.clamped,
      });
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = "";
      setResult("");
      setResultBlob(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gat ekki opnað myndina.");
    }
  }

  async function run() {
    if (!source) {
      setError("Hladdu upp mynd fyrst.");
      return;
    }
    setBusy(true);
    setError("");
    setProgress(ASYNC_MODES.includes(mode) ? { status: "starting", elapsed: 0 } : null);
    try {
      const onStatus = (p: AsyncUpscaleProgress) =>
        setProgress({
          status: p.status,
          elapsed: p.elapsedSeconds,
          percent: p.percent,
          current: p.current,
          total: p.total,
          etaSeconds: p.etaSeconds,
          logTail: p.logTail,
        });
      const onPredictionId = (id: string) => {
        void savePending({
          key: SAVED_KEY,
          predictionId: id,
          submittedAt: Date.now(),
          mode,
          sourceName: source.name,
        });
      };
      let blob =
        mode === "clarity"
          ? await upscaleWithClarity(clarity, sourceDataUrlRef.current, { onStatus, onPredictionId })
          : mode === "realesrgan"
            ? await upscaleWithRealEsrgan(esrgan, sourceDataUrlRef.current)
            : mode === "recraft"
              ? await upscaleWithRecraft(sourceDataUrlRef.current)
              : mode === "ultrasharp"
                ? await submitAndPollUpscale(
                    "/api/upplyfting/ultrasharp",
                    {
                      ...ultra,
                      image: sourceDataUrlRef.current,
                      prompt: ULTRASHARP_PROMPT,
                      negativePrompt: ULTRASHARP_NEGATIVE,
                    },
                    "UltraSharp",
                    { onStatus, onPredictionId },
                  )
                : mode === "flux"
                  ? await submitAndPollUpscale(
                      "/api/upplyfting/flux",
                      { ...flux, image: sourceDataUrlRef.current, prompt: FLUXUP_PROMPT },
                      "Flux-upscaler",
                      { onStatus, onPredictionId },
                    )
                  : mode === "supir"
                    ? await submitAndPollUpscale(
                        "/api/upplyfting/supir",
                        { ...supir, image: sourceDataUrlRef.current },
                        "SUPIR",
                        { onStatus, onPredictionId },
                      )
                    : mode === "invsr"
                      ? await submitAndPollUpscale(
                          "/api/upplyfting/invsr",
                          { ...invsr, image: sourceDataUrlRef.current },
                          "InvSR",
                          { onStatus, onPredictionId },
                        )
                      : mode === "crystal"
                        ? await submitAndPollUpscale(
                            "/api/upplyfting/crystal",
                            { ...crystal, image: sourceDataUrlRef.current },
                            "Crystal Upscaler",
                            { onStatus, onPredictionId },
                          )
                        : await upscaleWithTopaz(settings, sourceDataUrlRef.current);
      if (keepFace && source.url) {
        const protectedFace = await protectOriginalFaces(source.url, blob);
        blob = protectedFace.blob;
        const notice = faceProtectNotice(protectedFace);
        if (notice.error) setError(notice.error);
      }
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult(url);
      setResultBlob(blob);
      const now = Date.now();
      const modeLabel =
        mode === "clarity"
          ? "clarity"
          : mode === "realesrgan"
            ? `realesrgan/${esrgan.scale}x`
            : mode === "recraft"
              ? "recraft-crisp"
              : mode === "ultrasharp"
                ? `ultrasharp/${ultra.scale}x`
                : mode === "flux"
                  ? `flux/${flux.scale}x`
                  : mode === "supir"
                    ? `supir/${supir.scale}x`
                    : mode === "invsr"
                      ? `invsr/${invsr.steps}skref`
                      : mode === "crystal"
                        ? `crystal/${crystal.scale}x`
                        : `topaz/${settings.enhanceModel}`;
      setSavedMeta({ timestamp: now, mode: modeLabel });
      void saveResult({
        key: SAVED_KEY,
        timestamp: now,
        mediaType: "image",
        blobs: [blob],
        mode: modeLabel,
        sourceName: source.name,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upplyfting mistókst.";
      setError(msg.replace(/^LOCAL_TIMEOUT:\s*/, ""));
      const isRecoverable = msg.startsWith("LOCAL_TIMEOUT:") || /^(Failed to fetch|NetworkError|TypeError:)/i.test(msg);
      if (!isRecoverable) await clearPending(SAVED_KEY);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function clearSavedResults() {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = "";
    setResult("");
    setResultBlob(null);
    setSavedMeta(null);
    await clearResult(SAVED_KEY);
  }

  if (!ready) {
    return (
      <StationChrome tool="artcraft">
        <div className="ac-hub">
          <p className="ac-lead">Hleð Upplyftingu…</p>
        </div>
      </StationChrome>
    );
  }

  const factorNum =
    mode === "clarity"
      ? clarity.scaleFactor
      : mode === "realesrgan"
        ? esrgan.scale
        : mode === "recraft"
          ? 2
          : mode === "ultrasharp"
            ? ultra.scale
            : mode === "flux"
              ? flux.scale
              : mode === "supir"
                ? supir.scale
                : mode === "invsr"
                  ? INVSR_SCALE
                  : mode === "crystal"
                    ? crystal.scale
                    : upscaleFactorNumber(settings.upscaleFactor);
  const estimatedOutputMp =
    source != null ? ((source.width * factorNum * source.height * factorNum) / 1_000_000).toFixed(1) : null;

  return (
    <StationChrome tool="artcraft">
      <div className="ac-hub">
        <div className="ac-hub-in ac-studio">
          <p className="ac-kicker">
            <a href={artcraftHubHref()}>ArtCraft</a>
            {" · "}
            <a href={artcraftToolsHref()}>Tól</a>
            {" · Upplyfting"}
          </p>
          <div className="ac-title-row">
            <h1>Upplyfting</h1>
            <SafetyMark kind="unrestricted" />
          </div>
          <p className="ac-lead">
            Stækka og skerpa <strong>alla rammann</strong> — húð, föt, bakgrunn, ekki bara andlit.
            UltraSharp er ComfyUI-leiðin (4x-UltraSharp + flísað img2img). Andlitsvörn er slökkt
            nema þú kveikir á henni.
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
              <p>Slepptu mynd hér, eða</p>
              <button type="button" className="ac-btn" onClick={() => inputRef.current?.click()}>
                Velja mynd
              </button>
              <div style={{ marginTop: 8 }}>
                <StagingPicker
                  accepts="image"
                  onPick={async (blob, item) => {
                    const file = new File([blob], item.name || `from-${item.sourceTool}.png`, { type: blob.type || "image/png" });
                    await addFile(file);
                  }}
                />
              </div>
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
              <h2>Mynd</h2>
              <p className="ac-hint">
                {source.name} · {source.width}×{source.height}px
                {source.clamped && source.originalWidth && source.originalHeight
                  ? ` — skert úr ${source.originalWidth}×${source.originalHeight}px (Replicate þak ${MAX_UPSCALE_INPUT_DIM}px)`
                  : ""}
              </p>
              <div className="ac-row">
                <button
                  type="button"
                  className="ac-btn ghost"
                  onClick={() => {
                    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
                    sourceUrlRef.current = "";
                    sourceDataUrlRef.current = "";
                    setSource(null);
                    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
                    resultUrlRef.current = "";
                    setResult("");
                    setResultBlob(null);
                  }}
                >
                  Ný mynd
                </button>
              </div>
            </section>
          )}

          <section className="ac-panel">
            <h2>Líkan</h2>
            <p className="ac-hint" style={{ marginBottom: 6 }}>
              Hratt / ódýrt
            </p>
            <div className="ac-modes" role="radiogroup" aria-label="Hratt">
              <button
                type="button"
                role="radio"
                aria-checked={mode === "realesrgan"}
                className={mode === "realesrgan" ? "on" : undefined}
                onClick={() => selectMode("realesrgan")}
              >
                Real-ESRGAN
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "recraft"}
                className={mode === "recraft" ? "on" : undefined}
                onClick={() => selectMode("recraft")}
              >
                Recraft Crisp
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "topaz"}
                className={mode === "topaz" ? "on" : undefined}
                onClick={() => selectMode("topaz")}
              >
                Topaz
              </button>
            </div>
            <p className="ac-hint" style={{ marginBottom: 6 }}>
              Hámarksskýrleiki (ComfyUI / diffusion)
            </p>
            <div className="ac-modes" role="radiogroup" aria-label="Hámarksskýrleiki">
              <button
                type="button"
                role="radio"
                aria-checked={mode === "ultrasharp"}
                className={mode === "ultrasharp" ? "on" : undefined}
                onClick={() => selectMode("ultrasharp")}
              >
                UltraSharp
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "flux"}
                className={mode === "flux" ? "on" : undefined}
                onClick={() => selectMode("flux")}
              >
                Flux.1-dev
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "supir"}
                className={mode === "supir" ? "on" : undefined}
                onClick={() => selectMode("supir")}
              >
                SUPIR
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "invsr"}
                className={mode === "invsr" ? "on" : undefined}
                onClick={() => selectMode("invsr")}
              >
                InvSR
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "crystal"}
                className={mode === "crystal" ? "on" : undefined}
                onClick={() => selectMode("crystal")}
              >
                Crystal
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "clarity"}
                className={mode === "clarity" ? "on" : undefined}
                onClick={() => selectMode("clarity")}
              >
                Clarity Pro
              </button>
            </div>
            <p className="ac-hint">
              {mode === "realesrgan"
                ? "xinntao/Real-ESRGAN — GAN sem skerpir húð, föt, bakgrunn og texta. ~$0,002, 10–20 s."
                : mode === "recraft"
                  ? "Recraft Crisp — opinbert, skerpir alla rammann án nýrra smáatriða. ~$0,006."
                  : mode === "ultrasharp"
                    ? "ComfyUI Ultimate SD Upscale: 4x-UltraSharp + flísað img2img, denoise 0,20. ~$0,03."
                    : mode === "flux"
                      ? "smoretalk/flux-upscaler — Flux.1-dev á lágum denoise. ~$0,34, 1–5 mín."
                      : mode === "supir"
                        ? "SUPIR-v0Q — photo-realistic restoration á allri myndinni. Hægt, dýrara."
                        : mode === "invsr"
                          ? "zsyoaoa/InvSR — diffusion inversion, föst 4× stækkun á öllum rammanum. Oft kalt: fyrsta keyrsla getur tekið nokkrar mínútur."
                          : mode === "crystal"
                            ? "philz1337x Crystal Upscaler — opinbert, stækkar án þess að breyta myndinni (föt, vörur, byggingar). Frá ~$0,05, hækkar með stærð."
                        : mode === "topaz"
                          ? "Topaz Labs — klassískur pixel-upscaler, trú upprunalegri mynd."
                          : "philz1337x Clarity Pro — creative upscaler. Creativity 3 = sýnileg áferð án of mikillar túlkunar."}
            </p>
            <label className="ac-check">
              <input
                type="checkbox"
                checked={keepFace}
                onChange={(e) => {
                  const next = e.target.checked;
                  setKeepFace(next);
                  try {
                    window.localStorage.setItem(KEEP_FACE_KEY, next ? "1" : "0");
                  } catch {
                    /* ignore */
                  }
                }}
              />
              Andlitsvörn — límir upprunalegt andlit ofan á (slekkur á skerpingu andlits)
            </label>
            <p className="ac-hint">
              Sjálfgefið AF svo húð og andlit fá sömu skerpingu. Kveiktu aðeins ef þú vilt
              halda nákvæmlega sama andliti.
            </p>
          </section>

          <section className="ac-panel">
            <h2>Stillingar</h2>
            {mode === "realesrgan" ? (
              <>
                <div className="ac-settings">
                  <label title="Hversu mikið myndin stækkar. 2× skerpir alla rammann án risastórrar skrár. 4× á litlar myndir.">
                    Stækkun ({esrgan.scale}×
                    {estimatedOutputMp != null ? ` · ~${estimatedOutputMp} MP` : ""})
                    <select
                      value={esrgan.scale}
                      onChange={(e) => updateEsrgan({ scale: Number(e.target.value) as RealEsrganScale })}
                    >
                      {REALESRGAN_SCALES.map((s) => (
                        <option key={s} value={s}>
                          {s}×
                        </option>
                      ))}
                    </select>
                    <small className="ac-rec">mælt: 2×; 4× á litlar eða pixelaðar myndir</small>
                  </label>
                </div>
                <label className="ac-check">
                  <input
                    type="checkbox"
                    checked={esrgan.faceEnhance}
                    onChange={(e) => updateEsrgan({ faceEnhance: e.target.checked })}
                  />
                  Bæta GFPGAN ofan á andlit
                  <small className="ac-rec" style={{ marginLeft: 8 }}>
                    mælt: AF — annars lendir þú aftur á „bara andlit“
                  </small>
                </label>
                {error && <p className="ac-error">{error}</p>}
                <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
                  {busy ? "Upplyfti…" : "Upplyfta alla myndina"}
                </button>
              </>
            ) : mode === "recraft" ? (
              <>
                <p className="ac-hint">Ekkert stillanlegt — Recraft Crisp skerpir alla rammann eins og hún er. ~$0,006.</p>
                {error && <p className="ac-error">{error}</p>}
                <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
                  {busy ? "Upplyfti…" : "Upplyfta alla myndina"}
                </button>
              </>
            ) : mode === "ultrasharp" ? (
              <>
                <div className="ac-settings">
                  <label>
                    Stækkun ({ultra.scale}×
                    {estimatedOutputMp != null ? ` · ~${estimatedOutputMp} MP` : ""})
                    <select
                      value={ultra.scale}
                      onChange={(e) => updateUltra({ scale: Number(e.target.value) as UltraSharpScale })}
                    >
                      {ULTRASHARP_SCALES.map((s) => (
                        <option key={s} value={s}>
                          {s}×
                        </option>
                      ))}
                    </select>
                    <small className="ac-rec">mælt: 2×</small>
                  </label>
                  <label>
                    Denoise ({ultra.denoise.toFixed(2)})
                    <input
                      type="range"
                      min={0.15}
                      max={0.4}
                      step={0.01}
                      value={ultra.denoise}
                      onChange={(e) => updateUltra({ denoise: Number(e.target.value) })}
                    />
                    <small className="ac-rec">mælt: 0,20 — hærra málar inn nýja áferð og getur breytt dráttum</small>
                  </label>
                </div>
                {error && <p className="ac-error">{error}</p>}
                {busy && progress && (
                  <p className="ac-hint">
                    {typeof progress.percent === "number"
                      ? `${progress.percent}%`
                      : `Staða: ${progress.status}`}
                    {progress.elapsed > 0 ? ` · ${progress.elapsed}s liðnar` : ""}
                    {". Þú getur skipt um tab."}
                  </p>
                )}
                <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
                  {busy ? "Upplyfti…" : "Upplyfta alla myndina"}
                </button>
              </>
            ) : mode === "flux" ? (
              <>
                <div className="ac-settings">
                  <label>
                    Stækkun ({flux.scale}×
                    {estimatedOutputMp != null ? ` · ~${estimatedOutputMp} MP` : ""})
                    <select
                      value={flux.scale}
                      onChange={(e) => updateFlux({ scale: Number(e.target.value) as FluxUpScale })}
                    >
                      {FLUXUP_SCALES.map((s) => (
                        <option key={s} value={s}>
                          {s}×
                        </option>
                      ))}
                    </select>
                    <small className="ac-rec">mælt: 2× — 4× er dýrt og hægt</small>
                  </label>
                  <label>
                    Denoise ({flux.denoise.toFixed(2)})
                    <input
                      type="range"
                      min={0.15}
                      max={0.4}
                      step={0.01}
                      value={flux.denoise}
                      onChange={(e) => updateFlux({ denoise: Number(e.target.value) })}
                    />
                    <small className="ac-rec">mælt: 0,20</small>
                  </label>
                  <label>
                    Skref ({flux.steps})
                    <input
                      type="range"
                      min={4}
                      max={30}
                      step={1}
                      value={flux.steps}
                      onChange={(e) => updateFlux({ steps: Number(e.target.value) })}
                    />
                    <small className="ac-rec">mælt: 10</small>
                  </label>
                </div>
                {error && <p className="ac-error">{error}</p>}
                {busy && progress && (
                  <p className="ac-hint">
                    {typeof progress.percent === "number"
                      ? `${progress.percent}%`
                      : `Staða: ${progress.status}`}
                    {progress.elapsed > 0 ? ` · ${progress.elapsed}s liðnar` : ""}
                    {". Þú getur skipt um tab."}
                  </p>
                )}
                <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
                  {busy ? "Upplyfti…" : "Upplyfta alla myndina"}
                </button>
              </>
            ) : mode === "supir" ? (
              <>
                <div className="ac-settings">
                  <label>
                    Stækkun ({supir.scale}×
                    {estimatedOutputMp != null ? ` · ~${estimatedOutputMp} MP` : ""})
                    <select
                      value={supir.scale}
                      onChange={(e) => updateSupir({ scale: Number(e.target.value) as SupirScale })}
                    >
                      {SUPIR_SCALES.map((s) => (
                        <option key={s} value={s}>
                          {s}×
                        </option>
                      ))}
                    </select>
                    <small className="ac-rec">mælt: 1× (bara viðgerð); 2× ef myndin er lítil</small>
                  </label>
                  <label>
                    EDM-skref ({supir.steps})
                    <input
                      type="range"
                      min={20}
                      max={50}
                      step={1}
                      value={supir.steps}
                      onChange={(e) => updateSupir({ steps: Number(e.target.value) })}
                    />
                    <small className="ac-rec">mælt: 30 — 50 er hægt og dýrt</small>
                  </label>
                </div>
                {error && <p className="ac-error">{error}</p>}
                {busy && progress && (
                  <p className="ac-hint">
                    {typeof progress.percent === "number"
                      ? `${progress.percent}%`
                      : `Staða: ${progress.status}`}
                    {progress.elapsed > 0 ? ` · ${progress.elapsed}s liðnar` : ""}
                    {". Þú getur skipt um tab."}
                  </p>
                )}
                <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
                  {busy ? "Upplyfti…" : "Upplyfta alla myndina"}
                </button>
              </>
            ) : mode === "invsr" ? (
              <>
                <div className="ac-settings">
                  <label>
                    Skref ({invsr.steps})
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={invsr.steps}
                      onChange={(e) => updateInvsr({ steps: Number(e.target.value) })}
                    />
                    <small className="ac-rec">mælt: 1 (trúast upprunanum); fleiri skref búa til meiri smáatriði</small>
                  </label>
                  <label>
                    Flísastærð ({invsr.chop})
                    <select value={invsr.chop} onChange={(e) => updateInvsr({ chop: Number(e.target.value) as InvsrChop })}>
                      {INVSR_CHOPS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <small className="ac-rec">
                      mælt: 128; stærri flísar fyrir stærri myndir. Stækkun er alltaf 4×
                      {estimatedOutputMp != null ? ` (~${estimatedOutputMp} MP)` : ""}
                    </small>
                  </label>
                </div>
                {error && <p className="ac-error">{error}</p>}
                {busy && progress && (
                  <p className="ac-hint">
                    {typeof progress.percent === "number"
                      ? `${progress.percent}%`
                      : `Staða: ${progress.status}`}
                    {progress.elapsed > 0 ? ` · ${progress.elapsed}s liðnar` : ""}
                    {". Þú getur skipt um tab."}
                  </p>
                )}
                <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
                  {busy ? "Upplyfti…" : "Upplyfta alla myndina"}
                </button>
              </>
            ) : mode === "crystal" ? (
              <>
                <div className="ac-settings">
                  <label>
                    Stækkun ({crystal.scale}×
                    {estimatedOutputMp != null ? ` · ~${estimatedOutputMp} MP` : ""})
                    <select
                      value={crystal.scale}
                      onChange={(e) => updateCrystal({ scale: Number(e.target.value) as CrystalScale })}
                    >
                      {CRYSTAL_SCALES.map((c) => (
                        <option key={c} value={c}>
                          {c}×
                        </option>
                      ))}
                    </select>
                    <small className="ac-rec">mælt: 2×; verðið hækkar með stærð útkomunnar</small>
                  </label>
                  <label>
                    Creativity ({crystal.creativity.toFixed(1)})
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={0.5}
                      value={crystal.creativity}
                      onChange={(e) => updateCrystal({ creativity: Number(e.target.value) })}
                    />
                    <small className="ac-rec">mælt: 0 (breytir engu í myndinni); hærra bætir við smáatriðum</small>
                  </label>
                </div>
                {error && <p className="ac-error">{error}</p>}
                {busy && progress && (
                  <p className="ac-hint">
                    {typeof progress.percent === "number"
                      ? `${progress.percent}%`
                      : `Staða: ${progress.status}`}
                    {progress.elapsed > 0 ? ` · ${progress.elapsed}s liðnar` : ""}
                    {". Þú getur skipt um tab."}
                  </p>
                )}
                <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
                  {busy ? "Upplyfti…" : "Upplyfta alla myndina"}
                </button>
              </>
            ) : mode === "clarity" ? (
              <>
                <div className="ac-settings">
                  <label title="Hversu mikið módelið má bæta við nýjum smáatriðum. 0 = tryggt, 5+ = meira dramatískt. -10 til 10.">
                    Creativity ({clarity.creativity.toFixed(1)})
                    <input
                      type="range"
                      min={-10}
                      max={10}
                      step={0.5}
                      value={clarity.creativity}
                      onChange={(e) => updateClarity({ creativity: Number(e.target.value) })}
                    />
                    <small className="ac-rec">mælt: 3 (sýnileg áferð, trú upprunalegu)</small>
                  </label>
                  <label title="Hversu mikið myndin stækkar. Fast enum: 2x, 4x, 8x, 16x. Hámark 64 MP útkoma.">
                    Scale ({clarity.scaleFactor}×
                    {estimatedOutputMp != null ? ` · ~${estimatedOutputMp} MP` : ""})
                    <select
                      value={clarity.scaleFactor}
                      onChange={(e) => updateClarity({ scaleFactor: Number(e.target.value) as ClarityScale })}
                    >
                      {CLARITY_SCALES.map((s) => (
                        <option key={s} value={s}>
                          {s}×
                        </option>
                      ))}
                    </select>
                    <small className="ac-rec">mælt: 2× (4× getur farið yfir 64 MP mörk á stórum myndum)</small>
                  </label>
                  <label title="PNG = lossless (stærri skrá), JPG = 95% quality (minni skrá).">
                    Snið
                    <select
                      value={clarity.outputFormat}
                      onChange={(e) => updateClarity({ outputFormat: e.target.value as ClarityOutputFormat })}
                    >
                      {CLARITY_OUTPUT_FORMATS.map((f) => (
                        <option key={f} value={f}>
                          {f.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <small className="ac-rec">mælt: PNG (lossless, trúari upprunalegu)</small>
                  </label>
                </div>

                {error && <p className="ac-error">{error}</p>}
                {busy && progress && (
                  <>
                    <p className="ac-hint">
                      {typeof progress.percent === "number"
                        ? `${progress.percent}%${progress.current != null && progress.total != null ? ` · skref ${progress.current}/${progress.total}` : ""}${progress.etaSeconds ? ` · ~${formatEta(progress.etaSeconds)} eftir` : ""}`
                        : `Staða: ${progress.status === "starting" ? "ræsing" : progress.status === "processing" ? "vinnsla" : progress.status}`}
                      {progress.elapsed > 0 ? ` · ${progress.elapsed}s liðnar` : ""}
                      {". Þú getur skipt um tab — vinnslan heldur áfram og vistast þegar hún er tilbúin."}
                    </p>
                    {progress.logTail && typeof progress.percent !== "number" && (
                      <p className="ac-hint" style={{ fontFamily: "monospace", fontSize: 12, opacity: 0.7 }}>
                        {progress.logTail.slice(0, 120)}
                      </p>
                    )}
                  </>
                )}
                <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
                  {busy ? "Upplyfti…" : "Upplyfta mynd"}
                </button>
              </>
            ) : (
              <>
            <div className="ac-settings">
              <label>
                Enhance-líkan
                <select
                  value={settings.enhanceModel}
                  onChange={(e) => updateSettings({ enhanceModel: e.target.value as TopazSettings["enhanceModel"] })}
                >
                  {TOPAZ_ENHANCE_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <small className="ac-rec">mælt: Standard V2 (hefðbundnar myndir); Low Resolution V2 fyrir gamalt eða pixelað</small>
              </label>
              <label>
                Stækkun ({settings.upscaleFactor}
                {estimatedOutputMp != null ? ` · ~${estimatedOutputMp} MP` : ""})
                <select
                  value={settings.upscaleFactor}
                  onChange={(e) => updateSettings({ upscaleFactor: e.target.value as TopazSettings["upscaleFactor"] })}
                >
                  {TOPAZ_UPSCALE_FACTORS.map((f) => (
                    <option key={f} value={f}>
                      {f === "None" ? "Enginn (bara enhance)" : f}
                    </option>
                  ))}
                </select>
                <small className="ac-rec">mælt: 2× (örugg stærð); 4× á litlar myndir, None ef þú vilt bara hreinsa áferð</small>
              </label>
              <label>
                Subject detection
                <select
                  value={settings.subjectDetection}
                  onChange={(e) =>
                    updateSettings({ subjectDetection: e.target.value as TopazSettings["subjectDetection"] })
                  }
                >
                  {TOPAZ_SUBJECT_DETECTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <small className="ac-rec">mælt: None (hraðast); Foreground ef þú vilt verja persónu/vöru fyrir hávaða</small>
              </label>
              <label>
                Output
                <select
                  value={settings.outputFormat}
                  onChange={(e) => updateSettings({ outputFormat: e.target.value as TopazSettings["outputFormat"] })}
                >
                  {TOPAZ_OUTPUT_FORMATS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <small className="ac-rec">mælt: PNG (lossless) fyrir hámarks gæði; JPG fyrir vefbirtingu</small>
              </label>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                checked={settings.faceEnhancement}
                onChange={(e) => updateSettings({ faceEnhancement: e.target.checked })}
              />
              Lagfæra andlit (face_enhancement)
              <small className="ac-rec" style={{ marginLeft: 8 }}>mælt: AF nema andlit sé mikilvægt (hættir á plasticky áferð)</small>
            </label>
            {settings.faceEnhancement && (
              <div className="ac-settings">
                <label>
                  Creativity ({settings.faceEnhancementCreativity.toFixed(2)})
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.faceEnhancementCreativity}
                    onChange={(e) => updateSettings({ faceEnhancementCreativity: Number(e.target.value) })}
                  />
                  <small className="ac-rec">mælt: 0.00 (hreinsa án að bæta við); 0.3+ gefur plasticky „beauty filter"</small>
                </label>
                <label>
                  Strength ({settings.faceEnhancementStrength.toFixed(2)})
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.faceEnhancementStrength}
                    onChange={(e) => updateSettings({ faceEnhancementStrength: Number(e.target.value) })}
                  />
                  <small className="ac-rec">mælt: 0.80 (sterk lagfæring án of mikillar túlkunar)</small>
                </label>
              </div>
            )}

            {error && <p className="ac-error">{error}</p>}
            <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
              {busy ? "Upplyfti…" : "Upplyfta mynd"}
            </button>
            </>
            )}
          </section>

          {source && !result && (
            <section className="ac-panel">
              <h2>Upprunalegt</h2>
              <ImageZoom src={source.url} alt={source.name} className="ac-upscale-preview" />
              <p className="ac-hint">Smelltu á myndina til að zoom-a inn og út.</p>
            </section>
          )}

          {result && (
            <section className="ac-panel">
              <h2>Útkoma</h2>
              {savedMeta && (
                <p className="ac-hint">
                  Vistuð {formatSavedTime(savedMeta.timestamp)}
                  {savedMeta.mode ? ` · ${savedMeta.mode}` : ""}
                </p>
              )}
              <ImageZoom src={result} alt="Upplyft mynd" className="ac-upscale-preview" />
              <p className="ac-hint">Smelltu til að zoom-a. Forsýningin er skölun; niðurhal nær fullri upplausn.</p>
              <div className="ac-row">
                <button
                  type="button"
                  className="ac-btn ghost"
                  onClick={() => downloadBlob(result, `upplyft-${source?.name || "mynd"}`)}
                >
                  Sækja mynd
                </button>
                {resultBlob && (
                  <SendTo
                    blob={resultBlob}
                    mediaType="image"
                    sourceTool="upplyfting"
                    sourceToolName="Upplyfting"
                    name={source?.name ? `upplyft-${source.name}` : undefined}
                  />
                )}
                <button type="button" className="ac-btn ghost" onClick={() => void clearSavedResults()}>
                  Hreinsa vistað
                </button>
              </div>
              <VerkhringirHint tool="upplyfting" />
            </section>
          )}
        </div>
      </div>
    </StationChrome>
  );
}
