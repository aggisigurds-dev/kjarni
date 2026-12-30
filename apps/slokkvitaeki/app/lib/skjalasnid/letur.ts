import { Poppins } from "next/font/google";

/* Letur Skjalasniðsins. Sama leturhleðsla og appið notar annars staðar (next/font): skrárnar eru hýstar með appinu, enginn ytri hlekkur.
 * Síðan sem ber prentskjal setur `snLetur.variable` á rót sína; stílarnir í skjalasnid.css lesa breytuna --sn-letur. */
export const snLetur = Poppins({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--sn-letur", display: "swap" });
