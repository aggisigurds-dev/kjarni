export const SKINS = [
  /* 17.11.2026 (Agnar): Fenrir-hönnunarkerfið — sama Stjórnstöð og Ragnarök (RagnarokView) með Fenrir-litum, -spjöldum og -hetju (ragnarok/kjarni-fenrir.css) */
  { id: "fenrir", label: "Fenrir", hint: "Raf á svörtu · rúnir · stál" },
  { id: "ragnarok", label: "Ragnarök", hint: "Bráðið gull · svart stál" },
  /* 15.10.2026 (Agnar): þemun úr hönnunarkerfum fyrirtækjanna í stað Command/Atlas/Pulse/Helix/Vector/Don — skins.css */
  { id: "midakerfi", label: "Miðakerfi", hint: "Miðar á stálplötu · málmhaus" },
  { id: "brunastal", label: "Brunastál", hint: "Stálspjöld · rautt málmmerki" },
  { id: "boss", label: "Big Boss", hint: "Svart stál · rjómapappír · gull" },
  { id: "brunaholf", label: "Brunahólf", hint: "Navy og appelsínugult á mist" },
] as const;

export type SkinId = (typeof SKINS)[number]["id"];
export const SKIN_IDS: SkinId[] = SKINS.map((skin) => skin.id);
/* v2 (24.09.2026): Ragnarök varð sjálfgefið útlit. Nýr lykill svo allir lendi
 * einu sinni á því — eldra val (kjarni_skin) er hunsað; hin útlitin eru enn í röðinni.
 * v3 (18.11.2026, Agnar: „Fenrir sjálfgefið"): Fenrir varð sjálfgefið — aftur nýr lykill svo öll tæki
 * lendi einu sinni á Fenrir (eldra val í kjarni_skin_v2 er hunsað); Ragnarök og hin eru áfram í röðinni.
 * Ef lykillinn breytist: uppfæra líka layout-skriftuna (app/layout.tsx), hún les hann fyrir fyrstu málun. */
export const SKIN_KEY = "kjarni_skin_v3";
export const DEFAULT_SKIN: SkinId = "fenrir";

export const TOOLS = [
  { id: "kjarni", label: "Stjórnstöð", href: "/kjarni" },
  { id: "simi", label: "Sími", href: "/kjarni/simi" },
  { id: "turbopaint", label: "TurboPaint", href: "/kjarni/turbopaint" },
  { id: "artcraft", label: "ArtCraft", href: "/kjarni/artcraft" },
  { id: "officecraft", label: "OfficeCraft", href: "/kjarni/officecraft" },
  { id: "skraning", label: "Apex Ajour", href: "/kjarni/skraning" },
  { id: "apex-constructions", label: "Apex Constructions", href: "/kjarni/apex-constructions" },
  { id: "bord", label: "Borð", href: "/bord" },
  { id: "stjorn", label: "Stjórnborð", href: "/stjorn" },
  { id: "kerfi", label: "Kerfi", href: "/kerfi" },
  { id: "borgarferdir", label: "Borgarferðir", href: "/borgarferdir" },
  { id: "skjalarinn", label: "Skjalarinn", href: "/skjalarinn" },
  { id: "draft", label: "Prufusvæði", href: "/draft" },
  { id: "3dwork", label: "3dwork", href: "/3dwork", ext: true },
  { id: "marks", label: "Marks", href: "/marks", ext: true },
] as const;

export type ToolId = (typeof TOOLS)[number]["id"];

/** ArtCraft er alltaf á ljósu þema (Agnar 26.12.2026: „fallegra ljósari þemu yfir allt frá artwork“),
 *  óháð því hvaða útlit er valið annars staðar í Kjarna. Valið sjálft er ósnert.
 *  Sama regla er í layout-skriftunni (app/layout.tsx) fyrir fyrstu málun. */
export const ARTCRAFT_SKIN: SkinId = "brunaholf";

export function readSkin(trustPage = true): SkinId {
  if (typeof window === "undefined") return DEFAULT_SKIN;
  const stored = window.localStorage.getItem(SKIN_KEY);
  /* Á ArtCraft er síðan máluð ljós óháð vali; þá má málunin ekki verða að vistuðu vali. */
  if (!trustPage) return SKIN_IDS.includes(stored as SkinId) ? (stored as SkinId) : DEFAULT_SKIN;
  /* Fenrir málast sem data-kjarni-skin="ragnarok" + data-fenrir (layout-skriftan) — lesa það sem fenrir */
  const fromHtml = document.documentElement.hasAttribute("data-fenrir") ? "fenrir" : document.documentElement.dataset.kjarniSkin;
  if (SKIN_IDS.includes(stored as SkinId)) return stored as SkinId;
  return SKIN_IDS.includes(fromHtml as SkinId) ? (fromHtml as SkinId) : DEFAULT_SKIN;
}
