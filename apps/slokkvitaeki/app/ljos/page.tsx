import type { Metadata } from "next";
import LjosClient from "./LjosClient";

export const metadata: Metadata = {
  title: "Ljós — Langamýri 22",
  description: "Ljósastýring heimilisins.",
  robots: { index: false, follow: false },
};

export default function LjosPage() {
  return <LjosClient />;
}
