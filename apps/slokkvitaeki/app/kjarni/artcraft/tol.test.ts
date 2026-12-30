import assert from "node:assert/strict";
import { test } from "node:test";
import { artcraftBakgrunnurHref, artcraftToolsHref } from "./apps.ts";
import { AUTO_TOOLS, artcraftBakgrunnurWhiteHref } from "./tol.ts";

test("auto tools live on their own Kjarni page", () => {
  assert.equal(artcraftToolsHref(), "/kjarni/artcraft/tol");
  assert.equal(artcraftBakgrunnurHref(), "/kjarni/artcraft/bakgrunnur");
  assert.equal(artcraftBakgrunnurWhiteHref(), "/kjarni/artcraft/bakgrunnur?botn=hvitt");
  assert.deepEqual(
    AUTO_TOOLS.map((tool) => tool.id),
    [
      "skyjastudio",
      "studio",
      "innblastur",
      "andlit",
      "dypt",
      "litun",
      "utvikka",
      "comfy",
      "breyta",
      "endurljos",
      "bakgrunnur",
      "hvitt",
      "svidsmynd",
      "fjarlaegjahlut",
      "andlitsfegrun",
      "himinn",
      "kastljos",
      "pusla",
      "mota",
      "likami",
      "vidgerd",
      "upplyfting",
      "heilmynd",
      "diffbir",
      "skyjahreyfimynd",
      "skyjahreyfi-v2",
      "skyjahreyfi-v3",
      "hreyfimynd",
      "myndband-framhald",
      "myndband-saumur",
      "myndband-andlit",
      "myndband-portret-andlit",
      "video-upplyfting",
      "tonsmid",
      "tonklippa",
      "leidarvisir",
    ],
  );
  assert.equal(AUTO_TOOLS.every((tool) => tool.href.startsWith("/kjarni/artcraft/")), true);
});
