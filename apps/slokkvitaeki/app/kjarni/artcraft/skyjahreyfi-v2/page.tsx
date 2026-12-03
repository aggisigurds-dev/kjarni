import type { Metadata } from "next";
import SkyjahreyfiV2Client from "./SkyjahreyfiV2Client";

export const metadata: Metadata = {
  title: "Skýjahreyfi V2 — Kjarni",
  description: "Mynd → myndband með Wan 2.2, LoRA og fleiri stillingum á Replicate.",
};

export default function SkyjahreyfiV2Page() {
  return <SkyjahreyfiV2Client />;
}
