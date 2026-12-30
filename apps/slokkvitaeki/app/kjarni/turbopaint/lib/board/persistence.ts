import { del, get, set } from "idb-keyval";
import { erAllarMyndirGeymdar, festaIGeymslu, getAssetBlob, hydrateAssets, putAsset, vistaAssetStadbundid } from "./assets";
import { jafnt, sameinaBord } from "./bord-samruni";
import { createDemoBoard } from "./demo-board";
import { newId } from "./ids";
import { ensureLayers, objectLayerId, stampLayerId } from "./layers";
import { erSkodun, useSkodun, type ThjalfunMerki } from "./skodun";
import { isDuplicateStorageError } from "./storage-errors";
import { assetPublicUrl, getSupabase, uppfaeraRodVidLokun } from "./supabase";
import { useBoardStore } from "./store";
import type { BoardDocument, BoardObject } from "./types";

// Per-board local persistence + last-write-wins cloud sync (turbopaint_boards).
// Local IndexedDB is the source of truth while editing; the cloud copy is a
// mirror so the same boards open on every device.

const LEGACY_DOC_KEY = "kjarni-board-v1";
const INDEX_KEY = "tp-index-v1";
const UPLOADED_KEY = "tp-uploaded-v1";

const OYTT_KEY = "tp-oytt-v1";

const boardKey = (id: string) => `tp-board-v1:${id}`;
const grunnKey = (id: string) => `tp-grunn-v1:${id}`;

export interface BoardListEntry {
  id: string;
  name: string;
  updatedAt: string;
  remote?: boolean;
}

interface BoardIndex {
  currentId: string | null;
  boards: BoardListEntry[];
}

// EFNI OG AUÐKENNI FYLGJAST AÐ (30.12.2026, gagnatap í framleiðslu): `currentBoardId` á efnið sem er í store. Áður færðist
// auðkennið strax við opnun en efni fyrra borðsins stóð áfram á meðan beðið var eftir skýinu; vistun eða ýting á þeim tíma
// skrifaði efni A yfir borð B. Reglurnar:
//   1. Auðkennið breytist AÐEINS í skiptaUm() (eða þar sem efnið í store tilheyrir nýja auðkenninu þegar) og alltaf í sama
//      tifi og efnið — ekkert `await` á milli. null = efnið í store tilheyrir engu borði og má hvergi skrifast.
//   2. Hvert fall sem bíður (await) heldur utan um {id, doc} frá því áður og les ekki currentBoardId aftur á eftir nema til
//      að athuga hvort borðið sé enn opið.
//   3. Óýtt vinna borðs sem er yfirgefið fer í `bidYting` undir SÍNU auðkenni (kvedjaBord).
let currentBoardId: string | null = null;
/** Hækkar við hverja beiðni um opnun: hægari, eldri opnun sem svarar á eftir nýrri er hent. */
let opnunNr = 0;
/** Hækkar í hvert sinn sem skipt er um borð í store. */
let setaNr = 0;
/** Borð sem var opnað úr tækinu og skýið á eftir að svara um: ekki ýtt fyrr en vitað er hvort skýið á nýrri útgáfu. */
let bidurSkys: string | null = null;
/** Óýtt efni borða sem eru ekki lengur opin. Lifir í minni; skjalið er líka vistað í tækið, svo opnun borðsins ýtir því. */
const bidYting = new Map<string, BoardDocument>();
/** Borð sem þetta tæki er að eyða („reynir": skýið hefur ekki svarað) eða hefur eytt — ekkert má skrifa þau aftur. */
const eydd = new Map<string, "reynir" | "eytt">();
let ytirId: string | null = null;
let uploadedAssets: Set<string> | null = null;
let pushTimer: number | undefined;
let saveTimer: number | undefined;
let pushInFlight = false;
let pushAgain = false;
let mistokst = false;
let tilraunir = 0;
const ENDURTEKNING_MS = [4000, 8000, 15000, 30000, 60000];
let listenersInstalled = false;

// Last-write-wins má ALDREI stimplast á ýtingar-tíma: gömul flipi sem ýtir
// GÖMLU efni fengi þá nýjasta tímastimpilinn og myndi éta nýja vinnu á hinu
// tækinu við næsta pull. updatedAt fylgir því síðustu EFNISbreytingu — og
// ýting gerist bara þegar efnið breyttist í alvöru.
let lastContentJson = "";
let lastUpdatedAt = "";
let dirtySincePush = false;

// Eyðing milli tækja. Borði er mjúk-eytt (deleted=true) en pushBoard skrifar deleted=false — án varnar lifnaði eytt borð
// við í hvert sinn sem ANNAÐ tæki opnaði sitt eintak (t.d. síðasta opna borðið við ræsingu). `eyttISkyi` man að röð opna
// borðsins er eydd í skýinu og hvaða útgáfu hún bar þá; `ovisstUmSky` er borð sem var opnað án þess að skýið svaraði
// (án nets) — fyrsta ýtingin spyr þá fyrst. Hvort tveggja er lyklað á auðkenni, svo ný borð þurfa enga núllstillingu.
let eyttISkyi: { id: string; kl: string } | null = null;
let ovisstUmSky: string | null = null;

// Nýtt, autt borð sem ekkert hefur verið gert við lifir aðeins í minni (Agnar 05.11.2026: „ef maður opnar eitthvað þá
// verður borð sem er bara þarna"): engin færsla á tækinu né röð í skýinu fyrr en eitthvað er sett á það eða því gefið
// nafn. Yfirgefið autt borð hverfur þá af sjálfu sér.
let obirt: { id: string; nafn: string } | null = null;

// GRUNNUR (30.12.2026): útgáfan sem þetta tæki samstillti síðast við skýið. Beri röðin í skýinu annan tíma en grunnurinn
// þegar ýtt er hefur annað tæki vistað á meðan — þá er sameinað hlut fyrir hlut (bord-samruni.ts) í stað þess að skrifa
// yfir. `null` = vitað að enginn grunnur á við (úttektaropnun: FloorPlan er sannleikurinn); vanti færslu er lesið úr tækinu.
interface Grunnur {
  /** updated_at raðarinnar eins og skýið skilaði því (eða eins og við skrifuðum það). */
  kl: string;
  doc: BoardDocument;
}
const grunnar = new Map<string, Grunnur | null>();

async function lesaGrunn(id: string): Promise<Grunnur | null> {
  if (!grunnar.has(id)) {
    const g = (await get<Grunnur>(grunnKey(id)).catch(() => undefined)) ?? null;
    if (!grunnar.has(id)) grunnar.set(id, g);
  }
  return grunnar.get(id) ?? null;
}

function setjaGrunn(id: string, doc: BoardDocument, kl: string | null | undefined) {
  const g = { kl: kl || doc.updatedAt || "", doc: stadla(doc) };
  grunnar.set(id, g);
  void set(grunnKey(id), g).catch(() => {}); // tækið fullt: grunnurinn lifir þá í minni
}

async function gleymaGrunni(id: string) {
  grunnar.delete(id);
  await del(grunnKey(id)).catch(() => {});
  await merkjaOytt(id, false);
}

/** Sama snið og efnið fær í store (lag á hverjum hlut), svo samanburðurinn sjái aðeins raunverulegar breytingar. */
function stadla(doc: BoardDocument): BoardDocument {
  const objects = (doc.version ?? 1) < 2 ? migrateBoardObjects(doc.objects) : doc.objects;
  return { ...doc, layers: ensureLayers(doc.layers), objects: objects.map((o) => stampLayerId(o, objectLayerId(o))) };
}

const samiTimi = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && Date.parse(a) === Date.parse(b);

// Borð með vinnu sem hefur ekki komist í skýið, geymt á tækinu: flipa var lokað eða netið fór áður en ýtingin kláraðist.
// Þau fara upp við næstu ræsingu, líka þótt annað borð sé opnað.
let oyttRod: Promise<unknown> = Promise.resolve();
function merkjaOytt(id: string, oytt: boolean) {
  oyttRod = oyttRod
    .then(async () => {
      const listi = (await get<string[]>(OYTT_KEY)) ?? [];
      if (listi.includes(id) !== oytt) await set(OYTT_KEY, oytt ? [...listi, id] : listi.filter((x) => x !== id));
    })
    .catch(() => {});
  return oyttRod;
}

async function takaUppOytt() {
  const listi = (await get<string[]>(OYTT_KEY).catch(() => undefined)) ?? [];
  for (const id of listi) {
    if (id === currentBoardId || bidYting.has(id) || eydd.has(id)) continue;
    const doc = await get<BoardDocument>(boardKey(id)).catch(() => undefined);
    if (!doc) void merkjaOytt(id, false);
    else if (id !== currentBoardId && !bidYting.has(id)) bidYting.set(id, doc);
  }
  if (bidYting.size) schedulePush();
}

function erObirt(): boolean {
  if (!obirt || obirt.id !== currentBoardId) return false;
  const s = useBoardStore.getState();
  if (!s.objects.length && s.name === obirt.nafn) return true;
  obirt = null;
  return false;
}

/** Er tímastimpill `a` ÖRUGGLEGA nýrri en `b`? Tölulegur samanburður: staðbundin skjöl bera `…Z` en skýið skilar
 * `…+00:00` með styttum sekúndubrotum, svo strengjasamanburður er ónothæfur þvert á þau. Vanti annan eða sé hann
 * óþáttanlegur er svarið nei. */
export function erNyrra(a: string | null | undefined, b: string | null | undefined): boolean {
  const ta = a ? Date.parse(a) : NaN;
  const tb = b ? Date.parse(b) : NaN;
  return Number.isFinite(ta) && Number.isFinite(tb) && ta > tb;
}

/** Er `a` ÖRUGGLEGA ekki nýrri en `b` (báðir þekktir og a ≤ b)? Ekki það sama og !erNyrra: óvissa er nei í báðum. */
function erEkkiNyrra(a: string | null | undefined, b: string | null | undefined): boolean {
  const ta = a ? Date.parse(a) : NaN;
  const tb = b ? Date.parse(b) : NaN;
  return Number.isFinite(ta) && Number.isFinite(tb) && ta <= tb;
}

function bita<T>(a: T[], n: number): T[][] {
  const ut: T[][] = [];
  for (let i = 0; i < a.length; i += n) ut.push(a.slice(i, i + n));
  return ut;
}

/** Ský-lestur má ALDREI halda hydration í gíslingu: fetch hefur ekkert
 * sjálfgefið tímamark, svo hangandi net (símkerfi á flakki) myndi annars
 * frysta persist-áskriftina — og allt sem gert er á meðan vistast hvergi. */
function timeoutSignal(ms: number): AbortSignal | undefined {
  return typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(ms) : undefined;
}

function contentSnapshot() {
  const state = useBoardStore.getState();
  return JSON.stringify({
    name: state.name,
    objects: state.objects,
    pixelsPerMeter: state.pixelsPerMeter,
    grid: state.grid,
    snap: state.snap,
    layers: state.layers,
    activeLayerId: state.activeLayerId,
  });
}

export function getCurrentBoardId() {
  return currentBoardId;
}

/** v1 boards locked imported pages; unlock them once so they can be dragged. */
export function migrateBoardObjects(objects: BoardObject[]): BoardObject[] {
  return objects.map((obj) => (obj.type === "image" && obj.locked ? { ...obj, locked: false } : obj));
}

async function readIndex(): Promise<BoardIndex> {
  return (await get<BoardIndex>(INDEX_KEY)) ?? { currentId: null, boards: [] };
}

async function writeIndex(index: BoardIndex) {
  await set(INDEX_KEY, index);
}

// Lestur + skrif listans eru tvö skref: tvær breytingar samtímis (fyrra borð vistað um leið og næsta opnast) myndu annars
// éta hvor aðra. Þær fara í röð.
let indexRod: Promise<unknown> = Promise.resolve();
function breytaIndex(breyta: (index: BoardIndex) => BoardIndex): Promise<BoardIndex> {
  const p = indexRod.then(async () => {
    const nyr = breyta(await readIndex());
    await writeIndex(nyr);
    return nyr;
  });
  indexRod = p.catch(() => {});
  return p;
}

/** `makeCurrent` sem fall er lesið þegar skrifað er — borðið getur hafa verið yfirgefið á meðan beðið var. */
async function rememberBoard(entry: BoardListEntry, makeCurrent: boolean | (() => boolean)) {
  await breytaIndex((index) => {
    if (eydd.get(entry.id) === "eytt") return index;
    const nuverandi = typeof makeCurrent === "function" ? makeCurrent() : makeCurrent;
    return {
      currentId: nuverandi ? entry.id : index.currentId,
      boards: [entry, ...index.boards.filter((b) => b.id !== entry.id)],
    };
  });
}

function docFromState(): BoardDocument {
  const state = useBoardStore.getState();
  const assetIds = state.objects
    .filter((o) => o.type === "image")
    .map((o) => (o as Extract<BoardObject, { type: "image" }>).assetId);
  const frumAssetIds = state.objects
    .filter((o) => o.type === "image")
    .map((o) => (o as Extract<BoardObject, { type: "image" }>).frumAssetId)
    .filter((x): x is string => !!x);
  return {
    version: 2,
    name: state.name,
    objects: state.objects,
    camera: state.camera,
    pixelsPerMeter: state.pixelsPerMeter,
    grid: state.grid,
    snap: state.snap,
    layers: state.layers,
    activeLayerId: state.activeLayerId,
    assetIds: [...new Set(assetIds)],
    frumAssetIds: [...new Set(frumAssetIds)],
    boardId: currentBoardId ?? undefined,
    updatedAt: lastUpdatedAt || new Date().toISOString(),
    syncRev: 2,
  };
}

function applyDoc(doc: BoardDocument) {
  useBoardStore.getState().replaceBoard({
    name: doc.name || "TurboPaint",
    objects: (doc.version ?? 1) < 2 ? migrateBoardObjects(doc.objects) : doc.objects,
    camera: doc.camera,
    pixelsPerMeter: doc.pixelsPerMeter,
    grid: doc.grid ?? true,
    snap: doc.snap ?? true,
    layers: doc.layers,
    activeLayerId: doc.activeLayerId,
  });
}

/** Tími nýrrar breytingar: alltaf nýrri en útgáfan sem hún er gerð ofan á, líka þótt klukka tækisins sé of sein. */
function nyrTimi(id: string | null): string {
  const g = id ? Date.parse(grunnar.get(id)?.kl ?? "") : NaN;
  return new Date(Math.max(Date.now(), Number.isFinite(g) ? g + 1 : 0)).toISOString();
}

/** Hefur efnið breyst frá síðustu vistun? Uppfærir þá grunnlínuna og tímastimpilinn (sjá lastContentJson). */
function skraBreytingu(): boolean {
  const content = contentSnapshot();
  if (content === lastContentJson) return false;
  lastContentJson = content;
  lastUpdatedAt = nyrTimi(currentBoardId);
  dirtySincePush = true;
  if (currentBoardId) void merkjaOytt(currentBoardId, true);
  return true;
}

/** Borð á útleið úr store: það sem var ekki komið í tækið er vistað og það sem var óýtt fer í biðröð, hvort tveggja undir
 * auðkenni ÞESS. Samstillt (ekkert await) — kallað rétt áður en store fær annað efni. */
function kvedjaBord() {
  const id = currentBoardId;
  if (typeof window !== "undefined") {
    window.clearTimeout(saveTimer);
    window.clearTimeout(pushTimer);
  }
  if (!id || erSkodun() || erObirt()) return;
  const breytt = skraBreytingu();
  const doc = docFromState();
  if (breytt) {
    void (async () => {
      await set(boardKey(id), doc);
      await rememberBoard({ id, name: doc.name, updatedAt: doc.updatedAt ?? "" }, () => currentBoardId === id);
    })().catch(() => {}); // tækið tók ekki við (fullt): ýtingin í skýið stendur
  }
  if (dirtySincePush && !eydd.has(id)) {
    bidYting.set(id, doc);
    schedulePush();
  }
}

/** EINA leiðin til að setja annað efni í store: kveður fyrra borðið og skiptir um auðkenni og efni í sama tifi. */
function skiptaUm(id: string | null, setjaEfni: () => void) {
  kvedjaBord();
  haettaSkodun();
  opnunNr++;
  setaNr++;
  currentBoardId = id;
  bidurSkys = null;
  lastContentJson = "";
  lastUpdatedAt = "";
  dirtySincePush = false;
  if (id) {
    bidYting.delete(id); // borðið er aftur opið: héðan ræður efnið í store (skjalið er í tækinu)
    eydd.delete(id);
  }
  setjaEfni();
  useBoardStore.getState().setSyncState("idle");
}

/** Autt borð sem lifir aðeins í minni þar til eitthvað er gert við það (erObirt). */
function opnaAuttBord(nafn: string) {
  const id = newId();
  skiptaUm(id, () =>
    useBoardStore.getState().replaceBoard({
      name: nafn,
      objects: [],
      camera: { x: 80, y: 80, scale: 1 },
      pixelsPerMeter: null,
      grid: true,
      snap: true,
    })
  );
  obirt = { id, nafn };
}

/** Borð náðist ekki eða er ekki til. Skilaboðin eru ætluð notandanum; fyrra borð er þá enn opið. */
export class BordNadistEkki extends Error {
  constructor(
    skilabod: string,
    readonly netvilla: boolean
  ) {
    super(skilabod);
    this.name = "BordNadistEkki";
  }
}

async function ensureAssetsLocal(doc: BoardDocument) {
  const ids = doc.assetIds ?? [];
  await hydrateAssets(ids);
  const missing = ids.filter((id) => !getAssetBlob(id));
  for (const id of missing) {
    try {
      const res = await fetch(assetPublicUrl(id));
      if (!res.ok) continue;
      // Óháð skoðun: skoðun getur enn verið opin á meðan borðið sem tekur við er sótt
      await vistaAssetStadbundid(id, await res.blob());
      uploadedAssets?.add(id); // kom úr skýinu — þarf hvorki að spyrja um hana né senda hana aftur
    } catch {
      // offline — the plan renders when the asset next syncs
    }
  }
}

/** Frumskrá teikningar (TIF/PDF í fullri upplausn) — sótt ÞEGAR greining þarf hana, aldrei við opnun borðs.
 * Röð: minni → IndexedDB → skýið. Skilar null ef hún næst hvergi (t.d. án nets). */
export async function saekjaFrum(id: string): Promise<Blob | null> {
  const iMinni = getAssetBlob(id);
  if (iMinni) return iMinni;
  await hydrateAssets([id]);
  const stad = getAssetBlob(id);
  if (stad) return stad;
  try {
    const res = await fetch(assetPublicUrl(id));
    if (!res.ok) return null;
    const blob = await res.blob();
    await putAsset(id, blob);
    return blob;
  } catch {
    return null;
  }
}

async function loadUploadedSet() {
  if (!uploadedAssets) {
    uploadedAssets = new Set((await get<string[]>(UPLOADED_KEY)) ?? []);
  }
  return uploadedAssets;
}

// ── „Sækja fyrir offline" ────────────────────────────────────────────────────────────────────────────────────────
// Hnappur í borðalistanum (TopBar) tryggir að tiltekið borð sé TIL FULLS í símanum: doc-ið í IndexedDB OG allar myndir
// þess — bæði teikningamyndin sem borðið sýnir OG þunga frumritið (TIF/PDF) sem greining notar, sem er annars aldrei sótt
// við opnun. Þannig opnast borðið og vinnst án nets, og AI-greining virkar líka ef Agnar nær í hana áður en hann fer.

/** Öll eigna-id borðsins (teikningamyndir + frumrit), án tvítaka. */
export function bordAssetIds(doc: BoardDocument): string[] {
  return [...new Set([...(doc.assetIds ?? []), ...(doc.frumAssetIds ?? [])])];
}

/** Tryggir að blob fyrir ÖLL uppgefin id séu staðbundin (IndexedDB) — sækir úr skýinu það sem vantar. Skrifar óháð
 *  skoðunarham (vistaAssetStadbundid). Skilar þeim id sem náðust ekki (t.d. án nets). */
async function ensureIdsLocal(ids: string[]): Promise<string[]> {
  await hydrateAssets(ids);
  const vantar: string[] = [];
  for (const id of ids) {
    if (getAssetBlob(id)) continue;
    try {
      const res = await fetch(assetPublicUrl(id));
      if (!res.ok) {
        vantar.push(id);
        continue;
      }
      await vistaAssetStadbundid(id, await res.blob());
    } catch {
      vantar.push(id);
    }
  }
  return vantar;
}

/** Nær í doc borðsins til að geyma það án nets — og tryggir að staðbundna eintakið sé NÝJASTA útgáfan. Áður var
 * staðbundna eintakinu skilað óséðu ef það var til, svo „smelltu til að uppfæra" uppfærði aldrei skjalið: tæki sem átti
 * eldra eintak sýndi ✓ en opnaði gömlu útgáfuna án nets. Reglan er sú sama og í openBoardId (LWW): skýið vinnur aðeins
 * ef það er nýrra, svo óýtt vinna á þessu tæki tapast aldrei. Án nets: staðbundna eintakið eins og það er.
 * `uppfaert` = eldra eintaki var skipt út fyrir nýrri útgáfu úr skýinu. */
async function naBordDoc(id: string): Promise<{ doc: BoardDocument | null; uppfaert: boolean }> {
  if (id === currentBoardId) {
    // Opna borðið: minnið er sannleikurinn hér. pullIfNewer dregur nýrri útgáfu úr skýinu (nema óýtt vinna bíði).
    const fyrir = lastUpdatedAt;
    await pullIfNewer();
    let doc = (await get<BoardDocument>(boardKey(id))) ?? null;
    if (!doc) {
      await persistBoard();
      doc = (await get<BoardDocument>(boardKey(id))) ?? null;
    }
    return { doc, uppfaert: lastUpdatedAt !== fyrir };
  }
  const local = (await get<BoardDocument>(boardKey(id))) ?? null;
  const sb = getSupabase();
  if (!sb) return { doc: local, uppfaert: false };
  try {
    if (local?.updatedAt) {
      // Ódýrt fyrst — aðeins tímastimpill raðarinnar; skjalið sjálft er aðeins sótt ef skýið á nýrri útgáfu
      const stutt = sb.from("turbopaint_boards").select("updated_at, deleted").eq("id", id);
      const sig = timeoutSignal(6000);
      const { data } = await (sig ? stutt.abortSignal(sig) : stutt).maybeSingle();
      if (!data || data.deleted || !erNyrra(data.updated_at as string, local.updatedAt)) return { doc: local, uppfaert: false };
    }
    const query = sb.from("turbopaint_boards").select("doc, updated_at, deleted").eq("id", id);
    const sig = timeoutSignal(10000);
    const { data } = await (sig ? query.abortSignal(sig) : query).maybeSingle();
    if (!data || data.deleted) return { doc: local, uppfaert: false };
    const doc = data.doc as BoardDocument;
    const skyKl = doc.updatedAt ?? (data.updated_at as string | undefined) ?? "";
    if (local?.updatedAt && !erNyrra(skyKl, local.updatedAt)) return { doc: local, uppfaert: false };
    await set(boardKey(id), doc);
    return { doc, uppfaert: !!local };
  } catch {
    return { doc: local, uppfaert: false };
  }
}

/** Gerir borð aðgengilegt án nets: sækir doc + allar myndir (líka frumritið) í IndexedDB og man borðið í staðbundna
 *  listanum. `ok` er satt þegar ALLT náðist; `vantar` er fjöldi mynda sem náðust ekki (-1 ef borðið sjálft náðist ekki);
 *  `uppfaert` er satt ef tækið átti eldra eintak sem var skipt út fyrir nýrri útgáfu úr skýinu. */
export async function g_oraBordOfflineTilbuid(id: string): Promise<{ ok: boolean; vantar: number; uppfaert: boolean }> {
  const { doc, uppfaert } = await naBordDoc(id);
  if (!doc) return { ok: false, vantar: -1, uppfaert: false };
  await rememberBoard(
    { id, name: doc.name || "TurboPaint", updatedAt: doc.updatedAt ?? new Date().toISOString() },
    false
  );
  const vantar = await ensureIdsLocal(bordAssetIds(doc));
  return { ok: vantar.length === 0, vantar: vantar.length, uppfaert };
}

/** Staða borðs án nets — hreint staðbundið (ekkert net):
 *  "ja"    = doc og allar myndir geymdar OG eintakið er nýjasta útgáfan sem kallarinn veit um (`nyjastaKl`: updatedAt
 *            borðsins í borðalistanum, sem er sameinaður við skýið);
 *  "eldri" = allt geymt, en skýið á nýrri útgáfu — án nets opnaðist sú eldri (✓ væri þá ósatt);
 *  "nei"   = doc eða myndir vantar. */
export async function offlineStadaBords(id: string, nyjastaKl?: string): Promise<"nei" | "ja" | "eldri"> {
  const doc = await get<BoardDocument>(boardKey(id));
  if (!doc) return "nei";
  if (!(await erAllarMyndirGeymdar(bordAssetIds(doc)))) return "nei";
  return erNyrra(nyjastaKl, doc.updatedAt) ? "eldri" : "ja";
}

/** Er eignin þegar í fötunni? HEAD á opinberu slóðina (engin bæti sótt). Föst auðkenni (eignalykill.ts) — sama teikning
 * opnuð aftur, á öðru tæki eða í öðrum vafra — eru þar þegar; borð sem kom úr skýinu líka. Óvissa (net) = nei, þá er
 * hlaðið upp eins og áður (upsert á sömu slóð bætir engri skrá við). */
async function erIFotu(id: string): Promise<boolean> {
  try {
    const sig = timeoutSignal(6000);
    const res = await fetch(assetPublicUrl(id), { method: "HEAD", cache: "no-store", ...(sig ? { signal: sig } : {}) });
    return res.ok;
  } catch {
    return false;
  }
}

async function pushAssets(doc: BoardDocument) {
  const sb = getSupabase();
  if (!sb) return;
  const uploaded = await loadUploadedSet();
  for (const id of new Set([...(doc.assetIds ?? []), ...(doc.frumAssetIds ?? [])])) {
    if (uploaded.has(id)) continue;
    const blob = getAssetBlob(id);
    if (!blob) continue;
    // Lifandi prófun 07.10.2026: hver opnun úttektarborðs hlóð teikningunni upp aftur (~17 MB). Nú: sé skráin þegar
    // í fötunni er hún aðeins skráð sem upphlaðin.
    if (await erIFotu(id)) {
      uploaded.add(id);
      await set(UPLOADED_KEY, [...uploaded]);
      continue;
    }
    const { error } = await sb.storage.from("turbopaint").upload(`${id}.png`, blob, {
      contentType: blob.type || "image/png",
      upsert: true,
    });
    // Duplicate (HTTP 400 + body 409 KeyAlreadyExists) er ekki villa — myndin
    // er þegar í bucketinu. Innflutningurinn er þá þegar á borðinu; ský-villa
    // má ekki líta út eins og PDF hafi mistekist.
    if (!error || isDuplicateStorageError(error)) {
      uploaded.add(id);
      await set(UPLOADED_KEY, [...uploaded]);
    } else {
      throw error;
    }
  }
}

/** Skrifar skjal í skýið undir SÍNU auðkenni — les hvorki store né currentBoardId.
 * AÐEINS sé röðin enn sú sem var lesin (`rod`): annað tæki getur vistað á milli lesturs og skrifa, og þá hvarf vinna þess
 * (mælt 30.12.2026, tvö tæki á sömu sekúndu). Skilar false hafi hún breyst — þá er lesið og sameinað aftur. */
async function skrifaISky(sb: NonNullable<ReturnType<typeof getSupabase>>, id: string, doc: BoardDocument, rod: { updated_at: string | null } | null) {
  const gogn = { name: doc.name, doc, deleted: false, updated_at: doc.updatedAt };
  const sig = timeoutSignal(15000);
  if (!rod) {
    const q = sb.from("turbopaint_boards").insert({ id, ...gogn });
    const { error } = await (sig ? q.abortSignal(sig) : q);
    if (error?.code === "23505") return false; // röðin varð til á meðan
    if (error) throw error;
  } else {
    const b = sb.from("turbopaint_boards").update(gogn).eq("id", id);
    const q = (rod.updated_at ? b.eq("updated_at", rod.updated_at) : b.is("updated_at", null)).select("id");
    const { data, error } = await (sig ? q.abortSignal(sig) : q);
    if (error) throw error;
    if (!data?.length) return false;
  }
  setjaGrunn(id, doc, doc.updatedAt);
  return true;
}

/** Hve oft er lesið og sameinað aftur þegar annað tæki vistar á milli; dugi það ekki bíður ýtingin næstu tilraunar. */
const MAX_AREKSTRAR = 4;

async function saekjaRod(sb: NonNullable<ReturnType<typeof getSupabase>>, id: string) {
  const q = sb.from("turbopaint_boards").select("doc, updated_at, deleted").eq("id", id);
  const sig = timeoutSignal(10000);
  const { data, error } = await (sig ? q.abortSignal(sig) : q).maybeSingle();
  if (error) throw error;
  return data as { doc: BoardDocument | null; updated_at: string | null; deleted: boolean | null } | null;
}

/** Efni annars tækis sameinað við opna borðið. Myndavél og val haldast; ⌘Z-sagan er hreinsuð því hún á ekki hlutina sem bættust við. */
function beitaSamruna(grunnur: Grunnur, sky: BoardDocument) {
  const ny = sameinaBord(grunnur.doc, stadla(docFromState()), stadla(sky));
  const val = new Set(ny.objects.map((o) => o.id));
  const st = useBoardStore.getState();
  // Óbreyttir hlutir halda tilvísun sinni svo þeir teiknist ekki aftur
  const nuna = new Map(st.objects.map((o) => [o.id, o]));
  const objects = ny.objects.map((o) => {
    const n = nuna.get(o.id);
    return n && jafnt(n, o) ? n : o;
  });
  useBoardStore.setState({
    name: ny.name,
    objects,
    pixelsPerMeter: ny.pixelsPerMeter,
    grid: ny.grid,
    snap: ny.snap,
    layers: ny.layers ?? st.layers,
    activeLayerId: ny.activeLayerId ?? st.activeLayerId,
    selectedIds: st.selectedIds.filter((id) => val.has(id)),
    past: [],
    future: [],
  });
}

async function rodISkyi(sb: NonNullable<ReturnType<typeof getSupabase>>, id: string) {
  const q = sb.from("turbopaint_boards").select("deleted, updated_at").eq("id", id);
  const sig = timeoutSignal(6000);
  const { data, error } = await (sig ? q.abortSignal(sig) : q).maybeSingle();
  if (error) throw error;
  return data as { deleted: boolean | null; updated_at: string | null } | null;
}

/** Opna borðið í skýið. Staða (dirtySincePush, samstillingarljósið) er aðeins snert sé borðið enn opið á eftir. */
async function ytaOpnaBordinu(sb: NonNullable<ReturnType<typeof getSupabase>>, id: string, tilraun = 1): Promise<boolean> {
  const seta = setaNr;
  const enn = () => setaNr === seta;
  const stada = (s: "saving" | "synced" | "idle" | "error") => enn() && useBoardStore.getState().setSyncState(s);
  let doc = docFromState();
  let kl = lastUpdatedAt;
  stada("saving");
  try {
    await pushAssets(doc); // getur tekið tíma — raðarinnar er spurt á eftir, rétt áður en skrifað er
    let rod: { deleted: boolean | null; updated_at: string | null } | null = await rodISkyi(sb, id);
    const grunnur = await lesaGrunn(id);
    if (!enn()) return false; // borðið var yfirgefið: kvedjaBord setti vinnuna í biðröðina
    // Upsert skrifar deleted=false — borð sem var eytt á öðru tæki lifnar aðeins við sé hér vinna NÝRRI en eydda röðin.
    const varOvisst = ovisstUmSky === id;
    if (varOvisst) ovisstUmSky = null;
    if (rod?.deleted) eyttISkyi = { id, kl: rod.updated_at ?? "" };
    if (eyttISkyi?.id === id && !erNyrra(doc.updatedAt, eyttISkyi.kl)) {
      if (lastUpdatedAt === kl) dirtySincePush = false;
      stada("idle");
      return false;
    }
    if (rod && !rod.deleted && !samiTimi(rod.updated_at, grunnur?.kl)) {
      if (grunnur) {
        // Annað tæki vistaði á meðan: sameina, ekki skrifa yfir
        const ny = await saekjaRod(sb, id);
        if (ny?.doc && !ny.deleted) {
          await ensureAssetsLocal(ny.doc);
          if (!enn()) return false;
          beitaSamruna(grunnur, ny.doc);
          setjaGrunn(id, ny.doc, ny.updated_at);
          lastContentJson = contentSnapshot();
          lastUpdatedAt = nyrTimi(id);
          dirtySincePush = true;
          doc = docFromState();
          kl = lastUpdatedAt;
          await set(boardKey(id), doc);
          if (!enn()) return false;
        }
        rod = ny; // röðin sem var sameinuð við — hún þarf að standa óbreytt þegar skrifað er
      } else if (varOvisst && erNyrra(rod.updated_at, doc.updatedAt)) {
        // Eldra eintak opnað án nets og enginn grunnur til að sameina við: sækja nýrri útgáfuna, ekki skrifa yfir hana
        if (lastUpdatedAt === kl) dirtySincePush = false;
        stada("idle");
        return true;
      }
    }
    if (eyttISkyi?.id === id) eyttISkyi = null; // ný vinna eftir eyðinguna: borðið lifnar við MEÐ henni — engin vinna glatast
    if (!(await skrifaISky(sb, id, doc, rod))) {
      if (!enn()) return false;
      if (tilraun >= MAX_AREKSTRAR) throw new Error("borðið breytist í sífellu á öðru tæki");
      return ytaOpnaBordinu(sb, id, tilraun + 1);
    }
    // Breyttist borðið á meðan er það enn óýtt (tímamælir næstu ýtingar er þegar kominn af stað)
    if (enn() && lastUpdatedAt === kl) {
      dirtySincePush = false;
      void merkjaOytt(id, false);
      stada("synced");
    }
  } catch {
    mistokst = true;
    stada("error");
  }
  return false;
}

/** Borð sem voru yfirgefin með óýttri vinnu. Skýið er alltaf spurt fyrst: tíminn sem leið (t.d. án nets) getur hafa
 * fært því nýrri útgáfu eða eyðingu af öðru tæki. Náist ekki í skýið bíður skjalið áfram. */
async function ytaFyrriBordum(sb: NonNullable<ReturnType<typeof getSupabase>>) {
  for (const [id, doc] of [...bidYting]) {
    if (id === currentBoardId || eydd.has(id)) continue;
    ytirId = id;
    try {
      await pushAssets(doc);
      let rod: { deleted: boolean | null; updated_at: string | null } | null = await rodISkyi(sb, id);
      const grunnur = await lesaGrunn(id);
      if (bidYting.get(id) !== doc || eydd.has(id)) continue;
      let ut: BoardDocument | null = doc;
      if (rod && !rod.deleted && grunnur && !samiTimi(rod.updated_at, grunnur.kl)) {
        const ny = await saekjaRod(sb, id);
        if (bidYting.get(id) !== doc || eydd.has(id)) continue;
        if (ny?.doc && !ny.deleted) {
          setjaGrunn(id, ny.doc, ny.updated_at);
          // Vinnan hér beið (t.d. án nets): hafi bæði tæki breytt sama hlut ræður sú útgáfa sem er nýrri.
          const her = stadla(doc), sky = stadla(ny.doc);
          const saman = erNyrra(ny.updated_at, doc.updatedAt) ? sameinaBord(grunnur.doc, sky, her) : sameinaBord(grunnur.doc, her, sky);
          const sama = jafnt(saman.objects, sky.objects) && saman.name === sky.name && jafnt(saman.layers, sky.layers) && saman.pixelsPerMeter === sky.pixelsPerMeter;
          ut = sama ? null : { ...saman, updatedAt: nyrTimi(id) };
          await set(boardKey(id), ut ?? ny.doc);
        }
        rod = ny;
      } else if (rod && !(rod.updated_at ? erNyrra(doc.updatedAt, rod.updated_at) : !rod.deleted)) ut = null;
      if (ut && !(await skrifaISky(sb, id, ut, rod))) {
        // Annað tæki vistaði á milli: skjalið bíður og er sameinað nýrri útgáfunni í næstu tilraun
        if (bidYting.get(id) === doc) bidYting.set(id, ut);
        mistokst = true;
        continue;
      }
      if (bidYting.get(id) === doc) {
        bidYting.delete(id);
        void merkjaOytt(id, false);
      }
    } catch {
      mistokst = true;
      // reynt aftur við næstu ýtingu eða þegar netið kemur
    }
  }
}

async function pushBoard() {
  const sb = getSupabase();
  if (!sb) return;
  // Skoðun: ekkert fer í skýið (hvorki borð né mynd) — fyrr en „Vista sem borð". Sama um nýtt autt borð (erObirt).
  // Óýtt vinna borðs sem var opið á UNDAN skoðuninni fer samt sína leið (bidYting).
  const id = !erSkodun() && !erObirt() && currentBoardId !== bidurSkys ? currentBoardId : null;
  if (!id && !bidYting.size) return;
  if (pushInFlight) {
    pushAgain = true;
    return;
  }
  pushInFlight = true;
  mistokst = false;
  let saekjaNyrra = false;
  try {
    ytirId = id;
    if (id) saekjaNyrra = await ytaOpnaBordinu(sb, id);
    await ytaFyrriBordum(sb);
  } finally {
    ytirId = null;
    pushInFlight = false;
    if (pushAgain) {
      pushAgain = false;
      schedulePush();
    }
    // Mistókst: reynt aftur sjálfkrafa, sjaldnar eftir því sem lengra líður. Áður beið vinnan þar til næst var breytt.
    if (!mistokst) tilraunir = 0;
    else if (typeof window !== "undefined") {
      window.clearTimeout(pushTimer);
      pushTimer = window.setTimeout(() => void pushBoard(), ENDURTEKNING_MS[Math.min(tilraunir++, ENDURTEKNING_MS.length - 1)]);
    }
  }
  if (saekjaNyrra) await pullIfNewer();
}

function schedulePush() {
  if (typeof window === "undefined") return;
  window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => void pushBoard(), 2500);
}

/** Pull the current board from the cloud if a newer copy exists there. */
export async function pullIfNewer() {
  const sb = getSupabase();
  const id = currentBoardId;
  if (!sb || !id || pushInFlight || erSkodun() || erObirt()) return;
  const seta = setaNr;
  // Óstaðfestar breytingar á þessu tæki eru rétthærri — aldrei draga skýið
  // yfir vinnu sem hefur ekki náð að ýtast ("datt allt út"-veilan). Athugað aftur eftir hverja bið: á meðan getur
  // notandinn hafa breytt borðinu eða opnað annað.
  const maDraga = () => setaNr === seta && !erSkodun() && !dirtySincePush && contentSnapshot() === lastContentJson;
  if (!maDraga()) return;
  try {
    const query = sb
      .from("turbopaint_boards")
      .select("doc, updated_at, deleted")
      .eq("id", id);
    const sig = timeoutSignal(6000);
    const { data } = await (sig ? query.abortSignal(sig) : query).maybeSingle();
    if (!data || data.deleted) return;
    const remoteDoc = data.doc as BoardDocument;
    // Ýting frá GÖMLUM klient (ekkert syncRev = stimplar á ýtingar-tíma og
    // vinnur LWW ranglega) fær aldrei að draga sig yfir borð sem þetta tæki
    // heldur þegar á — t.d. sími með óendurhlaðinn flipa.
    if (!remoteDoc.syncRev) return;
    const local = await get<BoardDocument>(boardKey(id));
    const localTime = local?.updatedAt ?? "";
    const remoteTime = remoteDoc.updatedAt ?? (data.updated_at as string) ?? "";
    if (remoteTime && remoteTime > localTime) {
      await ensureAssetsLocal(remoteDoc);
      if (!maDraga()) return;
      applyDoc(remoteDoc);
      lastContentJson = contentSnapshot();
      lastUpdatedAt = remoteTime;
      setjaGrunn(id, remoteDoc, data.updated_at as string);
      useBoardStore.getState().setSyncState("synced");
      await set(boardKey(id), remoteDoc);
    }
  } catch {
    // quiet — next focus/persist retries
  }
}

// NEYÐARAFRIT: IndexedDB er ósamstillt og nær ekki alltaf að skrifa áður en lokaður flipi deyr. localStorage skrifar samstundis;
// afritið er lesið við næstu ræsingu á tækinu og gildir aðeins sé það nýrra en eintakið í IndexedDB.
const NEYD_KEY = "tp-neyd-v1";
function skrifaNeyd(id: string, doc: BoardDocument) {
  try {
    window.localStorage.setItem(NEYD_KEY, JSON.stringify({ id, doc }));
  } catch {
    // fullt eða lokað — venjulega vistunin stendur
  }
}
function eydaNeyd(id?: string) {
  try {
    const t = window.localStorage.getItem(NEYD_KEY);
    if (t && (!id || (JSON.parse(t) as { id: string }).id === id)) window.localStorage.removeItem(NEYD_KEY);
  } catch {
    /* ekkert */
  }
}
async function endurheimtaNeyd() {
  try {
    const t = window.localStorage.getItem(NEYD_KEY);
    if (!t) return;
    const { id, doc } = JSON.parse(t) as { id: string; doc: BoardDocument };
    const local = await get<BoardDocument>(boardKey(id));
    if (!local || erNyrra(doc.updatedAt, local.updatedAt)) {
      await set(boardKey(id), doc);
      await rememberBoard({ id, name: doc.name, updatedAt: doc.updatedAt ?? "" }, false);
      await merkjaOytt(id, true);
    }
    eydaNeyd();
  } catch {
    /* skemmt afrit — hunsa */
  }
}

/** Flipinn er að hverfa (lokað, skipt um app á síma): vista það sem beið tímamæla strax, í tækið og í skýið. */
function vistaStrax() {
  const id = currentBoardId;
  if (!id || erSkodun() || erObirt()) return;
  window.clearTimeout(saveTimer);
  const breytt = contentSnapshot() !== lastContentJson;
  if (breytt) void persistBoard(); // stimplar breytinguna strax, skrifar svo í tækið
  if (dirtySincePush) skrifaNeyd(id, docFromState());
  if (!dirtySincePush || pushInFlight || currentBoardId === bidurSkys || eyttISkyi?.id === id) return;
  const doc = docFromState();
  const grunnur = grunnar.get(id);
  const myndir = bordAssetIds(doc).every((x) => uploadedAssets?.has(x) || !getAssetBlob(x)); // ósótt frumskrá er þegar í skýinu
  // Beiðni sem lifir af lokun flipans, skilyrt á útgáfuna sem við þekkjum: hún getur ekki skrifað yfir vinnu annars tækis.
  // Vafrinn leyfir aðeins 64 KB; stærri borð (og nýjar myndir) fara upp við næstu ræsingu á tækinu (takaUppOytt).
  const beidni = grunnur && myndir ? uppfaeraRodVidLokun(id, grunnur.kl, { name: doc.name, doc, updated_at: doc.updatedAt }) : null;
  window.clearTimeout(pushTimer);
  if (!beidni) {
    void pushBoard();
    return;
  }
  const seta = setaNr;
  pushInFlight = true;
  void beidni.then((tokst) => {
    pushInFlight = false;
    if (tokst) {
      setjaGrunn(id, doc, doc.updatedAt);
      if (setaNr === seta && lastUpdatedAt === doc.updatedAt) {
        dirtySincePush = false;
        void merkjaOytt(id, false);
        useBoardStore.getState().setSyncState("synced");
      }
    }
    if (!tokst || pushAgain || dirtySincePush || bidYting.size) {
      pushAgain = false;
      schedulePush();
    }
  });
}

function installSyncListeners() {
  if (listenersInstalled || typeof window === "undefined") return;
  listenersInstalled = true;
  window.addEventListener("online", () => {
    void pushBoard();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void pullIfNewer();
    else vistaStrax();
  });
  window.addEventListener("pagehide", vistaStrax);
  void takaUppOytt();
  void loadUploadedSet().catch(() => {}); // vistaStrax þarf að vita samstundis hvaða myndir eru komnar upp
}

/** Opnar borð. Fyrra borð er opið — með sínu efni og sinni vistun — þar til efni nýja borðsins er KOMIÐ. Náist það ekki kastar
 * fallið BordNadistEkki og ekkert breytist (sé ekkert borð opið kemur autt). Skilar false hafi önnur opnun tekið við á meðan. */
async function openBoardId(id: string, fallbackDoc?: BoardDocument): Promise<boolean> {
  const nr = ++opnunNr;
  const urelt = () => nr !== opnunNr;
  const mistokst = (skilabod: string, netvilla: boolean) => {
    if (!currentBoardId && !erSkodun()) opnaAuttBord("Nýtt borð"); // t.d. eftir eyðingu: efnið í store er ekki lengur neins
    return new BordNadistEkki(skilabod, netvilla);
  };
  const taka = (doc: BoardDocument) => {
    skiptaUm(id, () => applyDoc(doc));
    // Grunnlína fyrir efnis-samanburðinn: það sem var opnað.
    lastContentJson = contentSnapshot();
    lastUpdatedAt = doc.updatedAt ?? new Date().toISOString();
  };
  const muna = () =>
    rememberBoard({ id, name: useBoardStore.getState().name, updatedAt: lastUpdatedAt }, () => currentBoardId === id);
  const sb = getSupabase();
  const saekja = async () => {
    const query = sb!
      .from("turbopaint_boards")
      .select("doc, updated_at, deleted")
      .eq("id", id);
    const sig = timeoutSignal(6000);
    const { data, error } = await (sig ? query.abortSignal(sig) : query).maybeSingle();
    if (error) throw error;
    return data as { doc: BoardDocument | null; updated_at: string | null; deleted: boolean | null } | null;
  };

  const local = (await get<BoardDocument>(boardKey(id))) ?? fallbackDoc ?? null;
  if (urelt()) return false;

  if (!local) {
    // Aðeins í skýinu: skjalið og myndirnar sótt ÁÐUR en skipt er
    let rod: Awaited<ReturnType<typeof saekja>> = null;
    try {
      rod = sb ? await saekja() : null;
    } catch {
      if (urelt()) return false;
      throw mistokst("Náði ekki í borðið. Athugaðu netið og reyndu aftur.", true);
    }
    if (urelt()) return false;
    const doc = rod && !rod.deleted ? rod.doc : null;
    if (!doc) throw mistokst("Borðið fannst ekki. Því gæti hafa verið eytt.", false);
    await ensureAssetsLocal(doc);
    if (urelt()) return false;
    taka({ ...doc, updatedAt: doc.updatedAt ?? rod?.updated_at ?? undefined });
    if (eyttISkyi?.id === id) eyttISkyi = null;
    if (ovisstUmSky === id) ovisstUmSky = null;
    setjaGrunn(id, doc, rod?.updated_at);
    useBoardStore.getState().setSyncState("synced");
    await set(boardKey(id), doc);
    await muna();
    return true;
  }

  await ensureAssetsLocal(local);
  if (urelt()) return false;
  taka(local);
  await muna();
  if (!sb) return true;

  // Borðið er opið og nothæft; nú er skýið spurt hvort það eigi nýrri útgáfu. Ekkert er ýtt á meðan (bidurSkys).
  const seta = setaNr;
  const enn = () => setaNr === seta;
  if (!enn() || currentBoardId !== id) return true;
  bidurSkys = id;
  try {
    const rod = await saekja();
    if (!enn()) return true;
    // Staða raðarinnar í skýinu — pushBoard les hana svo eytt borð lifni ekki við (sjá eyttISkyi)
    if (ovisstUmSky === id) ovisstUmSky = null;
    if (rod?.deleted) eyttISkyi = { id, kl: rod.updated_at ?? "" };
    else if (eyttISkyi?.id === id) eyttISkyi = null;
    const remoteDoc = rod && !rod.deleted ? rod.doc : null;
    const remoteTime = remoteDoc?.updatedAt ?? rod?.updated_at ?? "";
    const grunnur = await lesaGrunn(id);
    if (!enn()) return true;
    const oytt = !!grunnur && !jafnt(grunnur.doc.objects, stadla(local).objects);
    // Óýtt vinna á tækinu og nýrri útgáfa í skýinu: ýtingin hér að neðan sér muninn á grunninum og sameinar.
    if (remoteDoc && !oytt) setjaGrunn(id, remoteDoc, rod?.updated_at);
    if (remoteDoc && !oytt && remoteTime > (local.updatedAt ?? "")) {
      await ensureAssetsLocal(remoteDoc);
      if (!enn()) return true;
      // Nýrri útgáfa af öðru tæki gengur fyrir því sem var gert hér á þessum örfáu sekúndum ofan á þá eldri.
      applyDoc(remoteDoc);
      lastContentJson = contentSnapshot();
      lastUpdatedAt = remoteTime;
      dirtySincePush = false;
      void merkjaOytt(id, false);
      bidurSkys = null;
      useBoardStore.getState().setSyncState("synced");
      await set(boardKey(id), remoteDoc);
      await muna();
      return true;
    }
  } catch {
    if (!enn()) return true;
    ovisstUmSky = id; // skýið svaraði ekki — fyrsta ýtingin spyr hvort borðinu hafi verið eytt
    useBoardStore.getState().setSyncState("error");
  }
  // Tækið á nýjustu útgáfuna: hún heldur SÍNUM updatedAt og ýtist með honum. Grunnlínan er ekki hreyfð hér — það sem
  // notandinn gerði á meðan beðið var telst þá áfram óvistað og vistast.
  bidurSkys = null;
  dirtySincePush = true;
  schedulePush();
  return true;
}

/** Djúptengill á borð (`?bord=<id>`): borðið verður „síðast opnað" ÁÐUR en loadBoard keyrir, svo aðeins það er sótt.
 * false = borðið er hvorki í tækinu né skýinu; ekkert breytist þá og loadBoard opnar síðasta borð eins og venjulega. */
export async function veljaBordVidRaesingu(id: string): Promise<boolean> {
  if (!(await get(boardKey(id)))) {
    const sb = getSupabase();
    if (!sb) return false;
    const q = sb.from("turbopaint_boards").select("id, deleted").eq("id", id);
    const sig = timeoutSignal(6000);
    const { data, error } = await (sig ? q.abortSignal(sig) : q).maybeSingle();
    // Hægt eða ekkert net er ekki „borðið er ekki til": loadBoard reynir þá sjálft og kallarinn sér hvort það tókst.
    if (!error && (!data || data.deleted)) return false;
  }
  await breytaIndex((index) => ({ ...index, currentId: id }));
  return true;
}

export async function loadBoard() {
  // Skoðun opnar ekkert borð — síðasta borðið (og borðalistinn) er látið ósnert.
  if (erSkodun()) return;
  await endurheimtaNeyd();
  installSyncListeners();
  const index = await readIndex();

  // Eldri uppsetning: eitt borð undir gamla lyklinum → verður fyrsta borðið.
  if (!index.boards.length) {
    const legacy = await get<BoardDocument>(LEGACY_DOC_KEY);
    if (legacy?.objects?.length) {
      const id = newId();
      legacy.boardId = id;
      legacy.updatedAt = legacy.updatedAt ?? new Date().toISOString();
      await set(boardKey(id), legacy);
      await rememberBoard({ id, name: legacy.name, updatedAt: legacy.updatedAt }, true);
      await del(LEGACY_DOC_KEY);
      await openBoardId(id, legacy);
      useBoardStore.getState().setHydrated(true);
      return;
    }
  }

  let nadist = true; // svaraði skýið þegar síðasta borð var sótt?
  if (index.currentId) {
    try {
      if (!(await openBoardId(index.currentId))) return; // önnur opnun tók við (hún lýkur ræsingunni)
      // Síðasta borðið á þessu tæki var eytt á öðru tæki (og hér er ekkert nýrra) — opna næsta í stað þess að sýna það
      if (eyttAnnarsStadar(index.currentId)) await fjarlaegjaOgOpnaNaesta(index.currentId);
      useBoardStore.getState().setHydrated(true);
      return;
    } catch (e) {
      if (!(e instanceof BordNadistEkki)) throw e;
      nadist = !e.netvilla;
    }
  }

  // Ekkert borð til staðar — reyna borð úr skýinu.
  const remote = await fetchRemoteBoards();
  if (erSkodun()) return;
  if (remote.rows[0]) {
    try {
      if (!(await openBoardId(remote.rows[0].id))) return;
      useBoardStore.getState().setHydrated(true);
      return;
    } catch (e) {
      if (!(e instanceof BordNadistEkki)) throw e;
      nadist = false;
    }
  }
  if (!remote.ok || !nadist) {
    // Skýið næst ekki í augnablikinu — ALDREI sá demo-borðið yfir (borðin
    // hans gætu verið þar); tómt borð þar til tenging næst.
    opnaAuttBord("Nýtt borð");
    useBoardStore.getState().setSyncState("error");
    useBoardStore.getState().setHydrated(true);
    return;
  }
  const objects = await createDemoBoard();
  if (erSkodun()) return;
  skiptaUm(newId(), () =>
    useBoardStore.getState().replaceBoard({
      name: "Helluhraun 10 · 2. hæð",
      objects,
      camera: { x: 40, y: 48, scale: 0.55 },
      pixelsPerMeter: null,
      grid: true,
      snap: true,
    })
  );
  await persistBoard();
  useBoardStore.getState().setHydrated(true);
}

export async function persistBoard() {
  // Skoðun: borðið er AÐEINS í minni — engin IndexedDB-færsla, enginn borðalisti, engin ský-ýting.
  if (erSkodun()) return;
  // Ekkert borð opið (ræsing, eyðing í gangi): efnið í store tilheyrir engu borði. Áður fékk það nýtt auðkenni hér.
  const id = currentBoardId;
  if (!id || erObirt()) return;
  const changed = skraBreytingu();
  const doc = docFromState();
  await set(boardKey(id), doc);
  if (eydd.get(id) === "eytt") {
    await del(boardKey(id)); // borðinu var eytt á meðan
    return;
  }
  await rememberBoard({ id, name: doc.name, updatedAt: doc.updatedAt ?? "" }, () => currentBoardId === id);
  // Camera-hreyfing ein og sér ýtir ekki í skýið og bumpar ekki updatedAt —
  // annars myndi iðjulaus flipi vinna LWW-kapphlaupið með gömlu efni.
  if (changed) {
    useBoardStore.getState().setSyncState("saving"); // ljósið er ekki grænt á meðan eitthvað er ókomið í skýið
    schedulePush();
  }
}

async function fetchRemoteBoards(): Promise<{ rows: BoardListEntry[]; ok: boolean }> {
  const sb = getSupabase();
  if (!sb) return { rows: [], ok: true };
  try {
    const query = sb
      .from("turbopaint_boards")
      .select("id, name, updated_at")
      .eq("deleted", false)
      .order("updated_at", { ascending: false })
      .limit(100);
    const sig = timeoutSignal(4000);
    const { data, error } = await (sig ? query.abortSignal(sig) : query);
    if (error) throw error;
    return {
      ok: true,
      rows: (data ?? []).map((row) => ({
        id: row.id as string,
        name: row.name as string,
        updatedAt: (row.updated_at as string) ?? "",
        remote: true,
      })),
    };
  } catch {
    return { rows: [], ok: false };
  }
}

/** Borðin á ÞESSU tæki, samstundis — engin ský-bið. Borðavalið birtir þetta
 * strax og skiptir svo yfir í sameinaða listann þegar skýið svarar. */
export async function listBoardsLocal(): Promise<BoardListEntry[]> {
  const index = await readIndex();
  return [...index.boards].sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
}

/** All boards: local index merged with the cloud list, newest first. Borð sem var eytt á ÖÐRU tæki hverfur líka héðan
 * (hreinsaEyddStadbundid) — annars sæist það áfram í listunum og lifnaði við á öllum tækjum ef það væri opnað. */
export async function listBoards(): Promise<BoardListEntry[]> {
  const index = await readIndex();
  const remote = await fetchRemoteBoards();
  const merged = new Map<string, BoardListEntry>();
  for (const b of index.boards) merged.set(b.id, b);
  for (const entry of remote.rows) {
    const existing = merged.get(entry.id);
    if (!existing || entry.updatedAt > existing.updatedAt) merged.set(entry.id, entry);
    else merged.set(entry.id, { ...existing, remote: true });
  }
  if (remote.ok) {
    const iSkyi = new Set(remote.rows.map((r) => r.id));
    for (const id of await hreinsaEyddStadbundid(index.boards.filter((b) => !iSkyi.has(b.id)))) merged.delete(id);
  }
  return [...merged.values()].sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
}

/** Staðbundin borð sem eru EYDD í skýinu (deleted=true, eytt á öðru tæki): eintakið og listafærslan eru fjarlægð ef þau
 * geyma ekkert nýrra en eydda röðin. Opna borðið er látið vera (pushBoard ver það) og borð með óýttri vinnu líka.
 * Svari skýið ekki er engu breytt. Skilar auðkennum þess sem var fjarlægt. */
async function hreinsaEyddStadbundid(stadbundin: BoardListEntry[]): Promise<string[]> {
  const sb = getSupabase();
  const kandidatar = stadbundin.filter((b) => b.id !== currentBoardId);
  if (!sb || !kandidatar.length) return [];
  const eydd = new Map<string, string>();
  try {
    for (const hluti of bita(kandidatar.map((b) => b.id), 50)) {
      const q = sb.from("turbopaint_boards").select("id, updated_at").eq("deleted", true).in("id", hluti);
      const sig = timeoutSignal(4000);
      const { data, error } = await (sig ? q.abortSignal(sig) : q);
      if (error) return [];
      for (const r of data ?? []) eydd.set(String(r.id), (r.updated_at as string) ?? "");
    }
  } catch {
    return [];
  }
  const burt: string[] = [];
  for (const b of kandidatar) {
    if (b.id === currentBoardId || bidYting.has(b.id)) continue; // opnað á meðan, eða óýtt vinna bíður
    const kl = eydd.get(b.id);
    if (kl === undefined || !erEkkiNyrra(b.updatedAt, kl)) continue;
    const doc = await get<BoardDocument>(boardKey(b.id));
    if (doc && !erEkkiNyrra(doc.updatedAt, kl)) continue; // óýtt vinna í skjalinu sjálfu → halda
    burt.push(b.id);
  }
  if (!burt.length) return [];
  for (const id of burt) {
    await del(boardKey(id));
    await gleymaGrunni(id);
  }
  const ids = new Set(burt);
  await breytaIndex((index) => ({ ...index, boards: index.boards.filter((b) => !ids.has(b.id)) }));
  return burt;
}

/** Skiptir yfir á annað borð. Kastar BordNadistEkki (skilaboð handa notandanum) náist það ekki — fyrra borð er þá áfram opið.
 * Úr skoðun yfir í vistað borð: skoðuninni er hent þegar borðið er komið (hún var aldrei skrifuð neitt). */
export async function switchBoard(id: string) {
  if (id === currentBoardId) {
    opnunNr++; // hætt við opnun sem er í gangi: notandinn valdi borðið sem er opið
    return;
  }
  await persistBoard();
  await openBoardId(id);
}

/** Tekur við borði ÁN þess að hlaða efni þess eða myndum — fyrir kallara sem endurbyggir borðið strax (úttektaropnun:
 * FloorPlan er sannleikurinn, kallarinn setur efnið á beint á eftir). Borðið er autt þangað til og skrifast hvergi svo lengi
 * sem ekkert er sett á það (obirt) — efni fyrra borðsins má ekki standa undir nýja auðkenninu. */
export async function takaVidBordi(id: string, nafn: string) {
  if (id === currentBoardId) return;
  await persistBoard();
  installSyncListeners();
  opnaAuttBord(nafn);
  bidYting.delete(id);
  eydd.delete(id);
  currentBoardId = id; // sama tif og autt efnið
  obirt = { id, nafn };
  grunnar.set(id, null); // úttektin ræður efninu: ekki sameina við eldra efni borðsins
  await rememberBoard({ id, name: nafn, updatedAt: new Date().toISOString() }, true);
}

export async function createBoard(name = "Nýtt borð") {
  await persistBoard();
  opnaAuttBord(name); // vistast fyrst þegar eitthvað er gert (persistBoard)
}

/** Soft-delete the current board (cloud keeps the row with deleted=true). Viðmótið notar eydaBordi (ský fyrst — ekkert
 * breytist ef skýið svarar ekki); þetta fall er eldri leiðin sem eyðir staðbundið þótt skýið náist ekki. */
export async function deleteCurrentBoard() {
  const id = currentBoardId;
  if (!id || erSkodun()) return;
  const sb = getSupabase();
  if (sb) {
    try {
      const query = sb.from("turbopaint_boards").update({ deleted: true }).eq("id", id);
      const sig = timeoutSignal(6000);
      await (sig ? query.abortSignal(sig) : query);
    } catch {
      // offline — skýjaröðin stendur; eydaBordi er leiðin sem tryggir eyðingu á öllum tækjum
    }
  }
  await fjarlaegjaOgOpnaNaesta(id);
}

/** Var opna borðinu eytt á öðru tæki, og geymir þetta tæki ekkert nýrra? (eyttISkyi er sett í openBoardId.) */
function eyttAnnarsStadar(id: string): boolean {
  return eyttISkyi?.id === id && !erNyrra(lastUpdatedAt, eyttISkyi.kl);
}

/** Opna borðið hverfur af ÞESSU tæki (skjal + listafærsla) og næsta borð opnast — skýið er ekki snert hér. Ekkert annað
 * borð: nýtt autt borð. (createBoard vistar fyrst það sem er í minni, og þá yrði eydda borðið til aftur undir nýju
 * auðkenni — sú draugafærsla birtist áður þegar síðasta borðinu var eytt.) */
async function fjarlaegjaOgOpnaNaesta(id: string) {
  // Auðkennið fer FYRST: á meðan næsta borð er sótt stendur efni eydda borðsins í store og má hvergi skrifast
  const opid = currentBoardId === id;
  if (opid) {
    if (typeof window !== "undefined") {
      window.clearTimeout(pushTimer);
      window.clearTimeout(saveTimer);
    }
    currentBoardId = null;
    dirtySincePush = false;
    setaNr++;
  }
  eydd.set(id, "eytt");
  bidYting.delete(id);
  if (bidYting.size) schedulePush();
  if (eyttISkyi?.id === id) eyttISkyi = null;
  const nr = opnunNr;
  await del(boardKey(id));
  await gleymaGrunni(id);
  eydaNeyd(id);
  const { boards } = await breytaIndex((index) => ({
    currentId: index.currentId === id ? null : index.currentId,
    boards: index.boards.filter((b) => b.id !== id),
  }));
  if (!opid || currentBoardId || erSkodun() || nr !== opnunNr) return; // notandinn er þegar kominn eða á leið annað
  if (!boards[0]) {
    opnaAuttBord("Nýtt borð");
    return;
  }
  try {
    await openBoardId(boards[0].id);
  } catch (e) {
    if (!(e instanceof BordNadistEkki)) throw e; // annars er autt borð komið (openBoardId)
  }
}

/** Staðbundið eintak borðs (IndexedDB) án þess að opna það. Sync-athugunin (sync-saekja.ts) notar það í stað þess að
 * sækja sama skjal úr skýinu þegar útgáfan er sú sama. */
export async function lesaBordDocStadbundid(id: string): Promise<BoardDocument | null> {
  return (await get<BoardDocument>(boardKey(id))) ?? null;
}

/** Skjal borðs til LESTURS (staðbundið eintak eða skýið, það sem er nýrra) — opna borðið er ósnert.
 * `naed` = skýið svaraði. Sé það ósatt er ekki vitað hvað er á borðinu og það má ekki skrifa yfir það. */
export async function lesaBordDoc(id: string): Promise<{ doc: BoardDocument | null; naed: boolean }> {
  const heima = await lesaBordDocStadbundid(id).catch(() => null);
  const sb = getSupabase();
  if (!sb) return { doc: heima, naed: !!heima };
  try {
    const q = sb.from("turbopaint_boards").select("doc").eq("id", id).eq("deleted", false);
    const sig = timeoutSignal(8000);
    const { data, error } = await (sig ? q.abortSignal(sig) : q).maybeSingle();
    if (error) return { doc: heima, naed: false };
    const sky = (data?.doc as BoardDocument | undefined) ?? null;
    return { doc: sky && (!heima || erNyrra(sky.updatedAt, heima.updatedAt)) ? sky : heima, naed: true };
  } catch {
    return { doc: heima, naed: false };
  }
}

/** Eyðir borði eftir auðkenni (Verkefni-forsíðan og „Eyða þessu borði", Agnar 15.11.2026: „ég eyði þá líklegast þeim
 * úreltu"). Mjúk eyðing: röðin stendur í skýinu með deleted=true (og fyrri útgáfur í turbopaint_boards_history).
 * SKÝ FYRST, líka fyrir opna borðið: mistakist ský-eyðingin er ENGU breytt staðbundið — annars kæmi borðið aftur úr
 * skýinu við næstu hleðslu og liti út fyrir að hafa „lifnað við". Opna borðið: ýting sem bíður eða er í gangi (upsert
 * skrifar deleted=false) má ekki lenda á eftir eyðingunni, svo hún er stöðvuð/beðið eftir henni og eyttISkyi lokar á
 * frekari ýtingar á meðan. Á eftir opnast næsta borð. */
export async function eydaBordi(id: string): Promise<void> {
  const opid = id === currentBoardId;
  if (opid && erSkodun()) return;
  const sb = getSupabase();
  if (sb) {
    const fyrri = eyttISkyi;
    const beid = bidYting.get(id);
    eydd.set(id, "reynir"); // hvorki kvedjaBord né biðröðin ýta borðinu á meðan
    if (opid) {
      eyttISkyi = { id, kl: lastUpdatedAt || new Date().toISOString() };
      if (typeof window !== "undefined") window.clearTimeout(pushTimer);
    }
    for (let i = 0; pushInFlight && (opid || ytirId === id) && i < 160; i++) await new Promise((r) => setTimeout(r, 100));
    let villa: unknown = null;
    try {
      const query = sb.from("turbopaint_boards").update({ deleted: true }).eq("id", id);
      const sig = timeoutSignal(8000);
      villa = (await (sig ? query.abortSignal(sig) : query)).error;
    } catch (e) {
      villa = e;
    }
    if (villa) {
      eydd.delete(id);
      if (eyttISkyi?.id === id) eyttISkyi = fyrri?.id === id ? fyrri : null;
      // Óýtt vinna fer áfram í skýið, hvort sem borðið er enn opið eða ekki
      if (id !== currentBoardId && !beid) {
        const doc = opid ? await get<BoardDocument>(boardKey(id)) : null;
        if (doc && id !== currentBoardId) bidYting.set(id, doc);
      }
      if (bidYting.size || (id === currentBoardId && dirtySincePush)) schedulePush();
      throw new Error("Náði ekki að eyða borðinu í skýinu — reyndu aftur með neti.");
    }
  }
  await fjarlaegjaOgOpnaNaesta(id);
}

export async function resetBoard() {
  const seta = setaNr;
  const objects = await createDemoBoard();
  if (setaNr !== seta) return; // annað borð opnaðist á meðan — sýnidæmið má ekki lenda á því
  useBoardStore.getState().replaceBoard({
    name: "Nýtt TurboPaint borð",
    objects,
    camera: { x: 40, y: 48, scale: 0.55 },
    pixelsPerMeter: null,
    grid: true,
    snap: true,
  });
  await persistBoard();
}

export async function clearBoard() {
  useBoardStore.getState().replaceBoard({
    name: "Nýtt borð",
    objects: [],
    camera: { x: 80, y: 80, scale: 1 },
    pixelsPerMeter: null,
    grid: true,
    snap: true,
  });
  await persistBoard();
}

// ── Skoðunarhamur (skodun.ts) ─────────────────────────────────────────────────────────────────────────────────────
// Teikning opnuð til skoðunar (`?skoda=`): ekkert borð er opnað eða búið til, ekkert fer í IndexedDB né skýið. Allir
// skrif-staðir hér að ofan (persistBoard, schedulePush, pushBoard, loadBoard, deleteCurrentBoard) og putAsset/deleteAsset
// í assets.ts lesa erSkodun() og gera ekkert. Lokun/endurhleðsla = ekkert eftir.

/** Opnar tómt skoðunarborð í minni. Síðasta borðið, borðalistinn og samstillingin eru ósnert. */
export function opnaSkodun(titill: string, slod: string) {
  // Borðið sem var opið er kvatt á undan (óýtt vinna þess fer í skýið undir sínu auðkenni), svo tekur skoðunin við.
  skiptaUm(null, () =>
    useBoardStore.getState().replaceBoard({
      name: titill,
      objects: [],
      camera: { x: 80, y: 80, scale: 1 },
      pixelsPerMeter: null,
      grid: true,
      snap: true,
    })
  );
  useSkodun.setState({ virk: true, titill, slod, grunnur: null, vistar: false, drog: null, uttekt: false, vidBreytingu: false, bordId: null });
  useBoardStore.getState().setHydrated(true);
}

/** Úttektaropnunin (`?uttekt=`) brást áður en hæðin kom á borðið: biðstaðan er lögð niður og síðasta borðið hlaðið eins og
 * við venjulega ræsingu — notandinn situr ekki eftir á tómu „Opna teikningu…“-borði. */
export async function haettaBidOgHlada() {
  if (!erSkodun()) return;
  useBoardStore.getState().setHydrated(false);
  haettaSkodun();
  await loadBoard();
}

/** Skoðun lýkur (vistuð, eða skipt yfir á annað borð) — venjuleg vistun tekur við. */
function haettaSkodun() {
  if (!erSkodun()) return;
  useSkodun.setState({ virk: false, grunnur: null, vistar: false, drog: null, uttekt: false, vidBreytingu: false, bordId: null });
  installSyncListeners();
}

/** „Vista sem borð": skoðunin verður venjulegt borð — SAMA leið og nýtt borð + innflutningur: myndirnar í IndexedDB,
 * borðið í IndexedDB og borðalistann (persistBoard), svo upphleðsla mynda í geymsluna og upsert í turbopaint_boards
 * (pushBoard). Ýtt strax (ekki eftir 2,5 s) svo „Vistað" þýði vistað. Skilar auðkenni nýja borðsins. */
export async function vistaSkodunSemBord(): Promise<{ id: string; sky: "synced" | "error" | "idle" | "saving" }> {
  if (!erSkodun()) throw new Error("Ekki í skoðun");
  useSkodun.setState({ vistar: true });
  try {
    const myndir = useBoardStore
      .getState()
      .objects.filter((o): o is Extract<BoardObject, { type: "image" }> => o.type === "image");
    await festaIGeymslu([
      ...myndir.map((o) => o.assetId),
      ...myndir.map((o) => o.frumAssetId).filter((x): x is string => !!x),
    ]);
    // Opnað með drögum (#drog=): teikningin fær merkið `thjalfun` — yfirfarin drög = þjálfunargögn veggjavélarinnar
    // (raun_saekja.js les það). Án draga er ekkert merkt.
    const drog = useSkodun.getState().drog;
    if (drog && myndir.some((o) => o.id === drog.planId)) {
      const merki: ThjalfunMerki = { drog: drog.fingur, yfirfarid: true, kl: new Date().toISOString() };
      useBoardStore.getState().patchObject(drog.planId, { thjalfun: merki } as Partial<BoardObject>, false);
    }
    // Hæð sem á borð fyrir: sama borð, ekki annað með sama nafni. Efnið hér er nýrra en skýið (dirtySincePush) svo
    // pullIfNewer dragi ekki gamla eintakið yfir það.
    if (!erSkodun()) throw new Error("Skoðuninni var lokað áður en hún vistaðist"); // annað borð opnaðist á meðan
    const fyrir = useSkodun.getState().bordId;
    haettaSkodun();
    // Efnið í store ER efni þessa borðs: auðkennið kemur á það hér, án þess að neitt sé kvatt
    const id = fyrir ?? newId();
    currentBoardId = id;
    grunnar.set(id, null);
    setaNr++;
    bidYting.delete(id);
    eydd.delete(id);
    lastContentJson = "";
    lastUpdatedAt = "";
    dirtySincePush = !!fyrir;
    await persistBoard();
    if (typeof window !== "undefined") window.clearTimeout(pushTimer);
    await pushBoard();
    return { id, sky: useBoardStore.getState().syncState };
  } finally {
    useSkodun.setState({ vistar: false });
  }
}

export function schedulePersist() {
  if (typeof window === "undefined" || erSkodun()) return;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    void persistBoard();
  }, 400);
}
