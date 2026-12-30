import type { Metadata } from "next";
import PrentaClient from "./PrentaClient";
import "../skraning.css";
import "./prenta.css";
import { snLetur } from "@/app/lib/skjalasnid/letur";
import "@/app/lib/skjalasnid/skjalasnid.css";

export const metadata: Metadata = {
  title: "Skráning — prenta teikningu",
  description: "Hæðarskýrsla: teikning með pinnum og tafla yfir skráningar — prentast / vistast sem PDF úr vafranum.",
};

export default function PrentaPage() {
  return <div className={snLetur.variable}><PrentaClient /></div>;   // leturbreytan --sn-letur fyrir prentun í Skjalasniði
}
