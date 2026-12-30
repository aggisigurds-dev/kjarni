import type { Metadata } from "next";
import SkyjahreyfiV2Client from "./SkyjahreyfiV2Client";

export const metadata: Metadata = {
  title: "Skýjahreyfi V2 — Kjarni",
  description: "Mynd → myndband með Wan 2.2 A14B-gæðum. LoRA á hraðlíkani er stíll eða hraði, ekki skýrari 720p.",
};

export default function SkyjahreyfiV2Page() {
  return <SkyjahreyfiV2Client />;
}
