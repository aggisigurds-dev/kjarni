"use client";

import { ArrowDownToLine, ArrowLeft, ArrowLeftRight, ScanFace, Ruler, MoveHorizontal, Scan, Focus, Shirt, ImagePlus, Sun, Hand, StretchHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { StationChrome } from "../../StationChrome";
import { artcraftHubHref, artcraftToolsHref } from "../apps";
import { cutoutFilename } from "../bakgrunnur/cut";
import ImageZoom from "../ImageZoom";
import SendTo from "../SendTo";
import StagingPicker from "../StagingPicker";
import { useStagedSource } from "../useStagedSource";
import "../artcraft.css";
import styles from "./likami.module.css";
import {
  centerAt,
  DEFAULT_TUNE,
  normalizeTune,
  tuneIsIdentity,
  type BodyFrame,
  type BodyTune,
  type Pixels,
  type SilhouetteMask,
} from "./bodyWarp";
import { detectBody, detectSkin, readPixels, renderBodyEdit, renderFullResolution } from "./pose";

const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
/** Lifandi forsýn er minnkuð svo sleðarnir svari strax, líka á síma; vistun
 *  keyrir sömu breytingu á upprunalegu upplausninni. */
const PREVIEW_MAX = 1024;

type Phase = "empty" | "detecting" | "ready" | "nobody" | "failed";

type Tool = keyof BodyTune | "tan";
type SkinAnalysis = { phase: "idle" | "loading" | "empty" | "failed" } | { phase: "ready"; mask: SilhouetteMask };

const SLIDERS = [
  { key: "tan", icon: Sun, label: "Sólbrúnka", min: 0, less: "", more: "meiri brúnka" },
  { key: "waist", icon: MoveHorizontal, label: "Mitti", min: -100, less: "mjórra", more: "breiðara" },
  { key: "hips", icon: ArrowLeftRight, label: "Mjaðmir", min: -100, less: "mjórri", more: "breiðari" },
  { key: "bust", icon: Shirt, label: "Brjóstkassi", min: -100, less: "minni", more: "stærri" },
  { key: "shoulders", icon: Scan, label: "Axlir", min: -100, less: "mjórri", more: "breiðari" },
  { key: "slim", icon: Focus, label: "Búkur í heild", min: -100, less: "grennri", more: "þrýstnari" },
  { key: "arms", icon: Hand, label: "Hendur", min: -100, less: "mjórri", more: "breiðari" },
  { key: "thighs", icon: StretchHorizontal, label: "Læri", min: -100, less: "mjórri", more: "breiðari" },
  { key: "legs", icon: Ruler, label: "Fótleggir", min: 0, less: "", more: "lengri" },
  { key: "head", icon: ScanFace, label: "Höfuð", min: -100, less: "minna", more: "stærra" },
] as const;

function isPhotoFile(file: { type: string; name: string }): boolean {
  if (/^image\/(jpeg|png|webp)$/i.test(file.type)) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

function drawPixels(canvas: HTMLCanvasElement, img: Pixels) {
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(img.width, img.height);
  image.data.set(img.data);
  ctx.putImageData(image, 0, 0);
}

/** Þunnar línur þar sem böndin lentu — svo sést strax hvort greiningin
 *  fann réttan stað áður en sleðarnir eru hreyfðir. */
function drawGuides(canvas: HTMLCanvasElement, frame: BodyFrame) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.save();
  ctx.lineWidth = Math.max(1, w / 500);
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = "rgba(201, 152, 47, 0.9)";
  ctx.beginPath();
  frame.center.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x * w, p.y * h) : ctx.lineTo(p.x * w, p.y * h)));
  ctx.stroke();
  for (const band of Object.values(frame.bands)) {
    const cx = centerAt(frame.center, band.y) * w;
    ctx.beginPath();
    ctx.moveTo(cx - band.half * w, band.y * h);
    ctx.lineTo(cx + band.half * w, band.y * h);
    ctx.stroke();
  }
  if (frame.head) {
    ctx.beginPath();
    ctx.arc(frame.head.x * w, frame.head.y * h, frame.head.r * w, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function downloadBlob(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

function sliderLabel(value: number, less: string, more: string): string {
  if (value === 0) return "0";
  return `${value > 0 ? "+" : "−"}${Math.abs(value)} · ${value > 0 ? more : less}`;
}

type EmbeddedEditor = {
  source: File;
  onApply: (blob: Blob) => Promise<void>;
  onCancel: () => void;
};

export default function LikamiClient({ embedded }: { embedded?: EmbeddedEditor } = {}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const viewRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<Pixels | null>(null);
  const resultUrlRef = useRef("");
  const sourceRevision = useRef(0);
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fullSize, setFullSize] = useState({ width: 0, height: 0 });
  const [previewVersion, setPreviewVersion] = useState(0);
  const [phase, setPhase] = useState<Phase>(embedded ? "detecting" : "empty");
  const [frame, setFrame] = useState<BodyFrame | null>(null);
  const [selectedTool, setSelectedTool] = useState<Tool>("waist");
  const [tune, setTune] = useState<BodyTune>(DEFAULT_TUNE);
  const [tan, setTan] = useState(0);
  const [skin, setSkin] = useState<SkinAnalysis>({ phase: "idle" });
  const [compare, setCompare] = useState(false);
  const [placingWaist, setPlacingWaist] = useState(false);
  const [guides, setGuides] = useState(false);
  const [exportMode, setExportMode] = useState<"photo" | "cutout" | null>(null);
  const saving = exportMode !== null;
  const [result, setResult] = useState<{ url: string; blob: Blob; width: number; height: number; cutout: boolean } | null>(null);
  const [error, setError] = useState("");

  function clearResult() {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = "";
    setResult(null);
  }

  useEffect(() => () => {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
  }, []);

  async function addFile(next: File) {
    if (!isPhotoFile(next)) return;
    const revision = ++sourceRevision.current;
    setFile(null);
    setError("");
    clearResult();
    setTune(DEFAULT_TUNE);
    setTan(0);
    setSkin({ phase: "idle" });
    setSelectedTool("waist");
    setFrame(null);
    setPlacingWaist(false);
    previewRef.current = null;
    setPhase("detecting");
    try {
      const preview = await readPixels(next, PREVIEW_MAX);
      const bitmap = await createImageBitmap(next);
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      if (revision !== sourceRevision.current) return;
      setFullSize(size);
      previewRef.current = preview;
      setFile(next);
      setPreviewVersion((v) => v + 1);

      const detectCanvas = document.createElement("canvas");
      drawPixels(detectCanvas, preview);
      const found = await detectBody(detectCanvas);
      if (revision !== sourceRevision.current) return;
      setFrame(found);
      setPhase(found ? "ready" : "nobody");
    } catch (err) {
      if (revision !== sourceRevision.current) return;
      setPhase(previewRef.current ? "failed" : "empty");
      setError(
        `Greining mistókst: ${err instanceof Error ? err.message : "óþekkt villa"}. Athugaðu nettenginguna — líkanið er sótt einu sinni af CDN.`,
      );
    }
  }

  const embeddedSource = embedded?.source;
  useEffect(() => {
    if (embeddedSource) void addFile(embeddedSource);
    // The editor is mounted once per selected layer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embeddedSource]);

  useStagedSource(async (blob, item) => {
    if (embeddedSource) return;
    await addFile(new File([blob], item.name || `from-${item.sourceTool}.png`, { type: blob.type || "image/png" }));
  });

  // Teiknar forsýnina aftur þegar sleði hreyfist — einu sinni per skjáramma,
  // sama hve hratt sleðinn er dreginn.
  useEffect(() => {
    const src = previewRef.current;
    const canvas = viewRef.current;
    if (!src || !canvas) return;
    const id = requestAnimationFrame(() => {
      const skinEdit = skin.phase === "ready" ? { mask: skin.mask, strength: tan } : undefined;
      const img = compare || placingWaist ? src : renderBodyEdit(src, frame, tune, skinEdit);
      drawPixels(canvas, img);
      if (frame && (placingWaist || (guides && (compare || tuneIsIdentity(tune))))) drawGuides(canvas, frame);
    });
    return () => cancelAnimationFrame(id);
  }, [tune, tan, skin, compare, frame, guides, placingWaist, previewVersion]);

  function placeWaist(event: PointerEvent<HTMLCanvasElement>) {
    if (!placingWaist || event.button !== 0 || !frame) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const y = Math.max(frame.bands.bust.y, Math.min(frame.hipY, (event.clientY - bounds.top) / bounds.height));
    clearResult();
    setFrame({ ...frame, bands: { ...frame.bands, waist: { ...frame.bands.waist, y } } });
    setPlacingWaist(false);
  }

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ block: "start" });
  }, [result]);

  async function analyseSkin() {
    const source = previewRef.current;
    if (!source || skin.phase === "loading" || skin.phase === "ready" || skin.phase === "empty") return;
    const revision = sourceRevision.current;
    setSkin({ phase: "loading" });
    try {
      const canvas = document.createElement("canvas");
      drawPixels(canvas, source);
      const mask = await detectSkin(canvas);
      if (revision === sourceRevision.current) setSkin(mask ? { phase: "ready", mask } : { phase: "empty" });
    } catch {
      if (revision === sourceRevision.current) setSkin({ phase: "failed" });
    }
  }

  function updateTune(key: Tool, value: number) {
    clearResult();
    if (key === "tan") setTan(value / 100);
    else setTune((t) => normalizeTune({ ...t, [key]: value / 100 }));
  }

  async function save(mode: "photo" | "cutout") {
    const cutout = mode === "cutout";
    if (!file || saving || (!cutout && !hasChanges)) return;
    const revision = sourceRevision.current;
    setExportMode(mode);
    setError("");
    clearResult();
    try {
      const skinEdit = skin.phase === "ready" && tan > 0 ? { mask: skin.mask, strength: tan } : undefined;
      const { blob, width, height } = await renderFullResolution(file, frame, tune, {
        png: Boolean(embedded || skinEdit),
        skin: skinEdit,
        cutout,
      });
      if (revision !== sourceRevision.current) return;
      if (embedded) {
        await embedded.onApply(blob);
        return;
      }
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult({ url, blob, width, height, cutout });
    } catch (err) {
      if (revision === sourceRevision.current) {
        setError(cutout ? "Tókst ekki að fjarlægja bakgrunninn. Athugaðu nettenginguna og reyndu aftur."
          : err instanceof Error ? err.message : "Vistun mistókst.");
      }
    } finally {
      setExportMode(null);
    }
  }

  const baseName = file?.name.replace(/\.[^.]+$/, "") || "mynd";

  const activeTool = !frame && phase !== "detecting" ? "tan" : selectedTool;
  const tool = SLIDERS.find((option) => option.key === activeTool) ?? SLIDERS[0];
  const value = Math.round((tool.key === "tan" ? tan : tune[tool.key]) * 100);
  const hasChanges = (frame !== null && !tuneIsIdentity(tune)) || (skin.phase === "ready" && tan > 0);
  const resultName = result?.cutout
    ? cutoutFilename(file?.name || baseName)
    : `${baseName}-likamsmotun.${result?.blob.type === "image/png" ? "png" : "jpg"}`;
  const editing = Boolean(embedded) || phase !== "empty";
  const saveDisabled = !hasChanges || saving;

  const editor = (
      <div className={`ac-hub ${editing ? styles.editing : ""}`}>
        <div className="ac-hub-in ac-studio">
          {!editing && (<>
          <p className="ac-kicker">
            <a href={artcraftHubHref()}>ArtCraft</a>
            {" · "}
            <a href={artcraftToolsHref()}>Tól</a>
            {" · Líkamsmótun"}
          </p>
          <h1>Líkamsmótun</h1>
          <p className="ac-lead">Veldu mynd til að stilla lögun líkamans.</p>
          </>)}

          {editing && (
            <header className={styles.header}>
              {embedded ? (
                <button type="button" className={styles.headerIcon} onClick={embedded.onCancel} aria-label="Hætta við og fara aftur í miniPaint" disabled={saving}><ArrowLeft size={19} aria-hidden="true" /></button>
              ) : (
                <a href={artcraftToolsHref()} className={styles.headerIcon} aria-label="Til baka í ArtCraft-tól"><ArrowLeft size={19} aria-hidden="true" /></a>
              )}
              <h1>Líkamsmótun</h1>
              {!embedded && <button type="button" className={styles.headerIcon} onClick={() => inputRef.current?.click()} aria-label="Velja aðra mynd" disabled={saving}><ImagePlus size={19} aria-hidden="true" /></button>}
              <button type="button" className={styles.save} disabled={saveDisabled} onClick={() => void save("photo")} title={`Vista í fullri upplausn (${fullSize.width}×${fullSize.height})`}>
                <ArrowDownToLine size={16} aria-hidden="true" /> {exportMode === "photo" ? "Vista…" : embedded ? "Nota breytingar" : "Vista"}
              </button>
            </header>
          )}

          <input
            ref={inputRef}
            type="file"
            accept={PHOTO_ACCEPT}
            hidden
            onChange={(e) => {
              const picked = e.target.files?.[0];
              if (picked) void addFile(picked);
              e.target.value = "";
            }}
          />
          {!editing && error && <p className="ac-error" role="alert">{error}</p>}
          {!editing && <section
            className={`ac-drop ${drag ? "on" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void addFile(dropped);
            }}
          >
            <p>Slepptu mynd af manneskju hér, eða</p>
            <button type="button" className="ac-btn" onClick={() => inputRef.current?.click()}>
              Velja mynd
            </button>
            <div style={{ marginTop: 8 }}>
              <StagingPicker
                accepts="image"
                onPick={async (blob, item) => {
                  await addFile(new File([blob], item.name || `from-${item.sourceTool}.png`, { type: blob.type || "image/png" }));
                }}
              />
            </div>
          </section>}

          {editing && (
            <section className={styles.workspace}>
              {exportMode === "cutout" && <p className={styles.status} role="status">Fjarlægi bakgrunn…</p>}
              {phase === "detecting" && (
                <p className={styles.status} role="status">Finn líkamann…</p>
              )}
              {phase === "nobody" && (
                <p className="ac-error">
                  Fann ekki líkama á myndinni. Axlir og mjaðmir þurfa að sjást — best er að manneskjan
                  standi og snúi að myndavélinni.
                </p>
              )}
              {error && <p className="ac-error">{error}</p>}
              <div className={styles.stage}>
                <canvas ref={viewRef} className="ac-adjust-canvas" style={{ cursor: placingWaist ? "crosshair" : "default" }} onPointerDown={placeWaist} />
              </div>
              {phase !== "detecting" && file && (
                <div className={styles.dock}>
                  {placingWaist && <p className={styles.placement} role="status">Snertu myndina í mittishæð.</p>}
                  {tool.key === "tan" && skin.phase !== "ready" && (
                    <p className={styles.status} role="status">
                      {skin.phase === "loading" ? "Greini húðsvæði…"
                        : skin.phase === "empty" ? "Fann enga greinilega húð á myndinni."
                        : skin.phase === "failed" ? "Húðgreining mistókst. Ýttu aftur á Sólbrúnku."
                        : "Veldu Sólbrúnku til að greina húðsvæðin."}
                    </p>
                  )}
                  <div className={styles.adjustment}>
                    <label htmlFor="body-strength">{tool.label}</label>
                    <input
                      id="body-strength"
                      type="range"
                      min={tool.min}
                      max={100}
                      step={1}
                      value={value}
                      aria-valuetext={sliderLabel(value, tool.less, tool.more)}
                      onChange={(e) => updateTune(tool.key, e.target.valueAsNumber)}
                      disabled={saving || placingWaist || (tool.key === "tan" && skin.phase !== "ready")}
                    />
                    <output htmlFor="body-strength">{value > 0 ? "+" : ""}{value}</output>
                  </div>
                  <div className={styles.tools} role="group" aria-label="Velja líkamssvæði">
                    {SLIDERS.map((option) => {
                      const Icon = option.icon;
                      const available = option.key === "tan" || Boolean(
                        frame &&
                          (option.key !== "legs" || frame.legs) &&
                          (option.key !== "head" || frame.head) &&
                          (option.key !== "arms" || frame.arms?.length) &&
                          (option.key !== "thighs" || frame.thighs),
                      );
                      return (
                        <button
                          key={option.key}
                          type="button"
                          aria-pressed={tool.key === option.key}
                          disabled={!available || saving}
                          title={available ? undefined : "Svæðið fannst ekki á myndinni"}
                          onClick={(event) => {
                            setSelectedTool(option.key);
                            setPlacingWaist(false);
                            if (option.key === "tan") void analyseSkin();
                            event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                          }}
                        >
                          <Icon size={19} aria-hidden="true" />
                          {option.key === "slim" ? "Búkur" : option.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className={styles.toolbar} role="group" aria-label="Stýringar líkamsmótunar">
                    <button
                      type="button"
                      title="Haltu inni til að sjá upprunalegu myndina"
                      aria-label="Haltu inni til að sjá upprunalegu myndina"
                      onPointerDown={() => setCompare(true)}
                      onPointerUp={() => setCompare(false)}
                      onPointerLeave={() => setCompare(false)}
                      onPointerCancel={() => setCompare(false)}
                      onKeyDown={(event) => {
                        if (event.key === " " || event.key === "Enter") setCompare(true);
                      }}
                      onKeyUp={() => setCompare(false)}
                      onBlur={() => setCompare(false)}
                    >
                      Fyrir
                    </button>
                    <button type="button" disabled={!frame || saving} title="Færa mittisviðmið" aria-label={placingWaist ? "Hætta við að færa mittisviðmið" : "Færa mittisviðmið"} aria-pressed={placingWaist} onClick={() => setPlacingWaist(!placingWaist)}>
                      {placingWaist ? "Hætta" : "Færa mitti"}
                    </button>
                    <button type="button" disabled={!frame} aria-pressed={guides} onClick={() => setGuides((g) => !g)}>
                      Línur
                    </button>
                    <button
                      type="button"
                      disabled={!hasChanges || saving}
                      onClick={() => {
                        clearResult();
                        setTune(DEFAULT_TUNE);
                        setTan(0);
                      }}
                    >
                      Núllstilla
                    </button>
                    <button type="button" className={styles.cutout} disabled={saving} onClick={() => void save("cutout")}>
                      Án bakgrunns
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {result && (
            <section ref={resultRef} className="ac-panel">
              <h2>
                {result.cutout ? "Án bakgrunns" : "Útkoma"} ({result.width}×{result.height}px)
              </h2>
              <ImageZoom
                src={result.url}
                alt={result.cutout ? `Án bakgrunns: ${baseName}` : `Líkamsmótun: ${baseName}`}
                className={result.cutout ? styles.transparency : undefined}
              />
              <div className="ac-row">
                <button type="button" className="ac-btn" onClick={() => downloadBlob(result.url, resultName)}>
                  {result.cutout ? "Sækja PNG" : "Sækja mynd"}
                </button>
                <SendTo
                  blob={result.blob}
                  mediaType="image"
                  sourceTool="likami"
                  sourceToolName="Líkamsmótun"
                  name={resultName}
                />
              </div>
            </section>
          )}
        </div>
      </div>
  );
  return embedded ? editor : <StationChrome tool="artcraft">{editor}</StationChrome>;
}
