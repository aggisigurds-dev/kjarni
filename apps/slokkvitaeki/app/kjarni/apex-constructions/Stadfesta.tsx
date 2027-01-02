"use client";

import { Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import s from "./apexc.module.css";

/** Spurningin kemur á sama stað og hnappurinn, og hnapparnir segja hvað þeir gera. */
export function TakaUt({ spurning, gera, heiti = "Taka út", merki }: { spurning: ReactNode; gera: () => unknown; heiti?: string; merki?: string }) {
  const [opid, setOpid] = useState(false);
  return opid ? (
    <div className={s.stadfesta} role="group" aria-label="Staðfesta">
      <p className={s.sterkt}>{spurning}</p>
      <div className={s.rod}>
        <button type="button" className={`${s.takki} ${s.raudur}`} onClick={() => { setOpid(false); void gera(); }}>{heiti}</button>
        <button type="button" className={`${s.takki} ${s.ber}`} autoFocus onClick={() => setOpid(false)}>Hætta við</button>
      </div>
    </div>
  ) : (
    <button type="button" className={`${s.takki} ${s.litill}`} aria-label={merki} onClick={() => setOpid(true)}><Trash2 size={16} aria-hidden="true" />{heiti}</button>
  );
}
