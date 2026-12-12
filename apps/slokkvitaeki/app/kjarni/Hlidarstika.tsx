"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, Plus, Search, Trash2, X } from "lucide-react";
import { HeimilisfangLeit } from "./turbopaint/components/kjarni/HeimilisfangLeit";
import { SUPABASE_KEY, SUPABASE_URL, sbSelect } from "../lib/supabase";
import { dags } from "./stod-gogn";
import { buildCatalogue } from "./sidebar-gogn";
import * as C from "./sidebar-cfg";
import type { RagnarokData } from "./ragnarok/RagnarokView";
import "./hlidarstika.css";

/* Hliðarstika Stjórnstöðvarinnar (Agnar 11.12.2026: „það er komið svo gríðarlega mikið á Kjarna að ég er endalaust
 * lengi að skrolla … 15 stóru kassarnir mega vera, restin í side panel til vinstri“ — „vil geta ýtt á breyta, fært
 * flipana til, ákveðið hvaða undirflipar eru og fellt/opnað flokka“).
 *
 * Röð, felur, heiti, eigin flokkar/tenglar og opið/lokað er geymt á ÞJÓNI (kjarni_stillingar, lykill
 * stjornstod_hlidarstika) svo síminn og tölvan sýni það sama; localStorage er aðeins hraðvirkt afrit svo stikan
 * flökti ekki við opnun. Sjálfgefinn listi og aðgerðir eru í sidebar-gogn.ts / sidebar-cfg.ts (prófað). */

type SbData = Pick<RagnarokData, "sites" | "readyCount" | "totalCount" | "ordersCount" | "kKunnar" | "activity">;
type Status = "" | "vista" | "vistad" | "villa";

const LS_KEY = "kjarni_hlidarstika_v1";
const STATUS_TXT: Record<Exclude<Status, "">, string> = {
  vista: "Vista…",
  vistad: "Vistað á þjóni ✓",
  villa: "Vistun mistókst — geymt á þessu tæki",
};

async function postStored(stored: C.SbStored | null, secret: string, keepalive: boolean): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/kjarni_set_stilling`, {
    method: "POST",
    keepalive,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_lykill: C.SB_KEY, p_gildi: stored ? JSON.stringify(stored) : "", p_leyni: secret }),
  });
  if (!res.ok) return false;
  return (await res.json()) === "ok";
}

/** Hæð efstu stikunnar (StationChrome) — stikan á hliðinni festist undir henni. */
function useBarHeight(): number {
  const [h, setH] = useState(52);
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".stn-bar");
    if (!bar) return;
    const measure = () => setH(Math.round(bar.getBoundingClientRect().height) || 52);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(bar);
    return () => ro.disconnect();
  }, []);
  return h;
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" className="sb-ib" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

function AddLink({ onAdd }: { onAdd: (label: string, href: string) => void }) {
  const [label, setLabel] = useState("");
  const [href, setHref] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !href.trim()) return;
    onAdd(label, href);
    setLabel("");
    setHref("");
  };
  return (
    <form className="sb-form" onSubmit={submit}>
      <input className="sb-input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Heiti tengils" aria-label="Heiti nýs tengils" />
      <input className="sb-input" value={href} onChange={(e) => setHref(e.target.value)} placeholder="/slóð eða https://…" aria-label="Slóð nýs tengils" />
      <button type="submit" className="sb-btn" disabled={!label.trim() || !href.trim()}>+ Bæta við tengli</button>
    </form>
  );
}

export function Hlidarstika({ data, secret, open, onClose }: { data: SbData; secret: string; open: boolean; onClose: () => void }) {
  const cat = useMemo(() => buildCatalogue(), []);
  const [view, setView] = useState<C.SbView>(() => C.resolve(cat, null));
  const [edit, setEdit] = useState(false);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>("");
  const [newGroup, setNewGroup] = useState("");
  const barH = useBarHeight();

  const viewRef = useRef(view);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<C.SbStored | null | undefined>(undefined); // undefined = ekkert bíður; null = endurstilla
  const secretRef = useRef(secret);
  useEffect(() => { secretRef.current = secret; }, [secret]);

  const flush = useCallback(async (keepalive = false) => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (pending.current === undefined) return;
    const stored = pending.current;
    pending.current = undefined;
    setStatus("vista");
    let ok = false;
    try { ok = await postStored(stored, secretRef.current, keepalive); } catch { ok = false; }
    setStatus(ok ? "vistad" : "villa");
  }, []);

  const queue = useCallback((stored: C.SbStored | null) => {
    pending.current = stored;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 600);
  }, [flush]);

  /** Allar breytingar fara hér í gegn: ástand → afrit á tækinu → vistun á þjóni (með 0,6 s bið). */
  const act = useCallback((f: (v: C.SbView) => C.SbView) => {
    const next = f(viewRef.current);
    if (next === viewRef.current) return;
    viewRef.current = next;
    dirty.current = true;
    setView(next);
    const stored = C.toStored(next);
    try { window.localStorage.setItem(LS_KEY, JSON.stringify(stored)); } catch {}
    queue(stored);
  }, [queue]);

  const reset = () => {
    if (!window.confirm("Endurstilla valmyndina í sjálfgefna röð? Eigin flokkar og tenglar hverfa.")) return;
    const next = C.resolve(cat, null);
    viewRef.current = next;
    dirty.current = true;
    setView(next);
    try { window.localStorage.removeItem(LS_KEY); } catch {}
    queue(null);
    void flush();
  };

  /* sækja: afrit á tækinu strax (ekkert flökt), svo þjónninn sem ræður — nema Agnar sé þegar byrjaður að breyta */
  useEffect(() => {
    let dead = false;
    try {
      const local = C.parseStored(window.localStorage.getItem(LS_KEY));
      if (local) { const v = C.resolve(cat, local); viewRef.current = v; setView(v); }
    } catch {}
    sbSelect<{ gildi: string }[]>(`kjarni_stillingar?select=gildi&lykill=eq.${C.SB_KEY}`)
      .then((rows) => {
        if (dead || dirty.current) return;
        const server = C.parseStored(rows[0]?.gildi);
        if (!server) return;
        const v = C.resolve(cat, server);
        viewRef.current = v;
        setView(v);
        try { window.localStorage.setItem(LS_KEY, JSON.stringify(C.toStored(v))); } catch {}
      })
      .catch(() => {});
    return () => { dead = true; };
  }, [cat]);

  /* ekkert tapast þótt flipanum sé lokað á miðri bið */
  useEffect(() => {
    const out = () => { void flush(true); };
    window.addEventListener("pagehide", out);
    return () => { window.removeEventListener("pagehide", out); void flush(true); };
  }, [flush]);

  const searching = !edit && q.trim().length > 0;
  const groups = searching ? C.filterGroups(view.groups, q) : view.groups;
  const listGroups = view.groups.filter((g) => g.kind === "list");

  const body = (g: C.SbGroup): ReactNode => {
    if (g.kind === "leit") {
      return (
        <div className="sb-leit rgk-leit-reitur">
          <HeimilisfangLeit
            onVelja={(infoUrl) => { window.location.href = `/kjarni/turbopaint?plan=${encodeURIComponent(infoUrl)}`; }}
          />
          <a className="sb-link" href="/kjarni/turbopaint">Opna TurboPaint-borðið →</a>
        </div>
      );
    }
    if (g.kind === "stada") {
      const stats = [
        { l: "Vefir", v: String(data.sites.length) },
        { l: "Einingar", v: `${data.readyCount}/${data.totalCount}` },
        { l: "Pantanir", v: String(data.ordersCount) },
        { l: "Viðskiptavinir", v: String(data.kKunnar) },
      ];
      return (
        <>
          <div className="sb-stats">
            {stats.map((s) => (
              <div className="sb-stat" key={s.l}><b>{s.v}</b><small>{s.l}</small></div>
            ))}
          </div>
          <p className="sb-h3">Nýjasta virkni</p>
          {data.activity.length === 0 ? (
            <p className="sb-empty">Engin virkni enn.</p>
          ) : (
            <ul className="sb-act">
              {data.activity.slice(0, 4).map((a, i) => (
                <li key={i}>
                  <span className="sb-act-top"><span className="sb-tag">{a.t}</span><span className="sb-act-when">{a.when ? dags(a.when) : ""}</span></span>
                  <span className="sb-act-name">{a.nafn || "—"}</span>
                  {a.sub && <span className="sb-act-sub">{a.sub}</span>}
                </li>
              ))}
            </ul>
          )}
        </>
      );
    }
    if (g.items.length === 0) return <p className="sb-empty">{edit ? "Enginn tengill enn — bættu við hér að neðan." : "Enginn tengill."}</p>;
    if (!edit) {
      return (
        <>
          {g.items.map((it) => (
            <a key={it.id} className="sb-item" href={it.href} {...(it.ext ? { target: "_blank", rel: "noreferrer" } : {})}>
              <i className="sb-dia" aria-hidden="true" />
              <span>{it.label}</span>
              {it.ext && <span className="sb-ext" aria-hidden="true">↗</span>}
            </a>
          ))}
        </>
      );
    }
    return (
      <>
        {g.items.map((it, ii) => (
          <div className="sb-erow" key={it.id}>
            <span className="sb-elabel" title={it.href}>{it.label}{it.custom && <em> · eigin</em>}</span>
            <div className="sb-ectl">
              <select
                className="sb-sel"
                aria-label={`Færa „${it.label}“ í annan flokk`}
                value={g.id}
                onChange={(e) => act((v) => C.moveItemTo(v, it.id, e.target.value))}
              >
                {listGroups.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
              </select>
              <IconBtn label={`Upp: ${it.label}`} onClick={() => act((v) => C.moveItem(v, g.id, it.id, -1))} disabled={ii === 0}><ArrowUp /></IconBtn>
              <IconBtn label={`Niður: ${it.label}`} onClick={() => act((v) => C.moveItem(v, g.id, it.id, 1))} disabled={ii === g.items.length - 1}><ArrowDown /></IconBtn>
              <IconBtn label={it.custom ? `Eyða tengli: ${it.label}` : `Fela: ${it.label}`} onClick={() => act((v) => C.hideItem(v, it.id))}>
                {it.custom ? <Trash2 /> : <EyeOff />}
              </IconBtn>
            </div>
          </div>
        ))}
      </>
    );
  };

  const gbody = (g: C.SbGroup): ReactNode => (
    <>
      {body(g)}
      {edit && g.kind === "list" && <AddLink onAdd={(l, h) => act((v) => C.addItem(v, g.id, l, h))} />}
    </>
  );

  return (
    <>
      {open && <div className="sb-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside
        id="rgk-side"
        className={`rgk-side${open ? " open" : ""}${edit ? " editing" : ""}`}
        aria-label="Valmynd Stjórnstöðvarinnar"
        style={{ ["--sb-top" as string]: `${barH}px` }}
      >
        <div className="sb-top">
          <h2 className="sb-title">Valmynd</h2>
          <div className="sb-tools">
            <button type="button" className="sb-btn" onClick={() => act((v) => C.setAllOpen(v, false))}>Fella allt</button>
            <button type="button" className="sb-btn" onClick={() => act((v) => C.setAllOpen(v, true))}>Opna allt</button>
            <button type="button" className={`sb-btn sb-edit${edit ? " on" : ""}`} aria-pressed={edit} onClick={() => setEdit((e) => !e)}>
              {edit ? "Búið" : "Breyta"}
            </button>
            <button type="button" className="sb-btn sb-x" onClick={onClose} aria-label="Loka valmynd"><X size={16} /></button>
          </div>
        </div>

        {!edit && (
          <label className="sb-search">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Leita í tólum…" aria-label="Leita í tólum" />
          </label>
        )}
        {edit && <p className="sb-hint">Færðu flokka og tengla með örvunum, feldu þá sem þú vilt ekki sjá eða bættu við eigin. Vistast sjálfkrafa.</p>}

        <div className="sb-groups">
          {groups.map((g, gi) => (
            <section className="sb-group" key={g.id} data-open={g.open}>
              <div className="sb-ghead">
                {edit ? (
                  <>
                    <button
                      type="button"
                      className="sb-ib"
                      aria-expanded={g.open}
                      aria-label={g.open ? `Fella ${g.title}` : `Opna ${g.title}`}
                      onClick={() => act((v) => C.toggleOpen(v, g.id))}
                    >
                      <ChevronDown className={g.open ? "sb-up" : ""} />
                    </button>
                    <input
                      className="sb-input sb-rename"
                      value={g.title}
                      aria-label={`Heiti flokks (${g.title})`}
                      onChange={(e) => act((v) => C.renameGroup(v, g.id, e.target.value))}
                      onBlur={(e) => { if (!e.target.value.trim()) act((v) => C.renameGroup(v, g.id, g.defTitle ?? "Flokkur")); }}
                    />
                    <IconBtn label={`Flokkur upp: ${g.title}`} onClick={() => act((v) => C.moveGroup(v, g.id, -1))} disabled={gi === 0}><ArrowUp /></IconBtn>
                    <IconBtn label={`Flokkur niður: ${g.title}`} onClick={() => act((v) => C.moveGroup(v, g.id, 1))} disabled={gi === groups.length - 1}><ArrowDown /></IconBtn>
                    {g.custom ? (
                      <IconBtn label={`Eyða flokki: ${g.title}`} onClick={() => act((v) => C.removeGroup(v, g.id))}><Trash2 /></IconBtn>
                    ) : (
                      <IconBtn label={`Fela flokk: ${g.title}`} onClick={() => act((v) => C.hideGroup(v, g.id))}><EyeOff /></IconBtn>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    className="sb-gtoggle"
                    aria-expanded={g.open}
                    aria-controls={`sb-g-${g.id}`}
                    onClick={() => (searching ? undefined : act((v) => C.toggleOpen(v, g.id)))}
                  >
                    <span className="sb-gtitle">{g.title}</span>
                    {g.kind === "list" && <span className="sb-count">{g.items.length}</span>}
                    <ChevronDown className="sb-chev" aria-hidden="true" />
                  </button>
                )}
              </div>
              {g.open && !(edit && g.kind !== "list") && (
                <div id={`sb-g-${g.id}`} className="sb-gbody">{gbody(g)}</div>
              )}
            </section>
          ))}
          {searching && groups.length === 0 && <p className="sb-empty">Ekkert fannst fyrir „{q.trim()}“.</p>}
        </div>

        {edit && (
          <div className="sb-edit-extra">
            <form
              className="sb-form"
              onSubmit={(e) => { e.preventDefault(); if (!newGroup.trim()) return; act((v) => C.addGroup(v, newGroup)); setNewGroup(""); }}
            >
              <input className="sb-input" value={newGroup} onChange={(e) => setNewGroup(e.target.value)} placeholder="Heiti nýs flokks" aria-label="Heiti nýs flokks" />
              <button type="submit" className="sb-btn" disabled={!newGroup.trim()}><Plus size={14} aria-hidden="true" /> Nýr flokkur</button>
            </form>

            {(view.hiddenGroups.length > 0 || view.hiddenItems.length > 0) && (
              <div className="sb-hidden">
                <p className="sb-h3">Falið ({view.hiddenGroups.length + view.hiddenItems.length})</p>
                {view.hiddenGroups.map((g) => (
                  <div className="sb-erow sb-hrow" key={g.id}>
                    <span className="sb-elabel">{g.title}<em> · flokkur</em></span>
                    <IconBtn label={`Sýna flokk: ${g.title}`} onClick={() => act((v) => C.showGroup(v, g.id))}><Eye /></IconBtn>
                  </div>
                ))}
                {view.hiddenItems.map((it) => (
                  <div className="sb-erow sb-hrow" key={it.id}>
                    <span className="sb-elabel" title={it.href}>{it.label}</span>
                    <IconBtn label={`Sýna tengil: ${it.label}`} onClick={() => act((v) => C.showItem(v, it.id))}><Eye /></IconBtn>
                  </div>
                ))}
              </div>
            )}
            <button type="button" className="sb-btn sb-reset" onClick={reset}>Endurstilla í sjálfgefna röð</button>
          </div>
        )}

        <p className="sb-status" role="status" aria-live="polite">{status ? STATUS_TXT[status] : ""}</p>
      </aside>
    </>
  );
}
