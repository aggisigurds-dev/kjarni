import type { Metadata } from "next";
import LikamiClient from "./LikamiClient";

export const metadata: Metadata = {
  title: "Líkamsmótun — Kjarni",
  description: "Mitti, mjaðmir, axlir, fótleggir, höfuð og sólbrúnka með sleðum — líkaminn fundinn sjálfkrafa, vistaðu manneskjuna með gegnsæjum bakgrunni.",
};

export default function LikamiPage() {
  return <LikamiClient />;
}
