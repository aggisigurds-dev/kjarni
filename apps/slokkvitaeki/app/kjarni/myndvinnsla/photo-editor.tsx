'use client';

import { type ChangeEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { createFaceDetector } from './face-detector';
import { exportFullResolutionPng } from './png-export';
import { applyBrush, type Brush, type Color, createRenderer, emptyWarp, faceControls, faceRegions, type FaceSettings, initialFace, initialSkin, type Point, skinControls, type SkinSettings } from './reshape';
import styles from './photo-editor.module.css';

const brushes: Record<Brush, string> = {
  push: 'Ýta',
  pinch: 'Draga saman',
  expand: 'Stækka',
  restore: 'Laga til baka',
};

type FaceStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';

export function PhotoEditor() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const renderer = useRef<ReturnType<typeof createRenderer> | null>(null);
  const faceDetector = useRef<ReturnType<typeof createFaceDetector> | null>(null);
  const [originalWarp] = useState(emptyWarp);
  const warp = useRef(originalWarp);
  const history = useRef<ReturnType<typeof emptyWarp>[]>([]);
  const activeStroke = useRef<{ id: number; point: Point } | null>(null);
  const loadId = useRef(0);
  const selectionId = useRef(0);
  const animation = useRef(0);

  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [filename, setFilename] = useState('');
  const [mode, setMode] = useState<'body' | 'face' | 'skin'>('body');
  const [brush, setBrush] = useState<Brush>('push');
  const [size, setSize] = useState(22);
  const [strength, setStrength] = useState(40);
  const [undoCount, setUndoCount] = useState(0);
  const [before, setBefore] = useState(false);
  const [faces, setFaces] = useState<Point[][]>([]);
  const [person, setPerson] = useState(0);
  const [faceEdits, setFaceEdits] = useState<FaceSettings[]>([]);
  const [faceStatus, setFaceStatus] = useState<FaceStatus>('idle');
  const [skinSample, setSkinSample] = useState<Color | null>(null);
  const [skinSettings, setSkinSettings] = useState<SkinSettings>(initialSkin);
  const [pickingSkin, setPickingSkin] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const faceSettings = faceEdits[person] ?? initialFace;
  const currentDraw = useRef({ before, faces, faceEdits, skinSample, skinSettings });

  function scheduleDraw() {
    if (animation.current) return;
    animation.current = requestAnimationFrame(() => {
      animation.current = 0;
      const settings = currentDraw.current;
      const skin = settings.skinSample ? { sample: settings.skinSample, settings: settings.skinSettings } : undefined;
      renderer.current?.draw(warp.current, getRegions(settings.faces, settings.faceEdits), settings.before, skin);
    });
  }

  useEffect(() => {
    currentDraw.current = { before, faces, faceEdits, skinSample, skinSettings };
    scheduleDraw();
  }, [before, faceEdits, faces, skinSample, skinSettings]);

  useEffect(() => {
    if (!image || !canvas.current) return;
    try {
      const target = canvas.current;
      const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
      target.width = Math.max(1, Math.round(image.naturalWidth * scale));
      target.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const preview = createRenderer(target, image);
      renderer.current = preview;
      scheduleDraw();
      return () => {
        preview.destroy();
        renderer.current = null;
        cancelAnimationFrame(animation.current);
        animation.current = 0;
      };
    } catch {
      setError('Vafrinn gat ekki birt myndina. Prófaðu minni mynd eða annan vafra með WebGL.');
    }
  }, [image]);

  useEffect(() => () => {
    loadId.current++;
    selectionId.current++;
    const detector = faceDetector.current;
    faceDetector.current = null;
    void detector?.then((instance) => instance.close()).catch(() => {});
  }, []);

  useEffect(() => {
    if (mode !== 'face' || !image || faceStatus !== 'idle') return;

    setFaceStatus('loading');
    const requestId = loadId.current;
    const pending = faceDetector.current ?? createFaceDetector();
    faceDetector.current = pending;
    void pending.then((instance) => {
      if (requestId !== loadId.current) return;
      const detected = instance.detect(image).sort((a, b) => a[1].x - b[1].x);
      setFaces(detected);
      setFaceStatus(detected.length ? 'ready' : 'empty');
    }).catch(() => {
      if (faceDetector.current === pending) {
        faceDetector.current = null;
        void pending.then((instance) => instance.close()).catch(() => {});
      }
      if (requestId === loadId.current) setFaceStatus('error');
    });
  }, [mode, image, faceStatus]);

  async function openPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const request = ++selectionId.current;
    const objectUrl = URL.createObjectURL(file);
    const photo = new Image();
    setError('');
    try {
      photo.src = objectUrl;
      await photo.decode();
      if (request !== selectionId.current) return;
      loadId.current++;
      warp.current = emptyWarp();
      history.current = [];
      activeStroke.current = null;
      setUndoCount(0);
      setFaces([]);
      setPerson(0);
      setFaceEdits([]);
      setFaceStatus('idle');
      setSkinSample(null);
      setSkinSettings(initialSkin);
      setPickingSkin(false);
      setBefore(false);
      setFilename(file.name.replace(/\.[^.]+$/, ''));
      setImage(photo);
    } catch {
      if (request === selectionId.current) setError('Ekki tókst að opna þessa mynd. Prófaðu JPG, PNG eða WebP.');
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  function pointerPoint(event: PointerEvent<HTMLCanvasElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)),
      y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)),
    };
  }

  function drawStroke(from: Point, to: Point) {
    if (!image) return;
    const aspect = image.naturalWidth / image.naturalHeight;
    applyBrush(warp.current, from, to, size / 200 * Math.min(1, aspect), strength / 100, brush, aspect);
    scheduleDraw();
  }

  function startStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (mode === 'skin' && pickingSkin && renderer.current) {
      renderer.current.draw(warp.current, getRegions(faces, faceEdits), false);
      const color = renderer.current.sampleColor(pointerPoint(event));
      if (color) {
        setSkinSample(color);
        setPickingSkin(false);
      }
      scheduleDraw();
      return;
    }
    if (mode !== 'body' || before || event.button !== 0 || activeStroke.current || !renderer.current) return;
    const point = pointerPoint(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    history.current = [...history.current.slice(-24), warp.current.slice()];
    setUndoCount(history.current.length);
    activeStroke.current = { id: event.pointerId, point };
    drawStroke(point, point);
  }

  function moveStroke(event: PointerEvent<HTMLCanvasElement>) {
    const stroke = activeStroke.current;
    if (!stroke || stroke.id !== event.pointerId) return;
    const point = pointerPoint(event);
    drawStroke(stroke.point, point);
    stroke.point = point;
  }

  function finishStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (activeStroke.current?.id === event.pointerId) activeStroke.current = null;
  }

  function undoBody() {
    const snapshot = history.current.pop();
    if (!snapshot) return;
    warp.current = snapshot;
    setUndoCount(history.current.length);
    scheduleDraw();
  }

  function changeFace(feature: keyof FaceSettings, value: number) {
    setFaceEdits((previous) => {
      const edits = [...previous];
      edits[person] = { ...initialFace, ...edits[person], [feature]: value };
      return edits;
    });
  }

  async function savePhoto() {
    if (!image || !renderer.current) return;
    setSaving(true);
    setError('');
    try {
      const skin = skinSample ? { sample: skinSample, settings: skinSettings } : undefined;
      const blob = await exportFullResolutionPng(image, warp.current, getRegions(faces, faceEdits), skin);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${filename || 'mynd'}-kjarni.png`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      setError('Ekki tókst að vista myndina í fullri upplausn. Prófaðu aftur eða prófaðu annan vafra.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className={styles.editor} lang="is">
      <div className={styles.shell}>
        <header className={styles.header}>
          <h1>Myndvinnsla</h1>
          <button type="button" className={styles.primary} onClick={() => picker.current?.click()}>
            {image ? 'Velja aðra mynd' : 'Velja mynd'}
          </button>
          <input ref={picker} type="file" accept="image/*" onChange={openPhoto} hidden />
        </header>

        <div className={styles.toolRow}>
          <a className={styles.toolLink} href="/kjarni/myndvinnsla/andlitaskipti">Andlitaskipti →</a>
        </div>
        {error && <p className={styles.notice} role="alert">{error}</p>}
        {!image ? (
          <div className={styles.empty}>
            <h2>Mótaðu andlit og líkama</h2>
            <p>Veldu mynd úr símanum. Myndin er unnin í vafranum á tækinu.</p>
          </div>
        ) : (
          <div className={styles.workspace}>
            <section className={styles.preview} aria-label="Forskoðun">
              <div className={styles.stage}>
                <canvas
                  ref={canvas}
                  className={((mode === 'body' && !before) || (mode === 'skin' && pickingSkin)) ? styles.paint : undefined}
                  aria-label="Forskoðun myndar"
                  onPointerDown={startStroke}
                  onPointerMove={moveStroke}
                  onPointerUp={finishStroke}
                  onPointerCancel={finishStroke}
                  onLostPointerCapture={finishStroke}
                />
              </div>
              <div className={styles.actions}>
                <button type="button" aria-pressed={before} onClick={() => setBefore(!before)}>
                  {before ? 'Sýna breytingar' : 'Sýna upprunalega'}
                </button>
                <button type="button" className={styles.primary} disabled={saving} onClick={savePhoto}>
                  {saving ? 'Vista…' : 'Vista PNG'}
                </button>
              </div>
              <p className={styles.hint}>Útflutningur í fullri upplausn · {image.naturalWidth} × {image.naturalHeight} px</p>
            </section>

            <section className={styles.controls} aria-label="Verkfæri">
              <div className={styles.switcher}>
                <button type="button" aria-pressed={mode === 'body'} onClick={() => { setMode('body'); setBefore(false); }}>Líkami</button>
                <button type="button" aria-pressed={mode === 'face'} onClick={() => { setMode('face'); setBefore(false); }}>Andlit</button>
                <button type="button" aria-pressed={mode === 'skin'} onClick={() => { setMode('skin'); setBefore(false); }}>Húð</button>
              </div>

              {mode === 'body' ? (
                <>
                  <div className={styles.brushes}>
                    {(Object.keys(brushes) as Brush[]).map((tool) => (
                      <button type="button" key={tool} aria-pressed={brush === tool} onClick={() => setBrush(tool)}>
                        {brushes[tool]}
                      </button>
                    ))}
                  </div>
                  <Slider label="Stærð pensils" min={6} max={60} value={size} onChange={setSize} />
                  <Slider label="Styrkur" min={5} max={100} value={strength} onChange={setStrength} />
                  <button type="button" disabled={!undoCount} onClick={undoBody}>Afturkalla strok</button>
                  <p className={styles.hint}>Dragðu yfir svæðið sem þú vilt móta.</p>
                </>
              ) : mode === 'face' ? (
                <>
                  {faceStatus === 'loading' && <p role="status">Greini andlit…</p>}
                  {faceStatus === 'empty' && <p role="status">Ekkert andlit fannst. Prófaðu skýrari mynd þar sem horft er að myndavélinni.</p>}
                  {faceStatus === 'error' && (
                    <>
                      <p role="status">Ekki tókst að hlaða andlitsgreiningu.</p>
                      <button type="button" onClick={() => setFaceStatus('idle')}>Reyna aftur</button>
                    </>
                  )}
                  {faceStatus === 'ready' && (
                    <>
                      {faces.length > 1 && (
                        <label className={styles.select}>
                          Andlit frá vinstri
                          <select value={person} onChange={(event) => setPerson(Number(event.target.value))}>
                            {faces.map((_, index) => <option key={index} value={index}>{index + 1}</option>)}
                          </select>
                        </label>
                      )}
                      {(Object.keys(faceControls) as (keyof FaceSettings)[]).map((feature) => (
                        <Slider key={feature} label={faceControls[feature]} min={-70} max={70} value={faceSettings[feature]} onChange={(value) => changeFace(feature, value)} />
                      ))}
                      <button type="button" disabled={Object.values(faceSettings).every((value) => value === 0)} onClick={() => {
                        setFaceEdits((previous) => previous.map((settings, index) => index === person ? initialFace : settings));
                      }}>Núllstilla andlit</button>
                    </>
                  )}
                </>
              ) : (
                <>
                  <button type="button" aria-pressed={pickingSkin} onClick={() => {
                    setBefore(false);
                    setPickingSkin(!pickingSkin);
                    if (!pickingSkin) canvas.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                  }}>{skinSample ? 'Velja nýtt húðviðmið' : 'Velja húðviðmið'}</button>
                  {(pickingSkin || !skinSample) && <p className={styles.hint}>Veldu húðviðmið og snertu svo svæði með húðlitnum sem þú vilt miða við.</p>}
                  {skinSample && (
                    <>
                      {(Object.keys(skinControls) as (keyof SkinSettings)[]).map((key) => (
                        <Slider
                          key={key}
                          label={skinControls[key]}
                          min={key === 'even' ? 0 : -100}
                          max={100}
                          value={skinSettings[key]}
                          onChange={(value) => setSkinSettings({ ...skinSettings, [key]: value })}
                        />
                      ))}
                      <button type="button" disabled={Object.values(skinSettings).every((value) => value === 0)} onClick={() => setSkinSettings(initialSkin)}>Núllstilla húðlit</button>
                    </>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

function getRegions(faces: Point[][], edits: FaceSettings[]) {
  return faces.flatMap((face, index) => edits[index] ? faceRegions(face, edits[index]) : []);
}

function Slider({ label, min, max, value, onChange }: {
  label: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className={styles.slider}>
      <span>{label} <output aria-hidden="true">{value}</output></span>
      <input aria-label={label} type="range" min={min} max={max} value={value} onChange={(event) => onChange(event.target.valueAsNumber)} />
    </label>
  );
}
