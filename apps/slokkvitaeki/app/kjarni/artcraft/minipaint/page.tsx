import type { Metadata } from "next";
import MiniPaintClient from "./MiniPaintClient";

export const metadata: Metadata = {
  title: "miniPaint — ArtCraft",
  description: "Heill myndritill með lögum og líkamsmótun fyrir valið myndlag.",
};

export default function MiniPaintPage() {
  return <MiniPaintClient />;
}
