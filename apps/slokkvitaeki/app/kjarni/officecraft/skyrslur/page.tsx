import type { Metadata } from "next";
import { SkyrsluRitill } from "./SkyrsluRitill";

export const metadata: Metadata = {
  title: "Skýrslur — OfficeCraft — Kjarni",
  description: "Dragðu inn úttektarskýrslu, breyttu textanum og sæktu PDF-ið. Ekki tengt fyrirtæki.",
};

export default function SkyrslurPage() {
  return <SkyrsluRitill />;
}
