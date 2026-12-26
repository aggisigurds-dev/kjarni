'use client';

/**
 * On-canvas move / rotate / size strip. A compact panel over the viewport:
 * nudge a part, line it up against another part in one tap (coaxial, inside,
 * end to end — no multi-select needed), resize it to a measurement (free or
 * keeping proportions), and — for generated pipe/rod stock — toggle hollow
 * (pipe) vs solid (rod) and set the outer Ø and wall, without opening the
 * inspector.
 *
 * `touch` is the phone layout: a dock along the bottom edge with finger-sized
 * buttons, the align row up front, and size / pipe folded away so the part
 * itself stays in view.
 */

import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, RotateCcw, RotateCw } from 'lucide-react';
import type { AlignHow, FitNote } from '@/lib/3dwork/align';
import { useSwipe } from '@/lib/3dwork/swipe';
import {
  DEFAULT_MOVE_STEP,
  DEFAULT_ROTATE_STEP,
  MOVE_STEP_PRESETS,
  ROTATE_STEP_PRESETS,
} from '@/lib/3dwork/snap';

export type ManipMode = 'move' | 'rotate';
export type RotateAxis = 'free' | 'x' | 'y' | 'z';
export type MoveAxis = 'xyz' | 'x' | 'y' | 'z';

export interface ManipTube {
  /** true = pipe (hollow), false = rod / solid cylinder. */
  isPipe: boolean;
  outer: number;
  wall: number;
}

interface ManipBarProps {
  name: string;
  mode: ManipMode;
  onMode: (mode: ManipMode) => void;
  rotateAxis: RotateAxis;
  onRotateAxis: (axis: RotateAxis) => void;
  moveStep: number;
  rotateStep: number;
  onMoveStep: (step: number) => void;
  onRotateStep: (step: number) => void;
  onNudge: (axis: 'x' | 'y' | 'z', direction: 1 | -1) => void;
  /** Current size (mm) of the part, for the resize inputs. Null hides them. */
  size: { x: number; y: number; z: number } | null;
  /** Resize so one axis measures `mm`; keep = uniform (keep proportions). */
  onResize: (axis: 'x' | 'y' | 'z', mm: number, keep: boolean) => void;
  /** Generated pipe/rod stock (a hollow-able tube), or null. */
  tube: ManipTube | null;
  /** Toggle hollow pipe vs solid rod, or change the outer Ø / wall (mm). */
  onTube: (patch: { toPipe?: boolean; diameter?: number; wall?: number }) => void;
  onDone: () => void;
  snapHint: string | null;
  /** Phone layout: bottom dock, finger-sized buttons, size and pipe folded away. */
  touch?: boolean;
  /** Other parts on the table this one can be lined up against. */
  alignTargets?: { id: string; name: string }[];
  alignTargetId?: string | null;
  onAlignTarget?: (id: string) => void;
  /** coaxial = onto the target's centre-line, inside = also centred along it, end = butted end to end. */
  onAlign?: (how: AlignHow) => void;
  /** One line on whether the two pipes fit inside each other, or null. */
  fitNote?: FitNote | null;
  /** Phone: which dock sections are folded. Held by the bench so they stay folded between moves. */
  folds?: DockFolds;
  onFolds?: (folds: DockFolds) => void;
}

/** Phone dock sections; true = folded to its one-line summary. */
export interface DockFolds {
  align: boolean;
  nudge: boolean;
  size: boolean;
}

export const DEFAULT_DOCK_FOLDS: DockFolds = { align: false, nudge: false, size: true };

const ALIGN_ACTIONS: { how: AlignHow; label: string; title: string }[] = [
  { how: 'coaxial', label: 'Coaxial', title: 'Samása: á miðlínu hins partsins — rennur enn eftir henni' },
  { how: 'inside', label: 'Inside', title: 'Inn í: á miðlínu og miðjaður eftir henni (pípa inni í pípu)' },
  { how: 'end', label: 'End to end', title: 'Enda við enda: á miðlínu og stendur við nær endann' },
];

const round1 = (n: number) => Math.round(n * 10) / 10;

/** The axes' colours, as the rings around a part in rotate mode draw them: X red, Y green, Z blue. */
const AXIS_TEXT = { x: 'text-red-600', y: 'text-green-600', z: 'text-blue-600' } as const;

/** Small numeric field that commits on blur / Enter, not on every keystroke. */
function MiniNum({
  value,
  onCommit,
  title,
  big,
}: {
  value: number;
  onCommit: (n: number) => void;
  title?: string;
  /** Finger-sized (phone). */
  big?: boolean;
}) {
  return (
    <input
      key={value}
      type="number"
      inputMode="decimal"
      defaultValue={round1(value)}
      title={title}
      onKeyDown={(event) => {
        if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
      }}
      onBlur={(event) => {
        const n = parseFloat(event.target.value);
        if (Number.isFinite(n)) onCommit(n);
      }}
      className={`border px-1 text-center font-mono focus:outline-none ${
        big
          ? 'h-12 w-16 rounded-[10px] border-[var(--wb-tool-border)] bg-[var(--wb-field-bg)] text-base text-[var(--wb-ink)] focus:border-[var(--wb-focus)]'
          : 'h-7 w-14 rounded border-slate-300 text-[0.68rem] text-slate-700 focus:border-emerald-500'
      }`}
    />
  );
}

export function ManipBar({
  name,
  mode,
  onMode,
  rotateAxis,
  onRotateAxis,
  moveStep,
  rotateStep,
  onMoveStep,
  onRotateStep,
  onNudge,
  size,
  onResize,
  tube,
  onTube,
  onDone,
  snapHint,
  touch = false,
  alignTargets = [],
  alignTargetId = null,
  onAlignTarget,
  onAlign,
  fitNote = null,
  folds: foldsProp,
  onFolds,
}: ManipBarProps) {
  const [keepProp, setKeepProp] = useState(true);
  const [ownFolds, setOwnFolds] = useState<DockFolds>(DEFAULT_DOCK_FOLDS);
  const folds = foldsProp ?? ownFolds;
  const toggleFold = (key: keyof DockFolds) => {
    const next = { ...folds, [key]: !folds[key] };
    if (onFolds) onFolds(next);
    else setOwnFolds(next);
  };
  // Phone: fold the dock down to its header so the whole part is in view.
  const [docked, setDocked] = useState(false);
  // Swipe the dock's header down to fold it to one line, up to open it again.
  const dockSwipe = useSwipe((dir) => setDocked(dir === 'down'));
  const canAlign = mode === 'move' && Boolean(onAlign) && alignTargets.length > 0;
  const target = alignTargets.find((entry) => entry.id === alignTargetId) ?? alignTargets[0] ?? null;
  const step = mode === 'move' ? moveStep : rotateStep;
  const unit = mode === 'move' ? 'mm' : '°';
  const stepOptions = mode === 'move' ? MOVE_STEP_PRESETS : ROTATE_STEP_PRESETS;
  const inner = tube ? Math.max(0, round1(tube.outer - 2 * tube.wall)) : 0;

  const alignSelect = (cls: string) => (
    <select
      value={target?.id ?? ''}
      onChange={(event) => onAlignTarget?.(event.target.value)}
      className={cls}
      aria-label="Part to line up against"
    >
      {alignTargets.map((entry) => (
        <option key={entry.id} value={entry.id}>
          {entry.name}
        </option>
      ))}
    </select>
  );

  const sizeRow = (big: boolean) =>
    size && (
      <div className={`flex flex-wrap items-center border-t border-slate-200 ${big ? 'mt-2 gap-2 pt-2' : 'mt-1.5 gap-1.5 pt-1.5'}`}>
        <span className="text-[0.6rem] font-extrabold uppercase tracking-wide text-slate-400">Size</span>
        {(['x', 'y', 'z'] as const).map((axis) => (
          <label key={axis} className="flex items-center gap-0.5">
            <span className={`font-bold text-slate-500 ${big ? 'text-[0.72rem]' : 'text-[0.64rem]'}`}>{axis.toUpperCase()}</span>
            <MiniNum big={big} value={size[axis]} onCommit={(n) => onResize(axis, n, keepProp)} title={`${axis.toUpperCase()} size (mm)`} />
          </label>
        ))}
        <label
          className={`flex items-center gap-1 text-slate-500 ${big ? 'min-h-10 text-[0.72rem]' : 'text-[0.62rem]'}`}
          title="On: resize all axes together (keep proportions). Off: free — the typed axis only."
        >
          <input
            type="checkbox"
            checked={keepProp}
            onChange={(event) => setKeepProp(event.target.checked)}
            className={big ? 'h-5 w-5 accent-[#b49250]' : 'h-3.5 w-3.5 accent-emerald-600'}
          />
          keep proportions
        </label>
      </div>
    );

  const tubeRow = (big: boolean) =>
    tube && (
      <div className={`flex flex-wrap items-center border-t border-slate-200 ${big ? 'mt-2 gap-2 pt-2' : 'mt-1.5 gap-1.5 pt-1.5'}`}>
        <label className={`flex items-center gap-1 ${big ? 'min-h-10' : ''}`} title="On: hollow pipe. Off: solid rod / cylinder.">
          <input
            type="checkbox"
            checked={tube.isPipe}
            onChange={(event) => onTube({ toPipe: event.target.checked })}
            className={big ? 'h-5 w-5 accent-[#b49250]' : 'h-3.5 w-3.5 accent-emerald-600'}
          />
          <span className="text-[0.6rem] font-extrabold uppercase tracking-wide text-slate-500">Pipe</span>
        </label>
        {tube.isPipe && (
          <>
            <label className="flex items-center gap-0.5" title="Outside diameter (mm)">
              <span className={`font-bold text-slate-500 ${big ? 'text-[0.72rem]' : 'text-[0.64rem]'}`}>⌀</span>
              <MiniNum big={big} value={tube.outer} onCommit={(n) => onTube({ diameter: Math.max(0.5, n) })} />
            </label>
            <label className="flex items-center gap-0.5" title="Wall thickness (mm)">
              <span className={`font-bold text-slate-500 ${big ? 'text-[0.72rem]' : 'text-[0.64rem]'}`}>wall</span>
              <MiniNum big={big} value={tube.wall} onCommit={(n) => onTube({ wall: Math.max(0.05, n) })} />
            </label>
            <label className="flex items-center gap-0.5" title="Inside diameter (mm) — changes the wall, the outside stays">
              <span className={`font-bold text-slate-500 ${big ? 'text-[0.72rem]' : 'text-[0.64rem]'}`}>inner ⌀</span>
              <MiniNum
                big={big}
                value={inner}
                onCommit={(n) => onTube({ wall: Math.max(0.05, (tube.outer - Math.max(0, n)) / 2) })}
              />
            </label>
          </>
        )}
      </div>
    );

  /**
   * A dock section's header. Folded: the whole row is the toggle and keeps a
   * one-line summary. Open: the toggle shrinks to its label and the row carries
   * the section's first control (the Align picker, the step chips), so an open
   * section costs one row less.
   */
  const sectionHead = (key: keyof DockFolds, label: string, summary: string, inline?: ReactNode) => {
    const chevron = folds[key] ? (
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--wb-label)]" aria-hidden />
    ) : (
      <ChevronDown className="h-4 w-4 shrink-0 text-[var(--wb-label)]" aria-hidden />
    );
    const caption = (
      <span className="shrink-0 text-[0.62rem] font-extrabold uppercase tracking-[0.09em] text-[var(--wb-label)]">{label}</span>
    );
    if (folds[key] || !inline) {
      return (
        <button
          type="button"
          onClick={() => toggleFold(key)}
          aria-expanded={!folds[key]}
          className="wb-hit flex h-10 w-full items-center gap-1.5 rounded-[10px] px-1 text-left active:bg-[var(--wb-tool-hover)]"
        >
          {chevron}
          {caption}
          {folds[key] && summary ? (
            <span className="min-w-0 flex-1 truncate text-right text-[0.72rem] font-semibold text-[var(--wb-ink-mute)]">{summary}</span>
          ) : null}
        </button>
      );
    }
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => toggleFold(key)}
          aria-expanded
          className="wb-hit flex h-12 shrink-0 items-center gap-1.5 rounded-[10px] px-1 active:bg-[var(--wb-tool-hover)]"
        >
          {chevron}
          {caption}
        </button>
        <div className="min-w-0 flex-1">{inline}</div>
      </div>
    );
  };

  if (touch) {
    return (
      <div
        data-manip-dock
        className="wb-dock absolute inset-x-0 bottom-0 z-10 max-h-[62%] overflow-y-auto rounded-t-2xl px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2.5 text-[var(--wb-ink)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-200"
      >
        <span aria-hidden className="wb-handle" />
        {/* header: mode · name · done — also the drag handle */}
        <div {...dockSwipe} className="flex touch-none items-center gap-2 pt-1.5">
          <div className="flex overflow-hidden rounded-[10px] border border-[var(--wb-tool-border)]">
            {(['move', 'rotate'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                className={`h-12 px-3.5 text-[0.8rem] font-bold ${
                  mode === m ? 'bg-[#202123] text-[#f4f1eb]' : 'bg-[var(--wb-field-bg)] text-[var(--wb-tool-ink)]'
                }`}
                onClick={() => onMode(m)}
              >
                {m === 'move' ? 'Move' : 'Rotate'}
              </button>
            ))}
          </div>
          <span className="min-w-0 flex-1 truncate text-[0.72rem] font-semibold text-[var(--wb-ink-mute)]">{name}</span>
          <button
            type="button"
            className="wb-key flex h-12 w-12 shrink-0 items-center justify-center text-[var(--wb-tool-ink)]"
            onClick={() => setDocked((d) => !d)}
            aria-label={docked ? 'Show move controls' : 'Hide move controls'}
            aria-expanded={!docked}
          >
            {docked ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
          </button>
          <button type="button" className="wb-key h-12 shrink-0 px-3.5 text-[0.8rem] font-bold" onClick={onDone}>
            Done
          </button>
        </div>

        {!docked && (
        <>

        {/* line it up against another part — the one-tap way to get a pipe into a pipe */}
        {canAlign && (
          <div className="wb-well mt-2 px-2 py-1">
            {sectionHead(
              'align',
              'Align to',
              `${target?.name ?? ''}${fitNote ? (fitNote.fits ? ' · fits' : ' · ⚠ does not fit') : ''}`,
              <div className="relative">
                {alignSelect('wb-key h-12 w-full appearance-none truncate pl-2 pr-8 text-base')}
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--wb-label)]" aria-hidden />
              </div>
            )}
            {!folds.align && (
              <div className="pb-1">
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {ALIGN_ACTIONS.map((action) => (
                    <button
                      key={action.how}
                      type="button"
                      title={action.title}
                      // Inside is the move this exists for (a pipe in a pipe): the one bronze key.
                      className={`h-12 text-[0.8rem] font-bold ${action.how === 'inside' ? 'wb-bronze-btn' : 'wb-key-gold'}`}
                      onClick={() => onAlign?.(action.how)}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
                {fitNote && (
                  <div
                    role="status"
                    className={`mt-1.5 text-center text-[0.72rem] font-semibold ${fitNote.fits ? 'text-[var(--wb-label)]' : 'text-[#a3341f]'}`}
                  >
                    {fitNote.fits ? '' : '⚠ '}
                    {fitNote.text}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* nudge (or turn) — step and the three axes, folded to one line when not needed */}
        <div className="mt-1.5">
          {sectionHead(
            'nudge',
            mode === 'move' ? 'Nudge' : 'Turn',
            `${step}${unit}`,
            <div className="flex gap-2 overflow-x-auto px-1 py-1">
              {stepOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={step === option}
                  className={`wb-hit h-10 min-w-[3.25rem] shrink-0 px-2 font-mono text-[0.8rem] ${
                    step === option ? 'wb-bronze-btn font-bold' : 'wb-key text-[var(--wb-tool-ink)]'
                  }`}
                  onClick={() => (mode === 'move' ? onMoveStep(option) : onRotateStep(option))}
                >
                  {option}
                  {unit}
                </button>
              ))}
            </div>
          )}
          {!folds.nudge && (
            <>
              {mode === 'rotate' && (
                <div className="mt-1 grid grid-cols-4 gap-1.5">
                  {(['y', 'x', 'z', 'free'] as const).map((axis) => (
                    <button
                      key={axis}
                      type="button"
                      aria-pressed={rotateAxis === axis}
                      className={`wb-hit h-10 font-mono text-[0.8rem] font-bold uppercase ${rotateAxis === axis ? 'wb-key-gold bg-[var(--wb-tool-hover)]' : 'wb-key'}`}
                      onClick={() => onRotateAxis(axis)}
                    >
                      <span className={axis === 'free' ? '' : AXIS_TEXT[axis]}>{axis}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(['x', 'y', 'z'] as const).map((axis) => (
                  <div key={axis} className="wb-well flex items-center justify-between gap-1 p-1">
                    <button
                      type="button"
                      className="wb-key flex h-12 w-12 items-center justify-center text-xl leading-none"
                      onClick={() => onNudge(axis, -1)}
                      aria-label={`${axis.toUpperCase()} minus ${step} ${unit}`}
                    >
                      {mode === 'rotate' ? <RotateCw className={`h-5 w-5 ${AXIS_TEXT[axis]}`} /> : '−'}
                    </button>
                    <span className={`text-[0.8rem] font-extrabold ${AXIS_TEXT[axis]}`}>{axis.toUpperCase()}</span>
                    <button
                      type="button"
                      className="wb-key flex h-12 w-12 items-center justify-center text-xl leading-none"
                      onClick={() => onNudge(axis, 1)}
                      aria-label={`${axis.toUpperCase()} plus ${step} ${unit}`}
                    >
                      {mode === 'rotate' ? <RotateCcw className={`h-5 w-5 ${AXIS_TEXT[axis]}`} /> : '+'}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* size and pipe numbers */}
        {(size || tube) && (
          <div className="mt-1.5">
            {sectionHead(
              'size',
              tube ? 'Size and pipe' : 'Size',
              [
                size ? `${round1(size.x)} × ${round1(size.y)} × ${round1(size.z)}` : '',
                tube?.isPipe ? `⌀${round1(tube.outer)} / ${round1(tube.wall)}` : '',
              ]
                .filter(Boolean)
                .join(' · ')
            )}
            {!folds.size && (
              <>
                {sizeRow(true)}
                {tubeRow(true)}
              </>
            )}
          </div>
        )}
        </>
        )}
        {snapHint ? <div className="mt-1 text-center text-[0.72rem] font-semibold text-[var(--wb-label)]">snap {snapHint}</div> : null}
      </div>
    );
  }

  return (
    <div className="absolute bottom-2 left-1/2 z-10 max-h-[72%] w-[min(100%-0.75rem,24rem)] -translate-x-1/2 overflow-y-auto rounded-lg border border-slate-300 bg-white/95 p-1.5 text-slate-700 shadow-lg backdrop-blur-sm">
      {/* header: mode · name · done */}
      <div className="flex items-center gap-1.5">
        <div className="flex overflow-hidden rounded border border-slate-300">
          <button
            type="button"
            className={`h-7 px-2 text-[0.68rem] font-bold ${mode === 'move' ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'}`}
            onClick={() => onMode('move')}
          >
            Move
          </button>
          <button
            type="button"
            className={`h-7 px-2 text-[0.68rem] font-bold ${mode === 'rotate' ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'}`}
            onClick={() => onMode('rotate')}
          >
            Rotate
          </button>
        </div>
        <span className="min-w-0 flex-1 truncate text-[0.66rem] font-semibold text-slate-500">{name}</span>
        <button
          type="button"
          className="h-7 rounded border border-slate-300 px-2 text-[0.66rem] font-bold text-slate-600 hover:bg-slate-100"
          onClick={onDone}
        >
          Done
        </button>
      </div>

      {/* rotate axis (move needs no axis lock — the ± buttons already move one axis) + step */}
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        {mode === 'rotate' && (
          <>
            {(['y', 'x', 'z', 'free'] as const).map((axis) => (
              <button
                key={axis}
                type="button"
                className={`h-7 min-w-7 rounded border px-1.5 font-mono text-[0.66rem] font-bold uppercase ${
                  rotateAxis === axis
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                }`}
                onClick={() => onRotateAxis(axis)}
              >
                <span className={axis === 'free' ? '' : AXIS_TEXT[axis]}>{axis}</span>
              </button>
            ))}
            <span className="mx-0.5 h-4 w-px bg-slate-200" />
          </>
        )}
        {stepOptions.map((option) => (
          <button
            key={option}
            type="button"
            className={`h-7 rounded border px-1.5 font-mono text-[0.64rem] ${
              step === option
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
            }`}
            onClick={() => (mode === 'move' ? onMoveStep(option) : onRotateStep(option))}
          >
            {option}
            {unit}
          </button>
        ))}
      </div>

      {/* nudge */}
      <div className="mt-1.5 flex items-center justify-center gap-1.5">
        {(['x', 'y', 'z'] as const).map((axis) => (
          <div key={axis} className="flex items-center gap-0.5">
            <button
              type="button"
              className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 font-mono text-base leading-none text-slate-700 hover:bg-slate-100"
              onClick={() => onNudge(axis, -1)}
              aria-label={`${axis.toUpperCase()} minus ${step} ${unit}`}
              title={mode === 'rotate' ? `Snúa um ${axis.toUpperCase()} á móti örinni á hringnum` : undefined}
            >
              {mode === 'rotate' ? <RotateCw className={`h-4 w-4 ${AXIS_TEXT[axis]}`} /> : '−'}
            </button>
            <span className={`w-3 text-center text-[0.66rem] font-bold ${mode === 'rotate' ? AXIS_TEXT[axis] : 'text-slate-500'}`}>
              {axis.toUpperCase()}
            </span>
            <button
              type="button"
              className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 font-mono text-base leading-none text-slate-700 hover:bg-slate-100"
              onClick={() => onNudge(axis, 1)}
              aria-label={`${axis.toUpperCase()} plus ${step} ${unit}`}
              title={mode === 'rotate' ? `Snúa um ${axis.toUpperCase()} í átt örvarinnar á hringnum` : undefined}
            >
              {mode === 'rotate' ? <RotateCcw className={`h-4 w-4 ${AXIS_TEXT[axis]}`} /> : '+'}
            </button>
          </div>
        ))}
      </div>

      {/* line it up against another part without multi-select */}
      {canAlign && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-slate-200 pt-1.5">
          <span className="text-[0.6rem] font-extrabold uppercase tracking-wide text-slate-400">Align to</span>
          {alignSelect('h-7 min-w-0 max-w-[11rem] flex-1 truncate rounded border border-slate-300 bg-white px-1 py-0 text-[0.66rem] leading-none text-slate-700')}
          {ALIGN_ACTIONS.map((action) => (
            <button
              key={action.how}
              type="button"
              title={action.title}
              className="h-7 rounded border border-[#a88547] px-1.5 text-[0.64rem] font-bold text-[var(--wb-label)] hover:bg-[var(--wb-tool-hover)]"
              onClick={() => onAlign?.(action.how)}
            >
              {action.label}
            </button>
          ))}
          {fitNote && (
            <span role="status" className={`w-full text-center text-[0.62rem] font-semibold ${fitNote.fits ? 'text-[var(--wb-label)]' : 'text-[#a3341f]'}`}>
              {fitNote.fits ? '' : '⚠ '}
              {fitNote.text}
            </span>
          )}
        </div>
      )}

      {/* resize to a measurement, with a keep-proportions toggle */}
      {sizeRow(false)}

      {/* pipe (hollow) vs rod (solid) + outer Ø / wall / inner Ø — the inner one sets the wall */}
      {tubeRow(false)}

      <div className="mt-1 text-center text-[0.58rem] text-slate-400">
        {mode === 'rotate' ? 'litirnir passa við hringina á partinum · ↺ snýr eins og örin · ' : ''}
        drag · arrows · Esc
        {snapHint ? <span className="ml-1 font-semibold text-emerald-600">· snap {snapHint}</span> : null}
      </div>
    </div>
  );
}

export { DEFAULT_MOVE_STEP, DEFAULT_ROTATE_STEP };
