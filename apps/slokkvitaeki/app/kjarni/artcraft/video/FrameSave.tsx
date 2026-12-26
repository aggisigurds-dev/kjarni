"use client";

/** Sækja stakan ramma úr myndbandi í fullum gæðum: PNG í videoWidth ×
 *  videoHeight, teiknað af `extractFrameAt` — ekki screenshot af CSS-forsýninni. */

import { useEffect, useRef, useState } from "react";
import SendTo from "../SendTo";
import FramePicker from "./FramePicker";
import { formatMediaBytes, extractFrameAt, loadVideoMeta } from "./frames";
import { STILL_FRAME_TYPE, stillFrameFilename } from "./stillFrame";
import { defaultContinueTime, formatSeconds } from "./timeline";

function downloadBlob(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

export type FrameSaveProps = {
  blob: Blob;
  fps: number;
  filenameBase: string;
  clipIndex: number;
  sourceTool?: string;
  sourceToolName?: string;
};

export default function FrameSave({
  blob,
  fps,
  filenameBase,
  clipIndex,
  sourceTool = "skyjahreyfi-v2",
  sourceToolName = "Skýjahreyfi V2",
}: FrameSaveProps) {
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState(0);
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [grabbed, setGrabbed] = useState<{
    url: string;
    blob: Blob;
    width: number;
    height: number;
    name: string;
  } | null>(null);
  const grabbedUrlRef = useRef("");

  useEffect(() => {
    return () => {
      if (grabbedUrlRef.current) URL.revokeObjectURL(grabbedUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadVideoMeta(blob)
      .then((meta) => {
        if (cancelled) return;
        setDuration(meta.duration);
        setAt((t) => (t > 0 ? t : defaultContinueTime(meta.duration)));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Gat ekki lesið myndbandið.");
      });
    return () => {
      cancelled = true;
    };
  }, [open, blob]);

  async function grab() {
    setBusy(true);
    setError("");
    try {
      const t = at;
      const fileName = stillFrameFilename(filenameBase, clipIndex, t);
      const frame = await extractFrameAt(blob, t, STILL_FRAME_TYPE);
      const bmp = await createImageBitmap(frame);
      const width = bmp.width;
      const height = bmp.height;
      bmp.close();
      if (grabbedUrlRef.current) URL.revokeObjectURL(grabbedUrlRef.current);
      const url = URL.createObjectURL(frame);
      grabbedUrlRef.current = url;
      setGrabbed({ url, blob: frame, width, height, name: fileName });
      downloadBlob(url, fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gat ekki tekið ramma.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 10 }}>
      <button type="button" className="ac-btn ghost" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {open ? "Fela ramma" : "Sækja ramma"}
      </button>
      {open && (
        <div style={{ marginTop: 10 }}>
          <p className="ac-hint" style={{ marginTop: 0 }}>
            PNG í upplausn vídeósins — ekki skjáforsýnin. Veldu ramma og ýttu á Sækja.
          </p>
          {duration > 0 && (
            <FramePicker
              blob={blob}
              duration={duration}
              value={at}
              onChange={setAt}
              fps={fps}
              caption={`Rammi ${formatSeconds(at)} s af ${formatSeconds(duration)} s`}
              ariaLabel="Rammi til að sækja"
            />
          )}
          <div className="ac-row" style={{ marginTop: 8, gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="ac-btn" onClick={() => void grab()} disabled={busy || duration <= 0}>
              {busy ? "Tek ramma…" : `Sækja ramma (${formatSeconds(at)} s)`}
            </button>
          </div>
          {error && <p className="ac-error">{error}</p>}
          {grabbed && (
            <div style={{ marginTop: 10 }}>
              <img
                src={grabbed.url}
                alt={grabbed.name}
                style={{ maxWidth: "100%", borderRadius: 8, display: "block" }}
              />
              <p className="ac-hint">
                {grabbed.width} × {grabbed.height} PNG · {formatMediaBytes(grabbed.blob.size)}
              </p>
              <div className="ac-row" style={{ gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="ac-btn" onClick={() => downloadBlob(grabbed.url, grabbed.name)}>
                  Vista {grabbed.name}
                </button>
                <SendTo
                  blob={grabbed.blob}
                  mediaType="image"
                  sourceTool={sourceTool}
                  sourceToolName={sourceToolName}
                  name={grabbed.name}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
