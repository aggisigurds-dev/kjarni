"use client";

import "../../turbopaint/lib/board/polyfills";
import { get, set } from "idb-keyval";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StationChrome } from "../../StationChrome";
import { skrifaBreytingar } from "./rita";
import {
  breyttar,
  erTaekjalina,
  lesaFjolda,
  lesaHeiti,
  lesaIlagi,
  linesFromGlyphs,
  setjaFjolda,
  setjaHeiti,
  setjaIlagi,
  type Glyph,
  type Line,
} from "./ritill";
import "./skyrslur.css";

const DRAFT = "kjarni-skyrslu-ritill";

type Box = { id: string; left: number; top: number; width: number; height: number };

type Draft = { name: string; bytes: Uint8Array; edits: Record<string, string> };

export function SkyrsluRitill() {
  const bytesRef = useRef<Uint8Array | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(0);
  const [scale, setScale] = useState(1.35);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const textOf = useCallback((line: Line) => edits[line.id] ?? line.text, [edits]);

  const openBytes = useCallback(async (fileName: string, bytes: Uint8Array, keep?: Record<string, string>) => {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
    const data = bytes.slice().buffer;
    const doc = await pdfjs.getDocument({ data, disableRange: true, wasmUrl: "/pdfjs/wasm/" }).promise;
    const all: Line[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i);
      const content = await pg.getTextContent();
      const glyphs: Glyph[] = [];
      for (const item of content.items) {
        if (!("str" in item)) continue;
        glyphs.push({
          str: item.str,
          x: item.transform[4],
          y: item.transform[5],
          w: item.width,
          h: item.height,
          eol: item.hasEOL,
        });
      }
      all.push(...linesFromGlyphs(i - 1, glyphs));
    }
    bytesRef.current = bytes;
    setName(fileName);
    setLines(all);
    setEdits(keep || {});
    setPage(0);
    setPages(doc.numPages);
    setActive(all[0]?.id ?? null);
    setNote(all.length ? `${all.length} línur` : "Enginn texti fannst í skjalinu. Skönnuð mynd er ekki texti.");
  }, []);

  useEffect(() => {
    let gone = false;
    get<Draft>(DRAFT).then((d) => {
      if (gone || !d?.bytes?.byteLength) return;
      openBytes(d.name || "skyrsla.pdf", d.bytes, d.edits).catch(() => {});
    }).catch(() => {});
    return () => { gone = true; };
  }, [openBytes]);

  useEffect(() => {
    const bytes = bytesRef.current;
    if (!bytes || !name) return;
    const t = setTimeout(() => {
      set(DRAFT, { name, bytes, edits }).catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [name, edits, lines]);

  useEffect(() => {
    const bytes = bytesRef.current;
    const canvas = canvasRef.current;
    if (!bytes || !canvas) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      const doc = await pdfjs.getDocument({ data: bytes.slice().buffer, disableRange: true, wasmUrl: "/pdfjs/wasm/" }).promise;
      const pg = await doc.getPage(page + 1);
      const viewport = pg.getViewport({ scale });
      const ctx = canvas.getContext("2d");
      if (!ctx || cancelled) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const renderTask = pg.render({ canvas, viewport });
      task = renderTask;
      await renderTask.promise;
      if (cancelled) return;
      const next: Box[] = [];
      for (const line of lines.filter((l) => l.page === page)) {
        const [vx, vy] = viewport.convertToViewportPoint(line.x, line.y);
        const size = Math.max(10, line.h * scale);
        next.push({
          id: line.id,
          left: vx,
          top: vy - size,
          width: Math.max(24, line.w * scale + 8),
          height: size * 1.35,
        });
      }
      setBoxes(next);
    })().catch((e) => setNote(e instanceof Error ? e.message : "Ekki tókst að teikna síðuna"));
    return () => { cancelled = true; task?.cancel(); };
  }, [page, scale, lines, name]);

  async function take(file: File) {
    if (!file || (!file.type.includes("pdf") && !file.name.toLowerCase().endsWith(".pdf"))) {
      setNote("Aðeins PDF.");
      return;
    }
    const buf = new Uint8Array(await file.arrayBuffer());
    await openBytes(file.name, buf);
  }

  async function download() {
    const bytes = bytesRef.current;
    if (!bytes || busy) return;
    setBusy(true);
    try {
      const editsOut = breyttar(lines, edits);
      const out = editsOut.length ? await skrifaBreytingar(bytes, editsOut) : bytes;
      const copy = new Uint8Array(out.byteLength);
      copy.set(out);
      const blob = new Blob([copy.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name || "skyrsla.pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Ekki tókst að skrifa PDF");
    } finally {
      setBusy(false);
    }
  }

  function setLine(id: string, text: string) {
    setEdits((prev) => ({ ...prev, [id]: text }));
    setActive(id);
  }

  const shown = useMemo(() => lines.filter((l) => l.text.trim() || edits[l.id]), [lines, edits]);

  return (
    <StationChrome tool="officecraft">
      <div className="sr">
        <div className="sr-bar">
          <a href="/kjarni/officecraft">← OfficeCraft</a>
          <b>Skýrslur</b>
          <span>{name || "Ekkert skjal"}{pages ? ` · ${page + 1}/${pages}` : ""}{note ? ` · ${note}` : ""}</span>
          <span className="sr-grow" />
          {pages > 1 && (
            <>
              <button type="button" onClick={() => setPage((p) => Math.max(0, p - 1))}>Fyrri</button>
              <button type="button" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}>Næsta</button>
            </>
          )}
          <button type="button" onClick={() => setScale((s) => Math.max(0.8, Math.round((s - 0.15) * 100) / 100))}>−</button>
          <button type="button" onClick={() => setScale((s) => Math.min(2.4, Math.round((s + 0.15) * 100) / 100))}>+</button>
          <label className="sr-file">Opna PDF<input type="file" accept="application/pdf,.pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) take(f); e.target.value = ""; }} /></label>
          <button type="button" className="sr-go" onClick={download} disabled={!bytesRef.current && !name}>{busy ? "Skrifa…" : "Sækja PDF"}</button>
        </div>

        {!name ? (
          <div
            className={over ? "sr-drop on" : "sr-drop"}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) take(f); }}
          >
            <h2>Dragðu skýrslu hingað</h2>
            <p>Eða opnaðu PDF. Textinn færist í dálkinn hægra megin, þú breytir honum og sækir skjalið aftur. Ekkert er tengt fyrirtæki og ekkert fer á þjón.</p>
          </div>
        ) : (
          <div
            className="sr-work"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) take(f); }}
          >
            <div className="sr-paper">
              <div className="sr-sheet">
                <canvas ref={canvasRef} />
                {boxes.map((b) => {
                  const line = lines.find((l) => l.id === b.id);
                  const changed = line && edits[line.id] != null && edits[line.id] !== line.text;
                  return (
                    <span key={b.id}>
                      <button type="button" className={active === b.id ? "sr-hit on" : "sr-hit"} style={{ left: b.left, top: b.top, width: b.width, height: b.height }} onClick={() => { setActive(b.id); document.getElementById("sr-" + b.id)?.scrollIntoView({ block: "nearest" }); }} />
                      {changed && line && <span className="sr-new" style={{ left: b.left, top: b.top, width: Math.max(b.width, textOf(line).length * (b.height * 0.5)), height: b.height, fontSize: Math.max(11, b.height * 0.72) }}>{textOf(line)}</span>}
                    </span>
                  );
                })}
              </div>
            </div>
            <aside className="sr-side">
              <p className="sr-note">Smelltu á línu á síðunni eða skrifaðu hér. Tækjalína skiptist í heiti, fjölda og í lagi. Vistað í þessu tæki.</p>
              {shown.filter((l) => l.page === page).map((line) => {
                const value = textOf(line);
                const row = erTaekjalina(value) || erTaekjalina(line.text);
                return (
                  <div key={line.id} id={"sr-" + line.id} className={active === line.id ? "sr-line on" : "sr-line"}>
                    {row ? (
                      <>
                        <label>Tæki<input value={lesaHeiti(value)} onFocus={() => setActive(line.id)} onChange={(e) => setLine(line.id, setjaHeiti(value, e.target.value))} /></label>
                        <div className="sr-pair">
                          <label>Fjöldi<input value={lesaFjolda(value)} onFocus={() => setActive(line.id)} onChange={(e) => setLine(line.id, setjaFjolda(value, e.target.value))} /></label>
                          <label>Í lagi<input value={lesaIlagi(value)} onFocus={() => setActive(line.id)} onChange={(e) => setLine(line.id, setjaIlagi(value, e.target.value))} /></label>
                        </div>
                      </>
                    ) : (
                      <label>Lína<textarea rows={2} value={value} onFocus={() => setActive(line.id)} onChange={(e) => setLine(line.id, e.target.value)} /></label>
                    )}
                  </div>
                );
              })}
            </aside>
          </div>
        )}
      </div>
    </StationChrome>
  );
}
