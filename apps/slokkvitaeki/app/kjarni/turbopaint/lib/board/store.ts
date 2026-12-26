import { create } from "zustand";
import { newId } from "./ids";
import { anUttektarTengingar, cloneForPaste, objectsOrigin } from "./clipboard";
import {
  DEFAULT_LAYERS,
  LAYER_ALMENNT,
  ensureLayers,
  findLayer,
  layerStrokeForActive,
  objectLayerId,
  stampLayerId,
  type BoardLayer,
} from "./layers";
import type {
  BoardObject,
  Camera,
  DashStyle,
  ImportProgress,
  ImportQuality,
  Tool,
} from "./types";
import { crossingSignature, isCrossingMark, replaceCrossingMarks } from "./crossings";
import { GRID_GAP, objectsOnDocument, rescaleObject, snapValue } from "./geometry";
import {
  DEFAULT_ROOM_COLOR,
  DEFAULT_ROOM_NAME,
  DEFAULT_ROOM_OPACITY,
  fillAlpha,
  listRooms,
  renameRoomObjects,
  setRoomCounted as applyRoomCounted,
  setRoomExcluded as applyRoomExcluded,
  setRoomGataCount as applyRoomGataCount,
  styleRoomObjects,
  type RoomAppearance,
} from "./rooms";
import { addCorner, lokahlidSker, polygonBox, type HornNidurstada } from "./room-polygon";

const MAX_HISTORY = 80;

export interface StyleState {
  stroke: string;
  fill: string;
  strokeWidth: number;
  dash: DashStyle;
  stickyFill: string;
  fontSize: number;
  symbolId: string;
}

interface BoardStore {
  hydrated: boolean;
  name: string;
  objects: BoardObject[];
  selectedIds: string[];
  tool: Tool;
  camera: Camera;
  pixelsPerMeter: number | null;
  grid: boolean;
  snap: boolean;
  importQuality: ImportQuality;
  importProgress: ImportProgress | null;
  spacePan: boolean;
  /** While set, new room boxes join this group (L-shaped / irregular rými). */
  roomDraftGroupId: string | null;
  roomStyle: { color: string; opacity: number; counted: boolean };
  /** Fjölhyrningsrými í smíðum (tólið „roomPoly"): hornin í borðhnitum, [x0, y0, …]. */
  roomCorners: number[];
  startRoomPoly: () => void;
  addRoomCorner: (x: number, y: number, tol: number, frjalst?: boolean) => HornNidurstada;
  undoRoomCorner: () => void;
  /** Lokar rýminu og setur það á borðið. false = vantar horn eða hliðar skerast (haldið áfram að teikna). */
  finishRoomPoly: () => boolean;
  cancelRoomPoly: () => void;
  startRoomDraft: () => void;
  commitRoomDraft: () => void;
  cancelRoomDraft: () => void;
  renameRoom: (key: string, name: string) => void;
  applyRoomAppearance: (key: string | null, patch: RoomAppearance, recordHistory?: boolean) => void;
  setRoomCounted: (key: string, counted: boolean) => void;
  setRoomGataCount: (key: string, n: number) => void;
  setRoomExcluded: (key: string, excluded: boolean) => void;
  /** Cloud sync status for the current board (shown in the TopBar). */
  syncState: "idle" | "saving" | "synced" | "error";
  setSyncState: (s: "idle" | "saving" | "synced" | "error") => void;
  /** Bilið sem grindin sést með á núverandi zoomi — snap notar sama bil. */
  gridGap: number;
  setGridGap: (gap: number) => void;
  style: StyleState;
  layers: BoardLayer[];
  activeLayerId: string;
  /** Eru pípulagnirnar opnar í hliðarstikunni? Lokað = Lag-veljarinn í
   *  botnstikunni hverfur líka og allt lendir á Almennt (Agnar 02.09.2026). */
  pipesOpen: boolean;
  /** Sameiginlegt ógegnsæi ALLRA tákna, 0,15–1. Sjónstilling: dofnar merkingarnar
   *  svo teikningin undir sjáist. Breytir engum hlut — allir dofna jafnt. */
  symbolOpacity: number;
  past: BoardObject[][];
  future: BoardObject[][];
  setHydrated: (v: boolean) => void;
  setName: (name: string) => void;
  setTool: (tool: Tool) => void;
  /** Þvermál (mm) sem „Setja gegnumtak" merkir næsta punkt með. */
  gegnumtakMm: number;
  setGegnumtakMm: (mm: number) => void;
  setCamera: (camera: Camera) => void;
  setPixelsPerMeter: (n: number | null) => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  setImportQuality: (q: ImportQuality) => void;
  setImportProgress: (p: ImportProgress | null) => void;
  setSpacePan: (v: boolean) => void;
  setStyle: (partial: Partial<StyleState>) => void;
  setActiveLayer: (id: string) => void;
  setPipesOpen: (v: boolean) => void;
  /** Stækkar/minnkar teikningu og tekur fylgihlutina með — þeir halda stað
   *  á plani og kvarðast hlutfallslega. */
  resizeDocument: (
    id: string,
    next: { x: number; y: number; rotation: number; width: number; height: number }
  ) => void;
  setSymbolOpacity: (v: number) => void;
  toggleLayerVisible: (id: string) => void;
  toggleLayerLocked: (id: string) => void;
  /** „Sýna aðeins þetta lag": felur öll önnur lög; kallað aftur sýnir öll lög. */
  toggleSoloLayer: (id: string) => void;
  startFirewall: () => void;
  setSelected: (ids: string[]) => void;
  /** Hækkar í hvert sinn sem annað borð er opnað eða sótt: skilur hleðslu frá breytingu notandans. */
  bordNr: number;
  replaceBoard: (data: {
    name: string;
    objects: BoardObject[];
    camera: Camera;
    pixelsPerMeter: number | null;
    grid: boolean;
    snap: boolean;
    layers?: BoardLayer[];
    activeLayerId?: string;
  }) => void;
  addObjects: (objects: BoardObject[], select?: boolean) => void;
  /** „Finna rými“: setur rýmin inn og tekur út eldri rými úr veggjum sem þau koma í staðinn fyrir, í EINU sögu-skrefi. */
  skiptaRymum: (burt: string[], inn: BoardObject[]) => void;
  updateObjects: (
    ids: string[],
    updater: (obj: BoardObject) => BoardObject,
    recordHistory?: boolean
  ) => void;
  patchObject: (id: string, patch: Partial<BoardObject>, recordHistory?: boolean) => void;
  deleteIds: (ids: string[]) => void;
  bringForward: () => void;
  sendBackward: () => void;
  duplicateSelected: () => void;
  /** ⌘C — what was copied last (also written to the system clipboard by the app). */
  clipboard: BoardObject[];
  /** Pastes since the last copy; each one lands a step further so they do not stack. */
  pasteCount: number;
  copySelected: () => BoardObject[];
  cutSelected: () => BoardObject[];
  /**
   * ⌘V. `incoming` is what the system clipboard held (another board/tab);
   * without it the store's own clipboard is used. `at` puts the top-left of
   * the pasted set under that board point (right-click → Líma).
   */
  pasteObjects: (incoming?: BoardObject[], at?: { x: number; y: number }) => BoardObject[];
  /** Gátreitur: flip the tick (whole area turns green when checked). */
  toggleChecked: (id: string) => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  lockSelected: (locked: boolean) => void;
  /** Recompute pipe/wall gegnumtök. Returns how many crossings were stamped. */
  refreshCrossings: (recordHistory?: boolean) => number;
  undo: () => void;
  redo: () => void;
  commitHistory: () => void;
}

function cloneObjects(objects: BoardObject[]) {
  return structuredClone(objects);
}

export const PIPES_OPEN_KEY = "turbopaint:pipes-open";
export const SYMBOL_OPACITY_KEY = "turbopaint:symbol-opacity";

export const useBoardStore = create<BoardStore>((set, get) => ({
  hydrated: false,
  bordNr: 0,
  name: "TurboPaint",
  objects: [],
  selectedIds: [],
  // 2026-08-29 (Agnar): „Handarbendillinn má veljast default þegar maður fer
  // inn í kerfið." Fyrsta verkið á nýju borði er nánast alltaf að skoða og færa
  // teikninguna, ekki að velja hluti — og með „select" var auðvelt að grípa
  // óvart í hlut og hliðra honum áður en maður áttaði sig. „hand" er óvirkt í
  // þeim skilningi að það breytir engu á borðinu.
  // ATH: þetta er AÐEINS upphafsgildið. Tólin skipta sér áfram sjálf yfir í
  // „select" eftir að teiknað hefur verið (sjá setTool-köllin í BoardCanvas).
  tool: "hand",
  gegnumtakMm: 200,
  setGegnumtakMm: (mm) => set({ gegnumtakMm: Math.max(10, Math.min(3000, Math.round(mm) || 200)) }),
  camera: { x: 80, y: 64, scale: 0.62 },
  pixelsPerMeter: null,
  grid: true,
  snap: true,
  // 03.10.2026 (Agnar): leit á að sækja bestu gæði sjálfgefið. Stórar síður eru samt klemmdar í 40 MP.
  importQuality: "print",
  importProgress: null,
  spacePan: false,
  roomDraftGroupId: null,
  roomStyle: { color: DEFAULT_ROOM_COLOR, opacity: DEFAULT_ROOM_OPACITY, counted: true },
  roomCorners: [],
  syncState: "idle",
  setSyncState: (syncState) => set({ syncState }),
  gridGap: GRID_GAP,
  setGridGap: (gridGap) => set({ gridGap }),
  style: {
    stroke: "#1c1917",
    fill: "transparent",
    strokeWidth: 4,
    dash: "solid",
    stickyFill: "#fde047",
    fontSize: 22,
    symbolId: "extinguisher",
  },
  layers: DEFAULT_LAYERS.map((l) => ({ ...l })),
  activeLayerId: LAYER_ALMENNT,
  // Sjálfgefið lokað. LayerList les geymdu stillinguna eftir hleðslu — að lesa
  // localStorage hér myndi stangast á við þjóns-teikninguna.
  pipesOpen: false,
  symbolOpacity: 1,
  past: [],
  future: [],
  setHydrated: (hydrated) => set({ hydrated }),
  setName: (name) => set({ name }),
  setTool: (tool) => {
    if (get().tool === "room" && tool !== "room" && get().roomDraftGroupId) {
      get().commitRoomDraft();
    }
    // Skipt um tól í miðju fjölhyrningsrými (V, K …): loka því ef það er nothæft, annars sleppa hornunum.
    if (tool !== "roomPoly" && get().roomCorners.length) {
      get().finishRoomPoly();
      set({ roomCorners: [] });
    }
    set({ tool, selectedIds: tool === "select" ? get().selectedIds : [] });
  },
  startRoomPoly: () => {
    if (get().roomDraftGroupId) get().commitRoomDraft();
    set({ roomCorners: [], tool: "roomPoly", selectedIds: [] });
  },
  addRoomCorner: (x, y, tol, frjalst) => {
    const next = addCorner(get().roomCorners, { x, y }, tol, frjalst);
    if (next.kind === "added") set({ roomCorners: next.points });
    if (next.kind === "closed" && !get().finishRoomPoly()) return "ignored";
    return next.kind;
  },
  undoRoomCorner: () => set({ roomCorners: get().roomCorners.slice(0, -2) }),
  finishRoomPoly: () => {
    const corners = get().roomCorners;
    const box = lokahlidSker(corners) ? null : polygonBox(corners);
    if (!box) return false;
    const id = newId();
    const rs = get().roomStyle;
    set({ roomCorners: [] });
    get().addObjects([
      {
        id,
        type: "rect",
        ...box,
        fill: fillAlpha(rs.color, rs.opacity),
        stroke: rs.color,
        strokeWidth: 2,
        cornerRadius: 0,
        rotation: 0,
        opacity: 1,
        locked: false,
        hidden: false,
        name: DEFAULT_ROOM_NAME,
        isRoom: true,
        groupId: newId(),
        roomCounted: rs.counted,
        roomOpacity: rs.opacity,
        roomGataCount: 0,
      },
    ]);
    set({ tool: "select" });
    return true;
  },
  cancelRoomPoly: () => set({ roomCorners: [], tool: "select", selectedIds: [] }),
  startRoomDraft: () => {
    if (get().roomDraftGroupId) get().commitRoomDraft();
    set({ roomDraftGroupId: newId(), tool: "room", selectedIds: [] });
  },
  commitRoomDraft: () => {
    const gid = get().roomDraftGroupId;
    if (!gid) {
      set({ tool: "select" });
      return;
    }
    const ids = listRooms(get().objects).find((r) => r.key === gid)?.ids ?? [];
    set({ roomDraftGroupId: null, tool: "select", selectedIds: ids });
  },
  cancelRoomDraft: () => {
    const gid = get().roomDraftGroupId;
    const ids = gid ? (listRooms(get().objects).find((r) => r.key === gid)?.ids ?? []) : [];
    set({ roomDraftGroupId: null, tool: "select", selectedIds: [] });
    if (ids.length) get().deleteIds(ids);
  },
  renameRoom: (key, name) => {
    pushHistory(set, get);
    set({ objects: renameRoomObjects(get().objects, key, name) });
  },
  applyRoomAppearance: (key, patch, recordHistory = true) => {
    const roomStyle = { ...get().roomStyle, ...patch };
    if (!key) {
      set({ roomStyle });
      return;
    }
    if (recordHistory) pushHistory(set, get);
    set({
      roomStyle,
      objects: styleRoomObjects(get().objects, key, patch),
    });
  },
  setRoomCounted: (key, counted) => {
    pushHistory(set, get);
    set({
      roomStyle: { ...get().roomStyle, counted },
      objects: applyRoomCounted(get().objects, key, counted),
    });
  },
  setRoomGataCount: (key, n) => {
    pushHistory(set, get);
    set({ objects: applyRoomGataCount(get().objects, key, n) });
  },
  setRoomExcluded: (key, excluded) => {
    pushHistory(set, get);
    set({ objects: applyRoomExcluded(get().objects, key, excluded) });
  },
  setCamera: (camera) => set({ camera }),
  setPixelsPerMeter: (pixelsPerMeter) => set({ pixelsPerMeter }),
  toggleGrid: () => set({ grid: !get().grid }),
  toggleSnap: () => set({ snap: !get().snap }),
  setImportQuality: (importQuality) => set({ importQuality }),
  setImportProgress: (importProgress) => set({ importProgress }),
  setSpacePan: (spacePan) => set({ spacePan }),
  setStyle: (partial) => set({ style: { ...get().style, ...partial } }),
  setActiveLayer: (id) => {
    const layers = get().layers;
    if (!findLayer(layers, id)) return;
    const stroke = layerStrokeForActive(layers, id);
    set({
      activeLayerId: id,
      style: stroke ? { ...get().style, stroke } : get().style,
    });
  },
  resizeDocument: (id, next) => {
    const objects = get().objects;
    const image = objects.find((o) => o.id === id);
    if (!image || image.type !== "image") return;
    const from = { x: image.x, y: image.y, width: image.width, height: image.height };
    const to = { x: next.x, y: next.y, width: next.width, height: next.height };
    const followers = new Set(objectsOnDocument(image, objects).map((f) => f.id));
    get().updateObjects(
      [id, ...followers],
      (item) => {
        if (item.id === id) return { ...item, ...next };
        return rescaleObject(item, from, to);
      },
      false
    );
  },
  setPipesOpen: (pipesOpen) => {
    // Lokist lagnirnar meðan lagnalag er virkt færist teiknunin á Almennt —
    // annars lentu nýir strokar á földu lagi án sýnilegs veljara.
    const cur = get().layers.find((l) => l.id === get().activeLayerId);
    if (!pipesOpen && cur?.kind === "piping") get().setActiveLayer(LAYER_ALMENNT);
    set({ pipesOpen });
    try {
      window.localStorage.setItem(PIPES_OPEN_KEY, pipesOpen ? "1" : "0");
    } catch {
      /* privat gluggi — stillingin lifir þá bara lotuna */
    }
  },
  setSymbolOpacity: (v) => {
    const symbolOpacity = Math.min(1, Math.max(0.15, v));
    set({ symbolOpacity });
    try {
      window.localStorage.setItem(SYMBOL_OPACITY_KEY, String(symbolOpacity));
    } catch {
      /* privat gluggi — stillingin lifir þá bara lotuna */
    }
  },
  toggleLayerVisible: (id) => {
    const layers = get().layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l));
    const hidden = layers.find((l) => l.id === id && !l.visible);
    let selectedIds = get().selectedIds;
    if (hidden) {
      selectedIds = selectedIds.filter((sid) => {
        const obj = get().objects.find((o) => o.id === sid);
        return !obj || objectLayerId(obj) !== id;
      });
    }
    set({ layers, selectedIds });
  },
  toggleSoloLayer: (id) => {
    const cur = get().layers;
    const aloneNow = cur.every((l) => (l.id === id ? l.visible : !l.visible));
    const layers = cur.map((l) => ({ ...l, visible: aloneNow ? true : l.id === id }));
    const selectedIds = aloneNow
      ? get().selectedIds
      : get().selectedIds.filter((sid) => {
          const obj = get().objects.find((o) => o.id === sid);
          return !obj || objectLayerId(obj) === id;
        });
    set({ layers, selectedIds });
  },
  toggleLayerLocked: (id) => {
    const layers = get().layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l));
    const locked = layers.find((l) => l.id === id && l.locked);
    let selectedIds = get().selectedIds;
    if (locked) {
      selectedIds = selectedIds.filter((sid) => {
        const obj = get().objects.find((o) => o.id === sid);
        return !obj || objectLayerId(obj) !== id;
      });
    }
    set({ layers, selectedIds });
  },
  startFirewall: () => {
    // Default eldveggur to red, but respect a colour the user already picked;
    // width/dash always stay as pre-chosen in the StyleStrip.
    const st = get().style;
    set({
      // Sjálfgefinn nýr eldveggur = EI-60 appelsínugult (litaregla Agnars)
      style: st.stroke === "#1c1917" ? { ...st, stroke: "#ea580c" } : st,
      tool: "firewall",
      selectedIds: [],
    });
  },
  setSelected: (selectedIds) => set({ selectedIds }),
  replaceBoard: (data) => {
    const layers = ensureLayers(data.layers);
    const activeLayerId =
      data.activeLayerId && findLayer(layers, data.activeLayerId)
        ? data.activeLayerId
        : LAYER_ALMENNT;
    const objects = data.objects.map((o) => stampLayerId(o, objectLayerId(o)));
    set({
      ...data,
      layers,
      activeLayerId,
      objects,
      selectedIds: [],
      bordNr: get().bordNr + 1,
      past: [],
      future: [],
      roomDraftGroupId: null,
      roomCorners: [],
    });
  },
  addObjects: (incoming, select = true) => {
    const { objects, activeLayerId } = get();
    pushHistory(set, get);
    const stamped = incoming.map((o) => stampLayerId(o, activeLayerId));
    const images = stamped.filter((o) => o.type === "image");
    const rest = stamped.filter((o) => o.type !== "image");
    const existingImages = objects.filter((o) => o.type === "image");
    const existingRest = objects.filter((o) => o.type !== "image");
    const next = replaceCrossingMarks([...existingImages, ...images, ...existingRest, ...rest]);
    set({
      objects: next,
      selectedIds: select ? incoming.map((o) => o.id) : [],
    });
  },
  skiptaRymum: (burt, inn) => {
    pushHistory(set, get);
    const ut = new Set(burt);
    const { objects, activeLayerId } = get();
    set({
      objects: [...objects.filter((o) => !ut.has(o.id)), ...inn.map((o) => stampLayerId(o, activeLayerId))],
      selectedIds: [],
    });
  },
  updateObjects: (ids, updater, recordHistory = true) => {
    if (recordHistory) pushHistory(set, get);
    const idSet = new Set(ids);
    set({
      objects: get().objects.map((obj) => (idSet.has(obj.id) ? updater(obj) : obj)),
    });
  },
  patchObject: (id, patch, recordHistory = true) => {
    if (recordHistory) pushHistory(set, get);
    set({
      objects: get().objects.map((obj) =>
        obj.id === id ? ({ ...obj, ...patch } as BoardObject) : obj
      ),
    });
  },
  deleteIds: (ids) => {
    if (!ids.length) return;
    pushHistory(set, get);
    const idSet = new Set(ids);
    set({
      objects: replaceCrossingMarks(get().objects.filter((o) => !idSet.has(o.id))),
      selectedIds: get().selectedIds.filter((id) => !idSet.has(id)),
    });
  },
  bringForward: () => {
    const { objects, selectedIds } = get();
    if (!selectedIds.length) return;
    pushHistory(set, get);
    const idSet = new Set(selectedIds);
    const moving = objects.filter((o) => idSet.has(o.id));
    const staying = objects.filter((o) => !idSet.has(o.id));
    set({ objects: [...staying, ...moving] });
  },
  sendBackward: () => {
    const { objects, selectedIds } = get();
    if (!selectedIds.length) return;
    pushHistory(set, get);
    const idSet = new Set(selectedIds);
    const moving = objects.filter((o) => idSet.has(o.id));
    const staying = objects.filter((o) => !idSet.has(o.id));
    set({ objects: [...moving, ...staying] });
  },
  toggleChecked: (id) => {
    const target = get().objects.find((o) => o.id === id);
    if (!target || target.type !== "rect" || !target.isCheckbox) return;
    pushHistory(set, get);
    set({
      objects: get().objects.map((o) =>
        o.id === id && o.type === "rect" ? { ...o, checked: !o.checked } : o
      ),
    });
  },
  clipboard: [],
  pasteCount: 0,
  copySelected: () => {
    const { objects, selectedIds } = get();
    const idSet = new Set(selectedIds);
    const copied = cloneObjects(objects.filter((o) => idSet.has(o.id) && !o.locked));
    if (copied.length) set({ clipboard: copied, pasteCount: 0 });
    return copied;
  },
  cutSelected: () => {
    const copied = get().copySelected();
    if (copied.length) get().deleteIds(copied.map((o) => o.id));
    return copied;
  },
  pasteObjects: (incoming, at) => {
    const source = incoming?.length ? incoming : get().clipboard;
    if (!source.length) return [];
    const step = 24 * (get().pasteCount + 1);
    const origin = objectsOrigin(source);
    const offset = at ? { x: at.x - origin.x, y: at.y - origin.y } : { x: step, y: step };
    const copies = cloneForPaste(source, offset);
    get().addObjects(copies, true);
    set({ pasteCount: get().pasteCount + 1, tool: "select" });
    return copies;
  },
  duplicateSelected: () => {
    const { objects, selectedIds } = get();
    const groupMap = new Map<string, string>();
    const copies = objects
      .filter((o) => selectedIds.includes(o.id) && !o.locked)
      .map((o) => {
        const copy = { ...anUttektarTengingar(structuredClone(o)), id: newId(), x: o.x + 24, y: o.y + 24 };
        if (copy.groupId) {
          if (!groupMap.has(copy.groupId)) groupMap.set(copy.groupId, newId());
          copy.groupId = groupMap.get(copy.groupId);
        }
        return copy;
      });
    if (!copies.length) return;
    pushHistory(set, get);
    set({
      objects: [...objects, ...copies],
      selectedIds: copies.map((o) => o.id),
    });
  },
  groupSelected: () => {
    const { selectedIds } = get();
    if (selectedIds.length < 2) return;
    pushHistory(set, get);
    const gid = newId();
    const idSet = new Set(selectedIds);
    set({
      objects: get().objects.map((o) => (idSet.has(o.id) ? { ...o, groupId: gid } : o)),
    });
  },
  ungroupSelected: () => {
    const { selectedIds } = get();
    if (!selectedIds.length) return;
    pushHistory(set, get);
    const idSet = new Set(selectedIds);
    set({
      objects: get().objects.map((o) =>
        idSet.has(o.id) && o.groupId ? { ...o, groupId: undefined } : o
      ),
    });
  },
  refreshCrossings: (recordHistory = true) => {
    const current = get().objects;
    const next = replaceCrossingMarks(current);
    if (crossingSignature(current) === crossingSignature(next)) {
      return next.filter(isCrossingMark).length;
    }
    if (recordHistory) pushHistory(set, get);
    set({ objects: next });
    return next.filter(isCrossingMark).length;
  },
  lockSelected: (locked) => {
    const { selectedIds } = get();
    if (!selectedIds.length) return;
    pushHistory(set, get);
    const idSet = new Set(selectedIds);
    set({
      objects: get().objects.map((o) => (idSet.has(o.id) ? { ...o, locked } : o)),
    });
  },
  undo: () => {
    // Í miðju fjölhyrningsrými tekur „Afturkalla" síðasta hornið, ekki eldri aðgerð á borðinu.
    if (get().roomCorners.length) return get().undoRoomCorner();
    const { past, objects, future } = get();
    if (!past.length) return;
    const prev = past[past.length - 1];
    set({
      objects: prev,
      past: past.slice(0, -1),
      future: [...future, cloneObjects(objects)],
      selectedIds: [],
    });
  },
  redo: () => {
    const { future, objects, past } = get();
    if (!future.length) return;
    const next = future[future.length - 1];
    set({
      objects: next,
      future: future.slice(0, -1),
      past: [...past, cloneObjects(objects)],
      selectedIds: [],
    });
  },
  commitHistory: () => pushHistory(set, get),
}));

function pushHistory(
  set: (partial: Partial<BoardStore>) => void,
  get: () => BoardStore
) {
  const { past, objects } = get();
  const nextPast = [...past, cloneObjects(objects)];
  if (nextPast.length > MAX_HISTORY) nextPast.shift();
  set({ past: nextPast, future: [] });
}

export { newId } from "./ids";

export function snapPoint(x: number, y: number) {
  const { snap, gridGap } = useBoardStore.getState();
  const gap = gridGap || GRID_GAP;
  return {
    x: snapValue(x, gap, snap),
    y: snapValue(y, gap, snap),
  };
}
