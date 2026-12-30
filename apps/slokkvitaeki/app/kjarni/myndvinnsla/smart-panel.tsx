'use client';

import { Eraser, Play, Trash2, Download } from 'lucide-react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ChangeEvent } from 'react';
import { RETOUCH_OPTIONS } from '../artcraft/andlitsfegrun/retouch';
import { SKY_PRESETS } from '../artcraft/himinn/sky';
import {
  AI_TOOLS, BACKGROUND_CHOICES, LIGHT_DIRECTIONS, LIGHT_PRESETS, MASK_TOOLS, OUTPAINT_AMOUNTS, OUTPAINT_DIRECTIONS,
  PORTRAIT_PRESETS, QUICK_EDITS, type AiToolId, type BackgroundChoice,
} from '../artcraft/mota/aiPresets';
import { addBackground, listBackgrounds, removeBackground, type SavedBackground } from '../artcraft/mota/bgStore';
import type { AiRequest } from './smart';
import styles from './photo-editor.module.css';

type Point = { x: number; y: number };
type Box = { left: number; top: number; width: number; height: number };

export type MaskHandle = {
  /** Málar strik í hlutfallshnitum myndar (0..1); `radius` er hlutfall af styttri hlið. */
  paint: (from: Point, to: Point, radius: number) => void;
  clear: () => void;
  /** Hvít gríma á svörtu í fullri stærð myndarinnar. */
  toBlob: (width: number, height: number) => Promise<Blob>;
};

/** Gríman fyrir Fjarlægja hlut og Himin: máluð yfir myndina, sýnd hálfgegnsæ. */
export const MaskOverlay = forwardRef<MaskHandle, { box: Box; aspect: number; onPainted: (painted: boolean) => void }>(
  function MaskOverlay({ box, aspect, onPainted }, handle) {
    const sheet = useRef<HTMLCanvasElement>(null);
    const painted = useRef(false);
    useEffect(() => {
      const target = sheet.current;
      if (!target) return;
      const long = 1024;
      target.width = Math.max(1, Math.round(aspect >= 1 ? long : long * aspect));
      target.height = Math.max(1, Math.round(aspect >= 1 ? long / aspect : long));
      painted.current = false;
      onPainted(false);
      // Aðeins þegar hlutföll myndar breytast: ný mynd byrjar með tóma grímu.
    }, [aspect]);
    useImperativeHandle(handle, () => ({
      paint(from, to, radius) {
        const target = sheet.current;
        const pen = target?.getContext('2d');
        if (!target || !pen) return;
        pen.strokeStyle = pen.fillStyle = '#f05a28';
        pen.lineCap = 'round';
        pen.lineWidth = Math.max(2, Math.min(target.width, target.height) * radius * 2);
        pen.beginPath();
        pen.moveTo(from.x * target.width, from.y * target.height);
        pen.lineTo(to.x * target.width + 0.01, to.y * target.height + 0.01);
        pen.stroke();
        if (!painted.current) {
          painted.current = true;
          onPainted(true);
        }
      },
      clear() {
        const target = sheet.current;
        target?.getContext('2d')?.clearRect(0, 0, target.width, target.height);
        painted.current = false;
        onPainted(false);
      },
      async toBlob(width, height) {
        const target = sheet.current;
        if (!target || !painted.current) throw new Error('Málaðu fyrst yfir svæðið.');
        const white = document.createElement('canvas');
        white.width = target.width;
        white.height = target.height;
        const tint = white.getContext('2d')!;
        tint.drawImage(target, 0, 0);
        tint.globalCompositeOperation = 'source-in';
        tint.fillStyle = '#fff';
        tint.fillRect(0, 0, white.width, white.height);
        const full = document.createElement('canvas');
        full.width = width;
        full.height = height;
        const pen = full.getContext('2d')!;
        pen.fillStyle = '#000';
        pen.fillRect(0, 0, width, height);
        pen.drawImage(white, 0, 0, width, height);
        const blob = await new Promise<Blob | null>((resolve) => full.toBlob(resolve, 'image/png'));
        white.width = white.height = full.width = full.height = 1;
        if (!blob) throw new Error('Gat ekki vistað grímu');
        return blob;
      },
    }), [onPainted]);
    return (
      <canvas
        ref={sheet}
        aria-hidden="true"
        style={{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, maxWidth: 'none', maxHeight: 'none', pointerEvents: 'none', opacity: 0.5 }}
      />
    );
  },
);

const toolNames = Object.fromEntries(AI_TOOLS.map((tool) => [tool.id, tool.label])) as Record<AiToolId, string>;

export function SmartPanel({ busy, tool, onTool, maskPainted, onClearMask, size, onSize, onRun, onStop, onSaveTopaz, undoCount, onUndo }: {
  /** Staða keyrslu sem er í gangi, annars null. */
  busy: string | null;
  tool: AiToolId;
  onTool: (tool: AiToolId) => void;
  maskPainted: boolean;
  onClearMask: () => void;
  size: number;
  onSize: (size: number) => void;
  /** Keyrir tólið. Tól með grímu fá hana úr `mask()`. */
  onRun: (build: (mask: () => Promise<Blob>) => Promise<AiRequest>, label: string) => void;
  onStop: () => void;
  onSaveTopaz: (face: boolean) => void;
  undoCount: number;
  onUndo: () => void;
}) {
  const [quick, setQuick] = useState('');
  const [keepFace, setKeepFace] = useState(true);
  const [keepForeground, setKeepForeground] = useState(false);
  const [topazFace, setTopazFace] = useState(true);
  const [creativity, setCreativity] = useState(3);
  const [light, setLight] = useState(0);
  const [lightFrom, setLightFrom] = useState<(typeof LIGHT_DIRECTIONS)[number]['id']>('Left Light');
  const [retouch, setRetouch] = useState({ skinSmooth: true, blemishes: true, teeth: false, underEye: false, evenTan: false });
  const [background, setBackground] = useState<BackgroundChoice>(BACKGROUND_CHOICES[0]);
  const [scene, setScene] = useState('');
  const [saved, setSaved] = useState<SavedBackground[] | null>(null);
  const [sky, setSky] = useState(SKY_PRESETS[0].prompt);
  const [grow, setGrow] = useState<(typeof OUTPAINT_DIRECTIONS)[number]['id']>('all');
  const [amount, setAmount] = useState<(typeof OUTPAINT_AMOUNTS)[number]['id']>(50);
  const [portrait, setPortrait] = useState(PORTRAIT_PRESETS[0].prompt);
  const upload = useRef<HTMLInputElement>(null);
  const info = AI_TOOLS.find((entry) => entry.id === tool)!;
  const needsMask = MASK_TOOLS.has(tool);

  useEffect(() => {
    if (tool !== 'bakgrunnur' || saved !== null) return;
    let gone = false;
    listBackgrounds().then((list) => { if (!gone) setSaved(list); }).catch(() => { if (!gone) setSaved([]); });
    return () => { gone = true; };
  }, [tool, saved]);

  async function addOwn(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const entry = await addBackground(file);
      setSaved((list) => [entry, ...(list ?? [])]);
      setBackground({ id: entry.id, label: entry.name, kind: 'image', image: entry.blob, swatch: '' });
    } catch {
      // Myndin opnaðist ekki; listinn er óbreyttur.
    }
  }

  const run = (label: string, build: (mask: () => Promise<Blob>) => Promise<AiRequest> | AiRequest, off = false) => (
    <button type="button" className={styles.primary} disabled={!!busy || off} onClick={() => onRun(async (mask) => build(mask), toolNames[tool])}>
      <Play size={16} aria-hidden="true" /> {label} · {info.wait}
    </button>
  );
  const chip = (label: string, on: boolean, pick: () => void, key = label) => (
    <button type="button" key={key} aria-pressed={on} onClick={pick}>{label}</button>
  );

  return (
    <>
      <div className={`${styles.brushes} ${styles.tools}`}>
        {AI_TOOLS.map((entry) => (
          <button type="button" key={entry.id} title={entry.hint} aria-pressed={tool === entry.id} disabled={!!busy} onClick={() => onTool(entry.id)}>{entry.label}</button>
        ))}
      </div>
      <p className={styles.tip}>{info.hint}.</p>

      {needsMask && (
        <>
          <p className={styles.hint}>Málaðu á myndina yfir {tool === 'himinn' ? 'himininn' : 'það sem á að hverfa'}.</p>
          <Size size={size} onSize={onSize} />
          <button type="button" disabled={!maskPainted || !!busy} onClick={onClearMask}><Eraser size={16} aria-hidden="true" /> Hreinsa málun</button>
        </>
      )}

      {tool === 'vidgerd' && run('Gera við', () => ({ tool: 'vidgerd' }))}
      {tool === 'litun' && run('Lita', () => ({ tool: 'litun' }))}
      {tool === 'fjarlaegja' && run('Fjarlægja', async (mask) => ({ tool: 'fjarlaegja', mask: await mask() }), !maskPainted)}

      {tool === 'himinn' && (
        <>
          <div className={styles.choices}>{SKY_PRESETS.map((entry) => chip(entry.label, sky === entry.prompt, () => setSky(entry.prompt)))}</div>
          {run('Skipta um himin', async (mask) => ({ tool: 'himinn', prompt: sky, mask: await mask() }), !maskPainted)}
        </>
      )}

      {tool === 'bakgrunnur' && (
        <>
          <div className={styles.choices}>
            {BACKGROUND_CHOICES.map((entry) => chip(entry.label, background.id === entry.id, () => setBackground(entry), entry.id))}
            {(saved ?? []).map((entry) => chip(entry.name, background.id === entry.id, () => setBackground({ id: entry.id, label: entry.name, kind: 'image', image: entry.blob, swatch: '' }), entry.id))}
            {chip('Lýsa sjálfur', background.id === 'custom', () => setBackground({ id: 'custom', label: 'Eigin lýsing', kind: 'scene', swatch: '' }), 'custom')}
          </div>
          {background.id === 'custom' && (
            <textarea className={styles.prompt} rows={2} value={scene} placeholder="Lýstu bakgrunninum á ensku, t.d. a sunny beach at sunset" onChange={(event) => setScene(event.target.value)} />
          )}
          <div className={styles.toggles}>
            <button type="button" onClick={() => upload.current?.click()}>Eigin bakgrunnsmynd</button>
            {background.kind === 'image' && (
              <button type="button" onClick={() => {
                void removeBackground(background.id).catch(() => {});
                setSaved((list) => (list ?? []).filter((entry) => entry.id !== background.id));
                setBackground(BACKGROUND_CHOICES[0]);
              }}><Trash2 size={16} aria-hidden="true" /> Taka úr lista</button>
            )}
          </div>
          <input ref={upload} type="file" accept="image/*" hidden onChange={addOwn} />
          {run('Skipta um bakgrunn', () => ({ tool: 'bakgrunnur', choice: background, prompt: background.id === 'custom' ? scene : undefined }), background.id === 'custom' && !scene.trim())}
        </>
      )}

      {tool === 'hradbreyta' && (
        <>
          <textarea className={styles.prompt} rows={2} value={quick} placeholder="Segðu á ensku hvað á að breyta" onChange={(event) => setQuick(event.target.value)} />
          <div className={styles.choices}>
            {QUICK_EDITS.map((entry) => chip(entry.label, quick === entry.prompt, () => { setQuick(entry.prompt); setKeepForeground(entry.keepForeground === true); }))}
          </div>
          <div className={styles.toggles}>
            {chip('Halda andliti', keepFace, () => setKeepFace(!keepFace))}
            {chip('Forgrunnur úr frumriti', keepForeground, () => setKeepForeground(!keepForeground))}
          </div>
          {run('Breyta', () => ({ tool: 'hradbreyta', prompt: quick, preserveFace: keepFace, keepForeground }), !quick.trim())}
        </>
      )}

      {tool === 'endurljos' && (
        <>
          <div className={styles.choices}>{LIGHT_PRESETS.map((entry, index) => chip(entry.label, light === index, () => setLight(index)))}</div>
          <div className={styles.switcher} role="group" aria-label="Hvaðan ljósið kemur">
            {LIGHT_DIRECTIONS.map((entry) => chip(entry.label, lightFrom === entry.id, () => setLightFrom(entry.id), entry.id))}
          </div>
          {run('Lýsa upp á nýtt', () => ({ tool: 'endurljos', prompt: LIGHT_PRESETS[light].prompt, light: lightFrom }))}
        </>
      )}

      {tool === 'andlitsfegrun' && (
        <>
          <div className={styles.choices}>
            {RETOUCH_OPTIONS.filter((entry) => entry.id in retouch).map((entry) => {
              const id = entry.id as keyof typeof retouch;
              return chip(entry.label, retouch[id], () => setRetouch({ ...retouch, [id]: !retouch[id] }), entry.id);
            })}
          </div>
          {run('Fegra andlit', () => ({ tool: 'andlitsfegrun', options: retouch }), !Object.values(retouch).some(Boolean))}
        </>
      )}

      {tool === 'topaz' && (
        <>
          <div className={styles.toggles}>{chip('Laga andlit líka', topazFace, () => setTopazFace(!topazFace))}</div>
          {run('Skerpa með Topaz', () => ({ tool: 'topaz', face: topazFace }))}
          <button type="button" disabled={!!busy} onClick={() => onSaveTopaz(topazFace)}><Download size={16} aria-hidden="true" /> Vista beint í 2× upplausn · {info.wait}</button>
        </>
      )}

      {tool === 'clarity' && (
        <>
          <div className={styles.switcher} role="group" aria-label="Hversu mikið má bæta við">
            {([[1, 'Varlega'], [3, 'Hóflegt'], [6, 'Meira']] as const).map(([value, label]) => chip(label, creativity === value, () => setCreativity(value)))}
          </div>
          {run('Bæta við smáatriðum', () => ({ tool: 'clarity', creativity }))}
        </>
      )}

      {tool === 'utvikka' && (
        <>
          <div className={styles.choices}>{OUTPAINT_DIRECTIONS.map((entry) => chip(entry.label, grow === entry.id, () => setGrow(entry.id), entry.id))}</div>
          <div className={styles.switcher} role="group" aria-label="Hversu mikið">
            {OUTPAINT_AMOUNTS.map((entry) => chip(entry.label, amount === entry.id, () => setAmount(entry.id), String(entry.id)))}
          </div>
          {run('Stækka rammann', () => ({ tool: 'utvikka', direction: grow, amount, prompt: '' }))}
        </>
      )}

      {tool === 'andlit' && (
        <>
          <div className={styles.choices}>{PORTRAIT_PRESETS.map((entry) => chip(entry.label, portrait === entry.prompt, () => setPortrait(entry.prompt)))}</div>
          <textarea className={styles.prompt} rows={2} value={portrait} onChange={(event) => setPortrait(event.target.value)} />
          {run('Búa til mynd', () => ({ tool: 'andlit', prompt: portrait }), !portrait.trim())}
        </>
      )}

      {busy ? (
        <>
          <p role="status">{busy}</p>
          <button type="button" onClick={onStop}>Hætta að bíða</button>
        </>
      ) : (
        <p className={styles.hint}>Hver keyrsla er greitt kall á Replicate. Útkoman kemur í stað myndarinnar og stillingar þínar fylgja með inn í hana.</p>
      )}
      <button type="button" disabled={!undoCount || !!busy} onClick={onUndo}>Afturkalla síðustu gervigreind{undoCount > 1 ? ` (${undoCount})` : ''}</button>
    </>
  );
}

function Size({ size, onSize }: { size: number; onSize: (size: number) => void }) {
  return (
    <label className={styles.slider}>
      <span className={styles.sliderName}>Stærð pensils</span>
      <input aria-label="Stærð pensils" type="range" min={2} max={60} value={size} style={{ '--lo': 0, '--hi': (size - 2) / 58, '--zero': 0 } as React.CSSProperties} onChange={(event) => onSize(event.target.valueAsNumber)} />
      <span className={styles.sliderValue}><output aria-hidden="true">{size}</output></span>
    </label>
  );
}
