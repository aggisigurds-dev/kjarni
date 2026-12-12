/* Hliðarstika Stjórnstöðvarinnar — gögn og hreinar aðgerðir (engin React, engin gögn úr appinu: listinn kemur inn
 * sem færibreyta úr sidebar-gogn.ts, svo þetta er prófanlegt með node:test).
 *
 * Tvö lög:
 *   SbGroupDef[]  — sjálfgefni listinn úr kóðanum (flokkar + undirflipar)
 *   SbStored      — það sem Agnar hefur breytt (röð, falið, nöfn, opið/lokað, eigin flokkar og tenglar),
 *                   geymt á þjóni (kjarni_stillingar) svo röðin sé eins í síma og tölvu.
 * resolve() blandar þeim saman. Nýir tenglar sem bætast í kóðann koma sjálfkrafa inn í sinn flokk
 * (nema Agnar hafi falið þá), og tenglar sem hverfa úr kóðanum falla út án villu. */

export const SB_KEY = "stjornstod_hlidarstika";
export const SB_VERSION = 1;

export type SbKind = "list" | "leit" | "stada";
export type SbItem = { id: string; label: string; href: string; ext?: boolean; custom?: boolean };
export type SbGroupDef = { id: string; title: string; kind: SbKind; open: boolean; items: SbItem[] };
export type SbGroup = {
  id: string;
  title: string;
  /** upprunalegt heiti úr kóðanum (eigin flokkar hafa það ekki) — notað til að vista aðeins breytt heiti */
  defTitle?: string;
  kind: SbKind;
  open: boolean;
  custom?: boolean;
  items: SbItem[];
};
export type SbView = {
  groups: SbGroup[];
  hiddenGroups: SbGroup[];
  hiddenItems: SbItem[];
  /** id tengils → flokkur sem hann tilheyrir sjálfgefið (hvert „Sýna“ á falinn tengil fer) */
  home: Record<string, string>;
};
export type SbStored = {
  v: number;
  order: string[];
  hiddenGroups: string[];
  groups: Record<string, { title?: string; open?: boolean; items?: string[] }>;
  hiddenItems: string[];
  customGroups: { id: string; title: string }[];
  customItems: { id: string; label: string; href: string; ext?: boolean }[];
};

export const emptyStored = (): SbStored => ({
  v: SB_VERSION, order: [], hiddenGroups: [], groups: {}, hiddenItems: [], customGroups: [], customItems: [],
});

const isStr = (x: unknown): x is string => typeof x === "string" && x.length > 0;
const strs = (x: unknown): string[] => (Array.isArray(x) ? x.filter(isStr) : []);

/** Les vistaða stillingu úr texta. Skemmd eða tóm gögn → null (sjálfgefinn listi). */
export function parseStored(text: string | null | undefined): SbStored | null {
  if (!text || !text.trim()) return null;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.v === "number" && r.v > SB_VERSION) return null;
  const groups: SbStored["groups"] = {};
  if (r.groups && typeof r.groups === "object" && !Array.isArray(r.groups)) {
    for (const [id, val] of Object.entries(r.groups as Record<string, unknown>)) {
      if (!val || typeof val !== "object") continue;
      const g = val as Record<string, unknown>;
      groups[id] = {
        title: isStr(g.title) ? g.title : undefined,
        open: typeof g.open === "boolean" ? g.open : undefined,
        items: Array.isArray(g.items) ? strs(g.items) : undefined,
      };
    }
  }
  const customGroups = Array.isArray(r.customGroups)
    ? (r.customGroups as unknown[]).flatMap((g) => {
        const o = g as Record<string, unknown> | null;
        return o && isStr(o.id) && isStr(o.title) ? [{ id: o.id, title: o.title }] : [];
      })
    : [];
  const customItems = Array.isArray(r.customItems)
    ? (r.customItems as unknown[]).flatMap((i) => {
        const o = i as Record<string, unknown> | null;
        return o && isStr(o.id) && isStr(o.label) && isStr(o.href)
          ? [{ id: o.id, label: o.label, href: o.href, ext: o.ext === true ? true : undefined }]
          : [];
      })
    : [];
  return {
    v: SB_VERSION,
    order: strs(r.order),
    hiddenGroups: strs(r.hiddenGroups),
    groups,
    hiddenItems: strs(r.hiddenItems),
    customGroups,
    customItems,
  };
}

/** Sjálfgefinn listi + breytingar Agnars → það sem er teiknað. */
export function resolve(cat: SbGroupDef[], stored: SbStored | null): SbView {
  const s = stored ?? emptyStored();
  const customIds = new Set(s.customGroups.map((g) => g.id));
  const defs: SbGroupDef[] = [
    ...cat,
    ...s.customGroups
      .filter((g) => !cat.some((c) => c.id === g.id))
      .map((g) => ({ id: g.id, title: g.title, kind: "list" as const, open: true, items: [] as SbItem[] })),
  ];
  const itemById = new Map<string, SbItem>();
  const home: Record<string, string> = {};
  for (const g of cat) for (const it of g.items) if (!itemById.has(it.id)) { itemById.set(it.id, it); home[it.id] = g.id; }
  for (const it of s.customItems) itemById.set(it.id, { ...it, custom: true });

  const hidden = new Set(s.hiddenItems);
  const hiddenGroupIds = new Set(s.hiddenGroups);
  const known = new Set(defs.map((d) => d.id));
  const order = [
    ...s.order.filter((id, i) => known.has(id) && s.order.indexOf(id) === i),
    ...defs.map((d) => d.id).filter((id) => !s.order.includes(id)),
  ];

  const placedAnywhere = new Set<string>();
  for (const st of Object.values(s.groups)) for (const id of st.items ?? []) placedAnywhere.add(id);

  const used = new Set<string>();
  const all: SbGroup[] = order.map((id) => {
    const def = defs.find((d) => d.id === id)!;
    const st = s.groups[id] ?? {};
    const ids = (st.items ?? []).filter((i) => itemById.has(i) && !hidden.has(i) && !used.has(i));
    ids.forEach((i) => used.add(i));
    const custom = customIds.has(id) && !cat.some((c) => c.id === id);
    return {
      id,
      title: st.title || def.title,
      defTitle: custom ? undefined : def.title,
      kind: def.kind,
      open: st.open ?? def.open,
      custom: custom || undefined,
      items: ids.map((i) => itemById.get(i)!),
    };
  });
  const byId = new Map(all.map((g) => [g.id, g]));
  /* nýir tenglar úr kóðanum sem Agnar hefur aldrei séð → í sinn flokk, aftast */
  for (const g of cat) {
    const target = byId.get(g.id);
    if (!target) continue;
    for (const it of g.items) {
      if (used.has(it.id) || hidden.has(it.id) || placedAnywhere.has(it.id) || home[it.id] !== g.id) continue;
      target.items.push(it);
      used.add(it.id);
    }
  }
  /* eigin tenglar sem enginn flokkur geymir lengur (flokki eytt) → fyrsti listaflokkurinn */
  const firstList = all.find((g) => g.kind === "list" && !hiddenGroupIds.has(g.id)) ?? all.find((g) => g.kind === "list");
  if (firstList) {
    for (const it of itemById.values()) {
      if (used.has(it.id) || hidden.has(it.id) || placedAnywhere.has(it.id)) continue;
      firstList.items.push(it);
      used.add(it.id);
    }
  }
  return {
    groups: all.filter((g) => !hiddenGroupIds.has(g.id)),
    hiddenGroups: all.filter((g) => hiddenGroupIds.has(g.id)),
    hiddenItems: s.hiddenItems.filter((id) => itemById.has(id)).map((id) => itemById.get(id)!),
    home,
  };
}

/** Það sem á að vista: aðeins mismunurinn sem skiptir máli. */
export function toStored(v: SbView): SbStored {
  const everyGroup = [...v.groups, ...v.hiddenGroups];
  const groups: SbStored["groups"] = {};
  for (const g of everyGroup) {
    groups[g.id] = {
      title: g.defTitle !== undefined && g.title === g.defTitle ? undefined : g.title,
      open: g.open,
      items: g.items.map((i) => i.id),
    };
  }
  const customItems = new Map<string, SbItem>();
  for (const g of everyGroup) for (const it of g.items) if (it.custom) customItems.set(it.id, it);
  return {
    v: SB_VERSION,
    order: v.groups.map((g) => g.id),
    hiddenGroups: v.hiddenGroups.map((g) => g.id),
    groups,
    hiddenItems: v.hiddenItems.map((i) => i.id),
    customGroups: everyGroup.filter((g) => g.custom).map((g) => ({ id: g.id, title: g.title })),
    customItems: [...customItems.values()].map((i) => ({ id: i.id, label: i.label, href: i.href, ext: i.ext })),
  };
}

/* ---------- aðgerðir (óbreytanleg gildi inn og út) ---------- */

const swap = <T,>(arr: T[], i: number, j: number): T[] => {
  if (j < 0 || j >= arr.length) return arr;
  const next = arr.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};
const mapGroup = (v: SbView, id: string, f: (g: SbGroup) => SbGroup): SbView => ({
  ...v,
  groups: v.groups.map((g) => (g.id === id ? f(g) : g)),
});
const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const toggleOpen = (v: SbView, id: string): SbView => mapGroup(v, id, (g) => ({ ...g, open: !g.open }));
export const setAllOpen = (v: SbView, open: boolean): SbView => ({ ...v, groups: v.groups.map((g) => ({ ...g, open })) });

export function moveGroup(v: SbView, id: string, dir: -1 | 1): SbView {
  const i = v.groups.findIndex((g) => g.id === id);
  return i < 0 ? v : { ...v, groups: swap(v.groups, i, i + dir) };
}
export function moveItem(v: SbView, gid: string, iid: string, dir: -1 | 1): SbView {
  return mapGroup(v, gid, (g) => {
    const i = g.items.findIndex((x) => x.id === iid);
    return i < 0 ? g : { ...g, items: swap(g.items, i, i + dir) };
  });
}
export function moveItemTo(v: SbView, iid: string, toGid: string): SbView {
  const item = v.groups.flatMap((g) => g.items).find((x) => x.id === iid);
  if (!item || !v.groups.some((g) => g.id === toGid && g.kind === "list")) return v;
  return {
    ...v,
    groups: v.groups.map((g) => {
      const without = g.items.filter((x) => x.id !== iid);
      return g.id === toGid ? { ...g, items: [...without, item] } : { ...g, items: without };
    }),
  };
}
/** Innbyggður tengill → falinn (kemur aftur með „Sýna“); eigin tengli er eytt. */
export function hideItem(v: SbView, iid: string): SbView {
  const item = v.groups.flatMap((g) => g.items).find((x) => x.id === iid);
  if (!item) return v;
  const groups = v.groups.map((g) => ({ ...g, items: g.items.filter((x) => x.id !== iid) }));
  return item.custom ? { ...v, groups } : { ...v, groups, hiddenItems: [...v.hiddenItems, item] };
}
export function showItem(v: SbView, iid: string, gid?: string): SbView {
  const item = v.hiddenItems.find((x) => x.id === iid);
  if (!item) return v;
  const want = gid ?? v.home[iid];
  const target = v.groups.find((g) => g.id === want && g.kind === "list") ?? v.groups.find((g) => g.kind === "list");
  const rest = v.hiddenItems.filter((x) => x.id !== iid);
  if (!target) return { ...v, hiddenItems: rest };
  return { ...v, hiddenItems: rest, groups: v.groups.map((g) => (g.id === target.id ? { ...g, items: [...g.items, item] } : g)) };
}
export function hideGroup(v: SbView, id: string): SbView {
  const g = v.groups.find((x) => x.id === id);
  if (!g) return v;
  return { ...v, groups: v.groups.filter((x) => x.id !== id), hiddenGroups: [...v.hiddenGroups, g] };
}
export function showGroup(v: SbView, id: string): SbView {
  const g = v.hiddenGroups.find((x) => x.id === id);
  if (!g) return v;
  return { ...v, hiddenGroups: v.hiddenGroups.filter((x) => x.id !== id), groups: [...v.groups, g] };
}
export const renameGroup = (v: SbView, id: string, title: string): SbView => mapGroup(v, id, (g) => ({ ...g, title }));

export function addGroup(v: SbView, title: string): SbView {
  const t = title.trim();
  if (!t) return v;
  return { ...v, groups: [...v.groups, { id: uid("g"), title: t, kind: "list", open: true, custom: true, items: [] }] };
}
/** Aðeins eigin flokkum er eytt; tenglarnir fara í næsta listaflokk (innbyggðir) eða hverfa (eigin). */
export function removeGroup(v: SbView, id: string): SbView {
  const g = v.groups.find((x) => x.id === id);
  if (!g || !g.custom) return v;
  const rest = v.groups.filter((x) => x.id !== id);
  const target = rest.find((x) => x.kind === "list");
  const moved = g.items;
  return {
    ...v,
    groups: target ? rest.map((x) => (x.id === target.id ? { ...x, items: [...x.items, ...moved] } : x)) : rest,
  };
}
export function addItem(v: SbView, gid: string, label: string, href: string): SbView {
  const l = label.trim();
  const h = href.trim();
  if (!l || !h) return v;
  const ext = /^https?:\/\//i.test(h);
  const link = ext || h.startsWith("/") ? h : `/${h}`;
  return mapGroup(v, gid, (g) => ({ ...g, items: [...g.items, { id: uid("c"), label: l, href: link, ext: ext || undefined, custom: true }] }));
}

/* ---------- leit ---------- */

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Leit: aðeins flokkar með samsvarandi tengla (listaflokkar); tóm leit skilar öllu óbreyttu. */
export function filterGroups(groups: SbGroup[], q: string): SbGroup[] {
  const needle = fold(q.trim());
  if (!needle) return groups;
  return groups
    .filter((g) => g.kind === "list")
    .map((g) => ({ ...g, open: true, items: g.items.filter((i) => fold(i.label).includes(needle) || fold(i.href).includes(needle)) }))
    .filter((g) => g.items.length > 0);
}
