import type { Metadata } from "next";
import SkyjahreyfiV3Client from "./SkyjahreyfiV3Client";

export const metadata: Metadata = {
  title: "Skýjahreyfi V3 — Kjarni",
  description: "Mynd → langt myndband: Wan 2.2-bútar keðjaðir sjálfkrafa upp í valda lengd.",
};

export default function SkyjahreyfiV3Page() {
  return <SkyjahreyfiV3Client />;
}
