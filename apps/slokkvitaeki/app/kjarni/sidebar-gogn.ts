/* Sjálfgefni listinn í hliðarstiku Stjórnstöðvarinnar (sjá sidebar-cfg.ts fyrir röð/felur/eigin breytingar Agnars).
 *
 * Stóru kerfisspjöldin (SYSTEMS) eru EKKI endurtekin hér — stikan geymir allt hitt sem áður lá neðar á síðunni:
 * teikningaleitina, ArtCraft- og OfficeCraft-viðmótin, Apex Ajour, ytri öpp, þróun og stöðuna.
 * Hver tengill er aðeins í einum flokki (fyrsti flokkur sem á hann vinnur), svo ekkert birtist tvisvar. */

import { ARTCRAFT_INTERFACES, OFFICECRAFT_INTERFACES } from "./artcraft/apps";
import { QUICK_GROUPS } from "./data";
import { SYSTEMS } from "./stod-gogn";
import type { SbGroupDef, SbItem } from "./sidebar-cfg";

type Quick = { label: string; href: string; ext?: boolean };
const mk = (q: Quick): SbItem => ({ id: q.href, label: q.label, href: q.href, ext: q.ext || undefined });

export function buildCatalogue(): SbGroupDef[] {
  const cards = new Set(SYSTEMS.map((s) => s.href));
  const seen = new Set<string>();
  const take = (items: SbItem[]) =>
    items.filter((it) => {
      if (seen.has(it.id)) return false;
      seen.add(it.id);
      return true;
    });
  const quick = (title: string): Quick[] => QUICK_GROUPS.find((g) => g.title === title)?.items ?? [];

  const ajour = take(quick("Apex Ajour").map(mk));
  const art = take(
    ARTCRAFT_INTERFACES.map((i) => mk({ label: i.id === "hub" ? "Öll ArtCraft-viðmótin" : i.name, href: i.href })),
  );
  const office = take([
    mk({ label: "Öll forritin", href: "/kjarni/officecraft" }),
    ...OFFICECRAFT_INTERFACES.map((i) => mk({ label: i.name, href: i.href })),
  ]);
  /* „Kjarni“-hópurinn í QUICK_GROUPS er nær allur stóru spjöldin; hér er aðeins afgangurinn */
  const fleiri = take(quick("Kjarni").filter((q) => !cards.has(q.href)).map(mk));
  const opp = take(quick("Öpp").map(mk));
  const throun = take(quick("Þróun").map(mk));

  return [
    { id: "leit", title: "Teikningar", kind: "leit", open: true, items: [] },
    { id: "ajour", title: "Apex Ajour", kind: "list", open: true, items: ajour },
    { id: "artcraft", title: "ArtCraft", kind: "list", open: false, items: art },
    { id: "officecraft", title: "OfficeCraft", kind: "list", open: false, items: office },
    { id: "fleiri", title: "Fleiri síður", kind: "list", open: false, items: fleiri },
    { id: "opp", title: "Öpp", kind: "list", open: false, items: opp },
    { id: "throun", title: "Þróun", kind: "list", open: false, items: throun },
    { id: "stada", title: "Staða", kind: "stada", open: true, items: [] },
  ];
}
