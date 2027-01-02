import type { Metadata, Viewport } from "next";
import LjosClient from "./LjosClient";

export const metadata: Metadata = {
  title: "Ljós — Langamýri 22",
  description: "Ljósastýring heimilisins.",
  robots: { index: false, follow: false },
  manifest: "/ljos/manifest.webmanifest",
  icons: { icon: "/ljos/taknmynd-192.png", apple: "/ljos/taknmynd-192.png" },
  appleWebApp: { capable: true, title: "Ljósin", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#f4f7fb", colorScheme: "light", width: "device-width", initialScale: 1 };

export default function LjosPage() {
  return <LjosClient />;
}
