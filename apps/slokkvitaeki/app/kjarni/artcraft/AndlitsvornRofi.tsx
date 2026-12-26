"use client";

import { useCallback, useEffect, useState } from "react";
import { faceProtectNotice, protectOriginalFaces } from "./faceProtect";

/** Andlitsvörn fyrir tól sem endurteikna myndina: upprunalega andlitið er lagt aftur
 *  yfir útkomuna, en aðeins ef það er enn á sama stað (annars lenti það skakkt).
 *  Valið er munað per tól. */
export function useFaceProtect(tool: string, defaultOn = true) {
  const key = `kjarni_artcraft_andlitsvorn_${tool}`;
  const [on, setOnState] = useState(defaultOn);
  const [note, setNote] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(key);
      if (saved === "1" || saved === "0") setOnState(saved === "1");
    } catch {
      /* einkagluggi án geymslu: sjálfgefið gildi stendur */
    }
  }, [key]);

  const setOn = useCallback((next: boolean) => {
    setOnState(next);
    setNote("");
    try {
      window.localStorage.setItem(key, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [key]);

  /** Skilar útkomunum með upprunalegum andlitum. Bregðist vörnin kemur útkoman óvarin
   *  og skýringin segir það; hún er aldrei sýnd sem heppnuð vörn. */
  const apply = useCallback(async (originalSrc: string, blobs: Blob[]): Promise<Blob[]> => {
    setNote("");
    if (!on || !originalSrc) return blobs;
    const out: Blob[] = [];
    // Viðvörun um eina mynd má ekki hverfa þótt vörnin takist á þeirri næstu.
    const warnings: string[] = [];
    let message = "";
    for (const [index, blob] of blobs.entries()) {
      const result = await protectOriginalFaces(originalSrc, blob, undefined, true);
      out.push(result.blob);
      const notice = faceProtectNotice(result);
      if (notice.error) warnings.push(blobs.length > 1 ? `Mynd ${index + 1}: ${notice.error}` : notice.error);
      else message = result.faces > 0 ? `Andlitsvörn: ${result.faces} andlit óbreytt` : notice.status ?? "";
    }
    setNote(warnings.length ? warnings.join(" · ") : message);
    return out;
  }, [on]);

  return { on, setOn, note, apply };
}

export function FaceProtectCheck({ control, hint }: {
  control: ReturnType<typeof useFaceProtect>;
  hint?: string;
}) {
  return (
    <>
      <label className="ac-check">
        <input type="checkbox" checked={control.on} onChange={(e) => control.setOn(e.target.checked)} />
        Andlitsvörn — heldur upprunalega andlitinu
      </label>
      <p className="ac-hint" role="status">
        {control.note || hint || "Leggur andlitið úr upprunamyndinni aftur yfir útkomuna ef það er enn á sama stað."}
      </p>
    </>
  );
}
