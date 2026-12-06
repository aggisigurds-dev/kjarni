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
  DEFAULT_HEILMYND_SETTINGS,
  HEILMYND_FORMATS,
  HEILMYND_SETTINGS_KEY,
  HEILMYND_VARIANT_LABELS,
  HEILMYND_VARIANTS,
  normalizeHeilmyndSettings,
  readStoredHeilmyndSettings,
  heilmyndResultIsVideo,
  restoreWithSeedVr,
  type HeilmyndFormat,
  type HeilmyndSettings,
  type HeilmyndVariant,
} from "./model";

const SAVED_KEY = "heilmynd";
const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime";
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

function downloadBlob(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

function isVideoFile(file: { type: string; name: string }): boolean {
  return file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gat ekki opnað myndina"));
    img.src = src;
  });
}

export default function HeilmyndClient() {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<HeilmyndSettings>(DEFAULT_HEILMYND_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [source, setSource] = useState<{
    url: string;
    name: string;
    kind: "image" | "video";
    width?: number;
    height?: number;
  } | null>(null);
  const [result, setResult] = useState("");
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [savedMeta, setSavedMeta] = useState<{
    timestamp: number;
    sourceName?: string;
    mediaType?: "image" | "video";
  } | null>(null);
  const sourceUrlRef = useRef("");
  const sourceDataUrlRef = useRef("");
  const resultUrlRef = useRef("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    setSettings(readStoredHeilmyndSettings());
    setReady(true);
    void (async () => {
      const saved = await loadResult(SAVED_KEY);
      if (saved?.blobs[0]) {
        if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
        const url = URL.createObjectURL(saved.blobs[0]);
        resultUrlRef.current = url;
        setResult(url);
        setResultBlob(saved.blobs[0]);
        setSavedMeta({
          timestamp: saved.timestamp,
          sourceName: saved.sourceName,
          mediaType: saved.mediaType === "video" ? "video" : "image",
        });
      }
    })();
  }, []);

  useStagedSource(async (blob, item) => {
    const video = item.mediaType === "video" || blob.type.startsWith("video/");
    const file = new File([blob], item.name || `from-${item.sourceTool}${video ? ".mp4" : ".png"}`, {
      type: blob.type || (video ? "video/mp4" : "image/png"),
    });
    await handleFile(file);
  });

  useEffect(() => {
    return () => {
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  function updateSettings(next: Partial<HeilmyndSettings>) {
    setSettings((s) => {
      const merged = normalizeHeilmyndSettings({ ...s, ...next });
      window.localStorage.setItem(HEILMYND_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    });
  }

  async function handleFile(file: File) {
    setError("");
    const video = isVideoFile(file);
    if (video && file.size > MAX_VIDEO_BYTES) {
      setError(`Myndband er of stórt (${(file.size / 1024 / 1024).toFixed(1)} MB). Hámark: 50 MB.`);
      return;
    }
    try {
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      const url = URL.createObjectURL(file);
      sourceUrlRef.current = url;
      sourceDataUrlRef.current = await uploadForReplicate(file, "reference-images");
      if (video) {
        setSource({ url, name: file.name, kind: "video" });
      } else {
        const img = await loadImage(url);
        setSource({
          url,
          name: file.name,
          kind: "image",
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gat ekki opnað skrána.");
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
      setError("Veldu mynd eða myndband fyrst.");
      return;
    }
    setBusy(true);
    setStatus("Hleð upp…");
    setError("");
    try {
      let blob = await restoreWithSeedVr(settings, sourceDataUrlRef.current, setStatus);
      let doneStatus = "Klárað";
      if (settings.keepFace && source.kind === "image") {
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
      const mediaType: "image" | "video" = blob.type.startsWith("video/") ? "video" : source.kind;
      setSavedMeta({ timestamp: now, sourceName: source.name, mediaType });
      void saveResult({
        key: SAVED_KEY,
        timestamp: now,
        mediaType,
        blobs: [blob],
        prompt: `Heilmynd á ${source.name}`,
        mode: settings.variant,
        sourceName: source.name,
      });
      setStatus(doneStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Heilmynd mistókst.");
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

  const resultIsVideo = heilmyndResultIsVideo(resultBlob, savedMeta?.mediaType);
  const nameBase = (savedMeta?.sourceName || source?.name || "mynd").replace(/\.[^.]+$/, "");
  const outName = `heilmynd-${nameBase}.${resultIsVideo ? "mp4" : settings.format}`;

  if (!ready) {
    return (
      <StationChrome tool="artcraft">
        <div className="ac-hub">
          <p className="ac-lead">Hleð Heilmynd…</p>
        </div>
      </StationChrome>
    );
  }

  return (
    <StationChrome tool="artcraft">
      <div className="ac-hub">
        <div className="ac-hub-in ac-studio">
          <p className="ac-kicker">
            <a href={artcraftHubHref()}>ArtCraft</a>
            {" · "}
            <a href={artcraftToolsHref()}>Tól</a>
            {" · Heilmynd"}
          </p>
          <div className="ac-title-row">
            <h1>Heilmynd</h1>
            <SafetyMark kind="unrestricted" />
          </div>
          <p className="ac-lead">
            SeedVR2 (ByteDance, Apache 2.0) lagar <b>alla myndina</b> — húð á búk og
            handleggjum, fatnað, bakgrunn og texta. Unrestricted: engin NSFW-skýjasía.
            Sjálfgefið er andlitið límt aftur ofan á svo drættirnir breytast ekki.
          </p>

          <section className="ac-panel">
            <h2>Mynd eða myndband</h2>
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
                <p>Dragðu mynd eða myndband hingað eða smelltu til að velja.</p>
                <p className="ac-hint">JPEG, PNG, WebP — eða MP4/WebM allt að 50 MB.</p>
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
                    accepts={["image", "video"]}
                    onPick={async (blob, item) => {
                      const video = item.mediaType === "video" || blob.type.startsWith("video/");
                      const file = new File([blob], item.name || `from-${item.sourceTool}${video ? ".mp4" : ".png"}`, {
                        type: blob.type || (video ? "video/mp4" : "image/png"),
                      });
                      await handleFile(file);
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="ac-source-row">
                {source.kind === "video" ? (
                  <video src={source.url} className="ac-source-thumb" muted playsInline />
                ) : (
                  <img src={source.url} alt={source.name} className="ac-source-thumb" />
                )}
                <div className="ac-source-meta">
                  <b>{source.name}</b>
                  <span className="ac-hint">
                    {source.kind === "video"
                      ? "Myndband"
                      : `${source.width}×${source.height}px`}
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
                    Önnur skrá
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="ac-panel">
            <h2>Stillingar</h2>
            <div className="ac-settings">
              <label title="3B er hraðara og ódýrara. 7B gefur meiri húðáferð á kostnað tíma.">
                Líkan
                <select
                  value={settings.variant}
                  onChange={(e) => updateSettings({ variant: e.target.value as HeilmyndVariant })}
                >
                  {HEILMYND_VARIANTS.map((v) => (
                    <option key={v} value={v}>
                      {HEILMYND_VARIANT_LABELS[v]}
                    </option>
                  ))}
                </select>
              </label>
              <label title="1 er ein-skrefa hamurinn í greininni. Fleiri skref skerpa meira en geta ofskerpt.">
                Skref ({settings.steps})
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={settings.steps}
                  onChange={(e) => updateSettings({ steps: e.target.valueAsNumber })}
                />
              </label>
              <label title="Hærra = sterkari viðgerð. Lækkaðu ef húðin verður of hrjúf.">
                Styrkur ({settings.cfg})
                <input
                  type="range"
                  min={0.5}
                  max={4}
                  step={0.1}
                  value={settings.cfg}
                  onChange={(e) => updateSettings({ cfg: e.target.valueAsNumber })}
                />
              </label>
              {source?.kind !== "video" && (
              <label title="PNG er taplaust. JPG/WebP er minni skrá. Gildir aðeins fyrir myndir — myndband kemur sem MP4.">
                Snið
                <select
                  value={settings.format}
                  onChange={(e) => updateSettings({ format: e.target.value as HeilmyndFormat })}
                >
                  {HEILMYND_FORMATS.map((f) => (
                    <option key={f} value={f}>
                      {f.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              )}
            </div>
            <label className="ac-check">
              <input
                type="checkbox"
                checked={settings.colorFix}
                onChange={(e) => updateSettings({ colorFix: e.target.checked })}
              />
              Halda húðlit (wavelet litaleiðrétting)
            </label>
            {source?.kind !== "video" && (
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
              Lita-leiðrétting heldur brúnum húðtónum. Andlitsvörn er slökkt svo húð og andlit
              fá sömu viðgerð. Kveiktu aðeins ef þú vilt nákvæmlega sama andlit. Myndband fær
              ekki andlitsvörn — notaðu Myndband-andlit ef Wan breytti dráttunum.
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
                  setSettings(DEFAULT_HEILMYND_SETTINGS);
                  try {
                    window.localStorage.setItem(HEILMYND_SETTINGS_KEY, JSON.stringify(DEFAULT_HEILMYND_SETTINGS));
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
              {resultIsVideo ? (
                <video src={result} controls playsInline style={{ width: "100%", borderRadius: 8 }} />
              ) : (
                <ImageZoom src={result} alt="Heilmynd" />
              )}
              <div className="ac-row">
                <button type="button" className="ac-btn ghost" onClick={() => downloadBlob(result, outName)}>
                  Sækja
                </button>
                {resultBlob && (
                  <SendTo
                    blob={resultBlob}
                    mediaType={resultIsVideo ? "video" : "image"}
                    sourceTool="heilmynd"
                    sourceToolName="Heilmynd"
                    name={outName}
                    prompt={savedMeta?.sourceName ? `Heilmynd á ${savedMeta.sourceName}` : undefined}
                  />
                )}
                <button type="button" className="ac-btn ghost" onClick={() => void clearSavedResults()}>
                  Hreinsa vistað
                </button>
              </div>
              <VerkhringirHint tool="heilmynd" />
            </section>
          )}
        </div>
      </div>
    </StationChrome>
  );
}
