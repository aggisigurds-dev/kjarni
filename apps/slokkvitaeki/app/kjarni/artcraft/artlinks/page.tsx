import type { Metadata } from "next";
import { StationChrome } from "../../StationChrome";
import { ARTCRAFT_INTERFACES } from "../apps";
import { AUTO_TOOLS } from "../tol";
import { ArtLinks } from "./ArtLinks";
import { ARTLINKS_FEATURED, ARTLINKS_FEATURED_HREFS } from "./featured";

export const metadata: Metadata = {
  title: "ArtLinks | Kjarni",
  description: "Heimaskjár fyrir forrit og flýtileiðir í ArtCraft.",
};

const sources = [
  ...ARTLINKS_FEATURED,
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
      <ArtLinks catalog={catalog} pin={ARTLINKS_FEATURED_HREFS} />
    </StationChrome>
  );
}
