'use client';

/**
 * The 3D-Builder-style ribbon: tab strip (Insert · Object · Edit · View · Paint)
 * over a scrolling row of tool groups, each an icon-over-label button. Replaces
 * the old menu bar + toolbar. Data-driven — the workbench builds the tabs and
 * wires every button to its handler. Dark gold chrome, cream text, gold only on
 * the active tab and primary / toggled-on buttons (the Boss theme).
 *
 * `compact` is the phone version: no group captions, a scrolling tab strip,
 * and tapping the open tab folds its tools away so the bench gets the room.
 */

import { useEffect, useRef, useState, type ElementType, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface RibbonButton {
  icon: ElementType;
  label: string;
  onClick?: () => void;
  /** Toggled on (gold highlight). */
  on?: boolean;
  disabled?: boolean;
  /** primary = gold icon; danger = red on hover. */
  tone?: 'primary' | 'danger';
  big?: boolean;
  title?: string;
}

export interface RibbonGroup {
  cap: string;
  tools: RibbonButton[];
}

export interface RibbonTabDef {
  id: string;
  label: string;
  groups: RibbonGroup[];
}

const BTN =
  'flex shrink-0 flex-col items-center justify-start gap-0.5 rounded border border-transparent px-1.5 py-1 ' +
  'text-[0.56rem] font-medium leading-tight tracking-wide text-[var(--wb-tool-ink)] ' +
  'hover:border-[var(--wb-tool-border)] hover:bg-[var(--wb-tool-hover)] ' +
  'disabled:cursor-not-allowed disabled:opacity-35';

export function Ribbon({
  tabs,
  active,
  onActive,
  right,
  compact = false,
  autoFold = false,
}: {
  tabs: RibbonTabDef[];
  active: string;
  onActive: (id: string) => void;
  /** Right-aligned slot in the tab row (the workspace switch). */
  right?: ReactNode;
  /** Phone: no captions, scrolling tabs, tap the open tab to fold the tools away. */
  compact?: boolean;
  /** Fold the tools away while this is on (e.g. moving a part on a phone), and put them back after. */
  autoFold?: boolean;
}) {
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];
  const [folded, setFolded] = useState(false);
  const foldedBefore = useRef(false);
  useEffect(() => {
    if (!compact) return;
    if (autoFold) {
      foldedBefore.current = folded;
      setFolded(true);
    } else {
      setFolded(foldedBefore.current);
    }
    // Only when autoFold flips — not every time the user folds by hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFold, compact]);
  const toolsShown = !compact || !folded;
  return (
    <div className="bench-chrome flex flex-col border-t border-[var(--wb-panel-border)]">
      {/* tab strip */}
      <div className={`flex items-center gap-0.5 ${compact ? 'overflow-x-auto px-1' : 'px-2 pt-1'}`}>
        {tabs.map((tab) => {
          const isOn = tab.id === current.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (compact && isOn) {
                  setFolded((f) => !f);
                  return;
                }
                setFolded(false);
                onActive(tab.id);
              }}
              aria-expanded={compact && isOn ? toolsShown : undefined}
              className={`flex shrink-0 items-center gap-0.5 border-b-2 font-extrabold uppercase tracking-[0.09em] transition-colors ${
                compact ? 'min-h-12 px-2.5 text-[0.72rem]' : 'px-3 pb-1.5 pt-1 text-[0.72rem]'
              } ${
                isOn
                  ? 'border-[var(--wb-accent)] text-[var(--wb-ink)]'
                  : 'border-transparent text-[var(--wb-tool-ink)] hover:text-[var(--wb-ink)]'
              }`}
            >
              {tab.label}
              {compact && isOn && (toolsShown ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />)}
            </button>
          );
        })}
        {right && <div className="ml-auto flex items-center pb-1">{right}</div>}
      </div>

      {/* tool groups for the active tab */}
      {toolsShown && (
      <div className="flex items-stretch gap-0 overflow-x-auto border-t border-[var(--wb-panel-border)] px-1 py-1">
        {current.groups.map((group, gi) => (
          <div key={`${current.id}-${gi}`} className="flex items-stretch">
            {gi > 0 && <div className="mx-1 my-1 w-px shrink-0 self-stretch bg-[var(--wb-panel-border)]" />}
            <div className="flex flex-col">
              <div className="flex items-start gap-0.5">
                {group.tools.map((btn, bi) => (
                  <button
                    key={`${group.cap}-${bi}`}
                    type="button"
                    onClick={btn.onClick}
                    disabled={btn.disabled}
                    title={btn.title ?? btn.label}
                    className={`${BTN} ${btn.big ? 'min-w-[3.4rem]' : 'min-w-[2.9rem]'} ${
                      btn.on ? 'border-[var(--wb-accent)] bg-[var(--wb-tool-hover)]' : ''
                    } ${btn.tone === 'danger' ? 'hover:!border-red-500/60' : ''}`}
                  >
                    <btn.icon
                      className={`${btn.big ? 'h-6 w-6' : 'h-5 w-5'} ${
                        btn.on
                          ? 'text-[var(--wb-accent)]'
                          : btn.tone === 'primary'
                            ? 'text-[var(--wb-accent)]'
                            : btn.tone === 'danger'
                              ? 'text-[#d98b6a]'
                              : 'text-[var(--wb-tool-ink)]'
                      }`}
                    />
                    <span className="max-w-[4.5rem] truncate whitespace-nowrap">{btn.label}</span>
                  </button>
                ))}
              </div>
              {!compact && (
                <div className="px-1 pt-0.5 text-center text-[0.5rem] font-bold uppercase tracking-wider text-[var(--wb-ink-mute)]">
                  {group.cap}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
}
