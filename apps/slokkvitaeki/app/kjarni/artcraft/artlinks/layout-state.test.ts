import assert from "node:assert/strict";
import { test } from "node:test";
import { ARTLINKS_FEATURED } from "./featured.ts";
import { LAYOUT_VERSION, parseLayout } from "./layout-state.ts";

const catalog = [
  { href: "/kjarni/myndvinnsla", name: "Myndvinnsla", icon: "📷" },
  { href: "/kjarni/artcraft/mota", name: "Móta", icon: "🖌️" },
  { href: "/kjarni/artcraft/heilmynd", name: "Heilmynd", icon: "💎" },
  { href: "/kjarni/artcraft/diffbir", name: "DiffBIR", icon: "🔬" },
  { href: "/kjarni/artcraft/vidgerd", name: "Ljósmyndaviðgerð", icon: "🩹" },
];
const pin = [
  "/kjarni/myndvinnsla",
  "/kjarni/artcraft/mota",
  "/kjarni/artcraft/heilmynd",
  "/kjarni/artcraft/diffbir",
];

test("ArtLinks featured includes Heilmynd, DiffBIR, Skýjahreyfi V2 and whole-image upscalers", () => {
  const hrefs = ARTLINKS_FEATURED.map((item) => item.href);
  assert.ok(hrefs.includes("/kjarni/artcraft/heilmynd"));
  assert.ok(hrefs.includes("/kjarni/artcraft/diffbir"));
  assert.ok(hrefs.includes("/kjarni/artcraft/skyjahreyfi-v2"));
  assert.ok(hrefs.includes("/kjarni/artcraft/upplyfting?mode=ultrasharp"));
  assert.ok(hrefs.includes("/kjarni/artcraft/upplyfting?mode=recraft"));
  assert.ok(hrefs.includes("/kjarni/artcraft/upplyfting?mode=flux"));
  assert.ok(hrefs.includes("/kjarni/artcraft/upplyfting?mode=supir"));
  assert.ok(hrefs.indexOf("/kjarni/artcraft/likami") < hrefs.indexOf("/kjarni/artcraft/heilmynd"));
  assert.ok(hrefs.indexOf("/kjarni/artcraft/heilmynd") < hrefs.indexOf("/kjarni/artcraft/diffbir"));
  assert.ok(hrefs.indexOf("/kjarni/artcraft/diffbir") < hrefs.indexOf("/kjarni/artcraft/skyjahreyfi-v2"));
});

test("v1 layouts pull featured apps to the front even if they were already in the catalog", () => {
  const saved = JSON.stringify({
    order: [
      "/kjarni/myndvinnsla",
      "/kjarni/artcraft/mota",
      "/kjarni/artcraft/vidgerd",
      "/kjarni/artcraft/heilmynd",
      "/kjarni/artcraft/diffbir",
    ],
    hidden: [],
  });
  const layout = parseLayout(saved, catalog, pin);
  assert.deepEqual(layout.order.slice(0, 5), [
    "/kjarni/myndvinnsla",
    "/kjarni/artcraft/mota",
    "/kjarni/artcraft/heilmynd",
    "/kjarni/artcraft/diffbir",
    "/kjarni/artcraft/vidgerd",
  ]);
  assert.equal(layout.version, LAYOUT_VERSION);
});

test("v2 layouts keep the user's order and only prepend brand-new pin items", () => {
  const saved = JSON.stringify({
    version: LAYOUT_VERSION,
    order: [
      "/kjarni/artcraft/mota",
      "/kjarni/artcraft/diffbir",
      "/kjarni/myndvinnsla",
      "/kjarni/artcraft/heilmynd",
    ],
    hidden: [],
  });
  const layout = parseLayout(saved, catalog, pin);
  assert.equal(layout.order[0], "/kjarni/artcraft/mota");
  assert.equal(layout.order[1], "/kjarni/artcraft/diffbir");
  assert.equal(layout.order[2], "/kjarni/myndvinnsla");
  assert.equal(layout.order[3], "/kjarni/artcraft/heilmynd");
});

test("flokkun heldur röð notandans og setur óþekktan flokk í þann síðasta", async () => {
  const { groupShortcuts } = await import("./layout-state.ts");
  const catalog = [
    { href: "/a", name: "A", icon: "a", group: "edit" },
    { href: "/b", name: "B", icon: "b", group: "video" },
    { href: "/c", name: "C", icon: "c", group: "edit" },
    { href: "/d", name: "D", icon: "d", group: "ekki-til" },
    { href: "/e", name: "E", icon: "e" },
  ];
  const groups = [{ id: "edit", label: "Breyta" }, { id: "video", label: "Myndband" }, { id: "audio", label: "Hljóð" }, { id: "apps", label: "Annað" }];
  const out = groupShortcuts(["/c", "/e", "/b", "/a", "/d", "/horfið"], catalog, groups);
  assert.deepEqual(out.map((g) => [g.id, g.hrefs]), [["edit", ["/c", "/a"]], ["video", ["/b"]], ["apps", ["/e", "/d"]]]);
});
