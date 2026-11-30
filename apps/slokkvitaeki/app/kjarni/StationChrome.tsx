"use client";

import { ImageIcon } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ArtCraftDock } from "./artcraft/ArtCraftDock";
import { DesktopView } from "./DesktopView";
import { SKINS, TOOLS, SKIN_KEY, DEFAULT_SKIN, readSkin, type SkinId, type ToolId } from "./skins";
import { rgFont, rgMono } from "./ragnarok/fonts";
import { playfair, plexMono, plexSans, poppins } from "./skin-fonts";
import "./ragnarok/ragnarok.css";
import "./ragnarok/kjarni-ragnarok.css";
import "./ragnarok/kjarni-fenrir.css";
import "./artcraft/artcraft.css";
import "./skins.css";

const SkinCtx = createContext<{ skin: SkinId; setSkin: (id: SkinId) => void }>({
  skin: DEFAULT_SKIN,
  setSkin: () => {},
});

export function useStationSkin() {
  return useContext(SkinCtx);
}

export function StationChrome({
  tool,
  children,
}: {
  tool: ToolId;
  children: ReactNode;
}) {
  const [skin, setSkin] = useState<SkinId>(DEFAULT_SKIN);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSkin(readSkin());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(SKIN_KEY, skin);
    /* Fenrir byggir á Ragnarök: síðan fær ragnarok-reglurnar + data-fenrir ofan á (kjarni-fenrir.css) */
    document.documentElement.dataset.kjarniSkin = skin === "fenrir" ? "ragnarok" : skin;
    document.documentElement.toggleAttribute("data-fenrir", skin === "fenrir");
    return () => {
      delete document.documentElement.dataset.kjarniSkin;
      document.documentElement.removeAttribute("data-fenrir");
    };
  }, [skin, ready]);

  return (
    <SkinCtx.Provider value={{ skin, setSkin }}>
      <DesktopView enabled={tool !== "turbopaint" && tool !== "artcraft" && tool !== "officecraft" && tool !== "simi" && tool !== "bord" && tool !== "kjarni" && tool !== "borgarferdir"}>
        <div className={`stn ${rgFont.variable} ${rgMono.variable} ${plexSans.variable} ${plexMono.variable} ${playfair.variable} ${poppins.variable}`} data-skin={skin === "fenrir" ? "ragnarok" : skin} data-tool={tool}>
          <header className="stn-bar">
            <a className="stn-home" href="/kjarni">
              <span className="stn-mark" aria-hidden="true"><i /><i /></span>
              <span aria-hidden="true">◉</span> Kjarni
            </a>
            {(tool === "kjarni" || tool === "bord") && (
              <a className="stn-photo-link" href="/kjarni/myndvinnsla">
                <ImageIcon size={16} aria-hidden="true" />
                Myndvinnsla
              </a>
            )}
            <nav className="stn-tools" aria-label="Kjarni-tól">
              {TOOLS.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  className={item.id === tool ? "on" : ""}
                  aria-current={item.id === tool ? "page" : undefined}
                  {...("ext" in item && item.ext ? { target: "_blank", rel: "noreferrer" } : {})}
                >
                  {item.label}
                  {"ext" in item && item.ext ? " ↗" : ""}
                </a>
              ))}
            </nav>
            {(skin === "ragnarok" || skin === "fenrir") && <Klukka />}
            <div className="stn-skins" role="tablist" aria-label="Þema og útlit">
              {SKINS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  data-id={option.id}
                  aria-selected={skin === option.id}
                  aria-label={`${option.label} — ${option.hint}`}
                  title={option.hint}
                  className={skin === option.id ? "on" : ""}
                  onClick={() => setSkin(option.id)}
                >
                  <i className="ms-skin-pip" aria-hidden="true" />
                  {option.label}
                </button>
              ))}
            </div>
          </header>
          {tool === "artcraft" && <ArtCraftDock />}
          <div className="stn-body">{children}</div>
        </div>
      </DesktopView>
    </SkinCtx.Provider>
  );
}

/* Klukkan í Ragnarök-stikunni — eigin state svo aðeins hún teiknast á sekúndu fresti. */
function Klukka() {
  const [nu, setNu] = useState("");
  useEffect(() => {
    const tik = () =>
      setNu(new Date().toLocaleTimeString("is-IS", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }));
    tik();
    const id = window.setInterval(tik, 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="stn-clock" aria-label="Klukka">
      <i aria-hidden="true" />
      <span suppressHydrationWarning>{nu || "--:--:--"}</span>
    </div>
  );
}
