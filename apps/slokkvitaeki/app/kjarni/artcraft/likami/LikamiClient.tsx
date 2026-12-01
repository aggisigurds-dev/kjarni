"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { StationChrome } from "../../StationChrome";
import { artcraftHubHref, artcraftToolsHref } from "../apps";
import ImageZoom from "../ImageZoom";
import SendTo from "../SendTo";
import StagingPicker from "../StagingPicker";
import { useStagedSource } from "../useStagedSource";
import "../artcraft.css";
import { Icon } from "../mota/icons";
import { TAN_PRESETS } from "../mota/looks";
import { adjustSkin } from "../mota/retouch";
import {
  BODY_TOOLS,
  BUST_STYLES,
  ZERO_BODY,
  bodyTuneFromValues,
  isSkinTool,
  skinAdjustFromValues,
  skinIsNeutral,
  type BodyToolId,
  type BodyValues,
  type BustStyle,
} from "../mota/tools";
import BreastOverlay from "./BreastOverlay";
import {
  buildRowMap,
  centerAt,
  tuneIsIdentity,
  warpBody,
  type BodyFrame,
  type Pixels,
} from "./bodyWarp";
import { detectBody, readPixels, renderFullResolution } from "./pose";

const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
/** Lifandi forsýn er minnkuð svo sleðarnir svari strax, líka á síma; vistun
 *  keyrir sömu breytingu á upprunalegu upplausninni. */
const PREVIEW_MAX = 1024;

type Phase = "empty" | "detecting" | "ready" | "nobody" | "failed";

function toolDisabled(id: BodyToolId, frame: BodyFrame): boolean {
  if (isSkinTool(id)) return false;
  return (
    (id === "legs" && !frame.legs) ||
    (id === "head" && !frame.head) ||
    (id === "arms" && !frame.arms?.length) ||
    (id === "thighs" && !frame.thighs)
  );
}

function clonePixels(src: Pixels): Pixels {
  return { data: new Uint8ClampedArray(src.data), width: src.width, height: src.height };
}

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


export default function LikamiClient() {
  const inputRef = useRef<HTMLInputElement>(null);
  const viewRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<Pixels | null>(null);
  const resultUrlRef = useRef("");
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fullSize, setFullSize] = useState({ width: 0, height: 0 });
  const [previewVersion, setPreviewVersion] = useState(0);
  const [phase, setPhase] = useState<Phase>("empty");
  const [frame, setFrame] = useState<BodyFrame | null>(null);
  const [bodyTool, setBodyTool] = useState<BodyToolId>("slim");
  const [bodyValues, setBodyValues] = useState<BodyValues>(ZERO_BODY);
  const [bustStyle, setBustStyle] = useState<BustStyle>("lite");
  const [lockBackground, setLockBackground] = useState(true);
  const tune = bodyTuneFromValues(bodyValues);
  const [compare, setCompare] = useState(false);
  const [placingWaist, setPlacingWaist] = useState(false);
  const [guides, setGuides] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ url: string; blob: Blob; width: number; height: number } | null>(null);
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
    setError("");
    clearResult();
    setBodyValues(ZERO_BODY);
    setBodyTool("slim");
    setBustStyle("lite");
    setLockBackground(true);
    setFrame(null);
    setPlacingWaist(false);
    previewRef.current = null;
    setPhase("detecting");
    try {
      const preview = await readPixels(next, PREVIEW_MAX);
      const bitmap = await createImageBitmap(next);
      setFullSize({ width: bitmap.width, height: bitmap.height });
      bitmap.close();
      previewRef.current = preview;
      setFile(next);
      setPreviewVersion((v) => v + 1);

      const detectCanvas = document.createElement("canvas");
      drawPixels(detectCanvas, preview);
      const found = await detectBody(detectCanvas);
      setFrame(found);
      setPhase(found ? "ready" : "nobody");
    } catch (err) {
      setPhase(previewRef.current ? "failed" : "empty");
      setError(
        `Greining mistókst: ${err instanceof Error ? err.message : "óþekkt villa"}. Athugaðu nettenginguna — líkanið er sótt einu sinni af CDN.`,
      );
    }
  }

  useStagedSource(async (blob, item) => {
    await addFile(new File([blob], item.name || `from-${item.sourceTool}.png`, { type: blob.type || "image/png" }));
  });

  // Teiknar forsýnina aftur þegar sleði hreyfist — einu sinni per skjáramma,
  // sama hve hratt sleðinn er dreginn.
  useEffect(() => {
    const src = previewRef.current;
    const canvas = viewRef.current;
    if (!src || !canvas) return;
    const id = requestAnimationFrame(() => {
      let img: Pixels =
        compare || placingWaist || !frame ? src : warpBody(src, { ...frame, bustStyle, lockBackground }, tune);
      if (!compare && !placingWaist && !skinIsNeutral(bodyValues)) {
        img = img === src ? clonePixels(src) : img;
        adjustSkin(img, skinAdjustFromValues(bodyValues));
      }
      drawPixels(canvas, img);
      if (frame && (placingWaist || (guides && (compare || (tuneIsIdentity(tune) && skinIsNeutral(bodyValues)))))) {
        drawGuides(canvas, frame);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [tune, compare, frame, guides, placingWaist, previewVersion, bustStyle, lockBackground, bodyValues]);

  function placeWaist(event: PointerEvent<HTMLCanvasElement>) {
    if (!placingWaist || event.button !== 0 || !frame) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const y = Math.max(frame.bands.bust.y, Math.min(frame.hipY, (event.clientY - bounds.top) / bounds.height));
    clearResult();
    setFrame({ ...frame, bands: { ...frame.bands, waist: { ...frame.bands.waist, y } } });
    setPlacingWaist(false);
  }

  function updateValue(value: number) {
    clearResult();
    setBodyValues((cur) => ({ ...cur, [bodyTool]: value }));
  }

  async function save() {
    if (!file || !frame) return;
    setSaving(true);
    setError("");
    clearResult();
    try {
      const out = await renderFullResolution(
        file,
        { ...frame, bustStyle, lockBackground },
        tune,
        skinIsNeutral(bodyValues) ? undefined : skinAdjustFromValues(bodyValues),
      );
      const url = URL.createObjectURL(out.blob);
      resultUrlRef.current = url;
      setResult({ url, ...out });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Vistun mistókst.");
    } finally {
      setSaving(false);
    }
  }

  const baseName = file?.name.replace(/\.[^.]+$/, "") || "mynd";
  const sourceHeight = previewRef.current?.height ?? 0;
  const displayHeight =
    sourceHeight && frame && !compare && !placingWaist ? buildRowMap(sourceHeight, frame, tune).length : sourceHeight;

  return (
    <StationChrome tool="artcraft">
      <div className="ac-hub">
        <div className="ac-hub-in ac-studio">
          <p className="ac-kicker">
            <a href={artcraftHubHref()}>ArtCraft</a>
            {" · "}
            <a href={artcraftToolsHref()}>Tól</a>
            {" · Líkamsmótun"}
          </p>
          <h1>Líkamsmótun</h1>
          <p className="ac-lead">
            Eins og Airbrush: tól röð, einn sleði, læstur bakgrunnur. Mitti og mjaðmir snerta
            aðeins búkinn. Brjóst eru tveir hringir — Létt, Brjóst eða Plús. Allt keyrir í vafranum.
          </p>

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
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void addFile(dropped);
            }}
          >
            <p>Slepptu mynd af manneskju hér, eða</p>
            <button type="button" className="ac-btn" onClick={() => inputRef.current?.click()}>
              Velja mynd
            </button>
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
            <div style={{ marginTop: 8 }}>
              <StagingPicker
                accepts="image"
                onPick={async (blob, item) => {
                  await addFile(new File([blob], item.name || `from-${item.sourceTool}.png`, { type: blob.type || "image/png" }));
                }}
              />
            </div>
          </section>

          {phase !== "empty" && (
            <section className="ac-panel ac-adjust">
              {phase === "detecting" && (
                <p className="ac-status">
                  Finn líkamann… (í fyrsta skipti sækir vafrinn greiningarlíkanið, um 24MB — síðan er það
                  geymt)
                </p>
              )}
              {phase === "nobody" && (
                <p className="ac-error">
                  Fann ekki líkama á myndinni. Axlir og mjaðmir þurfa að sjást — best er að manneskjan
                  standi og snúi að myndavélinni.
                </p>
              )}
              {error && <p className="ac-error">{error}</p>}
              <div className="ac-adjust-stage">
                <div className="ac-adjust-photo">
                  <canvas ref={viewRef} className="ac-adjust-canvas" style={{ cursor: placingWaist ? "crosshair" : "default" }} onPointerDown={placeWaist} />
                  {phase === "ready" && frame && !placingWaist && (
                    <button
                      type="button"
                      className={`lk-lock-pill${lockBackground ? " on" : ""}`}
                      onClick={() => {
                        clearResult();
                        setLockBackground((v) => !v);
                      }}
                      aria-pressed={lockBackground}
                    >
                      <span className="lk-switch" aria-hidden="true" />
                      Læsa bakgrunn
                    </button>
                  )}
                  {phase === "ready" && frame && !placingWaist && bodyTool === "bust" && (
                    <BreastOverlay
                      frame={frame}
                      hidden={compare}
                      sourceHeight={sourceHeight}
                      displayHeight={displayHeight}
                      onChange={(next) => {
                        clearResult();
                        setFrame(next);
                      }}
                    />
                  )}
                </div>
              </div>
              {phase === "ready" && frame && (
                <>
                  <div className="ac-row">
                    <button
                      type="button"
                      className="ac-btn ghost"
                      onPointerDown={() => setCompare(true)}
                      onPointerUp={() => setCompare(false)}
                      onPointerLeave={() => setCompare(false)}
                      onPointerCancel={() => setCompare(false)}
                    >
                      Halda inni: sjá fyrir
                    </button>
                    <button type="button" className="ac-btn ghost" aria-pressed={placingWaist} onClick={() => setPlacingWaist(!placingWaist)}>
                      {placingWaist ? "Hætta við" : "Færa mittisviðmið"}
                    </button>
                    <button type="button" className="ac-btn ghost" onClick={() => setGuides((g) => !g)}>
                      {guides ? "Fela greiningu" : "Sýna greiningu"}
                    </button>
                    <button
                      type="button"
                      className="ac-btn ghost"
                      disabled={tuneIsIdentity(tune) && skinIsNeutral(bodyValues)}
                      onClick={() => {
                        clearResult();
                        setBodyValues(ZERO_BODY);
                      }}
                    >
                      Núllstilla
                    </button>
                  </div>
                  {placingWaist && <p className="ac-hint">Snertu myndina á þeirri hæð sem mittið á að vera.</p>}
                  {guides && !placingWaist && !(tuneIsIdentity(tune) && skinIsNeutral(bodyValues)) && (
                    <p className="ac-hint">Greiningarlínur sjást á upprunalegu myndinni — haltu inni „sjá fyrir“.</p>
                  )}

                  <div className="lk-air">
                    {(() => {
                      const spec = BODY_TOOLS.find((t) => t.id === bodyTool)!;
                      const disabled = toolDisabled(bodyTool, frame);
                      return (
                        <div className="lk-air-slider">
                          <button
                            type="button"
                            className="lk-air-reset"
                            disabled={bodyValues[bodyTool] === 0 || disabled}
                            onClick={() => updateValue(0)}
                            aria-label={`Núllstilla ${spec.label}`}
                          >
                            <Icon name="reset" size={20} />
                          </button>
                          <input
                            type="range"
                            min={spec.slider.min}
                            max={spec.slider.max}
                            step={1}
                            value={bodyValues[bodyTool]}
                            disabled={disabled}
                            onChange={(e) => updateValue(Number(e.target.value))}
                            aria-label={spec.label}
                          />
                        </div>
                      );
                    })()}
                    {bodyTool === "bust" && (
                      <div className="lk-air-variants" role="group" aria-label="Brjóst-útgáfur">
                        {BUST_STYLES.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            className={`lk-air-tool${bustStyle === s.id ? " on" : ""}`}
                            onClick={() => {
                              clearResult();
                              setBustStyle(s.id);
                            }}
                          >
                            <Icon name={s.icon} size={28} />
                            <span>{s.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {isSkinTool(bodyTool) && (
                      <div className="lk-air-variants" role="group" aria-label="Sólbrúnku-útgáfur">
                        {TAN_PRESETS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className={`lk-air-tool${bodyValues.skinTan === p.tan && bodyValues.skinTone === p.tone ? " on" : ""}`}
                            onClick={() => {
                              clearResult();
                              setBodyValues((b) => ({ ...b, skinTan: p.tan, skinTone: p.tone, skinLight: p.light }));
                            }}
                          >
                            <Icon name="skinTan" size={28} />
                            <span>{p.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="lk-air-tools" role="toolbar" aria-label="Líkami">
                      {BODY_TOOLS.map((t) => {
                        const disabled = toolDisabled(t.id, frame);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            className={`lk-air-tool${bodyTool === t.id ? " on" : ""}`}
                            disabled={disabled}
                            title={disabled ? "Sést ekki á myndinni" : t.hint}
                            onClick={() => setBodyTool(t.id)}
                          >
                            <Icon name={t.id} size={26} />
                            <span>{t.label}</span>
                            {bodyValues[t.id] !== 0 && <i className="lk-air-dot" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {!frame.legs && (
                    <p className="ac-hint">Hnén sjást ekki á myndinni, svo ekki er hægt að lengja fótleggina.</p>
                  )}
                  <p className="ac-hint">
                    Þarftu að laga einn stað nákvæmar? Vistaðu og sendu myndina í Móta til að fínstilla
                    með bursta.
                  </p>

                  <div className="ac-row">
                    <button type="button" className="ac-btn" onClick={() => void save()} disabled={saving || (tuneIsIdentity(tune) && skinIsNeutral(bodyValues))}>
                      {saving ? "Vista…" : `Vista í fullri upplausn (${fullSize.width}×${fullSize.height})`}
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          {result && (
            <section className="ac-panel">
              <h2>
                Útkoma ({result.width}×{result.height}px)
              </h2>
              <ImageZoom src={result.url} alt={`Líkamsmótun: ${baseName}`} />
              <div className="ac-row">
                <button type="button" className="ac-btn" onClick={() => downloadBlob(result.url, `${baseName}-likamsmotun.jpg`)}>
                  Sækja mynd
                </button>
                <SendTo
                  blob={result.blob}
                  mediaType="image"
                  sourceTool="likami"
                  sourceToolName="Líkamsmótun"
                  name={`${baseName}-likamsmotun.jpg`}
                />
              </div>
            </section>
          )}
        </div>
      </div>
    </StationChrome>
  );
}
