import type { Metadata } from "next";
import DiffbirClient from "./DiffbirClient";

export const metadata: Metadata = {
  title: "DiffBIR — Kjarni",
  description:
    "DiffBIR á Replicate: blind myndviðgerð á allri myndinni — húð á búk og bakgrunnur, ekki bara andlitið.",
};

export default function DiffbirPage() {
  return <DiffbirClient />;
}
