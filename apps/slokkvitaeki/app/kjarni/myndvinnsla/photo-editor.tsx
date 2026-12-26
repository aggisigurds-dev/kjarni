'use client';

import { ArrowLeft, ArrowRightLeft, ImagePlus, ScanFace, PersonStanding, Pipette, Undo2, Download, ScanLine, Move, Minimize2, Maximize2, Eraser, SlidersHorizontal, Eye, Plus, Minus, RotateCcw, Send, ChevronDown, PanelRightClose, PanelRightOpen, Waves, Bandage, Stamp, Sun, Moon, Diamond, Contrast, History, Redo2, Crosshair, Sparkles, Brush as BrushIcon } from 'lucide-react';
import { type ChangeEvent, type CSSProperties, type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { addToStaging } from '../artcraft/artcraftStaging';
import { bodyDisplacementField, normalizeTune, tuneIsIdentity, type BodyFrame, type BodyTune, type BustStyle, type SilhouetteMask } from '../artcraft/likami/bodyWarp';
import { BRUSH_TABS, ZERO_BODY, bodyTuneFromValues, type BodyValues } from '../artcraft/mota/tools';
import { useStagedSource } from '../artcraft/useStagedSource';
import { createBodyDetector } from './body-detector';
import { guidesFor, manualFrame, moveHandle } from './body-guides';
import { createFaceDetector } from './face-detector';
import { GuideOverlay } from './guide-overlay';
import { exportFullResolutionPng } from './png-export';
import { emptyMask, maskFromSilhouette, paintMask } from './regions';
import { regionSource, addWarp, applyBrush, type Brush, type Color, createRenderer, emptyWarp, faceControls, faceRegions, type FaceSettings, initialFace, initialLook, initialSkin, type Look, lookControls, type LookSettings, type Point, type RegionMask, skinControls, type SkinSettings, WARP_GRID } from './reshape';
import { eyeSpots, fixRedEyes } from './red-eye';
import { createRetouchLayer, type Pixel, type RetouchLayer, type RetouchTool } from './retouch-layer';
import { createSegmenter } from './segmenter';
import { topazFullResolution } from '../artcraft/mota/ai';
import { MASK_TOOLS, type AiToolId } from '../artcraft/mota/aiPresets';
import { runSmart, smartErrorText, uploadCopy, type AiRequest } from './smart';
import { MaskOverlay, SmartPanel, type MaskHandle } from './smart-panel';
import { useZoom } from './use-zoom';
import { MAX_ZOOM, MIN_ZOOM, fitInside } from './zoom';
import styles from './photo-editor.module.css';

const brushes: Record<Brush, string> = {
  push: 'Ýta',
  pinch: 'Minnka',
  expand: 'Stækka',
  restore: 'Laga til baka',
};

const brushIcons = { push: Move, pinch: Minimize2, expand: Maximize2, restore: Eraser };

const bodyControls = {
  slim: 'Lögun',
  auto: 'Sjálfvirkt',
  sculpt: 'Sníða',
  waist: 'Mitti',
  hips: 'Mjaðmir',
  bust: 'Brjóst',
  shoulders: 'Axlir',
  arms: 'Hendur',
  thighs: 'Læri',
  legs: 'Lengd',
  head: 'Höfuð',
} as const;

type BodyControl = keyof typeof bodyControls;
const initialBody: Record<BodyControl, number> = {
  slim: 0, auto: 0, sculpt: 0, waist: 0, hips: 0, bust: 0,
  shoulders: 0, arms: 0, thighs: 0, legs: 0, head: 0,
};

function bodyTune(edits: Record<BodyControl, number>) {
  return bodyTuneFromValues({ ...ZERO_BODY, ...edits } as BodyValues);
}

const peak = (field: Float32Array) => field.reduce((most, value) => Math.max(most, Math.abs(value)), 0);

/** Sameiginlega vélin ver handleggi svo þeir dragist ekki með búknum. Liggi hendur
 *  við mittið (hendur á mjöðmum) eða við axlir kæfir vörnin sleðann alveg; þá er
 *  það band reiknað án varnarinnar svo Mitti og Axlir geri alltaf eitthvað. */
function poseWarp(frame: BodyFrame, tune: BodyTune, aspect: number) {
  const none = normalizeTune({});
  const rest = { ...tune, waist: 0, shoulders: 0 };
  const bare = { ...frame, arms: undefined };
  let field = tuneIsIdentity(rest) ? emptyWarp() : bodyDisplacementField(frame, rest, aspect);
  if (tune.shoulders) field = addWarp(field, bodyDisplacementField(bare, { ...none, shoulders: tune.shoulders }, aspect));
  if (tune.waist) {
    const only = { ...none, waist: tune.waist };
    const guarded = bodyDisplacementField(frame, only, aspect);
    const open = bodyDisplacementField(bare, only, aspect);
    field = addWarp(field, peak(guarded) < 0.5 * peak(open) ? open : guarded);
  }
  return field;
}

function bodyToolDisabled(id: BodyControl, frame: BodyFrame) {
  return (
    (id === 'legs' && !frame.legs) ||
    (id === 'head' && !frame.head) ||
    (id === 'arms' && !frame.arms?.length) ||
    (id === 'thighs' && !frame.thighs)
  );
}

type FaceStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';
type BodyStatus = FaceStatus;
type BodyPanel = 'sliders' | 'brush';
type Mode = 'body' | 'face' | 'skin' | 'look' | 'retouch' | 'smart';

const retouchIcons: Record<RetouchTool, typeof Waves> = { smooth: Waves, heal: Bandage, clone: Stamp, lighten: Sun, darken: Moon, sharpen: Diamond, contrast: Contrast, restore: History };
const retouchTools = BRUSH_TABS.lagfaera as Array<{ id: RetouchTool; label: string; hint: string }>;
type LookTarget = 'all' | 'person' | 'surround';
type MaskTool = 'add' | 'remove' | null;

const lookTargets: Record<LookTarget, string> = { all: 'Öll myndin', person: 'Manneskjan', surround: 'Umhverfið' };
const bustStyles: Record<BustStyle, string> = { lite: 'Létt', normal: 'Venjulegt', plus: 'Plús' };
const guideHints: Partial<Record<BodyControl, string>> = {
  bust: 'Dragðu hringina á brjóstin og litla punktinn til að stilla stærðina.',
  head: 'Dragðu hringinn á höfuðið og litla punktinn til að stilla stærðina.',
  arms: 'Dragðu punktana á öxl, olnboga og úlnlið.',
  legs: 'Dragðu efri línuna að klofi og þá neðri að ökklum.',
};
/** Næstu skref í ArtCraft: unnin mynd fer beint áfram, án þess að vista og sækja aftur. */
const destinations = [
  ['Upplyfting (skerpa og stækka með gervigreind)', '/kjarni/artcraft/upplyfting'],
  ['Andlitsfegrun', '/kjarni/artcraft/andlitsfegrun'],
  ['Endurljós', '/kjarni/artcraft/endurljos'],
  ['Fjarlægja bakgrunn', '/kjarni/artcraft/bakgrunnur'],
  ['Fjarlægja hlut', '/kjarni/artcraft/fjarlaegjahlut'],
  ['Sviðsmynd', '/kjarni/artcraft/svidsmynd'],
  ['Breyta mynd', '/kjarni/artcraft/breyta'],
  ['Útvíkka', '/kjarni/artcraft/utvikka'],
  ['Skýjahreyfi V3 (mynd í myndband, keðja)', '/kjarni/artcraft/skyjahreyfi-v3'],
  ['Skýjahreyfi V2 (mynd í myndband)', '/kjarni/artcraft/skyjahreyfi-v2'],
  ['Skýjahreyfimynd (mynd í myndband)', '/kjarni/artcraft/skyjahreyfimynd'],
  ['Móta (ritill)', '/kjarni/artcraft/mota'],
] as const;

function cloneMask(mask: RegionMask): RegionMask {
  return { ...mask, data: mask.data.slice() };
}

export function PhotoEditor() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const brushRing = useRef<HTMLSpanElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const renderer = useRef<ReturnType<typeof createRenderer> | null>(null);
  const faceDetector = useRef<ReturnType<typeof createFaceDetector> | null>(null);
  const bodyDetector = useRef<ReturnType<typeof createBodyDetector> | null>(null);
  const [originalWarp] = useState(emptyWarp);
  const warp = useRef(originalWarp);
  const bodyField = useRef<Float32Array>(emptyWarp());
  const history = useRef<ReturnType<typeof emptyWarp>[]>([]);
  const activeStroke = useRef<{ id: number; point: Point; last: Point; started: boolean; time: number; maskBefore?: { mask: RegionMask | null; edited: boolean } } | null>(null);
  const strokeLoop = useRef(0);
  const segmenter = useRef<ReturnType<typeof createSegmenter> | null>(null);
  const silhouette = useRef<SilhouetteMask | null>(null);
  const mask = useRef<RegionMask | null>(null);
  const detectedMask = useRef<RegionMask | null>(null);
  const lastField = useRef<Float32Array>(emptyWarp());
  const loadId = useRef(0);
  const selectionId = useRef(0);
  const animation = useRef(0);

  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [filename, setFilename] = useState('');
  const [mode, setMode] = useState<Mode>('body');
  const [bodyPanel, setBodyPanel] = useState<BodyPanel>('sliders');
  const [bodyControl, setBodyControl] = useState<BodyControl>('waist');
  const [bodyEdits, setBodyEdits] = useState(initialBody);
  const [bodyFrame, setBodyFrame] = useState<BodyFrame | null>(null);
  const [detectedFrame, setDetectedFrame] = useState<BodyFrame | null>(null);
  const [manualBody, setManualBody] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [draggingGuide, setDraggingGuide] = useState(false);
  const [box, setBox] = useState({ left: 0, top: 0, width: 0, height: 0 });
  const [look, setLook] = useState<Look>({ person: initialLook, surround: initialLook });
  const [lookTarget, setLookTarget] = useState<LookTarget>('all');
  const [lookControl, setLookControl] = useState<keyof LookSettings>('sharp');
  const [segmentStatus, setSegmentStatus] = useState<'idle' | 'loading' | 'done' | 'failed'>('idle');
  const [maskState, setMaskState] = useState({ person: false, skin: false, edited: false });
  const [autoSkin, setAutoSkin] = useState<Color | null>(null);
  const [showSelection, setShowSelection] = useState(false);
  const [maskTool, setMaskTool] = useState<MaskTool>(null);
  const [sending, setSending] = useState(false);
  const [bodyStatus, setBodyStatus] = useState<BodyStatus>('idle');
  const [faceControl, setFaceControl] = useState<keyof FaceSettings>('eyes');
  const [skinControl, setSkinControl] = useState<keyof SkinSettings>('tan');
  const [brush, setBrush] = useState<Brush>('push');
  const [size, setSize] = useState(22);
  const [strength, setStrength] = useState(40);
  const [undoCount, setUndoCount] = useState(0);
  const [before, setBefore] = useState(false);
  const compare = useRef<{ was: boolean; at: number } | null>(null);
  const [faces, setFaces] = useState<Point[][]>([]);
  const [person, setPerson] = useState(0);
  const [faceEdits, setFaceEdits] = useState<FaceSettings[]>([]);
  const [faceStatus, setFaceStatus] = useState<FaceStatus>('idle');
  const [redEye, setRedEye] = useState<'idle' | 'working' | 'done' | 'none' | 'failed'>('idle');
  const beforeRedEye = useRef<HTMLImageElement | null>(null);
  const beforeRedEyeLayer = useRef<RetouchLayer | null>(null);
  /** Lagfæringarlagið (burstar á dílum). Verður til þegar Lagfæra er opnað í fyrsta sinn. */
  const retouch = useRef<RetouchLayer | null>(null);
  const [layerKey, setLayerKey] = useState(0);
  const [retouchTool, setRetouchTool] = useState<RetouchTool>('smooth');
  const [pickingClone, setPickingClone] = useState(false);
  const [, setRetouchVersion] = useState(0);
  /** Snjallt: gervigreindartólin. Hver útkoma kemur í stað myndarinnar; fyrri myndir geymast til afturköllunar. */
  const [smartTool, setSmartTool] = useState<AiToolId>('vidgerd');
  const [busy, setBusy] = useState<string | null>(null);
  const [maskPainted, setMaskPainted] = useState(false);
  const [smartUndo, setSmartUndo] = useState(0);
  const smartRun = useRef(0);
  const smartHistory = useRef<Blob[]>([]);
  const smartAlpha = useRef(false);
  const maskLayer = useRef<MaskHandle>(null);
  const smartMasking = mode === 'smart' && MASK_TOOLS.has(smartTool) && !busy;
  const [skinSample, setSkinSample] = useState<Color | null>(null);
  const [skinSettings, setSkinSettings] = useState<SkinSettings>(initialSkin);
  const [pickingSkin, setPickingSkin] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [panelHidden, setPanelHidden] = useState(false);

  const faceSettings = faceEdits[person] ?? initialFace;
  const aspect = image ? image.naturalWidth / image.naturalHeight : 1;
  const skinReference = skinSample ?? autoSkin;
  const painting = mode === 'retouch' || smartMasking || (mode === 'body' ? bodyPanel === 'brush' : (mode === 'skin' || mode === 'look') && maskTool !== null);
  /** Upprunalega myndin fyrir „Fyrir“ þegar dílunum sjálfum hefur verið breytt. */
  const pristine = beforeRedEye.current ?? (retouch.current?.canUndo ? image : null);
  const show: 0 | 1 | 2 = (showSelection || maskTool) && !before ? (mode === 'skin' ? 1 : mode === 'look' ? 2 : 0) : 0;
  const poseField = useMemo((): Float32Array => {
    // Meðan punktur er dreginn sést upprunalega myndin; sviðið er reiknað þegar sleppt er.
    if (draggingGuide) return lastField.current;
    let field = emptyWarp();
    if (bodyFrame && image) {
      const tune = bodyTune(bodyEdits);
      if (!tuneIsIdentity(tune)) field = poseWarp(bodyFrame, tune, image.naturalWidth / image.naturalHeight);
    }
    lastField.current = field;
    return field;
  }, [bodyFrame, bodyEdits, image, draggingGuide]);
  const guides = useMemo(() => {
    if (!bodyFrame || !image) return null;
    // Sjálfvirkt á enga eigin punkta: það sýnir búkinn eins og Lögun.
    return guidesFor(bodyControl === 'auto' ? 'slim' : bodyControl, bodyFrame, image.naturalWidth / image.naturalHeight);
  }, [bodyFrame, bodyControl, image]);
  const drawState = { before: before || draggingGuide, faces, faceEdits, skinReference, skinSettings, look, show };
  const currentDraw = useRef(drawState);

  function liveWarp() {
    return addWarp(warp.current, bodyField.current);
  }

  function scheduleDraw() {
    if (animation.current) return;
    animation.current = requestAnimationFrame(() => {
      animation.current = 0;
      const settings = currentDraw.current;
      const skin = settings.skinReference ? { sample: settings.skinReference, settings: settings.skinSettings } : undefined;
      renderer.current?.draw(liveWarp(), getRegions(settings.faces, settings.faceEdits), settings.before, skin, settings.look, settings.show);
    });
  }

  function applyMask(next: RegionMask | null, detected = false) {
    mask.current = next;
    if (detected) detectedMask.current = next ? cloneMask(next) : null;
    renderer.current?.setMask(next);
    setMaskState({ person: !!next?.person, skin: !!next?.skin, edited: !detected && !!next });
    scheduleDraw();
  }

  useEffect(() => {
    bodyField.current = poseField;
    scheduleDraw();
  }, [poseField]);

  useEffect(() => {
    currentDraw.current = drawState;
    scheduleDraw();
  }, [before, draggingGuide, faceEdits, faces, skinReference, skinSettings, look, show]);

  // Striginn fyllir sviðið í réttum hlutföllum og punktalagið fylgir honum.
  useEffect(() => {
    const target = canvas.current;
    const area = viewport.current;
    if (!image || !target || !area) return;
    const measure = () => {
      const fit = fitInside(image.naturalWidth / image.naturalHeight, area.clientWidth, area.clientHeight);
      target.style.width = fit.width + 'px';
      target.style.height = fit.height + 'px';
      setBox({ left: target.offsetLeft, top: target.offsetTop, width: fit.width, height: fit.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [image]);

  useEffect(() => {
    if (!image || !canvas.current) return;
    try {
      const target = canvas.current;
      // Á tölvu er forskoðunin skarpari svo aðdráttur sýni smáatriði; sími heldur léttari striga.
      const longest = window.matchMedia('(pointer: fine)').matches ? 2000 : 1200;
      const scale = Math.min(1, longest / Math.max(image.naturalWidth, image.naturalHeight));
      target.width = Math.max(1, Math.round(image.naturalWidth * scale));
      target.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const preview = createRenderer(target, image, false, retouch.current?.canvas);
      renderer.current = preview;
      preview.setMask(mask.current);
      scheduleDraw();
      return () => {
        preview.destroy();
        renderer.current = null;
        cancelAnimationFrame(animation.current);
        animation.current = 0;
      };
    } catch (problem) {
      console.error(problem);
      setError('Vafrinn gat ekki birt myndina. Prófaðu minni mynd eða annan vafra með WebGL.');
    }
  }, [image, layerKey]);

  // Ný mynd (eða rauð augu endurheimt) með Lagfæra opið: burstarnir þurfa lag fyrir þá mynd.
  useEffect(() => {
    if (mode !== 'retouch' || !image || retouch.current) return;
    try {
      retouch.current = createRetouchLayer(image);
      setLayerKey((key) => key + 1);
    } catch {
      setError('Myndin er of stór fyrir lagfæringarburstana í þessum vafra.');
    }
  }, [mode, image]);

  useEffect(() => () => {
    loadId.current++;
    selectionId.current++;
    const facesPending = faceDetector.current;
    faceDetector.current = null;
    void facesPending?.then((instance) => instance.close()).catch(() => {});
    const bodyPending = bodyDetector.current;
    bodyDetector.current = null;
    void bodyPending?.then((instance) => instance.close()).catch(() => {});
    const segmentPending = segmenter.current;
    segmenter.current = null;
    void segmentPending?.then((instance) => instance.close()).catch(() => {});
    cancelAnimationFrame(strokeLoop.current);
  }, []);

  // Húð og manneskjur: stýrir hvar húð- og myndstillingar lenda.
  useEffect(() => {
    if (!image || segmentStatus !== 'idle') return;
    setSegmentStatus('loading');
    const requestId = loadId.current;
    const pending = segmenter.current ?? createSegmenter();
    segmenter.current = pending;
    void pending.then((instance) => {
      if (requestId !== loadId.current) return;
      const found = instance.segment(image);
      if (!found) throw new Error('no segmentation');
      applyMask(found.mask, true);
      setAutoSkin(found.skinColor);
      setSegmentStatus('done');
    }).catch(() => {
      if (segmenter.current === pending) segmenter.current = null;
      if (requestId !== loadId.current) return;
      // Varaleið: persónugríman úr líkamsgreiningunni (engin húðflokkun).
      if (!mask.current && silhouette.current) applyMask(maskFromSilhouette(silhouette.current), true);
      setSegmentStatus('failed');
    });
  }, [image, segmentStatus]);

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

  useEffect(() => {
    if (!image || bodyStatus !== 'idle') return;

    setBodyStatus('loading');
    const requestId = loadId.current;
    const pending = bodyDetector.current ?? createBodyDetector();
    bodyDetector.current = pending;
    void pending.then((instance) => {
      if (requestId !== loadId.current) return;
      const detected = instance.detect(image);
      silhouette.current = detected.silhouette;
      if (detected.silhouette && !mask.current && segmentStatus === 'failed') applyMask(maskFromSilhouette(detected.silhouette), true);
      setBodyFrame(detected.frame);
      setDetectedFrame(detected.frame);
      setBodyStatus(detected.frame ? 'ready' : 'empty');
    }).catch(() => {
      if (bodyDetector.current === pending) {
        bodyDetector.current = null;
        void pending.then((instance) => instance.close()).catch(() => {});
      }
      if (requestId === loadId.current) setBodyStatus('error');
    });
  }, [image, bodyStatus, segmentStatus]);

  useStagedSource((blob, item) => loadPhoto(blob, item.name || 'mynd'));

  function openPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void loadPhoto(file, file.name);
  }

  async function loadPhoto(file: Blob, name: string, keepSmart = false) {
    const request = ++selectionId.current;
    if (!keepSmart) {
      smartRun.current++;
      smartHistory.current = [];
      // Gegnsæ mynd má ekki fara sem JPEG (svartur bakgrunnur); sama regla og í Móta.
      smartAlpha.current = /png|webp/.test(file.type);
      setSmartUndo(0);
      setBusy(null);
    }
    const objectUrl = URL.createObjectURL(file);
    const photo = new Image();
    setError('');
    try {
      photo.src = objectUrl;
      await photo.decode();
      if (request !== selectionId.current) return;
      loadId.current++;
      warp.current = emptyWarp();
      bodyField.current = emptyWarp();
      history.current = [];
      activeStroke.current = null;
      setUndoCount(0);
      setFaces([]);
      setPerson(0);
      setFaceEdits([]);
      setBodyEdits(initialBody);
      setBodyFrame(null);
      setDetectedFrame(null);
      setManualBody(false);
      setDraggingGuide(false);
      silhouette.current = null;
      mask.current = null;
      detectedMask.current = null;
      setMaskState({ person: false, skin: false, edited: false });
      setAutoSkin(null);
      setSegmentStatus('idle');
      setLook({ person: initialLook, surround: initialLook });
      setShowSelection(false);
      setMaskTool(null);
      setBodyStatus('idle');
      setBodyPanel('sliders');
      setBodyControl('waist');
      setFaceStatus('idle');
      setRedEye('idle');
      beforeRedEye.current = null;
      beforeRedEyeLayer.current = null;
      retouch.current = null;
      setPickingClone(false);
      setSkinSample(null);
      setSkinSettings(initialSkin);
      setPickingSkin(false);
      setBefore(false);
      setFilename(name.replace(/\.[^.]+$/, ''));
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

  function brushRadius() {
    return size / 200 * Math.min(1, aspect);
  }

  /** Bendillinn er á unnu myndinni; gríman er í hnitum upprunamyndar. */
  function toSource(point: Point): Point {
    const field = liveWarp();
    const i = (Math.round(point.y * WARP_GRID) * (WARP_GRID + 1) + Math.round(point.x * WARP_GRID)) * 2;
    return { x: point.x + field[i], y: point.y + field[i + 1] };
  }

  function paintSelection(from: Point, to: Point) {
    if (!maskTool) return;
    const target = mask.current ?? emptyMask(aspect);
    if (!paintMask(target, toSource(from), toSource(to), brushRadius(), aspect, mode === 'skin' ? 'skin' : 'person', maskTool === 'add')) return;
    applyMask(target);
  }

  function resetSelection() {
    applyMask(detectedMask.current ? cloneMask(detectedMask.current) : null, true);
  }

  function toPixel(point: Point): Pixel {
    // Mótun líkama (sveigjusvið) og andlits (svæði) færa díla: burstinn á að lenda þar sem díllinn á heima.
    const source = regionSource(point, toSource(point), getRegions(faces, faceEdits));
    return { x: source.x * image!.naturalWidth, y: source.y * image!.naturalHeight };
  }

  /** Lagfæringarlagið breyttist á `area`: forskoðunin sækir dílana aftur. */
  function refreshRetouch(area: { x: number; y: number; w: number; h: number } | null | undefined) {
    if (!area) return;
    renderer.current?.reload(area);
    scheduleDraw();
  }

  function stepRetouch(redo: boolean) {
    const layer = retouch.current;
    if (!layer || !(redo ? layer.redo() : layer.undo())) return;
    renderer.current?.reload();
    scheduleDraw();
    setRetouchVersion((version) => version + 1);
  }

  function showBrush(event: PointerEvent<HTMLCanvasElement>) {
    const ring = brushRing.current;
    if (!ring) return;
    const photo = event.currentTarget.getBoundingClientRect();
    const area = stage.current!.getBoundingClientRect();
    const diameter = Math.min(photo.width, photo.height) * size / 100;
    ring.style.width = ring.style.height = diameter + 'px';
    ring.style.left = event.clientX - area.left + 'px';
    ring.style.top = event.clientY - area.top + 'px';
    ring.hidden = false;
  }

  function updateBrushSize(value: number) {
    setSize(value);
    const ring = brushRing.current;
    const photo = canvas.current?.getBoundingClientRect();
    const area = stage.current?.getBoundingClientRect();
    if (!ring || !photo || !area) return;
    const diameter = Math.min(photo.width, photo.height) * value / 100;
    ring.style.width = ring.style.height = diameter + 'px';
    ring.style.left = Math.min(area.width, Math.max(0, photo.left - area.left + photo.width / 2)) + 'px';
    ring.style.top = Math.min(area.height, Math.max(0, photo.top - area.top + photo.height / 2)) + 'px';
    ring.hidden = false;
  }

  function hideBrush() {
    if (brushRing.current) brushRing.current.hidden = true;
  }

  function remember() {
    history.current = [...history.current.slice(-24), warp.current.slice()];
    setUndoCount(history.current.length);
  }

  /** Minnka, Stækka og Laga til baka vinna meðan haldið er niðri, líka á kyrrum bendli. */
  function timedStroke() {
    const stroke = activeStroke.current;
    if (!stroke) return;
    const now = performance.now();
    const seconds = Math.min(0.1, (now - stroke.time) / 1000);
    stroke.time = now;
    applyBrush(warp.current, stroke.last, stroke.point, brushRadius(), strength / 100, brush, aspect, seconds);
    stroke.last = stroke.point;
    scheduleDraw();
    strokeLoop.current = requestAnimationFrame(timedStroke);
  }

  function startStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (mode === 'skin' && pickingSkin && renderer.current) {
      renderer.current.draw(liveWarp(), getRegions(faces, faceEdits), false);
      const color = renderer.current.sampleColor(pointerPoint(event));
      if (color) {
        setSkinSample(color);
        setPickingSkin(false);
      }
      scheduleDraw();
      return;
    }
    if (!painting || before || event.button !== 0 || activeStroke.current || !renderer.current) return;
    if (mode === 'retouch') {
      const layer = retouch.current;
      if (!layer || !image) return;
      const at = toPixel(pointerPoint(event));
      if (pickingClone || (retouchTool === 'clone' && !layer.anchor)) {
        layer.setAnchor(at);
        setPickingClone(false);
        setRetouchVersion((version) => version + 1);
        return;
      }
      showBrush(event);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Bendillinn er þegar farinn; strokið virkar samt.
      }
      const spot = pointerPoint(event);
      activeStroke.current = { id: event.pointerId, point: spot, last: spot, started: false, time: performance.now() };
      refreshRetouch(layer.begin(retouchTool, at, Math.min(image.naturalWidth, image.naturalHeight) * size / 200, strength / 100));
      return;
    }
    if (mode === 'smart') {
      showBrush(event);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Bendillinn er þegar farinn; strokið virkar samt.
      }
      const spot = pointerPoint(event);
      activeStroke.current = { id: event.pointerId, point: spot, last: spot, started: false, time: performance.now() };
      maskLayer.current?.paint(spot, spot, size / 200);
      return;
    }
    showBrush(event);
    const point = pointerPoint(event);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Bendillinn er þegar farinn (t.d. snerting sem hætti strax); strokið virkar samt.
    }
    activeStroke.current = { id: event.pointerId, point, last: point, started: false, time: performance.now() };
    if (mode !== 'body') {
      // Geymt svo klíp (annar fingur) geti tekið grímustrokið til baka; paintMask breytir grímunni á staðnum.
      activeStroke.current.maskBefore = { mask: mask.current ? cloneMask(mask.current) : null, edited: maskState.edited };
      paintSelection(point, point);
    } else if (brush !== 'push') {
      remember();
      activeStroke.current.started = true;
      strokeLoop.current = requestAnimationFrame(timedStroke);
    }
  }

  function moveStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (painting && !before && (event.pointerType === 'mouse' || activeStroke.current?.id === event.pointerId)) showBrush(event);
    const stroke = activeStroke.current;
    if (!stroke || stroke.id !== event.pointerId) return;
    const point = pointerPoint(event);
    if (mode === 'retouch') {
      refreshRetouch(retouch.current?.move(toPixel(point)));
      stroke.point = point;
      return;
    }
    if (mode === 'smart') {
      maskLayer.current?.paint(stroke.point, point, size / 200);
      stroke.point = point;
      return;
    }
    if (mode !== 'body') {
      paintSelection(stroke.point, point);
      stroke.point = point;
      return;
    }
    if (brush !== 'push') {
      stroke.point = point;
      return;
    }
    if (!stroke.started) {
      if (Math.hypot(point.x - stroke.point.x, point.y - stroke.point.y) < 0.003) return;
      remember();
      stroke.started = true;
    }
    applyBrush(warp.current, stroke.point, point, brushRadius(), strength / 100, brush, aspect);
    scheduleDraw();
    stroke.point = point;
  }

  function finishStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (activeStroke.current?.id === event.pointerId) {
      if (mode === 'retouch' && retouch.current?.end()) setRetouchVersion((version) => version + 1);
      activeStroke.current = null;
      cancelAnimationFrame(strokeLoop.current);
      hideBrush();
    }
  }

  /** Annar fingur kom á skjáinn: strokið sem sá fyrri byrjaði á er tekið til baka. */
  function abortStroke() {
    const stroke = activeStroke.current;
    if (!stroke) return;
    activeStroke.current = null;
    cancelAnimationFrame(strokeLoop.current);
    hideBrush();
    if (stroke.started && mode === 'body') undoBody();
    if (mode === 'retouch') refreshRetouch(retouch.current?.cancel());
    if (stroke.maskBefore) {
      const { mask: previous, edited } = stroke.maskBefore;
      mask.current = previous;
      renderer.current?.setMask(previous);
      setMaskState({ person: !!previous?.person, skin: !!previous?.skin, edited });
      scheduleDraw();
    }
  }

  const { zoom, zoomBy, reset: resetZoom } = useZoom(stage, viewport, {
    active: !!image,
    dragPans: () => !painting && !pickingClone && !(mode === 'skin' && pickingSkin),
    onGesture: abortStroke,
  });

  useEffect(() => { resetZoom(); }, [image, resetZoom]);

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

  /** Tekur rauða litinn úr augum allra greindra andlita. Myndin sjálf er leiðrétt (í fullri
   * upplausn) og sett inn í staðinn, svo allar aðrar stillingar haldast og leggjast ofan á. */
  async function removeRedEyes() {
    if (!image || !faces.length) return;
    // Sé önnur mynd opnuð á meðan má eldri myndin ekki koma aftur í stað þeirrar nýju.
    const requestId = loadId.current;
    const stale = () => requestId !== loadId.current;
    setRedEye('working');
    try {
      const width = image.naturalWidth;
      const height = image.naturalHeight;
      const sheet = document.createElement('canvas');
      sheet.width = width;
      sheet.height = height;
      const context = sheet.getContext('2d', { willReadFrequently: true })!;
      // Lagfæringar sem þegar eru komnar fylgja með inn í leiðréttu myndina.
      context.drawImage(retouch.current?.canvas ?? image, 0, 0);
      let changed = 0;
      for (const spot of eyeSpots(faces, width, height)) {
        const left = Math.max(0, Math.floor(spot.x - spot.radius));
        const top = Math.max(0, Math.floor(spot.y - spot.radius));
        const w = Math.min(width, Math.ceil(spot.x + spot.radius) + 1) - left;
        const h = Math.min(height, Math.ceil(spot.y + spot.radius) + 1) - top;
        if (w <= 0 || h <= 0) continue;
        const pixels = context.getImageData(left, top, w, h);
        const fixed = fixRedEyes(pixels.data, w, h, [{ x: spot.x - left, y: spot.y - top, radius: spot.radius }]);
        if (fixed) context.putImageData(pixels, left, top);
        changed += fixed;
      }
      if (!changed) {
        setRedEye('none');
        return;
      }
      const blob = await new Promise<Blob | null>((resolve) => sheet.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('no blob');
      const url = URL.createObjectURL(blob);
      try {
        const next = new Image();
        next.src = url;
        await next.decode();
        if (stale()) return;
        if (!beforeRedEye.current) {
          beforeRedEye.current = image;
          beforeRedEyeLayer.current = retouch.current;
        }
        retouch.current = null;
        setImage(next);
        setRedEye('done');
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      if (!stale()) setRedEye('failed');
    }
  }

  function restoreRedEyes() {
    if (!beforeRedEye.current) return;
    retouch.current = beforeRedEyeLayer.current;
    beforeRedEyeLayer.current = null;
    setImage(beforeRedEye.current);
    beforeRedEye.current = null;
    setRedEye('idle');
  }

  function changeLook(value: number) {
    setLook((previous) => ({
      person: lookTarget === 'surround' ? previous.person : { ...previous.person, [lookControl]: value },
      surround: lookTarget === 'person' ? previous.surround : { ...previous.surround, [lookControl]: value },
    }));
  }

  function changeMode(next: Mode) {
    if (next === 'retouch' && image && !retouch.current) {
      try {
        retouch.current = createRetouchLayer(image);
        setLayerKey((key) => key + 1);
      } catch {
        setError('Myndin er of stór fyrir lagfæringarburstana í þessum vafra.');
        return;
      }
    }
    setMode(next);
    setBefore(false);
    setMaskTool(null);
    setPickingSkin(false);
    setPickingClone(false);
    hideBrush();
  }

  function renderPhoto() {
    const skin = skinReference ? { sample: skinReference, settings: skinSettings } : undefined;
    return exportFullResolutionPng(image!, liveWarp(), getRegions(faces, faceEdits), skin, look, mask.current, retouch.current?.canvas);
  }

  /** Keyrir gervigreindartól á myndinni eins og hún er núna (með öllum stillingum bökuðum inn). */
  async function runSmartTool(build: (mask: () => Promise<Blob>) => Promise<AiRequest>, label: string) {
    if (busy || !image) return;
    const run = ++smartRun.current;
    const stopped = () => smartRun.current !== run;
    setBusy(`${label}…`);
    setError('');
    try {
      const request = await build(() => {
        if (!maskLayer.current) throw new Error('Málaðu fyrst yfir svæðið.');
        return maskLayer.current.toBlob(image.naturalWidth, image.naturalHeight);
      });
      const baked = await renderPhoto();
      const result = await runSmart(request, await uploadCopy(baked, smartAlpha.current), (text) => setBusy(text), stopped);
      if (!result || stopped()) return;
      smartHistory.current = [...smartHistory.current.slice(-4), baked];
      if (result.alpha) smartAlpha.current = true;
      await loadPhoto(result.blob, `${filename || 'mynd'}.png`, true);
      setSmartUndo(smartHistory.current.length);
    } catch (problem) {
      if (!stopped()) setError(smartErrorText(problem, label));
    } finally {
      if (!stopped()) setBusy(null);
    }
  }

  async function undoSmart() {
    const previous = smartHistory.current.pop();
    if (!previous) return;
    setSmartUndo(smartHistory.current.length);
    await loadPhoto(previous, `${filename || 'mynd'}.png`, true);
  }

  /** Topaz í fullri tvöfaldri upplausn, vistað beint án þess að myndin í ritlinum breytist. */
  async function saveTopaz(face: boolean) {
    if (busy || !image) return;
    const run = ++smartRun.current;
    const stopped = () => smartRun.current !== run;
    setBusy('Topaz…');
    setError('');
    try {
      const blob = await topazFullResolution(await uploadCopy(await renderPhoto(), smartAlpha.current), face, (text) => { if (!stopped()) setBusy(text); });
      if (stopped()) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${filename || 'mynd'}-topaz.jpg`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (problem) {
      if (!stopped()) setError(smartErrorText(problem, 'Topaz'));
    } finally {
      if (!stopped()) setBusy(null);
    }
  }

  async function sendPhoto(path: string) {
    if (!image || !path) return;
    setSending(true);
    setError('');
    try {
      const id = await addToStaging(await renderPhoto(), { mediaType: 'image', sourceTool: 'myndvinnsla', sourceToolName: 'Myndvinnsla', name: `${filename || 'mynd'}-kjarni.png` });
      window.location.href = `${path}?use=${encodeURIComponent(id)}`;
    } catch {
      setError('Ekki tókst að senda myndina áfram. Prófaðu að vista hana og opna í hinu tólinu.');
      setSending(false);
    }
  }

  async function savePhoto() {
    if (!image || !renderer.current) return;
    setSaving(true);
    setError('');
    try {
      const blob = await renderPhoto();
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

  const guidesVisible = mode === 'body' && bodyPanel === 'sliders' && bodyStatus === 'ready' && showGuides && !before;

  return (
    <main className={styles.editor} lang="is">
      <div className={styles.shell}>
        <header className={styles.header}>
          <a className={styles.iconButton} href="/kjarni/artcraft" aria-label="Til baka í ArtCraft"><ArrowLeft size={19} /></a>
          <h1>Myndvinnsla</h1>
          <a className={styles.toolLink} href="/kjarni/myndvinnsla/andlitaskipti" aria-label="Andlitaskipti"><ArrowRightLeft size={16} aria-hidden="true" /> <span>Andlitaskipti</span></a>
          <input ref={picker} type="file" accept="image/*" onChange={openPhoto} hidden />
        </header>
        {error && <p className={styles.notice} role="alert">{error}</p>}
        {!image ? (
          <button type="button" className={styles.empty} onClick={() => picker.current?.click()}>
            <ImagePlus size={34} aria-hidden="true" />
            <strong>Velja mynd</strong>
            <span>Grenndu mitti, mótaðu mjaðmir og brjóst, eða málaðu með pensli.</span>
          </button>
        ) : (
          <div className={styles.workspace}>
            <section className={styles.preview} aria-label="Forskoðun">
              <div ref={stage} className={styles.stage} data-zoomed={zoom > 1 ? '' : undefined} data-pannable={zoom > 1 && !painting ? '' : undefined}>
                <div ref={viewport} className={styles.viewport}>
                  <canvas
                    ref={canvas}
                    className={((painting && !before) || (mode === 'skin' && pickingSkin)) ? styles.paint : undefined}
                    aria-label="Forskoðun myndar"
                    onPointerDown={startStroke}
                    onPointerMove={moveStroke}
                    onPointerLeave={hideBrush}
                    onPointerUp={finishStroke}
                    onPointerCancel={finishStroke}
                    onLostPointerCapture={finishStroke}
                  />
                  {before && pristine && box.width > 0 && (
                    <OriginalOverlay image={pristine} box={box} />
                  )}
                  {mode === 'smart' && MASK_TOOLS.has(smartTool) && !before && box.width > 0 && (
                    <MaskOverlay key={image?.src} ref={maskLayer} box={box} aspect={aspect} onPainted={setMaskPainted} />
                  )}
                  {guidesVisible && guides && box.width > 0 && (
                    <GuideOverlay
                      guides={guides}
                      box={box}
                      zoom={zoom}
                      onStart={() => setDraggingGuide(true)}
                      onMove={(id, point) => setBodyFrame((frame) => frame && moveHandle(frame, id, point, aspect))}
                      onEnd={() => setDraggingGuide(false)}
                    />
                  )}
                </div>
                <span ref={brushRing} className={styles.brushRing} aria-hidden="true" hidden />
                {before && <span className={styles.previewLabel}>Upprunaleg mynd</span>}
                {draggingGuide && <span className={styles.previewLabel}>Upprunaleg mynd — settu punktinn á réttan stað</span>}
                {mode === 'skin' && pickingSkin && <span className={styles.previewLabel}>Snertu húð á myndinni</span>}
                {mode === 'retouch' && !before && (pickingClone || (retouchTool === 'clone' && !retouch.current?.anchor)) && <span className={styles.previewLabel}>Snertu staðinn sem á að afrita frá</span>}
                {show > 0 && !pickingSkin && <span className={styles.previewLabel}>Bleikt = {show === 1 ? 'húðin sem breytist' : 'manneskjan'}</span>}
                <div className={styles.zoomBar} role="group" aria-label="Aðdráttur">
                  <button type="button" aria-label="Minnka aðdrátt" disabled={zoom <= MIN_ZOOM} onClick={() => zoomBy(1 / 1.4)}><Minus size={16} aria-hidden="true" /></button>
                  <button type="button" className={styles.zoomValue} title="Sýna alla myndina" aria-label={`Aðdráttur ${Math.round(zoom * 100)}%. Sýna alla myndina`} onClick={resetZoom}>{Math.round(zoom * 100)}%</button>
                  <button type="button" aria-label="Auka aðdrátt" disabled={zoom >= MAX_ZOOM} onClick={() => zoomBy(1.4)}><Plus size={16} aria-hidden="true" /></button>
                  <span className={styles.dimensions}>{image.naturalWidth} × {image.naturalHeight} px</span>
                </div>
              </div>
              <div className={styles.actions}>
                <button type="button" className={styles.iconButton} aria-label="Velja aðra mynd" onClick={() => picker.current?.click()}><ImagePlus size={18} /></button>
                <button
                  type="button"
                  aria-pressed={before}
                  title="Ýttu til að skipta, eða haltu niðri til að sjá upprunalegu myndina á meðan"
                  onPointerDown={(event) => {
                    if (event.button !== 0) return;
                    hideBrush();
                    compare.current = { was: before, at: performance.now() };
                    setBefore(true);
                  }}
                  onPointerUp={() => {
                    const held = compare.current;
                    if (!held) return;
                    compare.current = null;
                    // Stutt snerting skiptir eins og áður; sé haldið niðri kemur breytta myndin aftur þegar sleppt er.
                    setBefore(performance.now() - held.at > 350 ? false : !held.was);
                  }}
                  onPointerCancel={() => { if (compare.current) setBefore(compare.current.was); compare.current = null; }}
                  onPointerLeave={() => { if (compare.current) setBefore(compare.current.was); compare.current = null; }}
                  onClick={(event) => { if (event.detail === 0) { hideBrush(); setBefore(!before); } }}
                >
                  <ScanLine size={16} aria-hidden="true" /> <span>{before ? 'Eftir' : 'Fyrir'}</span>
                </button>
                <label className={styles.send}>
                  <Send size={16} aria-hidden="true" />
                  <select aria-label="Senda unnu myndina í annað tól" value="" disabled={sending || saving} onChange={(event) => void sendPhoto(event.target.value)}>
                    <option value="">{sending ? 'Sendi…' : 'Senda í…'}</option>
                    {destinations.map(([label, path]) => <option key={path} value={path}>{label}</option>)}
                  </select>
                </label>
                <button type="button" className={`${styles.iconButton} ${styles.panelToggle}`} aria-pressed={!panelHidden} aria-label={panelHidden ? 'Sýna stýringar' : 'Fela stýringar'} title={panelHidden ? 'Sýna stýringar' : 'Fela stýringar'} onClick={() => setPanelHidden(!panelHidden)}>
                  {panelHidden ? <PanelRightOpen size={18} aria-hidden="true" /> : <PanelRightClose size={18} aria-hidden="true" />}
                </button>
                <button type="button" className={styles.primary} disabled={saving || sending || !!busy} onClick={savePhoto}>
                  <Download size={16} aria-hidden="true" /> {saving ? 'Vista…' : 'Vista'}
                </button>
              </div>
            </section>

            <section className={styles.controls} aria-label="Verkfæri" data-hidden={panelHidden ? '' : undefined}>
              <div className={`${styles.switcher} ${styles.tabs}`}>
                <button type="button" aria-pressed={mode === 'body'} onClick={() => changeMode('body')}><PersonStanding size={18} aria-hidden="true" /> Líkami</button>
                <button type="button" aria-pressed={mode === 'face'} onClick={() => changeMode('face')}><ScanFace size={18} aria-hidden="true" /> Andlit</button>
                <button type="button" aria-pressed={mode === 'skin'} onClick={() => changeMode('skin')}><Pipette size={18} aria-hidden="true" /> Húð</button>
                <button type="button" aria-pressed={mode === 'look'} onClick={() => changeMode('look')}><SlidersHorizontal size={18} aria-hidden="true" /> Mynd</button>
                <button type="button" aria-pressed={mode === 'retouch'} onClick={() => changeMode('retouch')}><BrushIcon size={18} aria-hidden="true" /> Lagfæra</button>
                <button type="button" aria-pressed={mode === 'smart'} onClick={() => changeMode('smart')}><Sparkles size={18} aria-hidden="true" /> Snjallt</button>
              </div>

              <div key={mode} className={styles.panel}>
              {mode === 'body' ? (
                <>
                  <div className={styles.switcher}>
                    <button type="button" aria-pressed={bodyPanel === 'sliders'} onClick={() => { setBodyPanel('sliders'); hideBrush(); }}>Sleðar</button>
                    <button type="button" aria-pressed={bodyPanel === 'brush'} onClick={() => setBodyPanel('brush')}>Pensill</button>
                  </div>
                  {bodyPanel === 'sliders' ? (
                    <>
                      {bodyStatus === 'loading' && <p role="status">Greini líkama…</p>}
                      {bodyStatus === 'empty' && (
                        <>
                          <p role="status">Enginn búkur fannst. Þú getur sett punktana sjálfur eða notað pensilinn.</p>
                          <button type="button" onClick={() => {
                            const frame = manualFrame(aspect);
                            setBodyFrame(frame);
                            setDetectedFrame(frame);
                            setManualBody(true);
                            setShowGuides(true);
                            setBodyControl('slim');
                            setBodyStatus(frame ? 'ready' : 'empty');
                          }}>Setja punkta sjálfur</button>
                        </>
                      )}
                      {bodyStatus === 'error' && (
                        <>
                          <p role="status">Ekki tókst að hlaða líkamsgreiningu.</p>
                          <button type="button" onClick={() => setBodyStatus('idle')}>Reyna aftur</button>
                        </>
                      )}
                      {bodyStatus === 'ready' && bodyFrame && (
                        <>
                          <ControlChoices
                            controls={bodyControls}
                            selected={bodyControl}
                            onSelect={setBodyControl}
                            edited={bodyEdits}
                            disabled={{
                              legs: bodyToolDisabled('legs', bodyFrame),
                              head: bodyToolDisabled('head', bodyFrame),
                              arms: bodyToolDisabled('arms', bodyFrame),
                              thighs: bodyToolDisabled('thighs', bodyFrame),
                            }}
                          />
                          <Slider
                            bare
                            label={bodyControls[bodyControl]}
                            min={bodyControl === 'legs' || bodyControl === 'auto' ? 0 : -100}
                            max={100}
                            value={bodyEdits[bodyControl]}
                            onChange={(value) => setBodyEdits((previous) => ({ ...previous, [bodyControl]: value }))}
                          />
                          {bodyControl === 'auto' && <p className={styles.tip}>Grennir búk, mitti og mjaðmir og lengir fótleggi örlítið.</p>}
                          {bodyControl === 'bust' && (
                            <div className={styles.switcher} role="group" aria-label="Gerð brjóstamótunar">
                              {(Object.keys(bustStyles) as BustStyle[]).map((style) => (
                                <button type="button" key={style} aria-pressed={(bodyFrame.bustStyle ?? 'normal') === style} onClick={() => setBodyFrame({ ...bodyFrame, bustStyle: style })}>{bustStyles[style]}</button>
                              ))}
                            </div>
                          )}
                          <Fold title="Punktar og núllstilling" mark={bodyFrame !== detectedFrame}>
                          <div className={styles.toggles}>
                            <button type="button" aria-pressed={showGuides} onClick={() => setShowGuides(!showGuides)}><Eye size={16} aria-hidden="true" /> Punktar</button>
                            <button type="button" aria-pressed={bodyFrame.lockBackground !== false} onClick={() => setBodyFrame({ ...bodyFrame, lockBackground: bodyFrame.lockBackground === false })}>Læsa bakgrunni</button>
                          </div>
                          {showGuides && (
                            <p className={styles.hint}>
                              {manualBody ? 'Engin manneskja fannst, svo punktarnir eru ágiskun. ' : 'Punktarnir sýna hvar kerfið heldur að svæðið sé. '}
                              {guideHints[bodyControl] ?? 'Dragðu stóra punktinn á réttan stað og litlu punktana að brúnum líkamans.'}
                            </p>
                          )}
                          <div className={styles.toggles}>
                            <button type="button" disabled={bodyFrame === detectedFrame} onClick={() => setBodyFrame(detectedFrame)}><RotateCcw size={16} aria-hidden="true" /> Punktar til baka</button>
                            <button type="button" disabled={Object.values(bodyEdits).every((value) => value === 0)} onClick={() => setBodyEdits(initialBody)}>Núllstilla líkama</button>
                          </div>
                          </Fold>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <div className={styles.brushes}>
                        {(Object.keys(brushes) as Brush[]).map((tool) => {
                          const Icon = brushIcons[tool];
                          return <button type="button" key={tool} aria-pressed={brush === tool} onClick={() => setBrush(tool)}><Icon size={17} aria-hidden="true" />{brushes[tool]}</button>;
                        })}
                      </div>
                      <p className={styles.tip}>{brush === 'push' ? 'Dragðu til að ýta myndinni til.' : 'Haltu niðri á staðnum — áhrifin aukast meðan haldið er.'}</p>
                      <div className={styles.pairedSliders}>
                        <Slider label="Stærð" min={6} max={60} value={size} onChange={updateBrushSize} />
                        <Slider label="Styrkur" min={5} max={100} value={strength} onChange={setStrength} />
                      </div>
                      <button type="button" disabled={!undoCount} onClick={undoBody}><Undo2 size={16} aria-hidden="true" /> Afturkalla strok</button>
                    </>
                  )}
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
                      <ControlChoices controls={faceControls} selected={faceControl} onSelect={setFaceControl} edited={faceSettings} />
                      <Slider bare label={faceControls[faceControl]} min={-70} max={70} value={faceSettings[faceControl]} onChange={(value) => changeFace(faceControl, value)} />
                      <button type="button" disabled={Object.values(faceSettings).every((value) => value === 0)} onClick={() => {
                        setFaceEdits((previous) => previous.map((settings, index) => index === person ? initialFace : settings));
                      }}>Núllstilla andlit</button>
                      {redEye === 'done' ? (
                        <button type="button" onClick={restoreRedEyes}><Undo2 size={16} aria-hidden="true" /> Afturkalla rauð augu</button>
                      ) : (
                        <button type="button" disabled={redEye === 'working'} onClick={() => void removeRedEyes()}>
                          <Eye size={16} aria-hidden="true" /> {redEye === 'working' ? 'Laga rauð augu…' : 'Laga rauð augu'}
                        </button>
                      )}
                      {redEye === 'done' && <p role="status">Rauði liturinn var tekinn úr augunum.</p>}
                      {redEye === 'none' && <p role="status">Fann engin rauð augu í greindum andlitum.</p>}
                      {redEye === 'failed' && <p role="status">Ekki tókst að laga rauð augu í þessari mynd.</p>}
                    </>
                  )}
                </>
              ) : mode === 'smart' ? (
                <SmartPanel
                  busy={busy}
                  tool={smartTool}
                  onTool={(tool) => { setSmartTool(tool); setBefore(false); }}
                  maskPainted={maskPainted}
                  onClearMask={() => maskLayer.current?.clear()}
                  size={size}
                  onSize={updateBrushSize}
                  onRun={(build, label) => void runSmartTool(build, label)}
                  onStop={() => { smartRun.current++; setBusy(null); }}
                  onSaveTopaz={(face) => void saveTopaz(face)}
                  undoCount={smartUndo}
                  onUndo={() => void undoSmart()}
                />
              ) : mode === 'retouch' ? (
                <>
                  <div className={`${styles.brushes} ${styles.tools}`}>
                    {retouchTools.map((tool) => {
                      const Icon = retouchIcons[tool.id];
                      return <button type="button" key={tool.id} title={tool.hint} aria-pressed={retouchTool === tool.id} onClick={() => { setRetouchTool(tool.id); setPickingClone(false); }}><Icon size={17} aria-hidden="true" />{tool.label}</button>;
                    })}
                  </div>
                  <p className={styles.tip}>{retouchTools.find((tool) => tool.id === retouchTool)?.hint}. Burstinn vinnur á myndinni sjálfri, undir mótun og litastillingum.</p>
                  {retouchTool === 'clone' && (
                    <button type="button" aria-pressed={pickingClone} onClick={() => { setBefore(false); setPickingClone(!pickingClone); }}>
                      <Crosshair size={16} aria-hidden="true" /> {retouch.current?.anchor ? 'Nýr upptökustaður' : 'Velja upptökustað'}
                    </button>
                  )}
                  <div className={styles.pairedSliders}>
                    <Slider label="Stærð" min={2} max={60} value={size} onChange={updateBrushSize} />
                    <Slider label="Styrkur" min={5} max={100} value={strength} onChange={setStrength} />
                  </div>
                  <div className={styles.toggles}>
                    <button type="button" disabled={!retouch.current?.canUndo} onClick={() => stepRetouch(false)}><Undo2 size={16} aria-hidden="true" /> Afturkalla</button>
                    <button type="button" disabled={!retouch.current?.canRedo} onClick={() => stepRetouch(true)}><Redo2 size={16} aria-hidden="true" /> Endurgera</button>
                  </div>
                </>
              ) : mode === 'skin' ? (
                <>
                  {segmentStatus === 'loading' && <p role="status">Greini húð…</p>}
                  {!skinReference && segmentStatus !== 'loading' && <p className={styles.hint}>Engin húð fannst sjálfkrafa. Veldu húðviðmið og snertu svo húð á myndinni.</p>}
                  {skinReference && (
                    <>
                      <ControlChoices controls={skinControls} selected={skinControl} onSelect={setSkinControl} edited={skinSettings} />
                      <Slider bare label={skinControls[skinControl]} min={skinControl === 'even' ? 0 : -100} max={100} value={skinSettings[skinControl]} onChange={(value) => setSkinSettings({ ...skinSettings, [skinControl]: value })} />
                      {skinControl === 'texture' && <p className={styles.tip}>Til vinstri sléttir húðina, til hægri dregur fram áferðina.</p>}
                      {skinControl === 'range' && <p className={styles.tip}>Hversu ólíkur húðviðmiðinu liturinn má vera. Kveiktu á „Sýna val“ til að sjá muninn.</p>}
                    </>
                  )}
                  <Fold title="Val, húðviðmið og núllstilling" mark={maskState.edited} forceOpen={maskTool !== null || pickingSkin || showSelection}>
                  <SelectionTools
                    shown={showSelection}
                    onShow={setShowSelection}
                    tool={maskTool}
                    onTool={(tool) => { setMaskTool(tool); setPickingSkin(false); setBefore(false); }}
                    size={size}
                    onSize={updateBrushSize}
                    edited={maskState.edited}
                    onReset={resetSelection}
                  />
                  <div className={styles.toggles}>
                    <button type="button" aria-pressed={pickingSkin} onClick={() => {
                      setBefore(false);
                      setMaskTool(null);
                      setPickingSkin(!pickingSkin);
                      if (!pickingSkin) canvas.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                    }}><Pipette size={16} aria-hidden="true" /> {skinSample ? 'Nýtt húðviðmið' : 'Velja húðviðmið'}</button>
                    <button type="button" disabled={Object.values(skinSettings).every((value) => value === 0)} onClick={() => setSkinSettings(initialSkin)}>Núllstilla húð</button>
                  </div>
                  </Fold>
                </>
              ) : (
                <>
                  <div className={styles.switcher} role="group" aria-label="Hvað á að stilla">
                    {(Object.keys(lookTargets) as LookTarget[]).map((target) => (
                      <button type="button" key={target} aria-pressed={lookTarget === target} onClick={() => setLookTarget(target)}>{lookTargets[target]}</button>
                    ))}
                  </div>
                  {lookTarget !== 'all' && !maskState.person && (
                    <p className={styles.hint}>{segmentStatus === 'loading' ? 'Greini manneskjur…' : 'Engin manneskja fannst. Málaðu hana inn með „Bæta við“ hér að neðan.'}</p>
                  )}
                  <ControlChoices controls={lookControls} selected={lookControl} onSelect={setLookControl} edited={look[lookTarget === 'surround' ? 'surround' : 'person']} />
                  <Slider bare label={lookControls[lookControl]} min={-100} max={100} value={look[lookTarget === 'surround' ? 'surround' : 'person'][lookControl]} onChange={changeLook} />
                  {lookControl === 'sharp' && <p className={styles.tip}>Til hægri skerpir, til vinstri mýkir — t.d. umhverfið á bak við manneskjuna.</p>}
                  {lookControl === 'highlights' && <p className={styles.tip}>Dragðu til vinstri til að ná aftur útbrenndum himni og húð.</p>}
                  {lookControl === 'shadows' && <p className={styles.tip}>Dragðu til hægri til að sjá inn í skugga.</p>}
                  <Fold title="Val og núllstilling" mark={maskState.edited} forceOpen={maskTool !== null || showSelection}>
                  <SelectionTools
                    shown={showSelection}
                    onShow={setShowSelection}
                    tool={maskTool}
                    onTool={(tool) => { setMaskTool(tool); setBefore(false); }}
                    size={size}
                    onSize={updateBrushSize}
                    edited={maskState.edited}
                    onReset={resetSelection}
                  />
                  <button type="button" disabled={[look.person, look.surround].every((part) => Object.values(part).every((value) => value === 0))} onClick={() => setLook({ person: initialLook, surround: initialLook })}>Núllstilla mynd</button>
                  </Fold>
                </>
              )}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

/** Sýna hvað stillingarnar ná til, og laga valið með pensli ef greiningin hitti ekki. */
/** „Fyrir“ eftir rauðaugnalagfæringu: teiknivélin geymir leiðréttu myndina, svo sú
 * upprunalega er lögð yfir strigann á meðan samanburðurinn er sýndur. */
function OriginalOverlay({ image, box }: { image: HTMLImageElement; box: { left: number; top: number; width: number; height: number } }) {
  const sheet = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = sheet.current;
    if (!target) return;
    const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
    target.width = Math.max(1, Math.round(image.naturalWidth * scale));
    target.height = Math.max(1, Math.round(image.naturalHeight * scale));
    target.getContext('2d')?.drawImage(image, 0, 0, target.width, target.height);
  }, [image]);
  return (
    <canvas
      ref={sheet}
      aria-hidden="true"
      style={{ position: 'absolute', left: box.left, top: box.top, width: box.width, height: box.height, maxWidth: 'none', maxHeight: 'none', pointerEvents: 'none' }}
    />
  );
}

function SelectionTools({ shown, onShow, tool, onTool, size, onSize, edited, onReset }: {
  shown: boolean;
  onShow: (shown: boolean) => void;
  tool: MaskTool;
  onTool: (tool: MaskTool) => void;
  size: number;
  onSize: (size: number) => void;
  edited: boolean;
  onReset: () => void;
}) {
  return (
    <>
      <div className={styles.toggles}>
        <button type="button" aria-pressed={shown || tool !== null} disabled={tool !== null} onClick={() => onShow(!shown)}><Eye size={16} aria-hidden="true" /> Sýna val</button>
        <button type="button" aria-pressed={tool === 'add'} onClick={() => onTool(tool === 'add' ? null : 'add')}><Plus size={16} aria-hidden="true" /> Bæta við</button>
        <button type="button" aria-pressed={tool === 'remove'} onClick={() => onTool(tool === 'remove' ? null : 'remove')}><Minus size={16} aria-hidden="true" /> Taka af</button>
      </div>
      {tool && (
        <>
          <p className={styles.tip}>Málaðu á myndina til að {tool === 'add' ? 'bæta svæði við valið' : 'taka svæði úr valinu'}.</p>
          <Slider label="Stærð pensils" min={4} max={60} value={size} onChange={onSize} />
        </>
      )}
      {edited && <button type="button" onClick={onReset}><RotateCcw size={16} aria-hidden="true" /> Val til baka</button>}
    </>
  );
}

/** Samanbrjótanlegur hluti: sjaldnar notaðir takkar taka ekki pláss fyrr en beðið er um þá. */
function Fold({ title, mark, forceOpen, children }: { title: string; mark?: boolean; forceOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const shown = open || !!forceOpen;
  return (
    <div className={styles.fold}>
      <button type="button" className={styles.foldHead} aria-expanded={shown} aria-label={title} data-edited={mark ? '' : undefined} onClick={() => setOpen(!shown)}>
        <span>{title}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {shown && <div className={styles.foldBody}>{children}</div>}
    </div>
  );
}

function getRegions(faces: Point[][], edits: FaceSettings[]) {
  return faces.flatMap((face, index) => edits[index] ? faceRegions(face, edits[index]) : []);
}

function Slider({ label, min, max, value, onChange, bare }: {
  label: string;
  /** Heitið stendur þegar á valda flipanum: sleðinn fær alla línuna. */
  bare?: boolean;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
}) {
  // Sleði með núll í miðju fyllist frá núllinu, ekki frá vinstri brún.
  const span = max - min || 1;
  const zero = min < 0 ? -min / span : 0;
  const at = (value - min) / span;
  const fill = { '--lo': Math.min(zero, at), '--hi': Math.max(zero, at), '--zero': zero } as CSSProperties;
  return (
    <label className={styles.slider} data-bare={bare ? '' : undefined}>
      {!bare && <span className={styles.sliderName}>{label}</span>}
      <input aria-label={label} type="range" min={min} max={max} value={value} style={fill} data-centered={min < 0 ? '' : undefined} onChange={(event) => onChange(event.target.valueAsNumber)} />
      <span className={styles.sliderValue}>
        <output aria-hidden="true">{value}</output>
        {min < 0 && <button type="button" className={styles.zero} disabled={value === 0} aria-label={`Núllstilla ${label}`} onClick={(event) => { event.preventDefault(); onChange(0); }}><RotateCcw size={14} aria-hidden="true" /></button>}
      </span>
    </label>
  );
}

function ControlChoices<Key extends string>({ controls, selected, onSelect, disabled, edited }: {
  controls: Record<Key, string>;
  selected: Key;
  onSelect: (key: Key) => void;
  disabled?: Partial<Record<Key, boolean>>;
  /** Gildi hvers sleða — þeir sem eru ekki á núlli fá merki. */
  edited?: Partial<Record<Key, number>>;
}) {
  // Á síma er valið ein flettilína: valinn sleði rennur alltaf í sjón.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = row.current;
    const chosen = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!list || !chosen || list.scrollWidth <= list.clientWidth) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.scrollTo({ left: chosen.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
  }, [selected]);
  return (
    <div className={styles.choices} ref={row}>
      {(Object.keys(controls) as Key[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={selected === key}
          disabled={disabled?.[key]}
          data-edited={edited?.[key] ? '' : undefined}
          onClick={() => onSelect(key)}
        >
          {controls[key]}
        </button>
      ))}
    </div>
  );
}
