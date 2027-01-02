import { Schibsted_Grotesk } from "next/font/google";

/** Norrænt fréttaletur með íslenskum stöfum. next/font hýsir það með appinu, svo síminn sækir ekkert utan úr bæ. */
export const letur = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], display: "swap" });
