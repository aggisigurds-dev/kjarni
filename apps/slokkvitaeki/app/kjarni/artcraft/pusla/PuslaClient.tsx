"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { StationChrome } from "../../StationChrome";
import { artcraftHubHref, artcraftToolsHref } from "../apps";
import SendTo from "../SendTo";
import StagingPicker from "../StagingPicker";
import { useStagedSource } from "../useStagedSource";
import "../artcraft.css";
import {
  BOARD_PRESETS,
  EXPORT_JPEG_QUALITY,
  EXPORT_PNG,
  type BoardSize,
  type LayerKind,
  type LayerSpec,
  clampBoard,
  layerDrawSize,
  layerFilter,
  nextLayerName,
  placeLayer,
} from "./board";

const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

function isPhotoFile(file: { type: string; name: string }): boolean {
  if (/^image\/(jpeg|png|webp)$/i.test(file.type)) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

function downloadBlob(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

type Bitmaps = Map<string, ImageBitmap>;

export default function PuslaClient() {
  const [board, setBoard] = useState<BoardSize>(BOARD_PRESETS[0]);
  const [layers, setLayers] = useState<LayerSpec[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [exportUrl, setExportUrl] = useState("");
  const [exportBlob, setExportBlob] = useState<Blob | null>(null);
  const [exportPng, setExportPng] = useState(true);
  const bitmaps = useRef<Bitmaps>(new Map());
  const viewRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const selectedLayer = layers.find((l) => l.id === selected) ?? null;

  useEffect(() => {
    return () => {
      for (const bmp of bitmaps.current.values()) bmp.close();
      bitmaps.current.clear();
    };
  }, []);

  useLayoutEffect(() => {
    drawPreview();
  }, [board, layers, selected]);

  function drawOnto(ctx: CanvasRenderingContext2D, size: BoardSize, list: LayerSpec[]) {
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, size.width, size.height);
    for (const layer of list) {
      if (!layer.visible) continue;
      const bmp = bitmaps.current.get(layer.id);
      if (!bmp) continue;
      const { w, h } = layerDrawSize(layer);
      ctx.save();
      ctx.translate(layer.x, layer.y);
      ctx.rotate((layer.rotation * Math.PI) / 180);
      ctx.globalAlpha = layer.opacity;
      ctx.filter = layerFilter(layer.brightness, layer.contrast);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }

  function drawPreview() {
    const canvas = viewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = board.width;
    canvas.height = board.height;
    drawOnto(ctx, board, layers);
    if (selectedLayer?.visible) {
      const { w, h } = layerDrawSize(selectedLayer);
      ctx.save();
      ctx.translate(selectedLayer.x, selectedLayer.y);
      ctx.rotate((selectedLayer.rotation * Math.PI) / 180);
      ctx.strokeStyle = "#ff8c2a";
      ctx.lineWidth = Math.max(2, Math.round(Math.max(board.width, board.height) / 400));
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }

  async function addFile(file: File, kind: LayerKind) {
    if (!isPhotoFile(file)) {
      setError("Veldu JPEG-, PNG- eða WebP-mynd.");
      return;
    }
    setError("");
    setBusy("Les mynd…");
    try {
      const bmp = await createImageBitmap(file);
      const id = `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      bitmaps.current.set(id, bmp);
      const nextBoard =
        kind === "bakgrunnur" && layers.length === 0
          ? clampBoard(bmp.width, bmp.height)
          : board;
      const placed = placeLayer(kind, bmp.width, bmp.height, nextBoard);
      const layer: LayerSpec = {
        id,
        name: nextLayerName(kind, layers),
        kind,
        nativeW: bmp.width,
        nativeH: bmp.height,
        ...placed,
        rotation: 0,
        brightness: 0,
        contrast: 0,
        opacity: 1,
        visible: true,
      };
      if (nextBoard !== board) setBoard(nextBoard);
      setLayers((prev) => [...prev, layer]);
      setSelected(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gat ekki opnað myndina.");
    } finally {
      setBusy("");
    }
  }

  useStagedSource(async (blob, item) => {
    const file = new File([blob], item.name || "lag.png", { type: blob.type || "image/png" });
    await addFile(file, layers.length === 0 ? "bakgrunnur" : "hlutur");
  });

  function updateSelected(patch: Partial<LayerSpec>) {
    if (!selected) return;
    setLayers((prev) => prev.map((l) => (l.id === selected ? { ...l, ...patch } : l)));
  }

  function removeSelected() {
    if (!selected) return;
    const bmp = bitmaps.current.get(selected);
    bmp?.close();
    bitmaps.current.delete(selected);
    setLayers((prev) => prev.filter((l) => l.id !== selected));
    setSelected(null);
  }

  function hitLayer(x: number, y: number): LayerSpec | null {
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];
      if (!layer.visible) continue;
      const { w, h } = layerDrawSize(layer);
      const dx = x - layer.x;
      const dy = y - layer.y;
      const rad = (-layer.rotation * Math.PI) / 180;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      if (Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2) return layer;
    }
    return null;
  }

  function canvasPoint(e: RPointerEvent<HTMLCanvasElement>): { x: number; y: number } {
    const canvas = e.currentTarget;
    const r = canvas.getBoundingClientRect();
    const aspect = board.width / Math.max(1, board.height);
    const viewAspect = r.width / Math.max(1, r.height);
    let x0 = 0;
    let y0 = 0;
    let w = r.width;
    let h = r.height;
    if (viewAspect > aspect) {
      w = r.height * aspect;
      x0 = (r.width - w) / 2;
    } else if (viewAspect < aspect) {
      h = r.width / aspect;
      y0 = (r.height - h) / 2;
    }
    return {
      x: ((e.clientX - r.left - x0) / w) * board.width,
      y: ((e.clientY - r.top - y0) / h) * board.height,
    };
  }

  function onPointerDown(e: RPointerEvent<HTMLCanvasElement>) {
    const p = canvasPoint(e);
    const hit = hitLayer(p.x, p.y);
    if (!hit) {
      setSelected(null);
      return;
    }
    setSelected(hit.id);
    drag.current = { id: hit.id, dx: p.x - hit.x, dy: p.y - hit.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: RPointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    const p = canvasPoint(e);
    const { id, dx, dy } = drag.current;
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, x: p.x - dx, y: p.y - dy } : l)));
  }

  function onPointerUp() {
    drag.current = null;
  }

  async function exportBoard() {
    setBusy("Skrifa PNG…");
    setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = board.width;
      canvas.height = board.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Gat ekki teiknað útkomu");
      drawOnto(ctx, board, layers);
      const type = exportPng ? EXPORT_PNG : "image/jpeg";
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Gat ekki vistað mynd"))),
          type,
          EXPORT_JPEG_QUALITY,
        ),
      );
      if (exportUrl) URL.revokeObjectURL(exportUrl);
      setExportBlob(blob);
      setExportUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Vistun mistókst");
    } finally {
      setBusy("");
    }
  }

  function applyPreset(preset: (typeof BOARD_PRESETS)[number]) {
    setBoard({ width: preset.width, height: preset.height });
  }

  const fileName = `pusla-${board.width}x${board.height}.${exportPng ? "png" : "jpg"}`;

  return (
    <StationChrome tool="artcraft">
      <div className="ac-hub">
        <div className="ac-hub-in ac-studio">
          <p className="ac-kicker">
            <a href={artcraftHubHref()}>ArtCraft</a>
            {" · "}
            <a href={artcraftToolsHref()}>Tól</a>
            {" · Púsla"}
          </p>
          <h1>Púsla</h1>
          <p className="ac-lead">
            Hreint borð. Innsetja bakgrunn, PNG-hluti og klipptar persónur. Stækka og minnka — upprunalegu
            punktarnir haldast. Birta og contrast á hverju lagi. Vista PNG í pixlum borðsins, ekki
            smækkað afrit.
          </p>

          <section className="ac-panel">
            <h2>Borð</h2>
            <div className="ac-row" style={{ flexWrap: "wrap", gap: 8 }}>
              {BOARD_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="ac-btn"
                  onClick={() => applyPreset(p)}
                  aria-pressed={board.width === p.width && board.height === p.height}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <p className="ac-hint">
              Nú: {board.width} × {board.height} punktar. Fyrsti bakgrunnur stillir borðið á sína eigin
              stærð.
            </p>
          </section>

          <section className="ac-panel">
            <h2>Innsetja</h2>
            <div className="ac-row" style={{ flexWrap: "wrap", gap: 8 }}>
              <label className="ac-btn">
                Bakgrunnur
                <input
                  type="file"
                  accept={PHOTO_ACCEPT}
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void addFile(file, "bakgrunnur");
                  }}
                />
              </label>
              <label className="ac-btn">
                PNG-hluti
                <input
                  type="file"
                  accept={PHOTO_ACCEPT}
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void addFile(file, "hlutur");
                  }}
                />
              </label>
              <label className="ac-btn">
                Persóna (PNG)
                <input
                  type="file"
                  accept={PHOTO_ACCEPT}
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void addFile(file, "persona");
                  }}
                />
              </label>
            </div>
            <StagingPicker
              accepts="image"
              onPick={async (blob, item) => {
                const file = new File([blob], item.name || `from-${item.sourceTool}.png`, {
                  type: blob.type || "image/png",
                });
                await addFile(file, layers.length === 0 ? "bakgrunnur" : "hlutur");
              }}
            />
            {busy && <p className="ac-status">{busy}</p>}
            {error && <p className="ac-error">{error}</p>}
          </section>

          <section className="ac-panel">
            <h2>Borðið</h2>
            <canvas
              ref={viewRef}
              className="ac-pusla-view"
              style={{
                width: "auto",
                height: "auto",
                maxWidth: "100%",
                maxHeight: "70vh",
                background: "#111",
                touchAction: "none",
                cursor: selected ? "grab" : "default",
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
          </section>

          {layers.length > 0 && (
            <section className="ac-panel">
              <h2>Lög</h2>
              <ul className="ac-pusla-layers">
                {[...layers].reverse().map((layer) => (
                  <li key={layer.id}>
                    <button
                      type="button"
                      className={layer.id === selected ? "ac-btn on" : "ac-btn"}
                      onClick={() => setSelected(layer.id)}
                    >
                      {layer.visible ? "" : "(falið) "}
                      {layer.name} · {layer.nativeW}×{layer.nativeH}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {selectedLayer && (
            <section className="ac-panel">
              <h2>{selectedLayer.name}</h2>
              <p className="ac-hint">
                Upprunalegt: {selectedLayer.nativeW} × {selectedLayer.nativeH}. Stærð 100% = allir
                punktarnir.
              </p>
              <label className="ac-edge">
                Stærð ({Math.round(selectedLayer.scale * 100)}%)
                <input
                  type="range"
                  min={5}
                  max={400}
                  value={Math.round(selectedLayer.scale * 100)}
                  onChange={(e) => updateSelected({ scale: Number(e.target.value) / 100 })}
                />
              </label>
              <label className="ac-edge">
                Birta ({selectedLayer.brightness > 0 ? "+" : ""}
                {selectedLayer.brightness})
                <input
                  type="range"
                  min={-80}
                  max={80}
                  value={selectedLayer.brightness}
                  onChange={(e) => updateSelected({ brightness: Number(e.target.value) })}
                />
              </label>
              <label className="ac-edge">
                Contrast ({selectedLayer.contrast > 0 ? "+" : ""}
                {selectedLayer.contrast})
                <input
                  type="range"
                  min={-80}
                  max={80}
                  value={selectedLayer.contrast}
                  onChange={(e) => updateSelected({ contrast: Number(e.target.value) })}
                />
              </label>
              <label className="ac-edge">
                Gegnsæi ({Math.round(selectedLayer.opacity * 100)}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(selectedLayer.opacity * 100)}
                  onChange={(e) => updateSelected({ opacity: Number(e.target.value) / 100 })}
                />
              </label>
              <label className="ac-edge">
                Snúningur ({selectedLayer.rotation}°)
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={selectedLayer.rotation}
                  onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                />
              </label>
              <div className="ac-row" style={{ gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="ac-btn"
                  onClick={() => updateSelected({ visible: !selectedLayer.visible })}
                >
                  {selectedLayer.visible ? "Fela" : "Sýna"}
                </button>
                <button type="button" className="ac-btn" onClick={removeSelected}>
                  Eyða lagi
                </button>
              </div>
            </section>
          )}

          <section className="ac-panel">
            <h2>Vista</h2>
            <label className="ac-edge">
              <input type="checkbox" checked={exportPng} onChange={(e) => setExportPng(e.target.checked)} />
              PNG — taplaus, full stærð ({board.width} × {board.height}). Taktu af fyrir JPEG hæstu gæði.
            </label>
            <button type="button" className="ac-btn" onClick={() => void exportBoard()} disabled={layers.length === 0 || !!busy}>
              {busy || "Skrifa mynd"}
            </button>
            {exportUrl && exportBlob && (
              <div className="ac-cut-actions ac-row" style={{ marginTop: 12 }}>
                <button type="button" className="ac-btn" onClick={() => downloadBlob(exportUrl, fileName)}>
                  Sækja {fileName} ({Math.max(1, Math.round(exportBlob.size / 1024))} kB)
                </button>
                <SendTo
                  blob={exportBlob}
                  mediaType="image"
                  sourceTool="pusla"
                  sourceToolName="Púsla"
                  name={fileName}
                />
              </div>
            )}
          </section>
        </div>
      </div>
    </StationChrome>
  );
}
