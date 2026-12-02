import type { Metadata } from "next";
import { StationChrome } from "../../StationChrome";
import { ARTCRAFT_INTERFACES } from "../apps";
import { AUTO_TOOLS } from "../tol";
import { ArtLinks } from "./ArtLinks";
import type { Shortcut } from "./layout-state";

export const metadata: Metadata = {
  title: "ArtLinks | Kjarni",
  description: "Heimaskjár fyrir forrit og flýtileiðir í ArtCraft.",
};

const featured: Shortcut[] = [
  { href: "/kjarni/myndvinnsla", name: "Myndvinnsla", icon: "📷" },
  { href: "/kjarni/myndvinnsla/andlitaskipti", name: "Andlitaskipti", icon: "🎭" },
  { href: "/kjarni/artcraft/mota", name: "Móta", icon: "🖌️" },
  { href: "/kjarni/artcraft/likami", name: "Líkamsmótun", icon: "🧍" },
  { href: "/artcraft/photoditor-buddy/index.html", name: "Photoditor Buddy", icon: "🎨" },
  { href: "/kjarni/artcraft/minipaint", name: "miniPaint", icon: "🖍️" },
  { href: "/kjarni/artcraft/myndritlar", name: "FaceStudio", icon: "🪞" },
  { href: "/kjarni/artcraft/myndritlar?app=pikado", name: "Pikado", icon: "🖼️" },
];

const sources = [
  ...featured,
  ...ARTCRAFT_INTERFACES.filter(({ id }) => id !== "hub"),
  ...AUTO_TOOLS.filter(({ ready }) => ready),
];

const seen = new Set<string>();
const catalog = sources.flatMap(({ href, name, icon }) => {
  if (seen.has(href)) return [];
  seen.add(href);
  return [{ href, name, icon }];
});

export default function ArtLinksPage() {
  return (
    <StationChrome tool="artcraft">
      <ArtLinks catalog={catalog} />
    </StationChrome>
  );
}
