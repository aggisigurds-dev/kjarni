import { centerAt, deriveBodyFrame, setBreastCup, type Band, type BandName, type BodyFrame, type BreastSide, type Landmark } from '../artcraft/likami/bodyWarp';
import type { Point } from './reshape';

/** Punktarnir sem kerfið heldur að líkaminn sé á, og hvernig þeir færast.
 *  Hrein stærðfræði (ekkert DOM): sami rammi fer svo í bodyWarp óbreyttan. */

export type GuideControl = 'slim' | 'sculpt' | 'waist' | 'hips' | 'bust' | 'shoulders' | 'arms' | 'thighs' | 'legs' | 'head';
/** `move` færir svæðið, `size` breytir breidd þess eða stærð. */
export type GuideHandle = { id: string; x: number; y: number; label: string; kind: 'move' | 'size' };
export type GuideShape =
  | { type: 'line'; a: Point; b: Point }
  /** r er hlutfall af breidd myndar. */
  | { type: 'circle'; center: Point; r: number };
export type Guides = { handles: GuideHandle[]; shapes: GuideShape[] };

type Stripe = BandName | 'thighs';
const stripeLabels: Record<Stripe, string> = { shoulders: 'Axlir', bust: 'Brjóstkassi', waist: 'Mitti', hips: 'Mjaðmir', thighs: 'Læri' };
const stripesFor: Partial<Record<GuideControl, Stripe[]>> = {
  slim: ['shoulders', 'bust', 'waist', 'hips'],
  sculpt: ['waist', 'hips'],
  waist: ['waist'],
  hips: ['hips'],
  shoulders: ['shoulders'],
  thighs: ['thighs'],
};
/** Minnsta lóðrétta bil milli svæða — bodyWarp deilir með y-mun þeirra. */
const GAP = 0.012;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function stripe(frame: BodyFrame, name: Stripe): Band | null {
  return name === 'thighs' ? frame.thighs : frame.bands[name];
}

function stripeOrder(frame: BodyFrame): Stripe[] {
  return frame.thighs ? ['shoulders', 'bust', 'waist', 'hips', 'thighs'] : ['shoulders', 'bust', 'waist', 'hips'];
}

/** Liðir handleggja án tvítekninga (olnbogi er endi tveggja búta). */
function armJoints(frame: BodyFrame): Point[] {
  const joints: Point[] = [];
  for (const segment of frame.arms ?? []) {
    for (const end of [segment.a, segment.b]) {
      if (!joints.some((joint) => joint.x === end.x && joint.y === end.y)) joints.push({ x: end.x, y: end.y });
    }
  }
  return joints;
}

export function guidesFor(control: GuideControl, frame: BodyFrame, aspect: number): Guides {
  const handles: GuideHandle[] = [];
  const shapes: GuideShape[] = [];

  for (const name of stripesFor[control] ?? []) {
    const band = stripe(frame, name);
    if (!band) continue;
    const cx = centerAt(frame.center, band.y);
    shapes.push({ type: 'line', a: { x: cx - band.half, y: band.y }, b: { x: cx + band.half, y: band.y } });
    handles.push(
      { id: `${name}:l`, x: cx - band.half, y: band.y, label: `${stripeLabels[name]} — vinstri brún`, kind: 'size' },
      { id: `${name}:r`, x: cx + band.half, y: band.y, label: `${stripeLabels[name]} — hægri brún`, kind: 'size' },
      { id: `${name}:c`, x: cx, y: band.y, label: stripeLabels[name], kind: 'move' },
    );
  }

  if (control === 'bust') {
    for (const side of ['left', 'right'] as const) {
      const cup = frame.breasts[side];
      shapes.push({ type: 'circle', center: { x: cup.x, y: cup.y }, r: cup.r });
      handles.push(
        { id: `cup:${side}:r`, x: cup.x + cup.r * Math.SQRT1_2, y: cup.y + cup.r * aspect * Math.SQRT1_2, label: 'Brjóst — stærð', kind: 'size' },
        { id: `cup:${side}:c`, x: cup.x, y: cup.y, label: 'Brjóst', kind: 'move' },
      );
    }
  }

  if (control === 'head' && frame.head) {
    const { x, y, r } = frame.head;
    shapes.push({ type: 'circle', center: { x, y }, r });
    handles.push(
      { id: 'head:r', x: x + r * Math.SQRT1_2, y: y + r * aspect * Math.SQRT1_2, label: 'Höfuð — stærð', kind: 'size' },
      { id: 'head:c', x, y, label: 'Höfuð', kind: 'move' },
    );
  }

  if (control === 'arms') {
    for (const segment of frame.arms ?? []) shapes.push({ type: 'line', a: { x: segment.a.x, y: segment.a.y }, b: { x: segment.b.x, y: segment.b.y } });
    armJoints(frame).forEach((joint, index) => handles.push({ id: `joint:${index}`, x: joint.x, y: joint.y, label: 'Liður á handlegg', kind: 'move' }));
  }

  if (control === 'legs' && frame.legs) {
    const reach = frame.bands.hips.half * 1.3;
    for (const [id, y, label] of [['legs:from', frame.legs.from, 'Fótleggir byrja'], ['legs:to', frame.legs.to, 'Ökklar']] as const) {
      const cx = centerAt(frame.center, y);
      shapes.push({ type: 'line', a: { x: cx - reach, y }, b: { x: cx + reach, y } });
      handles.push({ id, x: cx, y, label, kind: 'move' });
    }
  }

  return { handles, shapes };
}

function moveStripe(frame: BodyFrame, name: Stripe, part: string, point: Point): BodyFrame {
  const band = stripe(frame, name);
  if (!band) return frame;
  const cx = centerAt(frame.center, band.y);
  if (part !== 'c') {
    return withStripe(frame, name, { ...band, half: clamp(Math.abs(point.x - cx), 0.012, 0.6) });
  }

  const order = stripeOrder(frame);
  const index = order.indexOf(name);
  const above = index > 0 ? stripe(frame, order[index - 1])!.y + GAP : GAP;
  const below = index < order.length - 1 ? stripe(frame, order[index + 1])!.y - GAP : 1 - GAP;
  const y = clamp(point.y, above, Math.max(above, below));
  const x = clamp(point.x, 0, 1);

  // Miðlínan er endurbyggð úr svæðunum, svo hvert þeirra getur setið á sínum stað lárétt.
  const knots = order.map((entry) => {
    const current = stripe(frame, entry)!;
    return entry === name ? { y, x } : { y: current.y, x: centerAt(frame.center, current.y) };
  });
  const last = knots[knots.length - 1].y;
  const center = [...knots, ...frame.center.filter((knot) => knot.y > last + GAP)];

  let next = withStripe({ ...frame, center }, name, { ...band, y });
  const dy = y - band.y;
  if (name === 'shoulders') next = { ...next, shoulderY: next.shoulderY + dy };
  if (name === 'hips') next = { ...next, hipY: next.hipY + dy };
  next = { ...next, torso: Math.max(0.03, next.hipY - next.shoulderY) };
  if (name === 'bust') {
    for (const side of ['left', 'right'] as const) {
      const cup = next.breasts[side];
      next = setBreastCup(next, side, { ...cup, x: cup.x + (x - cx), y: cup.y + dy });
    }
  }
  return next;
}

function withStripe(frame: BodyFrame, name: Stripe, band: Band): BodyFrame {
  return name === 'thighs' ? { ...frame, thighs: band } : { ...frame, bands: { ...frame.bands, [name]: band } };
}

/** Færir einn punkt á `point` (0..1 af upprunamynd) og skilar nýjum ramma sem bodyWarp þolir. */
export function moveHandle(frame: BodyFrame, id: string, point: Point, aspect: number): BodyFrame {
  const [group, part, extra] = id.split(':');
  const p = { x: clamp(point.x, 0, 1), y: clamp(point.y, 0, 1) };

  if (group === 'cup') {
    const side = part as BreastSide;
    const cup = frame.breasts[side];
    if (!cup) return frame;
    if (extra === 'c') return setBreastCup(frame, side, { ...cup, x: p.x, y: p.y });
    return setBreastCup(frame, side, { ...cup, r: Math.hypot(p.x - cup.x, (p.y - cup.y) / aspect) });
  }

  if (group === 'head') {
    if (!frame.head) return frame;
    if (part === 'c') return { ...frame, head: { ...frame.head, x: p.x, y: p.y } };
    return { ...frame, head: { ...frame.head, r: clamp(Math.hypot(p.x - frame.head.x, (p.y - frame.head.y) / aspect), 0.012, 0.5) } };
  }

  if (group === 'joint') {
    const joint = armJoints(frame)[Number(part)];
    if (!joint) return frame;
    const moved = (end: Landmark) => (end.x === joint.x && end.y === joint.y ? { ...end, x: p.x, y: p.y } : end);
    return { ...frame, arms: (frame.arms ?? []).map((segment) => ({ ...segment, a: moved(segment.a), b: moved(segment.b) })) };
  }

  if (group === 'legs') {
    if (!frame.legs) return frame;
    if (part === 'from') return { ...frame, legs: { ...frame.legs, from: clamp(p.y, 0, frame.legs.to - 0.06) } };
    return { ...frame, legs: { ...frame.legs, to: clamp(p.y, frame.legs.from + 0.06, 1) } };
  }

  return moveStripe(frame, group as Stripe, part, p);
}

/** Upphafsrammi þegar engin manneskja fannst: standandi manneskja á miðri mynd sem notandinn dregur svo til. */
export function manualFrame(aspect: number): BodyFrame | null {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const unit = 0.2 / Math.max(0.5, aspect);
  const set = (index: number, dx: number, y: number) => {
    landmarks[index] = { x: 0.5 + dx * unit, y, visibility: 1 };
  };
  set(7, 0.2, 0.16); set(8, -0.2, 0.16); set(0, 0, 0.17);
  set(11, 0.55, 0.28); set(12, -0.55, 0.28);
  set(13, 0.75, 0.4); set(14, -0.75, 0.4);
  set(15, 0.8, 0.52); set(16, -0.8, 0.52);
  set(19, 0.82, 0.56); set(20, -0.82, 0.56);
  set(23, 0.32, 0.52); set(24, -0.32, 0.52);
  set(25, 0.32, 0.72); set(26, -0.32, 0.72);
  set(27, 0.3, 0.92); set(28, -0.3, 0.92);
  return deriveBodyFrame(landmarks);
}
