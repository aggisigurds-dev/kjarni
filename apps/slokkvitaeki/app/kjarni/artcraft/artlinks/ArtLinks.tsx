"use client";

import { Check, LayoutGrid, Minus, Pencil, Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { groupShortcuts, moveShortcut, parseLayout, type Shortcut, type ShortcutGroup } from "./layout-state";
import styles from "./artlinks.module.css";

const storageKey = "kjarni_artlinks_v1";
type Drag = { href: string; target: string | null; x: number; y: number; pointer: number };

function shortcutAt(x: number, y: number) {
  return document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-shortcut]")?.dataset.shortcut ?? null;
}

function scrollContainer(element: HTMLElement) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/^(auto|scroll)$/.test(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight) return parent;
  }
  return document.scrollingElement as HTMLElement | null;
}

const ONE_GROUP: ShortcutGroup[] = [{ id: "all", label: "" }];

export function ArtLinks({ catalog, groups = ONE_GROUP, pin = [] }: { catalog: Shortcut[]; groups?: ShortcutGroup[]; pin?: readonly string[] }) {
  const [layout, setLayout] = useState(() => parseLayout(null, catalog, pin));
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const latestDrag = useRef<Drag | null>(null);
  const animation = useRef(0);
  const grid = useRef<HTMLDivElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);

  const shortcuts = new Map(catalog.map((item, index) => [item.href, { ...item, color: index % 8 }]));
  const shown = layout.order.filter((href) => !layout.hidden.includes(href));
  const sections = groupShortcuts(shown, catalog, groups);

  useEffect(() => {
    try {
      setLayout(parseLayout(localStorage.getItem(storageKey), catalog, pin));
    } catch {
      // Storage is optional in browsers that block it.
    } finally {
      setReady(true);
    }
  }, [catalog, pin]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(layout));
    } catch {
      // The page can still be arranged while this tab is open.
    }
  }, [layout, ready]);

  useEffect(() => () => cancelAnimationFrame(animation.current), []);

  function hide(href: string) {
    setLayout((current) => ({ ...current, hidden: [...current.hidden, href] }));
    setAnnouncement(shortcuts.get(href)?.name + " falið");
  }

  function restore(href: string) {
    setLayout((current) => ({ ...current, hidden: current.hidden.filter((item) => item !== href) }));
    setAnnouncement(shortcuts.get(href)?.name + " bætt við");
  }

  /** Röðun helst innan flokks: tákn í öðrum flokki er ekki gilt skotmark. */
  function sameSection(a: string, b: string) {
    return sections.some((section) => section.hrefs.includes(a) && section.hrefs.includes(b));
  }

  function reorder(from: string, to: string) {
    if (from === to || !sameSection(from, to)) return;
    setLayout((current) => ({ ...current, order: moveShortcut(current.order, from, to) }));
    setAnnouncement(shortcuts.get(from)?.name + " fært");
  }

  function updateDrag(next: Drag | null) {
    latestDrag.current = next;
    setDrag(next);
  }

  function beginDrag(event: PointerEvent<HTMLButtonElement>, href: string) {
    if (event.button !== 0 || latestDrag.current || !grid.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateDrag({ href, target: href, x: event.clientX, y: event.clientY, pointer: event.pointerId });
    const scroller = scrollContainer(grid.current);
    const viewport = document.scrollingElement;
    function scrollNearEdge() {
      const current = latestDrag.current;
      if (!current || !scroller) return;
      const rect = scroller.getBoundingClientRect();
      const top = scroller === viewport ? 0 : Math.max(0, rect.top);
      const bottom = scroller === viewport ? innerHeight : Math.min(innerHeight, rect.bottom);
      const edge = 44;
      const delta = current.y < top + edge ? -9 : current.y > bottom - edge ? 9 : 0;
      if (delta) {
        const previous = scroller.scrollTop;
        scroller.scrollTop += delta;
        if (previous !== scroller.scrollTop) {
          const target = shortcutAt(current.x, current.y);
          if (target && sameSection(current.href, target)) updateDrag({ ...current, target });
        }
      }
      animation.current = requestAnimationFrame(scrollNearEdge);
    }
    animation.current = requestAnimationFrame(scrollNearEdge);
  }

  function trackDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = latestDrag.current;
    if (current?.pointer !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    const over = shortcutAt(x, y);
    updateDrag({ ...current, x, y, target: over && sameSection(current.href, over) ? over : current.target });
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>, commit = false) {
    const current = latestDrag.current;
    if (current?.pointer !== event.pointerId) return;
    cancelAnimationFrame(animation.current);
    if (commit && current.target) reorder(current.href, current.target);
    updateDrag(null);
  }

  function moveWithKeyboard(event: KeyboardEvent<HTMLButtonElement>, href: string) {
    const list = event.currentTarget.closest("ul");
    const columns = list ? getComputedStyle(list).gridTemplateColumns.split(" ").length : 1;
    const directions: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    const offset = directions[event.key];
    if (!offset) return;
    event.preventDefault();
    // Röðun með lyklaborði helst innan flokksins sem táknið er í.
    const row = sections.find((section) => section.hrefs.includes(href))?.hrefs ?? shown;
    const target = row[row.indexOf(href) + offset];
    if (target) reorder(href, target);
  }

  return (
    <main className={styles.home}>
      <header className={styles.header}>
        <div className={styles.brand}><LayoutGrid size={22} aria-hidden="true" /><h1>ArtLinks</h1></div>
        <div className={styles.actions}>
          <button type="button" onClick={() => drawer.current?.showModal()} disabled={!ready}><Plus size={17} aria-hidden="true" />Bæta við{layout.hidden.length > 0 ? " (" + layout.hidden.length + ")" : ""}</button>
          <button type="button" className={styles.primary} onClick={() => setEditing(!editing)} disabled={!ready}>
            {editing ? <Check size={16} aria-hidden="true" /> : <Pencil size={15} aria-hidden="true" />}
            {editing ? "Lokið" : "Raða"}
          </button>
        </div>
      </header>
      {editing && <p className={styles.hint}>Dragðu tákn til að raða innan flokksins. Ýttu á mínus til að fela.</p>}
      <div ref={grid} className={styles.sections}>
        {sections.map((section) => (
          <section key={section.id} className={styles.section} aria-label={section.label || "Flýtileiðir"}>
            {section.label && <h2 className={styles.sectionTitle}>{section.label}<span>{section.hrefs.length}</span></h2>}
            <ul className={styles.grid}>
              {section.hrefs.map((href) => {
                const item = shortcuts.get(href)!;
                const face = <><span className={styles.icon} data-color={item.color} aria-hidden="true">{item.icon}</span><span className={styles.name}>{item.name}</span></>;
                return (
                  <li key={href} data-shortcut={href} className={styles.tile} data-target={drag?.target === href && drag.href !== href}>
                    {editing ? (
                      <>
                        <button
                          type="button"
                          className={styles.handle}
                          aria-label={"Færa " + item.name}
                          title={"Færa " + item.name}
                          onKeyDown={(event) => moveWithKeyboard(event, href)}
                          onPointerDown={(event) => beginDrag(event, href)}
                          onPointerMove={trackDrag}
                          onPointerUp={(event) => finishDrag(event, true)}
                          onPointerCancel={(event) => finishDrag(event)}
                          onLostPointerCapture={(event) => finishDrag(event)}
                        >{face}</button>
                        <button type="button" className={styles.remove} aria-label={"Fela " + item.name} onClick={() => hide(href)}><Minus size={14} aria-hidden="true" /></button>
                      </>
                    ) : <a href={href} title={item.name}>{face}</a>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {shown.length === 0 && <p className={styles.hint}>Engar flýtileiðir sýnilegar. Veldu „Bæta við“.</p>}
      {drag && (
        <span className={styles.dragGhost} aria-hidden="true" style={{ left: drag.x, top: drag.y }}>
          <span className={styles.icon} data-color={shortcuts.get(drag.href)?.color}>{shortcuts.get(drag.href)?.icon}</span>
        </span>
      )}
      <p className={styles.srOnly} role="status">{announcement}</p>
      <dialog ref={drawer} className={styles.drawer} aria-labelledby="artlinks-drawer-title">
        <div className={styles.drawerHeader}>
          <h2 id="artlinks-drawer-title">Faldar flýtileiðir</h2>
          <button type="button" aria-label="Loka" onClick={() => drawer.current?.close()}><X size={20} aria-hidden="true" /></button>
        </div>
        {layout.hidden.length ? (
          <ul className={styles.restoreList}>
            {layout.hidden.map((href) => {
              const item = shortcuts.get(href)!;
              return (
                <li key={href}>
                  <button type="button" aria-label={"Bæta við " + item.name} onClick={() => restore(href)}>
                    <span aria-hidden="true">{item.icon}</span>{item.name}<Plus size={17} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className={styles.hint}>Öll forritin eru sýnileg.</p>}
      </dialog>
    </main>
  );
}
