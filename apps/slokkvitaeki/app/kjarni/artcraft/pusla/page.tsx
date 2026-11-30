import type { Metadata } from "next";
import PuslaClient from "./PuslaClient";

export const metadata: Metadata = {
  title: "Púsla — Kjarni",
  description:
    "Hreint borð: innsetja bakgrunn, PNG-hluti og klipptar persónur. Stækka og minnka án þess að mylja myndina. Birta á hverju lagi. Út PNG í fullri stærð.",
};

export default function PuslaPage() {
  return <PuslaClient />;
}
