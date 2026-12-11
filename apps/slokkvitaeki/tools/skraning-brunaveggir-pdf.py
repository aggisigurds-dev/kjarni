#!/usr/bin/env python3
"""Brunaveggir af vigur-PDF grunnmyndar (Agnar 11.12.2026: „greina brunaveggina á teikningunni … gera þá alla rauða með um 50 % opacity“).

Les Ajour-frumrit grunnmyndar (GET /api/geometry/file/ViewSource, vigur-PDF arkitekts) og finnur veggi sem bera brunamerkingu:
  1. Merki: orð sem eru NÁKVÆMLEGA „EI<tala>“ eða „EI<tala>/R<tala>“. Hurðamerkingar („EI30CS“, „EI60-CS“, „EI60S“) eru ekki veggir og falla út.
     Lóðréttur texti (hærri en breiður) = lóðréttur veggur, annars láréttur. Aðeins láréttir og lóðréttir veggir (± 1 pt).
  2. Veggflötur: lína samsíða merkinu, í útlínustíl veggja (svört 0,7–1,1 pt) eða brún grárrar fyllingar (steypa), innan FLOTUR_PT frá miðju merkisins
     og nær yfir miðju þess eftir veggnum. Sá næsti er valinn.
  3. Mótflötur: samsíða lína sama stíls hinum megin, 2–12 pt frá (70–420 mm við 1:100), sem skarast við flötinn. Miðlína veggjarins liggur á milli;
     án mótflatar 3 pt frá fletinum, frá merkinu.
  Lengd veggjar = skörun flatanna (flöturinn getur náð yfir fleiri rými en merkið á við; Agnar fjarlægir umfram á kortinu).

Úttak: kort/brunaveggir/t<teikning_id>.json = {"seg": [x1,y1,x2,y2,…] í px kortamyndarinnar, "merki": ["EI60", …] (eitt per bút), "uppruni": …}.
Kortið teiknar þetta rautt (50 %); Agnar bætir við með rauðu línunni og felur með strokleðrinu (skr_verk.stillingar.brunaveggirFaldir).
Ekkert er skrifað í gagnagrunn. Skannað blað (engin vigurgögn) skilar engu og segir það.

  python tools/skraning-brunaveggir-pdf.py <pdf> <teikning_id> <breidd_px> [--mynd jpeg --forsyn png]
"""
import json, math, re, sys, pathlib
import pymupdf

FLOTUR_PT, THYKKT_MIN, THYKKT_MAX, LAGM_LENGD = 14.0, 2.0, 12.0, 8.0
MERKI = re.compile(r"^EI\d+(/R\d+)?$")


def stils_veggur(d):
    if d["type"] in ("f", "fs") and d.get("fill") and all(abs(c - 0.753) < 0.02 for c in d["fill"]):
        return True   # grá fylling = steyptur veggur
    if d["type"] in ("s", "fs") and d.get("color") and max(d["color"]) < 0.05 and 0.7 <= (d.get("width") or 0) <= 1.1:
        return True   # svört útlína veggja
    return False


def bútar(page):
    ut = []
    for d in page.get_drawings():
        if not stils_veggur(d):
            continue
        for it in d["items"]:
            if it[0] == "l":
                ut.append((it[1].x, it[1].y, it[2].x, it[2].y))
            elif it[0] == "re":
                r = it[1]
                ut += [(r.x0, r.y0, r.x1, r.y0), (r.x1, r.y0, r.x1, r.y1), (r.x0, r.y1, r.x1, r.y1), (r.x0, r.y0, r.x0, r.y1)]
            elif it[0] == "qu":
                q = it[1]; p = [q.ul, q.ur, q.lr, q.ll]
                ut += [(p[i].x, p[i].y, p[(i + 1) % 4].x, p[(i + 1) % 4].y) for i in range(4)]
    # aðeins láréttir/lóðréttir: (ás, föst hnit, frá, til)
    h, v = [], []
    for x1, y1, x2, y2 in ut:
        if abs(y1 - y2) < 1 and abs(x2 - x1) >= LAGM_LENGD:
            h.append(((y1 + y2) / 2, min(x1, x2), max(x1, x2)))
        elif abs(x1 - x2) < 1 and abs(y2 - y1) >= LAGM_LENGD:
            v.append(((x1 + x2) / 2, min(y1, y2), max(y1, y2)))
    return h, v


def greina(pdf):
    page = pymupdf.open(pdf)[0]
    h, v = bútar(page)
    if not h and not v:
        return page, [], []
    seg, merki = [], []
    for w in page.get_text("words"):
        if not MERKI.match(w[4]):
            continue
        cx, cy = (w[0] + w[2]) / 2, (w[1] + w[3]) / 2
        lodrett = (w[3] - w[1]) > (w[2] - w[0])
        fl, a, b = (v, cx, cy) if lodrett else (h, cy, cx)   # a = þvert á vegg, b = eftir veggnum
        best, bd = None, FLOTUR_PT
        for f in fl:
            if f[1] - 4 <= b <= f[2] + 4 and abs(f[0] - a) < bd:
                bd, best = abs(f[0] - a), f
        if not best:
            continue
        att = 1 if best[0] >= a else -1   # veggurinn liggur handan flatarins, frá merkinu séð
        mot, md = None, THYKKT_MAX
        for f in fl:
            d = (f[0] - best[0]) * att
            if THYKKT_MIN <= d <= md and min(f[2], best[2]) - max(f[1], best[1]) > 4:
                md, mot = d, f
        if mot:
            midja, fra, til = (best[0] + mot[0]) / 2, max(best[1], mot[1]), min(best[2], mot[2])
            if not (fra - 6 <= b <= til + 6):   # skörunin verður að ná að merkinu
                fra, til = best[1], best[2]
        else:
            midja, fra, til = best[0] + 3 * att, best[1], best[2]
        s = (midja, fra, midja, til) if lodrett else (fra, midja, til, midja)
        seg.append(s); merki.append(w[4])
    # sami bútur af tveimur merkjum: einu sinni
    ein, em, sed = [], [], set()
    for s, m in zip(seg, merki):
        k = tuple(round(x) for x in s)
        if k in sed:
            continue
        sed.add(k); ein.append(s); em.append(m)
    return page, ein, em


def main():
    a = sys.argv[1:]
    pdf, tid, breidd = a[0], int(a[1]), float(a[2])
    page, seg, merki = greina(pdf)
    if not seg:
        print(f"t{tid}: engir brunaveggir fundust (skannað blað eða engar EI-merkingar)"); return
    k = breidd / page.rect.width
    flat = [round(c * k, 1) for s in seg for c in s]
    ut = pathlib.Path(__file__).resolve().parent.parent / "app/kjarni/skraning/kort/brunaveggir" / f"t{tid}.json"
    ut.parent.mkdir(parents=True, exist_ok=True)
    ut.write_text(json.dumps({"seg": flat, "merki": merki, "uppruni": "vigur-PDF úr Ajour, tools/skraning-brunaveggir-pdf.py"}, ensure_ascii=False), encoding="utf-8")
    print(f"t{tid}: {len(seg)} brunaveggjabútar -> {ut.name}")
    if "--mynd" in a and "--forsyn" in a:
        from PIL import Image, ImageDraw
        im = Image.open(a[a.index("--mynd") + 1]).convert("RGB"); o = Image.new("RGBA", im.size); dr = ImageDraw.Draw(o)
        for i in range(0, len(flat), 4):
            dr.line(flat[i:i + 4], fill=(220, 38, 38, 128), width=14)
        Image.alpha_composite(im.convert("RGBA"), o).convert("RGB").save(a[a.index("--forsyn") + 1])


if __name__ == "__main__":
    main()
