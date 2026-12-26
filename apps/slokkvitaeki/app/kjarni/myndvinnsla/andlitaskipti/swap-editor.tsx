'use client';

import { ArrowLeft, ArrowRightLeft, Download, ImagePlus, ScanLine } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { createFaceDetector } from '../face-detector';
import styles from '../photo-editor.module.css';
import type { Point } from '../reshape';
import { renderFacePatch, saveFaceSwap, type FacePatch } from './swap';
import swapStyles from './swap.module.css';

type Slot = 'source' | 'target';
type Photo = { image: HTMLImageElement; name: string; url: string };
type Detection = Awaited<ReturnType<typeof createFaceDetector>>;
const labels = { source: 'Velja andlit', target: 'Velja markmynd' } as const;

export function FaceSwapEditor() {
  const [photos, setPhotos] = useState<Partial<Record<Slot, Photo>>>({});
  const [faces, setFaces] = useState<Record<Slot, Point[][]> | null>(null);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [targetIndex, setTargetIndex] = useState(0);
  const [matchColor, setMatchColor] = useState(true);
  const [strength, setStrength] = useState(100);
  const [before, setBefore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [patch, setPatch] = useState<FacePatch | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const urls = useRef<Partial<Record<Slot, string>>>({});
  const requests = useRef({ source: 0, target: 0 });
  const detector = useRef<Promise<Detection> | null>(null);
  const topology = useRef<Detection['topology'] | null>(null);
  const { source, target } = photos;

  useEffect(() => () => {
    requests.current.source++;
    requests.current.target++;
    for (const url of Object.values(urls.current)) URL.revokeObjectURL(url);
    void detector.current?.then((instance) => instance.close()).catch(() => {});
  }, []);

  useEffect(() => {
    if (!source || !target || !faces || !topology.current) return;
    const from = faces.source[sourceIndex];
    const to = faces.target[targetIndex];
    if (!from || !to) return;
    try {
      setPatch(renderFacePatch(
        { image: source.image, face: from },
        { image: target.image, face: to },
        topology.current, 0.14, matchColor ? 0.75 : 0,
      ));
      setError('');
    } catch {
      setPatch(null);
      setError('Ekki tókst að blanda andlitinu. Prófaðu annan vafra með WebGL.');
    }
  }, [source, target, faces, sourceIndex, targetIndex, matchColor]);

  useEffect(() => {
    if (!canvas.current || !target) return;
    const surface = canvas.current;
    const ctx = surface.getContext('2d')!;
    const { naturalWidth: width, naturalHeight: height } = target.image;
    const scale = Math.min(1, 1200 / Math.max(width, height));
    surface.width = Math.max(1, Math.round(width * scale));
    surface.height = Math.max(1, Math.round(height * scale));
    ctx.setTransform(surface.width / width, 0, 0, surface.height / height, 0, 0);
    ctx.drawImage(target.image, 0, 0);
    if (patch && !before) {
      ctx.globalAlpha = strength / 100;
      ctx.drawImage(patch.canvas, patch.x, patch.y, patch.width, patch.height);
      ctx.globalAlpha = 1;
    }
  }, [target, patch, before, strength]);

  async function selectPhoto(slot: Slot, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const id = ++requests.current[slot];
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      if (id !== requests.current[slot]) {
        URL.revokeObjectURL(url);
        return;
      }
      const previous = urls.current[slot];
      urls.current[slot] = url;
      setPhotos((current) => ({ ...current, [slot]: { image, url, name: file.name } }));
      if (previous) URL.revokeObjectURL(previous);
      setFaces(null);
      setPatch(null);
      setError('');
      setBefore(false);
    } catch {
      URL.revokeObjectURL(url);
      if (id === requests.current[slot]) setError('Ekki tókst að opna myndina. Prófaðu JPG, PNG eða WebP.');
    }
  }

  async function swap() {
    if (!source || !target || busy) return;
    const sourceRequest = requests.current.source;
    const targetRequest = requests.current.target;
    setBusy(true);
    setError('');
    setBefore(false);
    const pending = detector.current ?? createFaceDetector();
    detector.current = pending;
    try {
      const instance = await pending;
      if (sourceRequest !== requests.current.source || targetRequest !== requests.current.target) return;
      const sourceFaces = instance.detect(source.image).sort((a, b) => a[1].x - b[1].x);
      const targetFaces = instance.detect(target.image).sort((a, b) => a[1].x - b[1].x);
      if (!sourceFaces.length || !targetFaces.length) {
        setError(sourceFaces.length ? 'Ekkert andlit fannst í myndinni sem á að breyta.' : 'Ekkert andlit fannst í fyrri myndinni.');
        return;
      }
      topology.current = instance.topology;
      setSourceIndex(0);
      setTargetIndex(0);
      setFaces({ source: sourceFaces, target: targetFaces });
    } catch {
      detector.current = null;
      void pending.then((instance) => instance.close()).catch(() => {});
      setError('Ekki tókst að keyra andlitsgreiningu. Prófaðu aftur.');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!target || !patch || saving) return;
    setSaving(true);
    setError('');
    try {
      const blob = await saveFaceSwap(target.image, patch, strength / 100);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = target.name.replace(/\.[^.]+$/, '') + '-andlitaskipti.png';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      setError('Ekki tókst að vista myndina í fullri upplausn.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className={styles.editor} lang="is">
      <div className={styles.shell}>
        <header className={styles.header}>
          <a className={styles.iconButton} href="/kjarni/myndvinnsla" aria-label="Til baka í Myndvinnslu"><ArrowLeft size={19} /></a>
          <h1>Andlitaskipti</h1>
        </header>
        {error && <p className={styles.notice} role="alert">{error}</p>}
        <div className={styles.workspace}>
          {target && (
            <section className={styles.preview} aria-label="Forskoðun">
              <div className={styles.stage}>
                <canvas ref={canvas} aria-label="Forskoðun andlitaskipta" />
                {before && <span className={styles.previewLabel}>Upprunaleg mynd</span>}
              </div>
              <div className={styles.actions}>
                <button type="button" disabled={!patch} aria-pressed={before} onClick={() => setBefore(!before)}>
                  <ScanLine size={16} aria-hidden="true" /> {before ? 'Eftir' : 'Fyrir'}
                </button>
                <button type="button" className={styles.primary} disabled={!patch || saving} onClick={save}>
                  <Download size={16} aria-hidden="true" /> {saving ? 'Vista…' : 'Vista PNG'}
                </button>
              </div>
              <p className={styles.dimensions}>{target.image.naturalWidth} × {target.image.naturalHeight} px</p>
            </section>
          )}
          <section className={[styles.controls, !target ? swapStyles.firstPanel : ''].join(' ')} aria-label="Myndir og stillingar">
            <div className={swapStyles.photos}>
              {(['source', 'target'] as const).map((slot) => (
                <label key={slot} className={swapStyles.photo} title={photos[slot]?.name}>
                  <input type="file" aria-label={labels[slot]} accept="image/*" disabled={busy || saving} onChange={(event) => selectPhoto(slot, event)} />
                  {photos[slot] ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={photos[slot].url} alt="" />
                  ) : <ImagePlus size={25} aria-hidden="true" />}
                  <span>
                    <strong>{slot === 'source' ? 'Andlit' : 'Markmynd'}</strong>
                    <small>{photos[slot] ? 'Skipta um mynd' : labels[slot]}</small>
                  </span>
                </label>
              ))}
            </div>
            {!target && <p className={styles.hint}>Veldu andlitið sem þú vilt nota og myndina sem á að breyta. Svipað sjónarhorn gefur betri blöndun.</p>}
            {(!faces || busy) && (
              <button type="button" className={styles.primary} disabled={!source || !target || busy || saving} onClick={swap}>
                <ArrowRightLeft size={17} aria-hidden="true" /> {busy ? 'Greini andlit…' : 'Skipta um andlit'}
              </button>
            )}
            {faces && (
              <>
                {faces.source.length > 1 && (
                  <label className={styles.select}>Andlit í fyrri mynd
                    <select value={sourceIndex} onChange={(event) => setSourceIndex(Number(event.target.value))}>
                      {faces.source.map((_, i) => <option key={i} value={i}>{i + 1} frá vinstri</option>)}
                    </select>
                  </label>
                )}
                {faces.target.length > 1 && (
                  <label className={styles.select}>Andlit í seinni mynd
                    <select value={targetIndex} onChange={(event) => setTargetIndex(Number(event.target.value))}>
                      {faces.target.map((_, i) => <option key={i} value={i}>{i + 1} frá vinstri</option>)}
                    </select>
                  </label>
                )}
                <label className={styles.slider}>
                  <span>Styrkur blöndunar <output aria-hidden="true">{strength}%</output></span>
                  <input type="range" aria-label="Styrkur blöndunar" min={0} max={100} value={strength} onChange={(event) => setStrength(event.target.valueAsNumber)} />
                </label>
                <label className={swapStyles.check}>
                  <input type="checkbox" checked={matchColor} onChange={(event) => setMatchColor(event.target.checked)} />
                  Samræma húðlit og lýsingu
                </label>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
