"use client";

// Smellt á tölu á mælistiku í rými: rétta málið er slegið inn og veggurinn öðrum megin færist svo það stemmi
// (lib/board/veggur-ad-mali.ts). Rými úr veggjum fylgja (rymi-fylgja.ts), svo m² lagast líka.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { afturkallaSkref } from "../../lib/board/afturkalla-skref";
import { lesaMetra, useMaelistikur } from "../../lib/board/maelistikur-stada";
import { useBoardStore } from "../../lib/board/store";
import type { ImageObject } from "../../lib/board/types";
import { veggirTeikningar } from "../../lib/board/greining-teikning";
import { veggirTilHolfa } from "../../lib/board/holf";
import { keyraHolf } from "../../lib/board/holf-keyrsla";
import { polygonBox } from "../../lib/board/room-polygon";
import { faeraHlidAdMali, faeraVeggAdMali, malStemmir, ofMikid, veggjaheiti } from "../../lib/board/veggur-ad-mali";
import { Button } from "@kjarni/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@kjarni/ui/components/dialog";
import { Input } from "@kjarni/ui/components/input";

const cm = (m: number) => `${Math.round(Math.abs(m) * 100)} cm`;

export function StikuLeidrettingGluggi() {
  const l = useMaelistikur((s) => s.leidretting);
  const dpm = useBoardStore((s) => s.pixelsPerMeter);
  // Rými sem notandinn teiknaði fylgir ekki veggjunum: þar er það hlið rýmisins sem færist.
  const urVeggjum = useBoardStore((s) => (l ? s.objects.some((o) => o.id === l.rymiId && o.type === "rect" && o.ur === "veggir") : false));
  const hvad = urVeggjum ? "vegg" : "hlið";
  const loka = () => useMaelistikur.getState().leidretta(null);
  const [texti, setTexti] = useState("");
  const [reiknar, setReiknar] = useState(false);
  const [villa, setVilla] = useState("");
  useEffect(() => {
    if (!l) return;
    setTexti(l.nu);
    setVilla("");
    // Eldri skilaboð lægju annars yfir tökkunum í síma.
    toast.dismiss();
  }, [l]);

  const nytt = lesaMetra(texti);
  const nu = l && dpm ? l.px / dpm : 0;
  // Sama tala og stóð (hún er námunduð) er engin leiðrétting.
  const obreytt = !l || !nytt || Math.abs(nytt - (lesaMetra(l.nu) ?? 0)) < 0.0005;
  const kvardi = !obreytt && nytt != null && ofMikid(nu, nytt);
  const heiti = l ? veggjaheiti(l.a, l.b) : null;
  const fra = nytt != null && nytt < nu ? "inn" : "út";

  const faera = async (endi: "a" | "b") => {
    if (!l || !dpm || obreytt || !nytt || reiknar) return;
    const st = useBoardStore.getState();
    if (urVeggjum) {
      const [mx, my] = [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2];
      const plan = st.objects.find((o): o is ImageObject => o.type === "image" && mx >= o.x && my >= o.y && mx <= o.x + o.width && my <= o.y + o.height);
      const veggir = plan ? veggirTeikningar(st.objects, plan) : [];
      const breytt = faeraVeggAdMali(veggir, l, endi, nytt * dpm, dpm);
      // Reiknað áður en nokkuð er fært: stemmi málið ekki á eftir stendur borðið óbreytt.
      setReiknar(true);
      const svar = breytt ? await keyraHolf(veggirTilHolfa(veggir.map((v) => breytt.get(v.id) ?? v)), dpm, () => {}).svar.catch(() => null) : null;
      setReiknar(false);
      if (useMaelistikur.getState().leidretting !== l) return;
      if (!breytt || !svar || !malStemmir(svar.holf, l, nytt * dpm, dpm)) {
        setVilla(`Ekki tókst að færa ${heiti?.[endi]} vegginn svo málið stemmdi, og ekkert breyttist. Prófaðu hinn vegginn eða dragðu hann til á teikningunni.`);
        return;
      }
      loka();
      if (useBoardStore.getState().objects !== st.objects) return void toast.error("Borðið breyttist á meðan. Smelltu aftur á málið.");
      st.updateObjects([...breytt.keys()], (o) => breytt.get(o.id) ?? o);
    } else {
      const kassi = polygonBox(faeraHlidAdMali(l, endi, nytt * dpm, dpm) ?? []);
      loka();
      if (!kassi) return;
      st.updateObjects([l.rymiId], (o) => (o.type === "rect" ? { ...o, ...kassi, rotation: 0 } : o));
    }
    const aftur = afturkallaSkref();
    toast.success(`${urVeggjum ? "Veggurinn" : "Hliðin"} færð${urVeggjum ? "ur" : ""} ${fra} um ${cm(nytt - nu)}`, {
      duration: 8000,
      action: {
        label: "Afturkalla",
        onClick: () => {
          if (!aftur()) toast.message("Borðið hefur breyst síðan. Notaðu Afturkalla til að fara skref fyrir skref til baka.");
        },
      },
      actionButtonStyle: { minHeight: 44, padding: "0 14px" },
    });
  };

  return (
    <Dialog open={l !== null} onOpenChange={(o) => !o && loka()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rétt mál</DialogTitle>
          <DialogDescription>
            Hér mælast {l?.nu} m á milli veggjanna. Sláðu inn málið sem stendur á teikningunni og veldu {urVeggjum ? "vegginn" : "hliðina"} sem er á röngum stað.
          </DialogDescription>
        </DialogHeader>
        <label className="block space-y-1 text-sm">
          <span>Mál í metrum</span>
          <Input value={texti} onChange={(e) => {
              setTexti(e.target.value);
              setVilla("");
            }} onFocus={(e) => e.currentTarget.select()} inputMode="decimal" className="h-11" data-stika-lengd />
        </label>
        <p className={`min-h-10 text-sm ${villa ? "text-red-400" : "text-muted-foreground"}`} aria-live="polite" data-stika-ahrif>
          {villa ||
            (obreytt
              ? "Fermetrarnir breytast með."
              : kvardi
                ? `Hér munar ${cm(nytt! - nu)}. Svo mikill munur er oftast rangur kvarði: stilltu hann á löngu máli á teikningunni.`
                : `${urVeggjum ? "Veggurinn" : "Hliðin"} færist ${fra} um ${cm(nytt! - nu)} og fermetrarnir með.`)}
        </p>
        <DialogFooter>
          <Button type="button" variant="outline" className="min-h-11" onClick={loka}>
            Hætta við
          </Button>
          {kvardi ? (
            <Button
              type="button"
              className="min-h-11"
              data-stika-kvardi
              onClick={() => {
                loka();
                useBoardStore.getState().setTool("calibrate");
              }}
            >
              Stilla kvarða
            </Button>
          ) : (
            (["a", "b"] as const).map((e) => (
              <Button key={e} type="button" className="min-h-11" disabled={obreytt || reiknar} onClick={() => void faera(e)} data-stika-vista={e}>
                Færa {heiti?.[e]} {hvad}
              </Button>
            ))
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
