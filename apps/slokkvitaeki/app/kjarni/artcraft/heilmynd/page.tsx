import type { Metadata } from "next";
import HeilmyndClient from "./HeilmyndClient";

export const metadata: Metadata = {
  title: "Heilmynd — Kjarni",
  description:
    "SeedVR2 á Replicate: lagar alla myndina — húð, fatnað, bakgrunn og texta, ekki bara andlitið. Tekur líka myndband.",
};

export default function HeilmyndPage() {
  return <HeilmyndClient />;
}
