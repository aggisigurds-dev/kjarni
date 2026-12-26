"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  /** Texti hvers reits. */
  lysingar: readonly string[];
  /** Röðin í myndbandinu: vísar í reitina, sami reitur má koma oftar en einu sinni. */
  rod: readonly number[];
  disabled?: boolean;
  onChange: (next: { lysingar: string[]; rod: number[] }) => void;
};

/** Lýsingareitir V3: sama útlit og promptreitir annarra tóla (ac-prompt-slot), en hér er
 * valin RÖÐ af reitum í stað eins virks reits. */
export default function Lysingar({ lysingar, rod, disabled, onChange }: Props) {
  const [iBreytingu, setIBreytingu] = useState<number | null>(null);
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (iBreytingu !== null && taRef.current) {
      const el = taRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [iBreytingu]);

  function setTexti(i: number, texti: string) {
    const next = [...lysingar];
    next[i] = texti;
    onChange({ lysingar: next, rod: [...rod] });
  }

  return (
    <div className="ac-prompt-slots" aria-label="Lýsingar á hreyfingu">
      {lysingar.map((texti, i) => {
        const iRod = rod.includes(i);
        const tomt = texti.trim() === "";
        return (
          <div key={i} className={`ac-prompt-slot ${iRod ? "on" : ""}`}>
            <span className="ac-prompt-slot-num" aria-hidden="true">
              {i + 1}
            </span>
            {iBreytingu === i && !disabled ? (
              <textarea
                ref={taRef}
                value={texti}
                rows={3}
                aria-label={`Lýsing ${i + 1}`}
                onChange={(e) => setTexti(i, e.target.value)}
                onBlur={() => setIBreytingu(null)}
              />
            ) : (
              <button
                type="button"
                className="ac-prompt-slot-preview"
                disabled={disabled}
                onClick={() => setIBreytingu(i)}
                aria-label={`Breyta lýsingu ${i + 1}`}
              >
                {tomt ? (
                  <span className="ac-prompt-slot-empty">Tómt: ýttu til að skrifa</span>
                ) : (
                  <span className="ac-prompt-slot-text">{texti}</span>
                )}
              </button>
            )}
            <button
              type="button"
              className={`ac-prompt-slot-pick ${iRod ? "on" : ""}`}
              disabled={disabled || tomt}
              onClick={() => onChange({ lysingar: [...lysingar], rod: [...rod, i] })}
              aria-label={`Bæta lýsingu ${i + 1} við röðina`}
              title={tomt ? "Skrifaðu lýsingu fyrst" : "Bæta við röðina"}
            >
              +
            </button>
          </div>
        );
      })}

      <p className="ac-prompt-slots-label" style={{ marginTop: 6 }}>
        Röð í myndbandinu
      </p>
      {rod.length === 0 ? (
        <p className="ac-hint">Engin lýsing valin. Ýttu á + við lýsingu til að bæta henni við.</p>
      ) : (
        <div className="ac-row" style={{ flexWrap: "wrap", alignItems: "center", gap: 6 }}>
          {rod.map((nr, saeti) => (
            <button
              key={`${saeti}-${nr}`}
              type="button"
              className="ac-btn ghost"
              disabled={disabled}
              style={{ minWidth: 44, minHeight: 44, padding: "6px 12px" }}
              onClick={() => onChange({ lysingar: [...lysingar], rod: rod.filter((_, s) => s !== saeti) })}
              aria-label={`Taka lýsingu ${nr + 1} úr sæti ${saeti + 1} í röðinni`}
              title="Taka úr röðinni"
            >
              {nr + 1} ✕
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
