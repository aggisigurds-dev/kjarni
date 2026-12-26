"use client";

import { useState } from "react";
import Beinagrind from "./Beinagrind";
import { HAMARK_SAMSVORUNAR, type PosuSamsvorun } from "./posuMatcher";
import { finnaPosu, FLOKKA_HEITI, POSU_FLOKKAR, POSUR, POSUROD_MAX, type Posa } from "./posur";

/** Staða greiningarinnar á upphafsmyndinni (liðamót fundin í vafranum). */
export type PosuGreining = "engin" | "greini" | "tokst" | "fannst-ekki" | "villa";

type Props = {
  /** Valdar pósur (auðkenni) í þeirri röð sem manneskjan tekur þær. */
  rod: readonly string[];
  disabled?: boolean;
  greining: PosuGreining;
  /** Pósurnar raðaðar eftir nálægð við stellinguna á upphafsmyndinni; tómt = ekki greint. */
  naelgd: readonly PosuSamsvorun[];
  onChange: (rod: string[]) => void;
};

/** Pósugallerí V3: smámyndirnar eru beinagrindur teiknaðar úr liðamótapunktum pósunnar.
 * Ýtt er á pósu til að bæta henni aftast í röðina, eins og + við lýsingareitina. */
export default function PosuGalleri({ rod, disabled, greining, naelgd, onChange }: Props) {
  const [eftirNaelgd, setEftirNaelgd] = useState(true);
  const fullt = rod.length >= POSUROD_MAX;
  const naest = naelgd[0];
  const nuna = naest && naest.fjarlaegd <= HAMARK_SAMSVORUNAR ? naest.posa : null;
  const radad = eftirNaelgd && naelgd.length > 0;

  function spjald(p: Posa) {
    const fjoldi = rod.filter((id) => id === p.id).length;
    const sidast = rod[rod.length - 1] === p.id;
    return (
      <button
        key={p.id}
        type="button"
        className={`ac-posa ${fjoldi > 0 ? "on" : ""}`}
        disabled={disabled || fullt || sidast}
        onClick={() => onChange([...rod, p.id])}
        aria-label={`Bæta pósunni „${p.nafn}“ við röðina`}
        title={sidast ? "Þessi pósa er þegar síðust í röðinni" : fullt ? "Röðin er full" : "Bæta við röðina"}
      >
        {nuna?.id === p.id && <span className="ac-posa-merki nuna">Núna</span>}
        {fjoldi > 0 && <span className="ac-posa-merki">{fjoldi > 1 ? `${fjoldi}×` : "✓"}</span>}
        <Beinagrind lidir={p.lidir} />
        <span>{p.nafn}</span>
      </button>
    );
  }

  return (
    <div aria-label="Pósugallerí">
      <p className="ac-hint" role="status" style={{ marginTop: 0 }}>
        {greining === "greini" && "Greini stellinguna á upphafsmyndinni…"}
        {greining === "tokst" &&
          naest &&
          (nuna
            ? `Á upphafsmyndinni er manneskjan líkust pósunni „${nuna.nafn}“.`
            : `Stellingin á upphafsmyndinni er ekki í galleríinu; næst kemst „${naest.posa.nafn}“.`)}
        {greining === "fannst-ekki" &&
          "Fann ekki nóg af líkamanum á upphafsmyndinni til að bera saman við pósurnar (búkurinn þarf að sjást)."}
        {greining === "villa" && "Gat ekki greint stellinguna á upphafsmyndinni; galleríið er í föstu röðinni."}
        {greining === "engin" && "Með upphafsmynd er stellingin á henni greind og pósunum raðað eftir því hvað stutt er í þær."}
      </p>
      {naelgd.length > 0 && (
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input type="checkbox" checked={eftirNaelgd} onChange={(e) => setEftirNaelgd(e.target.checked)} />
          <span>Raða eftir því hvað stutt er frá stellingunni núna</span>
        </label>
      )}

      {radad ? (
        <div className="ac-posur">{naelgd.map((s) => spjald(s.posa))}</div>
      ) : (
        POSU_FLOKKAR.map((flokkur) => (
          <div key={flokkur}>
            <p className="ac-prompt-slots-label">{FLOKKA_HEITI[flokkur]}</p>
            <div className="ac-posur">{POSUR.filter((p) => p.flokkur === flokkur).map(spjald)}</div>
          </div>
        ))
      )}

      <p className="ac-prompt-slots-label" style={{ marginTop: 6 }}>
        Pósuröð í myndbandinu
      </p>
      {rod.length === 0 ? (
        <p className="ac-hint">
          Engin pósa valin: myndbandið er teiknað frjálst eftir lýsingunum. Ýttu á pósu til að bæta henni við.
        </p>
      ) : (
        <div className="ac-posurod">
          {rod.map((id, saeti) => {
            const p = finnaPosu(id);
            if (!p) return null;
            return (
              <button
                key={`${saeti}-${id}`}
                type="button"
                className="ac-btn ghost"
                disabled={disabled}
                onClick={() => {
                  // Séu pósurnar sitt hvoru megin þær sömu rynnu þær saman í eina: önnur fer líka.
                  const eftir = rod.filter((_, s) => s !== saeti);
                  onChange(eftir.filter((x, s) => s === 0 || eftir[s - 1] !== x));
                }}
                aria-label={`Taka pósuna „${p.nafn}“ úr sæti ${saeti + 1} í röðinni`}
                title="Taka úr röðinni"
              >
                <Beinagrind lidir={p.lidir} staerd={32} />
                {saeti + 1}. {p.nafn} ✕
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
