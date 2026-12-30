import type { Metadata } from "next";
import { StationChrome } from "../../StationChrome";
import { ARTCRAFT_INTERFACES } from "../apps";
import { AUTO_TOOLS } from "../tol";
import { ArtLinks } from "./ArtLinks";
import { ARTLINKS_FEATURED, ARTLINKS_FEATURED_HREFS } from "./featured";
import type { ShortcutGroup } from "./layout-state";

export const metadata: Metadata = {
  title: "ArtLinks | Kjarni",
  description: "Heimaskjár fyrir forrit og flýtileiðir í ArtCraft.",
};

/** Flokkarnir á heimaskjánum, í þeirri röð sem þeir birtast. */
const groups: ShortcutGroup[] = [
  { id: "edit", label: "Breyta mynd" },
  { id: "enhance", label: "Skerpa og stækka" },
  { id: "create", label: "Búa til mynd" },
  { id: "video", label: "Myndband" },
  { id: "audio", label: "Hljóð" },
  { id: "apps", label: "Forrit og annað" },
];

const toolGroup = new Map<string, string>(AUTO_TOOLS.map((tool) => [tool.id, tool.category === "help" ? "apps" : tool.category]));

const featuredGroup: Record<string, string> = {
  "/kjarni/myndvinnsla": "edit",
  "/kjarni/myndvinnsla/andlitaskipti": "edit",
  "/kjarni/artcraft/mota": "edit",
  "/kjarni/artcraft/likami": "edit",
  "/kjarni/artcraft/heilmynd": "enhance",
  "/kjarni/artcraft/diffbir": "enhance",
  "/kjarni/artcraft/skyjahreyfi-v2": "video",
};

function groupOf(href: string, id?: string): string {
  if (featuredGroup[href]) return featuredGroup[href];
  if (href.startsWith("/kjarni/artcraft/upplyfting")) return "enhance";
  return (id && toolGroup.get(id)) || "apps";
}

const sources = [
  ...ARTLINKS_FEATURED.map((item) => ({ ...item, id: undefined as string | undefined })),
  ...ARTCRAFT_INTERFACES.filter(({ id }) => id !== "hub"),
  ...AUTO_TOOLS.filter(({ ready }) => ready),
];

const seen = new Set<string>();
const catalog = sources.flatMap(({ href, name, icon, id }) => {
  if (seen.has(href)) return [];
  seen.add(href);
  return [{ href, name, icon, group: groupOf(href, id) }];
});

export default function ArtLinksPage() {
  return (
    <StationChrome tool="artcraft">
      <ArtLinks catalog={catalog} groups={groups} pin={ARTLINKS_FEATURED_HREFS} />
    </StationChrome>
  );
}
