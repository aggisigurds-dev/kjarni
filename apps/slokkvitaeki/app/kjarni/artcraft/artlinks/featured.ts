import type { Shortcut } from "./layout-state";

/** Default ArtLinks home icons. New items here are pinned to the front of
 *  existing saved layouts so they are not buried at the bottom of the grid. */
export const ARTLINKS_FEATURED: Shortcut[] = [
  { href: "/kjarni/myndvinnsla", name: "Myndvinnsla", icon: "📷" },
  { href: "/kjarni/myndvinnsla/andlitaskipti", name: "Andlitaskipti", icon: "🎭" },
  { href: "/kjarni/artcraft/mota", name: "Móta", icon: "🖌️" },
  { href: "/kjarni/artcraft/likami", name: "Líkamsmótun", icon: "🧍" },
  { href: "/kjarni/artcraft/heilmynd", name: "Heilmynd", icon: "💎" },
  { href: "/kjarni/artcraft/diffbir", name: "DiffBIR", icon: "🔬" },
  { href: "/kjarni/artcraft/skyjahreyfi-v2", name: "Skýjahreyfi V2", icon: "🌀" },
  { href: "/kjarni/artcraft/upplyfting?mode=ultrasharp", name: "UltraSharp", icon: "✨" },
  { href: "/kjarni/artcraft/upplyfting?mode=recraft", name: "Recraft Crisp", icon: "🧹" },
  { href: "/kjarni/artcraft/upplyfting?mode=flux", name: "Flux upscale", icon: "⚡" },
  { href: "/kjarni/artcraft/upplyfting?mode=supir", name: "SUPIR", icon: "🔮" },
  { href: "/kjarni/artcraft/upplyfting?mode=invsr", name: "InvSR", icon: "🔭" },
  { href: "/kjarni/artcraft/upplyfting?mode=crystal", name: "Crystal", icon: "🔷" },
  { href: "/artcraft/photoditor-buddy/index.html", name: "Photoditor Buddy", icon: "🎨" },
  { href: "/kjarni/artcraft/minipaint", name: "miniPaint", icon: "🖍️" },
  { href: "/kjarni/artcraft/myndritlar", name: "FaceStudio", icon: "🪞" },
  { href: "/kjarni/artcraft/myndritlar?app=pikado", name: "Pikado", icon: "🖼️" },
];

export const ARTLINKS_FEATURED_HREFS = ARTLINKS_FEATURED.map((item) => item.href);
