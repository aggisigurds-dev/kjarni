"use client";

import { useEffect, useRef, useState } from "react";
import { StationChrome } from "../../StationChrome";
import { artcraftHubHref, artcraftToolsHref } from "../apps";
import "../artcraft.css";
import ImageZoom from "../ImageZoom";
import { uploadForReplicate } from "../uploadToStorage";
import { clearResult, formatSavedTime, loadResult, saveResult } from "../savedResults";
import SendTo from "../SendTo";
import StagingPicker from "../StagingPicker";
import VerkhringirHint from "../VerkhringirHint";
import { useStagedSource } from "../useStagedSource";
import SafetyMark from "../SafetyMark";
import { faceProtectNotice, protectOriginalFaces } from "../faceProtect";
import {
  DEFAULT_DIFFBIR_SETTINGS,
  DIFFBIR_COLOR,
  DIFFBIR_SCALES,
  DIFFBIR_SCOPE_LABELS,
  DIFFBIR_SCOPES,
  DIFFBIR_SETTINGS_KEY,
  normalizeDiffbirSettings,
  readStoredDiffbirSettings,
  restoreWithDiffbir,
  type DiffbirColor,
  type DiffbirScale,
  type DiffbirScope,
  type DiffbirSettings,
} from "./model";

const SAVED_KEY = "diffbir";
const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

function downloadBlob(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gat ekki opnað myndina"));
    img.src = src;
  });
}

export default function DiffbirClient() {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<DiffbirSettings>(DEFAULT_DIFFBIR_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [source, setSource] = useState<{ url: string; name: string; width: number; height: number } | null>(null);
  const [result, setResult] = useState("");
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [savedMeta, setSavedMeta] = useState<{ timestamp: number; sourceName?: string } | null>(null);
  const sourceUrlRef = useRef("");
  const sourceDataUrlRef = useRef("");
  const resultUrlRef = useRef("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    setSettings(readStoredDiffbirSettings());
    setReady(true);
    void (async () => {
      const saved = await loadResult(SAVED_KEY);
      if (saved?.blobs[0]) {
        if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
        const url = URL.createObjectURL(saved.blobs[0]);
        resultUrlRef.current = url;
        setResult(url);
        setResultBlob(saved.blobs[0]);
        setSavedMeta({ timestamp: saved.timestamp, sourceName: saved.sourceName });
      }
    })();
  }, []);

  useStagedSource(async (blob, item) => {
    const file = new File([blob], item.name || `from-${item.sourceTool}.png`, { type: blob.type || "image/png" });
    await handleFile(file);
  });

  useEffect(() => {
    return () => {
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  function updateSettings(next: Partial<DiffbirSettings>) {
    setSettings((s) => {
      const merged = normalizeDiffbirSettings({ ...s, ...next });
      window.localStorage.setItem(DIFFBIR_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  async function handleFile(file: File) {
    setError("");
    try {
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      const url = URL.createObjectURL(file);
      sourceUrlRef.current = url;
      const img = await loadImage(url);
      sourceDataUrlRef.current = await uploadForReplicate(file, "reference-images");
      setSource({ url, name: file.name, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gat ekki opnað myndina.");
    }
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDrag(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  async function run() {
    if (!source || !sourceDataUrlRef.current) {
      setError("Veldu mynd fyrst.");
      return;
    }
    setBusy(true);
    setStatus("Hleð upp…");
    setError("");
    try {
      let blob = await restoreWithDiffbir(settings, sourceDataUrlRef.current, setStatus);
      let doneStatus = "Klárað";
      if (settings.keepFace && settings.scope === "general_scenes") {
        const protectedFace = await protectOriginalFaces(source.url, blob, setStatus);
        blob = protectedFace.blob;
        const notice = faceProtectNotice(protectedFace);
        if (notice.error) setError(notice.error);
        if (notice.status) doneStatus = notice.status;
      }
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult(url);
      setResultBlob(blob);
      const now = Date.now();
      setSavedMeta({ timestamp: now, sourceName: source.name });
      void saveResult({
        key: SAVED_KEY,
        timestamp: now,
        mediaType: "image",
        blobs: [blob],
        prompt: `DiffBIR á ${source.name}`,
        mode: settings.scope,
        sourceName: source.name,
      });
      setStatus(doneStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : "DiffBIR mistókst.");
    } finally {
      setBusy(false);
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
          <p className="ac-lead">Hleð DiffBIR…</p>
        </div>
      </StationChrome>
    );
  }

  const outName = `diffbir-${source?.name.replace(/\.[^.]+$/, "") || "mynd"}.png`;

  return (
    <StationChrome tool="artcraft">
      <div className="ac-hub">
        <div className="ac-hub-in ac-studio">
          <p className="ac-kicker">
            <a href={artcraftHubHref()}>ArtCraft</a>
            {" · "}
            <a href={artcraftToolsHref()}>Tól</a>
            {" · DiffBIR"}
          </p>
          <div className="ac-title-row">
            <h1>DiffBIR</h1>
            <SafetyMark kind="unrestricted" />
          </div>
          <p className="ac-lead">
            Blind myndviðgerð (XPixelGroup, Apache 2.0) sem vinnur á <b>allri myndinni</b>.
            Unrestricted: engin NSFW-skýjasía. Sjálfgefið er andlitið límt aftur ofan á
            þegar svæðið er „Öll myndin“. Um 1–2 mínútur og ~0,08 dollarar per mynd.
          </p>

          <section className="ac-panel">
            <h2>Mynd</h2>
            {!source ? (
              <div
                className={`ac-drop ${drag ? "on" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={onDrop}
                onClick={() => inputRef.current?.click()}
              >
                <p>Dragðu mynd hingað eða smelltu til að velja.</p>
                <p className="ac-hint">JPEG, PNG eða WebP. Kveiktu á flísum fyrir mjög stórar myndir.</p>
                <input
                  ref={inputRef}
                  type="file"
                  accept={PHOTO_ACCEPT}
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                  }}
                />
                <div style={{ marginTop: 8 }} onClick={(e) => e.stopPropagation()}>
                  <StagingPicker
                    accepts="image"
                    onPick={async (blob, item) => {
                      const file = new File([blob], item.name || `from-${item.sourceTool}.png`, {
                        type: blob.type || "image/png",
                      });
                      await handleFile(file);
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="ac-source-row">
                <img src={source.url} alt={source.name} className="ac-source-thumb" />
                <div className="ac-source-meta">
                  <b>{source.name}</b>
                  <span className="ac-hint">
                    {source.width}×{source.height}px
                  </span>
                  <button
                    type="button"
                    className="ac-btn ghost"
                    onClick={() => {
                      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
                      sourceUrlRef.current = "";
                      sourceDataUrlRef.current = "";
                      setSource(null);
                    }}
                  >
                    Önnur mynd
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="ac-panel">
            <h2>Stillingar</h2>
            <div className="ac-settings">
              <label title="Öll myndin lagar húð og bakgrunn. Andlit er gamla Remini-leiðin sem sleppir búknum.">
                Svæði
                <select
                  value={settings.scope}
                  onChange={(e) => updateSettings({ scope: e.target.value as DiffbirScope })}
                >
                  {DIFFBIR_SCOPES.map((s) => (
                    <option key={s} value={s}>
                      {DIFFBIR_SCOPE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label title="1 = sama stærð, bara viðgerð. 2 og 4 stækka um leið.">
                Stækkun
                <select
                  value={settings.scale}
                  onChange={(e) => updateSettings({ scale: Number(e.target.value) as DiffbirScale })}
                >
                  {DIFFBIR_SCALES.map((s) => (
                    <option key={s} value={s}>
                      {s === 1 ? "1× — sama stærð" : `${s}×`}
                    </option>
                  ))}
                </select>
              </label>
              <label title="Fleiri skref = skarpara en hægar. 20 er hraðari; 50 er greinin.">
                Skref ({settings.steps})
                <input
                  type="range"
                  min={10}
                  max={50}
                  step={5}
                  value={settings.steps}
                  onChange={(e) => updateSettings({ steps: e.target.valueAsNumber })}
                />
              </label>
              <label title="Wavelet heldur húðlit best.">
                Litaleiðrétting
                <select
                  value={settings.colorFix}
                  onChange={(e) => updateSettings({ colorFix: e.target.value as DiffbirColor })}
                >
                  {DIFFBIR_COLOR.map((c) => (
                    <option key={c} value={c}>
                      {c === "wavelet" ? "Wavelet — húðlitur" : c === "adain" ? "AdaIN" : "Engin"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="ac-check">
              <input
                type="checkbox"
                checked={settings.tiled}
                onChange={(e) => updateSettings({ tiled: e.target.checked })}
              />
              Flísa stórar myndir (minna minni, lengri tími)
            </label>
            {settings.scope === "general_scenes" && (
              <label className="ac-check">
                <input
                  type="checkbox"
                  checked={settings.keepFace}
                  onChange={(e) => updateSettings({ keepFace: e.target.checked })}
                />
                Andlitsvörn — limir upprunalegt andlit ofan á (slekkur á skerpingu andlits)
              </label>
            )}
            <p className="ac-hint">
              Haltu „Öll myndin“ — „Andlit“ er GFPGAN-stíll sem sleppir búknum. Andlitsvörn er
              slökkt svo húð og andlit fá sömu viðgerð.
            </p>

            {error && <p className="ac-error">{error}</p>}
            {busy && status && <p className="ac-hint" role="status">{status}</p>}
            <div className="ac-row">
              <button type="button" className="ac-btn" onClick={() => void run()} disabled={busy || !source}>
                {busy ? "Laga alla myndina…" : "Laga alla myndina"}
              </button>
              <button
                type="button"
                className="ac-btn ghost"
                onClick={() => {
                  setSettings(DEFAULT_DIFFBIR_SETTINGS);
                  try {
                    window.localStorage.setItem(DIFFBIR_SETTINGS_KEY, JSON.stringify(DEFAULT_DIFFBIR_SETTINGS));
                  } catch {
                    /* ignore */
                  }
                }}
              >
                Grunngildi
              </button>
            </div>
          </section>

          {result && (
            <section className="ac-panel">
              <h2>Útkoma</h2>
              {savedMeta && (
                <p className="ac-hint">
                  Vistað {formatSavedTime(savedMeta.timestamp)}
                  {savedMeta.sourceName ? ` · úr „${savedMeta.sourceName}"` : ""}
                </p>
              )}
              <ImageZoom src={result} alt="DiffBIR" />
              <div className="ac-row">
                <button type="button" className="ac-btn ghost" onClick={() => downloadBlob(result, outName)}>
                  Sækja
                </button>
                {resultBlob && (
                  <SendTo
                    blob={resultBlob}
                    mediaType="image"
                    sourceTool="diffbir"
                    sourceToolName="DiffBIR"
                    name={outName}
                    prompt={savedMeta?.sourceName ? `DiffBIR á ${savedMeta.sourceName}` : undefined}
                  />
                )}
                <button type="button" className="ac-btn ghost" onClick={() => void clearSavedResults()}>
                  Hreinsa vistað
                </button>
              </div>
              <VerkhringirHint tool="diffbir" />
            </section>
          )}
        </div>
      </div>
    </StationChrome>
  );
}
