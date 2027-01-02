"use client";

import { ClipboardPaste, ExternalLink, ImagePlus, ImageOff, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { hladaUpp } from "./lib/gagnalag";
import { useSlodir } from "./slodir";
import { useApexc } from "./samhengi";
import s from "./apexc.module.css";

/** null = engin mynd. undefined = eigin mynd sem er verið að sækja. */
export type Myndslod = string | null | undefined;

/** Slóðir til að birta: ytri myndir eins og þær eru, eigin myndir undirritaðar. Kallað einu sinni á hvern lista. */
export function useMyndir(myndir: (string | null | undefined)[]): (m: string | null | undefined) => Myndslod {
  const k = [...new Set(myndir.filter((m): m is string => !!m && !/^https?:/.test(m)))].sort().join("|");
  const slodir = useSlodir(useMemo(() => (k ? k.split("|") : []), [k]));
  return (m) => (!m ? null : /^https?:/.test(m) ? m : slodir[m]);
}

/** Myndin eða ramminn sem biður um hana. Hverfi ytri mynd af vef verslunar kemur ramminn í staðinn. */
export function Mynd({ src, stor }: { src: Myndslod; stor?: boolean }) {
  const [brast, setBrast] = useState<Myndslod>(null);
  return src && brast !== src ? (
    <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBrast(src)} />
  ) : (
    <span className={s.engin}>{src === undefined ? null : <><ImagePlus size={stor ? 30 : 20} aria-hidden="true" />Mynd</>}</span>
  );
}

/** Minnkar mynd í mest 900 px JPEG. Gegnsær bakgrunnur verður hvítur og myndir úr síma snúa rétt. */
export async function minnka(skra: Blob, mest = 900): Promise<Blob> {
  const slod = URL.createObjectURL(skra);
  try {
    const m = new Image();
    m.src = slod;
    await m.decode();
    const k = Math.min(1, mest / Math.max(m.naturalWidth, m.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(m.naturalWidth * k));
    c.height = Math.max(1, Math.round(m.naturalHeight * k));
    const x = c.getContext("2d")!;
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(m, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((ja) => c.toBlob(ja, "image/jpeg", 0.86));
    if (b) return b;
  } catch { /* skýrt hér fyrir neðan */ } finally {
    URL.revokeObjectURL(slod);
  }
  throw new Error("Ekki tókst að lesa myndina. Prófaðu JPG eða PNG.");
}

const mynd = (e: ClipboardEvent) => [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
/** Ctrl+V hvar sem er á síðunni. Mynd fer í `mynd`. Texti sem er límdur utan innsláttarreits fer í `texti`. */
export function useLima(virkt: boolean, f: { mynd: (b: Blob) => void; texti?: (t: string) => void }) {
  const g = useRef(f);
  useEffect(() => { g.current = f; });
  useEffect(() => {
    if (!virkt) return;
    const lima = (e: ClipboardEvent) => {
      const m = mynd(e);
      if (m) { e.preventDefault(); return g.current.mynd(m); }
      const t = e.clipboardData?.getData("text");
      if (t && g.current.texti && !(e.target as HTMLElement).closest?.(":is(input,textarea,select):enabled")) g.current.texti(t);
    };
    document.addEventListener("paste", lima);
    return () => document.removeEventListener("paste", lima);
  }, [virkt]);
}

/** Velja, líma og taka af. Sömu hnappar í forminu og í myndaglugganum. */
export function Myndahnappar({ valin, taka, hefur, upptekinn, nyValin, villa }: { valin: (b: Blob) => void; taka: () => void; hefur: boolean; upptekinn?: boolean; nyValin?: string; villa: (t: string) => void }) {
  const skra = useRef<HTMLInputElement>(null);
  const [limir, setLimir] = useState(false);
  useEffect(() => setLimir(typeof navigator.clipboard?.read === "function"), []);
  const lima = async () => {
    try {
      for (const x of await navigator.clipboard.read()) {
        const g = x.types.find((t) => t.startsWith("image/"));
        if (g) return valin(await x.getType(g));
      }
      villa("Engin mynd hefur verið afrituð. Haltu fingri á mynd og veldu „Afrita mynd“.");
    } catch {
      villa("Vafrinn leyfði ekki að líma. Veldu mynd í staðinn.");
    }
  };
  return (
    <>
      <input ref={skra} type="file" accept="image/*" className={s.fela} tabIndex={-1} aria-hidden="true" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; if (x) valin(x); }} />
      <button type="button" className={`${s.takki} ${nyValin ?? ""}`} disabled={upptekinn} onClick={() => skra.current?.click()}><ImagePlus size={17} aria-hidden="true" />{hefur ? "Skipta um mynd" : "Velja mynd"}</button>
      {limir ? <button type="button" className={s.takki} disabled={upptekinn} onClick={() => void lima()}><ClipboardPaste size={17} aria-hidden="true" />Líma mynd</button> : null}
      {hefur ? <button type="button" className={s.takki} disabled={upptekinn} onClick={taka}><ImageOff size={17} aria-hidden="true" />Taka mynd af</button> : null}
    </>
  );
}

/** Myndin af efni stór, með því sem má gera við hana. Breytingar vistast strax. */
export function Myndagluggi({ efniId, src, url, loka }: { efniId: string; src: Myndslod; url: string | null; loka: () => void }) {
  const { allt, verk, lykill, breyta } = useApexc();
  const gluggi = useRef<HTMLDialogElement>(null);
  // Skýringin er í glugganum sjálfum: tilkynningar síðunnar lenda undir honum
  const [vinnur, setVinnur] = useState(false), [villa, setVilla] = useState("");
  const efni = allt.efni.find((e) => e.id === efniId);
  useEffect(() => { if (!gluggi.current?.open) gluggi.current?.showModal(); }, []);
  const velja = async (b: Blob) => {
    if (vinnur) return;
    setVinnur(true);
    setVilla("");
    try {
      if (!(await breyta("efni", efniId, { mynd: await hladaUpp(lykill, verk.id, await minnka(b)) }))) setVilla("Myndin vistaðist ekki. Reyndu aftur.");
    } catch (e) {
      setVilla((e as Error).message);
    }
    setVinnur(false);
  };
  const taka = async () => {
    setVinnur(true);
    setVilla("");
    await Promise.all([efni?.mynd ? breyta("efni", efniId, { mynd: null }) : true, ...allt.verd.filter((v) => v.efni_id === efniId && v.mynd).map((v) => breyta("verd", v.id, { mynd: null }))]);
    setVinnur(false);
  };
  useLima(true, { mynd: (b) => void velja(b) });
  if (!efni) return null;
  return (
    <dialog ref={gluggi} className={s.myndval} aria-label={`Mynd af ${efni.heiti}`} onClose={loka} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div>
        <header><h3>{efni.heiti}</h3><button type="button" aria-label="Loka" onClick={() => gluggi.current?.close()}><X size={20} aria-hidden="true" /></button></header>
        <div className={s.stormynd}><Mynd src={src} stor /></div>
        {villa ? <p role="alert" className={s.rautt}>{villa}</p> : null}
        <p role="status" className={`${s.mjukt} ${s.smatt}`}>{vinnur ? "Vista …" : <span className={s.meiraMus}>Þú getur líka límt mynd með Ctrl+V.</span>}</p>
        <div className={s.rod}>
          <Myndahnappar valin={(b) => void velja(b)} taka={() => void taka()} hefur={!!src} upptekinn={vinnur} nyValin={src ? "" : s.blar} villa={setVilla} />
          {url ? <a className={s.takki} href={url} target="_blank" rel="noreferrer"><ExternalLink size={17} aria-hidden="true" />Opna í verslun</a> : null}
        </div>
      </div>
    </dialog>
  );
}
