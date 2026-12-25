"use client";

// Smellt á tölu á mælistiku í rými. Talan er reiknuð af veggjunum og kvarðanum, svo rétt mál stillir kvarðann og allar
// tölur fylgja. Sé aðeins einn veggur á röngum stað á að draga hann: það stendur í glugganum.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { lesaMetra, useMaelistikur } from "../../lib/board/maelistikur-stada";
import { useBoardStore } from "../../lib/board/store";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";

const prosent = (hlutfall: number) => {
  const p = Math.round((hlutfall - 1) * 1000) / 10;
  return `${p > 0 ? "stækka" : "minnka"} um ${String(Math.abs(p)).replace(".", ",")} %`;
};

export function StikuLeidrettingGluggi() {
  const l = useMaelistikur((s) => s.leidretting);
  const loka = () => useMaelistikur.getState().leidretta(null);
  const [texti, setTexti] = useState("");
  useEffect(() => {
    if (l) setTexti(l.nu);
  }, [l]);

  const metrar = lesaMetra(texti);
  const adur = useBoardStore((s) => s.pixelsPerMeter);
  const nytt = l && metrar ? l.px / metrar : null;
  // Sama tala og stóð (námunduð) breytir engu, annars færðist kvarðinn til við það eitt að opna gluggann og vista.
  const obreytt = !l || !metrar || Math.abs(metrar - (lesaMetra(l.nu) ?? 0)) < 0.0005;
  const hlutfall = adur && nytt ? adur / nytt : 1;

  const vista = () => {
    if (obreytt || !nytt) return;
    useBoardStore.getState().setPixelsPerMeter(nytt);
    loka();
    toast.success("Kvarðinn leiðréttur, allar tölur fylgja", {
      action: {
        label: "Afturkalla",
        onClick: () => {
          if (useBoardStore.getState().pixelsPerMeter === nytt) useBoardStore.getState().setPixelsPerMeter(adur);
        },
      },
      actionButtonStyle: { minHeight: 44, padding: "0 14px" },
    });
  };

  return (
    <Dialog open={l !== null} onOpenChange={(o) => !o && loka()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rétt lengd</DialogTitle>
          <DialogDescription>
            Hér stendur {l?.nu} m. Sláðu inn rétta málið, til dæmis af teikningunni, og kvarðinn lagast.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            vista();
          }}
        >
          <label className="block space-y-1 text-sm">
            <span>Lengd í metrum</span>
            <Input
              value={texti}
              onChange={(e) => setTexti(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              inputMode="decimal"
              className="h-11"
              data-stika-lengd
            />
          </label>
          <p className="mt-2 min-h-10 text-sm text-muted-foreground" aria-live="polite" data-stika-ahrif>
            {obreytt ? "Er aðeins einn veggur á röngum stað? Dragðu hann þá til, talan fylgir honum." : `Allar lengdir á borðinu ${prosent(hlutfall)}.`}
          </p>
          <DialogFooter className="mt-3">
            <Button type="button" variant="outline" className="min-h-11" onClick={loka}>
              Hætta við
            </Button>
            <Button type="submit" className="min-h-11" disabled={obreytt} data-stika-vista>
              Vista
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
