import type { Metadata } from "next";
import SkyjahreyfimyndClient from "./SkyjahreyfimyndClient";

export const metadata: Metadata = {
  title: "Skýjahreyfimynd — Kjarni",
  description: "Mynd → myndband með Wan 2.2 A14B á Replicate (ekki ~1 MB hraðlíkanið).",
};

export default function SkyjahreyfimyndPage() {
  return <SkyjahreyfimyndClient />;
}
