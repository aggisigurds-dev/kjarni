"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Menu } from "lucide-react";
import { CONNS, GALLERY, MOD_COUNT, kr } from "../data";
import { Hlidarstika } from "../Hlidarstika";
import { SKINS, type SkinId } from "../skins";
import { useStationSkin } from "../StationChrome";
import { ApocalypseRing } from "./ApocalypseRing";
import { SYSTEMS, FILTERS, ext, type Filter } from "../stod-gogn";

/* Stjórnstöðin í Ragnarök-útliti (bráðið gull á svörtu stáli).
 * Fyrirmynd: „Kjarni Ragnarok" í hönnunarkerfinu — röðin er sú sama:
 * einingar-röð → hetja + kjarnahringur → kaflar → kerfisspjöld → teikningaleit
 * → tölur → tenglar/virkni → vefir & kerfi → einingar → aðstoðarborð.
 * Gögnin eru þau sömu og í klassíska útlitinu (MasterClient sækir þau). */

type Site = { id: number; nafn: string; slug: string; tegund: string };
type Activity = { t: string; nafn: string; sub: string; when: string };

export type RagnarokData = {
  sites: Site[];
  userSites: Site[];
  sidurCount: number;
  ordersCount: number;
  inqCount: number;
  kKunnar: number;
  solurCount: number;
  salesTotal: number;
  einingarCount: number;
  readyCount: number;
  totalCount: number;
  activity: Activity[];
  onAddSite: (e: FormEvent<HTMLFormElement>) => void;
  onDelSite: (id: number) => void;
  addOpen: boolean;
  setAddOpen: (open: boolean) => void;
  saving: boolean;
  /** leyniorð stjórnstöðvarinnar — hliðarstikan vistar röðina á þjóninn með því */
  secret: string;
};

const EMBER = "#ff9a3a";
const GOLD = "#ffcf6a";
const DIM = "#bf9a5d";

const stateColor = (s: string) => (s === "VIRKT" ? EMBER : s === "DRÖG" ? GOLD : DIM);

const SECTIONS = [
  { id: "rg-yfirlit", label: "Yfirlit" },
  { id: "rg-vefir", label: "Vefir" },
  { id: "rg-einingar", label: "Einingar" },
  { id: "rg-adstod", label: "Aðstoð" },
] as const;



function Panel({ children, className = "", variant = "" }: { children: React.ReactNode; className?: string; variant?: "" | "thin" | "dim" | "hot" }) {
  return (
    <div className={`rg-panel ${variant} ${className}`}>
      <div className="rg-face">{children}</div>
    </div>
  );
}

function Tag({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="rg-tag" style={{ color }}>
      <i className="rg-dot" />
      {children}
    </span>
  );
}

export function RagnarokView(d: RagnarokData) {
  const { skin, setSkin } = useStationSkin();
  const [sub, setSub] = useState<string>("rg-yfirlit");
  const [filter, setFilter] = useState<Filter>("allt");
  const [menuOpen, setMenuOpen] = useState(false);
  const current = SKINS.find((s) => s.id === skin);
  /* Fenrir (17.11.2026) = þessi sama Stjórnstöð með Fenrir-hönnunarkerfinu: landslag bak við hetjuna
   * og engin emoji (tölureitirnir undir hetjunni fjarlægðir 18.11. — Agnar; tölustikan er á sínum stað) (stílar í kjarni-fenrir.css undir .rgk[data-fenrir]). */
  const fenrir = skin === "fenrir";

  /* kaflarnir eru flipar (einn í einu) — slóðin #rg-vefir o.s.frv. opnar réttan flipa */
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (SECTIONS.some((x) => x.id === id)) setSub(id);
  }, []);
  const pick = (id: string) => {
    setSub(id);
    window.history.replaceState(null, "", `#${id}`);
  };

  return (
    <div className="rg rgk" data-fenrir={fenrir ? "" : undefined}>
      <div className="rgk-shell">
      <Hlidarstika data={d} secret={d.secret} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="rgk-in">
        <div className="rgk-menu-row">
          <button type="button" className="rg-btn sm" aria-expanded={menuOpen} aria-controls="rgk-side" onClick={() => setMenuOpen(true)}>
            <span><Menu size={16} aria-hidden="true" /> Valmynd</span>
          </button>
        </div>
        {/* einingar-röðin = útlitin; Ragnarök er þetta, hin fara í klassíska útlitið */}
        <div className="rgk-row" role="tablist" aria-label="Útlit">
          {SKINS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={skin === s.id}
              title={s.hint}
              className={`rg-btn ${skin === s.id ? "on" : "dim"}`}
              onClick={() => setSkin(s.id as SkinId)}
            >
              <span>{s.label}</span>
            </button>
          ))}
        </div>

        <header className="rgk-hero">
          <div className="rgk-hero-txt">
            <div className="rgk-proto rg-kicker">
              <span>RAGNARÖK PROTOCOL</span>
              <span className="rgk-proto-tags">
                <span>STJÓRNSTÖÐ</span>
                <span>ARMED</span>
              </span>
            </div>
            <h1 className="rg-h1 rg-gold-text rg-flicker">Kjarni · Stjórnstöð</h1>
            <div className="rg-bar rgk-bar" aria-hidden="true" />
            <p className="rgk-lead">Master-bakendi — vefir, einingar og tól</p>
            <p className="rgk-hud">
              SYS · ONLINE // {(current?.label ?? "Ragnarök").toUpperCase()} // {d.sites.length} VEFIR · {d.readyCount}/{d.totalCount} EININGAR
            </p>
          </div>
          <div className="rgk-core">
            <ApocalypseRing label="KJARNI" emblem="/kjarni/apocalypse/kjarni-merki.webp" />
          </div>
        </header>

        <div className="rgk-row" role="tablist" aria-label="Kaflar">
          {SECTIONS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              id={`tab-${x.id}`}
              aria-selected={sub === x.id}
              aria-controls={x.id}
              className={`rg-btn ${sub === x.id ? "on" : "dim"}`}
              onClick={() => pick(x.id)}
            >
              <span>{x.label}</span>
            </button>
          ))}
        </div>

        {sub === "rg-yfirlit" && (
          <section id="rg-yfirlit" className="rgk-sec" role="tabpanel" aria-labelledby="tab-rg-yfirlit">
          <div className="rgk-systems">
            {SYSTEMS.map((s) => (
              <a
                key={s.name}
                href={s.href}
                className="rg-panel rgk-sys"
                {...(s.state === "YTRA" ? { target: "_blank", rel: "noreferrer" } : {})}
              >
                <span className="rg-face">
                  <span className="rgk-sys-top">
                    <span>{s.kind}</span>
                    <span className="rgk-state" style={{ color: stateColor(s.state) }}>
                      <i className="rg-dot" />
                      {s.state}
                    </span>
                  </span>
                  <span className="rgk-sys-name">{s.name}</span>
                  <span className="rgk-sys-desc">{s.desc}</span>
                  <span className="rgk-sys-foot">
                    <span>{s.href}</span>
                    <span className="rgk-go">OPNA {s.state === "YTRA" ? "↗" : "→"}</span>
                  </span>
                </span>
              </a>
            ))}
          </div>

        </section>
        )}

        {sub === "rg-vefir" && (
          <section id="rg-vefir" className="rgk-sec" role="tabpanel" aria-labelledby="tab-rg-vefir">
          <div className="rgk-h2row">
            <h2 className="rg-h2">Vefir &amp; kerfi</h2>
            <button type="button" className="rg-btn gold sm" onClick={() => d.setAddOpen(true)}>
              <span>+ Nýr vefur</span>
            </button>
          </div>
          <div className="rgk-sites">
            <Panel className="rgk-site">
              <div className="rgk-site-name">Slökkvitæki vefur</div>
              <div className="rgk-site-desc">Vefverslun + kynningarsíða</div>
              <div><Tag color={EMBER}>Í LOFTINU</Tag></div>
              <div className="rg-rule" />
              <div className="rgk-site-stats">
                <div><b>{d.sidurCount}</b> síður</div>
                <div><b>{d.ordersCount}</b> pantanir</div>
                <div><b>{d.inqCount}</b> fyrirspurnir</div>
              </div>
              <div className="rgk-site-btns">
                <a className="rg-btn sm" href="/" target="_blank" rel="noreferrer"><span>Forsíða ↗</span></a>
                <a className="rg-btn sm" href="/verslun" target="_blank" rel="noreferrer"><span>Verslun ↗</span></a>
                <a className="rg-btn gold sm" href="/stjorn"><span>Stjórnborð →</span></a>
              </div>
            </Panel>

            <Panel className="rgk-site">
              <div className="rgk-site-name">Kerfi — þjónustukerfi</div>
              <div className="rgk-site-desc">Viðskiptavinir · búnaður · sala · verkstæði</div>
              <div><Tag color={EMBER}>Í LOFTINU</Tag></div>
              <div className="rg-rule" />
              <div className="rgk-site-stats">
                <div><b>{d.kKunnar}</b> viðskiptavinir</div>
                <div><b>{d.einingarCount}</b>/{MOD_COUNT} einingar</div>
                <div><b>{d.solurCount}</b> sölur · {kr(d.salesTotal)}</div>
              </div>
              <div className="rgk-site-btns">
                <a className="rg-btn sm" href="/kerfi" target="_blank" rel="noreferrer"><span>Nýr gluggi ↗</span></a>
                <a className="rg-btn gold sm" href="/kerfi"><span>Opna kerfi →</span></a>
              </div>
            </Panel>

            {d.userSites.map((s) => (
              <Panel className="rgk-site" key={s.id}>
                <div className="rgk-site-name">{s.nafn}</div>
                <div className="rgk-site-desc">{s.tegund === "kerfi" ? "Þjónustukerfi" : "Vefur"} · /s/{s.slug}</div>
                <div><Tag color={GOLD}>NÝR</Tag></div>
                <div className="rg-rule" />
                <div className="rgk-site-stats"><div>Tilbúinn til að byggja</div></div>
                <div className="rgk-site-btns">
                  <button type="button" className="rg-btn danger sm" onClick={() => d.onDelSite(s.id)}><span>Eyða</span></button>
                  <a className="rg-btn gold sm" href={`/s/${s.slug}`} target="_blank" rel="noreferrer"><span>Opna →</span></a>
                </div>
              </Panel>
            ))}

            <button type="button" className="rgk-add" onClick={() => d.setAddOpen(true)}>
              <span className="rgk-add-plus">+</span>
              <b>Nýr vefur eða kerfi</b>
              <small>Settu upp næsta þjónustufyrirtæki eða vef á sama grunni.</small>
            </button>
          </div>
        </section>
        )}

        {sub === "rg-einingar" && (
          <section id="rg-einingar" className="rgk-sec" role="tabpanel" aria-labelledby="tab-rg-einingar">
          <div>
            <h2 className="rg-h2">Einingar &amp; tól sem þú getur notað</h2>
            <p className="rgk-sub">
              {d.readyCount} tilbúnar einingar og tól — kveiktu á þeim eftir þörf á hverjum vef eða kerfi.
            </p>
          </div>
          <div className="rgk-row" role="tablist" aria-label="Sía einingar">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                className={`rg-btn sm ${filter === f ? "on" : "dim"}`}
                onClick={() => setFilter(f)}
              >
                <span>{f === "allt" ? "Allt" : f}</span>
              </button>
            ))}
          </div>
          {GALLERY.map((g) => {
            const items = g.items.filter((it) => filter === "allt" || it.tag === filter);
            if (items.length === 0) return null;
            return (
              <div className="rgk-gal" key={g.group}>
                <div className="rgk-gal-h">
                  <div>
                    <b>{g.group}</b>
                    <span>{g.sub}</span>
                  </div>
                  <span className="rgk-count">{items.length}</span>
                </div>
                <div className="rgk-gal-grid">
                  {items.map((it) => {
                    const inner = (
                      <span className="rgk-mod-face">
                        <span className="rgk-mod-top">
                          <b>{it.nafn}</b>
                          <span className="rgk-mod-kind">{it.tag.toUpperCase()}</span>
                        </span>
                        <span className="rgk-mod-desc">{it.desc}</span>
                        <span className="rgk-mod-state" style={{ color: it.ready ? EMBER : DIM }}>
                          {it.ready ? "TILBÚIÐ" : "Í VINNSLU"}
                        </span>
                      </span>
                    );
                    return it.href && it.ready ? (
                      <a key={it.nafn} href={it.href} className="rgk-mod">{inner}</a>
                    ) : (
                      <div key={it.nafn} className={`rgk-mod ${it.ready ? "" : "wip"}`}>{inner}</div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
        )}

        {sub === "rg-adstod" && (
          <section id="rg-adstod" className="rgk-sec" role="tabpanel" aria-labelledby="tab-rg-adstod">
          <h2 className="rg-h2">Aðstoðarborð</h2>
          <div className="rgk-help">
            {CONNS.map((c) => (
              <Panel key={c.nafn} variant="thin" className="rgk-conn">
                <div className="rgk-conn-h">
                  <b>{c.nafn}</b>
                  <span className="rg-tag" style={{ color: c.on ? EMBER : DIM }}>{c.status.toUpperCase()}</span>
                </div>
                <p>{c.how}</p>
                <div>
                  <a className="rg-btn sm" href={c.href} {...ext(c.href)}>
                    <span>{c.cta} →</span>
                  </a>
                </div>
              </Panel>
            ))}
          </div>
        </section>
        )}
      </div>
      </div>

      {d.addOpen && (
        <div className="rgk-modal-wrap" onClick={() => d.setAddOpen(false)}>
          <div className="rg-panel rgk-modal" onClick={(e) => e.stopPropagation()}>
            <div className="rg-face">
              <div className="rgk-h2row">
                <h2 className="rg-h2">Nýr vefur eða kerfi</h2>
                <button type="button" className="rg-btn icon sm dim" onClick={() => d.setAddOpen(false)} aria-label="Loka">
                  <span>✕</span>
                </button>
              </div>
              <form onSubmit={d.onAddSite} className="rgk-form">
                <label>
                  NAFN
                  <span className="rg-input-wrap"><input className="rg-input" name="nafn" required placeholder="t.d. Rafverk ehf" autoFocus /></span>
                </label>
                <label>
                  TEGUND
                  <span className="rg-input-wrap">
                    <select className="rg-input" name="tegund" defaultValue="vefur">
                      <option value="vefur">Vefur (kynningarsíða / verslun)</option>
                      <option value="kerfi">Kerfi (þjónustufyrirtæki)</option>
                    </select>
                  </span>
                </label>
                <button className="rg-btn gold" type="submit" disabled={d.saving}>
                  <span>{d.saving ? "Stofna…" : "Stofna vef"}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
