'use client';

import { ArrowLeft, ArrowRightLeft, ImagePlus, ScanFace, PersonStanding, Pipette, Undo2, Download, ScanLine, Move, Minimize2, Maximize2, Eraser } from 'lucide-react';
import { type ChangeEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { createFaceDetector } from './face-detector';
import { exportFullResolutionPng } from './png-export';
import { applyBrush, type Brush, type Color, createRenderer, emptyWarp, faceControls, faceRegions, type FaceSettings, initialFace, initialSkin, type Point, skinControls, type SkinSettings } from './reshape';
import styles from './photo-editor.module.css';

const brushes: Record<Brush, string> = {
  push: 'Ýta',
  pinch: 'Minnka',
  expand: 'Stækka',
  restore: 'Laga til baka',
};

const brushIcons = { push: Move, pinch: Minimize2, expand: Maximize2, restore: Eraser };

type FaceStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';

export function PhotoEditor() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const brushRing = useRef<HTMLSpanElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const renderer = useRef<ReturnType<typeof createRenderer> | null>(null);
  const faceDetector = useRef<ReturnType<typeof createFaceDetector> | null>(null);
  const [originalWarp] = useState(emptyWarp);
  const warp = useRef(originalWarp);
  const history = useRef<ReturnType<typeof emptyWarp>[]>([]);
  const activeStroke = useRef<{ id: number; point: Point; started: boolean } | null>(null);
  const loadId = useRef(0);
  const selectionId = useRef(0);
  const animation = useRef(0);

  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [filename, setFilename] = useState('');
  const [mode, setMode] = useState<'body' | 'face' | 'skin'>('body');
  const [faceControl, setFaceControl] = useState<keyof FaceSettings>('eyes');
  const [skinControl, setSkinControl] = useState<keyof SkinSettings>('tan');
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

  function showBrush(event: PointerEvent<HTMLCanvasElement>) {
    const ring = brushRing.current;
    if (!ring) return;
    const photo = event.currentTarget.getBoundingClientRect();
    const stage = event.currentTarget.parentElement!.getBoundingClientRect();
    const diameter = Math.min(photo.width, photo.height) * size / 100;
    ring.style.width = ring.style.height = diameter + 'px';
    ring.style.left = event.clientX - stage.left + 'px';
    ring.style.top = event.clientY - stage.top + 'px';
    ring.hidden = false;
  }

  function updateBrushSize(value: number) {
    setSize(value);
    const ring = brushRing.current;
    const photo = canvas.current?.getBoundingClientRect();
    const stage = canvas.current?.parentElement?.getBoundingClientRect();
    if (!ring || !photo || !stage) return;
    const diameter = Math.min(photo.width, photo.height) * value / 100;
    ring.style.width = ring.style.height = diameter + 'px';
    ring.style.left = photo.left - stage.left + photo.width / 2 + 'px';
    ring.style.top = photo.top - stage.top + photo.height / 2 + 'px';
    ring.hidden = false;
  }

  function hideBrush() {
    if (brushRing.current) brushRing.current.hidden = true;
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
    showBrush(event);
    const point = pointerPoint(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    activeStroke.current = { id: event.pointerId, point, started: false };
  }

  function moveStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (mode === 'body' && !before && (event.pointerType === 'mouse' || activeStroke.current?.id === event.pointerId)) showBrush(event);
    const stroke = activeStroke.current;
    if (!stroke || stroke.id !== event.pointerId) return;
    const point = pointerPoint(event);
    if (!stroke.started) {
      if (Math.hypot(point.x - stroke.point.x, point.y - stroke.point.y) < 0.003) return;
      history.current = [...history.current.slice(-24), warp.current.slice()];
      setUndoCount(history.current.length);
      stroke.started = true;
    }
    drawStroke(stroke.point, point);
    stroke.point = point;
  }

  function finishStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (activeStroke.current?.id === event.pointerId) {
      activeStroke.current = null;
      hideBrush();
    }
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
          <a className={styles.iconButton} href="/kjarni/artcraft" aria-label="Til baka í ArtCraft"><ArrowLeft size={19} /></a>
          <h1>Myndvinnsla</h1>
          <a className={styles.toolLink} href="/kjarni/myndvinnsla/andlitaskipti"><ArrowRightLeft size={16} /> Andlitaskipti</a>
          <input ref={picker} type="file" accept="image/*" onChange={openPhoto} hidden />
        </header>
        {error && <p className={styles.notice} role="alert">{error}</p>}
        {!image ? (
          <button type="button" className={styles.empty} onClick={() => picker.current?.click()}>
            <ImagePlus size={34} aria-hidden="true" />
            <strong>Velja mynd</strong>
            <span>Mótaðu líkama, andlit og húðlit.</span>
          </button>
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
                  onPointerLeave={hideBrush}
                  onPointerUp={finishStroke}
                  onPointerCancel={finishStroke}
                  onLostPointerCapture={finishStroke}
                />
                <span ref={brushRing} className={styles.brushRing} aria-hidden="true" hidden />
                {before && <span className={styles.previewLabel}>Upprunaleg mynd</span>}
                {mode === 'skin' && pickingSkin && <span className={styles.previewLabel}>Snertu húð á myndinni</span>}
              </div>
              <div className={styles.actions}>
                <button type="button" className={styles.iconButton} aria-label="Velja aðra mynd" onClick={() => picker.current?.click()}><ImagePlus size={18} /></button>
                <button type="button" aria-pressed={before} onClick={() => { hideBrush(); setBefore(!before); }}>
                  <ScanLine size={16} aria-hidden="true" /> {before ? 'Eftir' : 'Fyrir'}
                </button>
                <button type="button" className={styles.primary} disabled={saving} onClick={savePhoto}>
                  <Download size={16} aria-hidden="true" /> {saving ? 'Vista…' : 'Vista PNG'}
                </button>
              </div>
              <p className={styles.dimensions}>{image.naturalWidth} × {image.naturalHeight} px</p>
            </section>

            <section className={styles.controls} aria-label="Verkfæri">
              <div className={styles.switcher}>
                <button type="button" aria-pressed={mode === 'body'} onClick={() => { setMode('body'); setBefore(false); }}><PersonStanding size={18} aria-hidden="true" /> Líkami</button>
                <button type="button" aria-pressed={mode === 'face'} onClick={() => { setMode('face'); setBefore(false); hideBrush(); }}><ScanFace size={18} aria-hidden="true" /> Andlit</button>
                <button type="button" aria-pressed={mode === 'skin'} onClick={() => { setMode('skin'); setBefore(false); hideBrush(); }}><Pipette size={18} aria-hidden="true" /> Húð</button>
              </div>

              {mode === 'body' ? (
                <>
                  <div className={styles.brushes}>
                    {(Object.keys(brushes) as Brush[]).map((tool) => {
                      const Icon = brushIcons[tool];
                      return <button type="button" key={tool} aria-pressed={brush === tool} onClick={() => setBrush(tool)}><Icon size={17} aria-hidden="true" />{brushes[tool]}</button>;
                    })}
                  </div>
                  <div className={styles.pairedSliders}>
                    <Slider label="Stærð" min={6} max={60} value={size} onChange={updateBrushSize} />
                    <Slider label="Styrkur" min={5} max={100} value={strength} onChange={setStrength} />
                  </div>
                  <button type="button" disabled={!undoCount} onClick={undoBody}><Undo2 size={16} aria-hidden="true" /> Afturkalla strok</button>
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
                      <ControlChoices controls={faceControls} selected={faceControl} onSelect={setFaceControl} />
                      <Slider label={faceControls[faceControl]} min={-70} max={70} value={faceSettings[faceControl]} onChange={(value) => changeFace(faceControl, value)} />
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
                      <ControlChoices controls={skinControls} selected={skinControl} onSelect={setSkinControl} />
                      <Slider label={skinControls[skinControl]} min={skinControl === 'even' ? 0 : -100} max={100} value={skinSettings[skinControl]} onChange={(value) => setSkinSettings({ ...skinSettings, [skinControl]: value })} />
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

function ControlChoices<Key extends string>({ controls, selected, onSelect }: {
  controls: Record<Key, string>;
  selected: Key;
  onSelect: (key: Key) => void;
}) {
  return (
    <div className={styles.choices}>
      {(Object.keys(controls) as Key[]).map((key) => (
        <button key={key} type="button" aria-pressed={selected === key} onClick={() => onSelect(key)}>{controls[key]}</button>
      ))}
    </div>
  );
}
