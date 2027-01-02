"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ovistudDrog } from "./Voruform";
import s from "./apexc.module.css";

const REYNT = "apexc-utgafa";
/** Reitir sem notandinn hefur skrifað í frá því síðan opnaðist. */
const skrifad = new Set<HTMLInputElement | HTMLTextAreaElement>();

/** Er eitthvað á skjánum sem tapast ef síðan er sótt aftur? Í vafa er svarið já. */
function ovistad(): boolean {
  if (ovistudDrog() || document.querySelector("[data-ovistad],[data-upptekid],dialog[open]")) return true;
  for (const r of skrifad) {
    if (!r.isConnected) skrifad.delete(r);
    else if (r.type !== "search" && r.type !== "checkbox" && (r === document.activeElement || r.getAttribute("aria-invalid") === "true" || (r.form && r.value.trim()))) return true;
  }
  return false;
}

/** Ber útgáfuna á skjánum saman við þá sem er í loftinu. Gömul síða sækir sig sjálf aftur, nema verið sé að nota hana. */
export default function Utgafa({ min, vistar }: { min: string; vistar: boolean }) {
  const [ny, setNy] = useState<string | null>(null);
  const upptekin = useRef(vistar), sidast = useRef(0);
  useEffect(() => { upptekin.current = vistar; }, [vistar]);
  const saekja = useCallback((u: string) => {
    try { sessionStorage.setItem(REYNT, u); } catch { /* lokuð geymsla */ }
    location.reload();
  }, []);
  useEffect(() => {
    if (!min) return; // þróun á eigin vél
    let lifandi = true;
    const athuga = async () => {
      if (document.hidden) return;
      let u = "";
      try { u = ((await (await fetch("/api/apexc/utgafa", { cache: "no-store" })).json()) as { utgafa?: string }).utgafa ?? ""; } catch { /* ekkert samband: athugað næst */ }
      if (!lifandi || !u) return;
      if (u === min) return setNy(null);
      let reynt: string | null = u; // án geymslu er ekki hægt að stöðva endalausa endurhleðslu: þá er aðeins röndin sýnd
      try { reynt = sessionStorage.getItem(REYNT); } catch { /* lokuð geymsla */ }
      if (reynt !== u && !upptekin.current && !ovistad() && Date.now() - sidast.current > 60000) saekja(u);
      else setNy(u);
    };
    const hreyfing = () => { sidast.current = Date.now(); };
    const skrif = (e: Event) => { hreyfing(); if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) skrifad.add(e.target); };
    const fram = () => void athuga();
    void athuga();
    const t = setInterval(fram, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", fram);
    document.addEventListener("input", skrif, true);
    for (const h of ["pointerdown", "keydown", "wheel"]) document.addEventListener(h, hreyfing, { capture: true, passive: true });
    return () => {
      lifandi = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", fram);
      document.removeEventListener("input", skrif, true);
      for (const h of ["pointerdown", "keydown", "wheel"]) document.removeEventListener(h, hreyfing, { capture: true });
    };
  }, [min, saekja]);
  return ny ? (
    <div className={`${s.utgafa} ${s.ekkiPrenta}`} role="status">
      <span>Ný útgáfa er komin</span>
      <button type="button" className={`${s.takki} ${s.litill}`} onClick={() => saekja(ny)}>Uppfæra</button>
    </div>
  ) : null;
}
