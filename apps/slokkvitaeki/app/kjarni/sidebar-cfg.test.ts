import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addGroup,
  addItem,
  filterGroups,
  hideGroup,
  hideItem,
  moveGroup,
  moveItem,
  moveItemTo,
  parseStored,
  removeGroup,
  renameGroup,
  resolve,
  setAllOpen,
  showGroup,
  showItem,
  toStored,
  toggleOpen,
  type SbGroupDef,
} from "./sidebar-cfg";

const item = (id: string, label = id) => ({ id: `/${id}`, label, href: `/${id}` });
const cat = (): SbGroupDef[] => [
  { id: "leit", title: "Teikningar", kind: "leit", open: true, items: [] },
  { id: "a", title: "Alfa", kind: "list", open: true, items: [item("a1"), item("a2"), item("a3")] },
  { id: "b", title: "Beta", kind: "list", open: false, items: [item("b1"), item("b2")] },
  { id: "stada", title: "Staða", kind: "stada", open: true, items: [] },
];
const ids = (v: ReturnType<typeof resolve>, g: string) => v.groups.find((x) => x.id === g)!.items.map((i) => i.id);
const order = (v: ReturnType<typeof resolve>) => v.groups.map((g) => g.id);

test("sjálfgefið: engin vistuð stilling gefur listann úr kóðanum", () => {
  const v = resolve(cat(), null);
  assert.deepEqual(order(v), ["leit", "a", "b", "stada"]);
  assert.deepEqual(ids(v, "a"), ["/a1", "/a2", "/a3"]);
  assert.equal(v.groups.find((g) => g.id === "b")!.open, false);
  assert.deepEqual(v.hiddenItems, []);
});

test("flokkar og tenglar færast upp og niður, og endast í gegnum vistun", () => {
  let v = resolve(cat(), null);
  v = moveGroup(v, "b", -1);
  v = moveItem(v, "a", "/a3", -1);
  assert.deepEqual(order(v), ["leit", "b", "a", "stada"]);
  assert.deepEqual(ids(v, "a"), ["/a1", "/a3", "/a2"]);
  const again = resolve(cat(), parseStored(JSON.stringify(toStored(v))));
  assert.deepEqual(order(again), order(v));
  assert.deepEqual(ids(again, "a"), ["/a1", "/a3", "/a2"]);
  /* ekki hægt að færa út fyrir endana */
  assert.deepEqual(order(moveGroup(v, "leit", -1)), order(v));
});

test("opna/loka: einn flokkur og allir í einu", () => {
  let v = resolve(cat(), null);
  v = toggleOpen(v, "b");
  assert.equal(v.groups.find((g) => g.id === "b")!.open, true);
  v = setAllOpen(v, false);
  assert.ok(v.groups.every((g) => !g.open));
  const again = resolve(cat(), toStored(v));
  assert.ok(again.groups.every((g) => !g.open));
});

test("tengill fluttur í annan flokk helst þar og kemur ekki aftur í þann gamla", () => {
  let v = resolve(cat(), null);
  v = moveItemTo(v, "/a1", "b");
  assert.deepEqual(ids(v, "a"), ["/a2", "/a3"]);
  assert.deepEqual(ids(v, "b"), ["/b1", "/b2", "/a1"]);
  const again = resolve(cat(), toStored(v));
  assert.deepEqual(ids(again, "a"), ["/a2", "/a3"]);
  assert.deepEqual(ids(again, "b"), ["/b1", "/b2", "/a1"]);
  /* ekki hægt að flytja í leitarflokk */
  assert.deepEqual(ids(moveItemTo(v, "/a2", "leit"), "a"), ["/a2", "/a3"]);
});

test("falinn tengill fer í „Falið“ og „Sýna“ skilar honum heim", () => {
  let v = resolve(cat(), null);
  v = hideItem(v, "/a2");
  assert.deepEqual(ids(v, "a"), ["/a1", "/a3"]);
  assert.deepEqual(v.hiddenItems.map((i) => i.id), ["/a2"]);
  const again = resolve(cat(), toStored(v));
  assert.deepEqual(ids(again, "a"), ["/a1", "/a3"]);
  const shown = showItem(again, "/a2");
  assert.deepEqual(ids(shown, "a"), ["/a1", "/a3", "/a2"]);
  assert.deepEqual(shown.hiddenItems, []);
});

test("falinn flokkur kemur aftur með „Sýna“", () => {
  let v = resolve(cat(), null);
  v = hideGroup(v, "b");
  assert.deepEqual(order(v), ["leit", "a", "stada"]);
  const again = resolve(cat(), toStored(v));
  assert.deepEqual(again.hiddenGroups.map((g) => g.id), ["b"]);
  assert.deepEqual(order(showGroup(again, "b")), ["leit", "a", "stada", "b"]);
});

test("nýr tengill í kóðanum birtist í sínum flokk þótt stillingin sé eldri", () => {
  const saved = toStored(moveGroup(resolve(cat(), null), "b", -1));
  const next = cat();
  next[1].items.push(item("a4"));
  next[2].items.unshift(item("b0"));
  const v = resolve(next, saved);
  assert.deepEqual(ids(v, "a"), ["/a1", "/a2", "/a3", "/a4"]);
  assert.deepEqual(ids(v, "b"), ["/b1", "/b2", "/b0"]);
  assert.deepEqual(order(v), ["leit", "b", "a", "stada"]);
});

test("tengill sem hverfur úr kóðanum og nýr flokkur í kóðanum skemma ekki stillinguna", () => {
  const saved = toStored(resolve(cat(), null));
  const next = cat().filter((g) => g.id !== "b");
  next.splice(1, 0, { id: "c", title: "Gamma", kind: "list", open: true, items: [item("c1")] });
  next[2].items = next[2].items.filter((i) => i.id !== "/a2");
  const v = resolve(next, saved);
  assert.ok(!order(v).includes("b"));
  assert.ok(order(v).includes("c"));
  assert.deepEqual(ids(v, "a"), ["/a1", "/a3"]);
});

test("eigin flokkar og tenglar: bæta við, endurnefna, eyða", () => {
  let v = resolve(cat(), null);
  v = addGroup(v, "  Mínir  ");
  const mine = v.groups[v.groups.length - 1];
  assert.equal(mine.title, "Mínir");
  assert.equal(mine.custom, true);
  v = addItem(v, mine.id, "Google", "https://google.com");
  v = addItem(v, mine.id, "Borð", "bord");
  v = renameGroup(v, "a", "Fyrst");
  const again = resolve(cat(), parseStored(JSON.stringify(toStored(v))));
  const g = again.groups.find((x) => x.id === mine.id)!;
  assert.deepEqual(g.items.map((i) => [i.label, i.href, i.ext === true]), [["Google", "https://google.com", true], ["Borð", "/bord", false]]);
  assert.equal(again.groups.find((x) => x.id === "a")!.title, "Fyrst");
  /* eigin tengli er eytt (ekki falinn) */
  const del = hideItem(again, g.items[0].id);
  assert.equal(del.hiddenItems.length, 0);
  /* eigin flokkur fer en tenglar hans lenda í næsta listaflokki; innbyggðum flokki er aldrei eytt */
  const gone = removeGroup(del, mine.id);
  assert.ok(!order(gone).includes(mine.id));
  assert.ok(ids(gone, "a").length === 4);
  assert.equal(removeGroup(gone, "a"), gone);
  /* tómt heiti eða tómur tengill gerir ekkert */
  assert.equal(addGroup(v, "   "), v);
  assert.equal(addItem(v, "a", "x", " "), v);
});

test("leit finnur á heiti og slóð, óháð broddstöfum, og sleppir tómum flokkum", () => {
  const v = resolve(
    [
      { id: "a", title: "A", kind: "list", open: false, items: [{ id: "/1", label: "Ljósmyndaviðgerð", href: "/kjarni/artcraft/vidgerd" }, item("b1")] },
      { id: "leit", title: "Teikningar", kind: "leit", open: true, items: [] },
    ],
    null,
  );
  const hit = filterGroups(v.groups, "ljosmynda");
  assert.equal(hit.length, 1);
  assert.equal(hit[0].open, true);
  assert.deepEqual(hit[0].items.map((i) => i.id), ["/1"]);
  assert.equal(filterGroups(v.groups, "vidgerd")[0].items.length, 1);
  assert.equal(filterGroups(v.groups, "ekkert-svona").length, 0);
  assert.equal(filterGroups(v.groups, "  "), v.groups);
});

test("skemmd eða framtíðar stilling → sjálfgefinn listi, aldrei villa", () => {
  assert.equal(parseStored(""), null);
  assert.equal(parseStored("{"), null);
  assert.equal(parseStored("[]"), null);
  assert.equal(parseStored(JSON.stringify({ v: 99 })), null);
  const v = resolve(cat(), parseStored(JSON.stringify({ v: 1, order: [7, "b", "b", "finnst-ekki"], groups: { a: "rugl", b: { open: "já" } }, hiddenItems: [3] })));
  assert.deepEqual(order(v), ["b", "leit", "a", "stada"]);
});
