"use client";

import { ArrowLeft, ScanLine } from "lucide-react";
import { useRef, useState } from "react";
import LikamiClient from "../likami/LikamiClient";
import styles from "./minipaint.module.css";

type MiniPaintWindow = Window & {
  AppConfig?: { layer?: { id: number; type: string } };
  Layers?: {
    convert_layer_to_canvas: (id: number, actualArea: boolean) => HTMLCanvasElement;
    update_layer_image: (canvas: HTMLCanvasElement, id: number) => Promise<{ status: string }>;
  };
};

export default function MiniPaintClient() {
  const iframe = useRef<HTMLIFrameElement>(null);
  const [selection, setSelection] = useState<{ id: number; file: File } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");

  async function openBodyEditor() {
    setError("");
    const editor = iframe.current?.contentWindow as MiniPaintWindow | null;
    const layer = editor?.AppConfig?.layer;
    if (!editor?.Layers) {
      setError("miniPaint er enn að hlaðast. Prófaðu aftur eftir augnablik.");
      return;
    }
    if (layer?.type !== "image") {
      setError("Opnaðu ljósmynd í miniPaint og veldu myndlagið.");
      return;
    }

    setPreparing(true);
    try {
      // Read the layer's original pixels, before transforms or effects.
      const canvas = editor.Layers.convert_layer_to_canvas(layer.id, true);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((output) => {
          if (output) resolve(output);
          else reject(new Error("Gat ekki lesið myndlagið."));
        }, "image/png");
      });
      setSelection({ id: layer.id, file: new File([blob], "minipaint.png", { type: "image/png" }) });
    } catch {
      setError("Gat ekki lesið myndlagið. Prófaðu að opna myndskrá úr tækinu.");
    } finally {
      setPreparing(false);
    }
  }

  async function applyBodyEdit(blob: Blob) {
    const editor = iframe.current?.contentWindow as MiniPaintWindow | null;
    if (!editor?.Layers || !selection) throw new Error("Myndlagið er ekki tiltækt.");

    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    try {
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Gat ekki teiknað myndlagið.");
      ctx.drawImage(bitmap, 0, 0);
    } finally {
      bitmap.close();
    }

    const result = await editor.Layers.update_layer_image(canvas, selection.id);
    if (result.status !== "completed") throw new Error("Gat ekki uppfært myndlagið.");
    setSelection(null);
  }

  return (
    <main className={styles.workspace}>
      <div className={styles.editor} hidden={Boolean(selection)}>
        <header className={styles.bar}>
          <a href="/kjarni/artcraft/artlinks"><ArrowLeft size={18} aria-hidden="true" /> ArtLinks</a>
          <button type="button" onClick={() => void openBodyEditor()} disabled={preparing}>
            <ScanLine size={18} aria-hidden="true" /> {preparing ? "Les myndlag…" : "Líkamsmótun"}
          </button>
        </header>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <iframe ref={iframe} title="miniPaint" src="/artcraft/minipaint/4.9.3/index.html" />
      </div>
      {selection && (
        <LikamiClient embedded={{ source: selection.file, onApply: applyBodyEdit, onCancel: () => setSelection(null) }} />
      )}
    </main>
  );
}
