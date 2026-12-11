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

Aðferð 2 (11.12.2026, prófuð á brunaveggjum Agnars á A1001 b: nær 91 % af þeim, 89 % af því sem hún merkir er rétt):
  * Steyptir veggir (svört lína 0,85 pt eða grá fylling) eru brunaveggir ÞEGAR þeir skilja á milli ólíkra hólfa: stigagangur/lyfta/
    brunastúka (kjarni), bílageymsla (B01…, Akbraut, Rampur), tæknirými (Inntaksrými …) og geymslur. Veggur með geymslum báðum megin,
    bílageymslu báðum megin, eða engin herbergjaheiti í nágrenni, er EKKI brunaveggur. Útveggir (við ytri útlínu hússins) falla út.
  * Léttir veggir (svört lína 0,51 pt) eru brunaveggir aðeins ef EI-merki eða brunahurðarmerki (EI30CS, EI60CS, EI2 60-C) stendur við þá.
  * Runa er framlengd eftir sömu línu yfir hurðaop (bil <= 37 pt ~ 1,3 m).
  * Niðurstaðan er sameining aðferðar 1 (merkin) og 2.
Skannað blað (engin vigurgögn): --rautt les rauða veggi sem arkitektinn teiknaði á myndina.
ALDREI skrifa yfir t<id>.json sem er þegar til nema með --yfirskrifa: stillingar.brunaveggirFaldir vísar í hnit bútanna,
og Agnar hefur þá falið bút og teiknað sína eigin ofan á (A1001 b = t93 er handyfirfarið og frosið).

Úttak: kort/brunaveggir/t<teikning_id>.json = {"seg": [x1,y1,x2,y2,…] í px kortamyndarinnar, "merki": ["EI60", …] (eitt per bút), "uppruni": …}.
Kortið teiknar þetta rautt (50 %); Agnar bætir við með rauðu línunni og felur með strokleðrinu (skr_verk.stillingar.brunaveggirFaldir).
Ekkert er skrifað í gagnagrunn. Skannað blað (engin vigurgögn) skilar engu og segir það.

  python tools/skraning-brunaveggir-pdf.py <pdf> <teikning_id> <breidd_px> [--mynd jpeg --forsyn png]
"""
import json, math, re, sys, pathlib
import numpy as np, cv2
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

# ---------- aðferð 2: steyptir innveggir milli brunahólfa ----------
LAGM=6.0
def stil(d):
    if d['type'] in ('f','fs') and d.get('fill') and all(abs(c-.753)<.02 for c in d['fill']): return 'steypa'
    if d['type'] in ('s','fs') and d.get('color') and max(d['color'])<.05:
        w=round(d.get('width') or 0,2)
        if 0.8<=w<=0.9: return 'steypa'
        if 0.40<=w<=0.55: return "lettur"   # L170-blöðin teikna létta veggi 0,43 pt, A1001 b 0,51 pt
    return None
def flatir(page):
    F={'steypa':([],[]),'lettur':([],[])}
    for d in page.get_drawings():
        s=stil(d)
        if not s: continue
        L=[]
        for it in d['items']:
            if it[0]=='l': L.append((it[1].x,it[1].y,it[2].x,it[2].y))
            elif it[0]=='re':
                r=it[1]; L+=[(r.x0,r.y0,r.x1,r.y0),(r.x1,r.y0,r.x1,r.y1),(r.x0,r.y1,r.x1,r.y1),(r.x0,r.y0,r.x0,r.y1)]
            elif it[0]=='qu':
                q=it[1]; pp=[q.ul,q.ur,q.lr,q.ll]; L+=[(pp[i].x,pp[i].y,pp[(i+1)%4].x,pp[(i+1)%4].y) for i in range(4)]
        for x1,y1,x2,y2 in L:
            if abs(y1-y2)<.6 and abs(x2-x1)>=LAGM: F[s][0].append(((y1+y2)/2,min(x1,x2),max(x1,x2)))
            elif abs(x1-x2)<.6 and abs(y2-y1)>=LAGM: F[s][1].append(((x1+x2)/2,min(y1,y2),max(y1,y2)))
    return F
def bitar(fl, tmin, tmax):
    """parar fleti í veggbita: (miðja, frá, til, þykkt)"""
    fl=sorted(fl); ut=[]
    for i,a in enumerate(fl):
        for b in fl[i+1:]:
            dd=b[0]-a[0]
            if dd<tmin: continue
            if dd>tmax: break
            fr,ti=max(a[1],b[1]),min(a[2],b[2])
            if ti-fr>=LAGM: ut.append(((a[0]+b[0])/2,fr,ti,dd))
    return ut

VEGG_MERKI=re.compile(r'^(R\d+/)?EI\d+(/R\d+)?$')
HURD_MERKI=re.compile(r'^EI2?\d+-?C?S?\d*[a-z]*$', re.I)
def sameina(bit, gap):
    """sameinar samsíða bita á sömu línu (miðja ±2.5pt) þar sem bil <= gap -> runur (miðja, frá, til)"""
    bit=sorted(bit, key=lambda b:b[0]); hop=[]
    for b in bit:
        for h in hop:
            if abs(h['c']-b[0])<=2.5: h['b'].append(b); h['c']=sum(x[0] for x in h['b'])/len(h['b']); break
        else: hop.append({'c':b[0],'b':[b]})
    ut=[]
    for h in hop:
        iv=sorted((b[1],b[2]) for b in h['b']); cur=list(iv[0])
        for a,z in iv[1:]:
            if a<=cur[1]+gap: cur[1]=max(cur[1],z)
            else: ut.append((h['c'],cur[0],cur[1])); cur=[a,z]
        ut.append((h['c'],cur[0],cur[1]))
    return ut

FLOKKAR=[('kjarni',re.compile(r'^(stigagangur|stigahús|stigahus|brunastúka|brunastuka|lyfta|lyftur?|stigi)$',re.I)),
         ('bill',re.compile(r'^(bílageymsla|bilageymsla|bílastæði|bílastæðakjallari|akbraut|rampur|bílgeymsla|b\d{2})$',re.I)),
         ('geymsla',re.compile(r'^(geymsla|geymslur|geymslugangur|hjólageymsla|vagnageymsla|geymslug\.?)$',re.I)),
         ('taekni',re.compile(r'^(inntaksrými|inntak|tæknirými|rafmagnsinntök|vatnsinntök|sorp|sorpgeymsla|ruslageymsla|lagnarými|lagnastokkur)$',re.I))]

def greina4(page, W, H, hurd_gap=37.0, glugg_m=2.0, dypt_m=6.0, aflagi=None):
    k=W/page.rect.width; pxm=44.7*(k/1.578)   # px á metra
    F=flatir(page)
    B={s:[bitar(F[s][o],*((3,14) if s=='steypa' else (1.5,8))) for o in (0,1)] for s in F}
    R=np.zeros((H,W),np.uint8)
    for s in B:
        for o in (0,1):
            for c,fr,ti,t in B[s][o]:
                if o==0: cv2.rectangle(R,(int(fr*k),int((c-t/2)*k)),(int(ti*k),int((c+t/2)*k)),255,-1)
                else: cv2.rectangle(R,(int((c-t/2)*k),int(fr*k)),(int((c+t/2)*k),int(ti*k)),255,-1)
    # ytra útlit hússins: stór lokun -> stærsti flötur -> ytri útlína
    big=cv2.morphologyEx(R,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_RECT,(int(5*pxm),int(5*pxm))))
    cs,_=cv2.findContours(big,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    cs=[c for c in cs if cv2.contourArea(c)>0.02*W*H]
    utl=np.zeros((H,W),np.uint8); cv2.drawContours(utl,cs,-1,255,int(0.9*pxm))   # ~0,45 m hvoru megin útlínu
    ord_=[]
    for w in page.get_text('words'):
        for nm,rx in FLOKKAR:
            if rx.match(w[4].strip('.,')): ord_.append(((w[0]+w[2])/2*k,(w[1]+w[3])/2*k,nm)); break
    runur=[sameina(B['steypa'][o],hurd_gap) for o in (0,1)]
    runurL=[sameina(B['lettur'][o],hurd_gap) for o in (0,1)]
    merkt=[set(),set()]
    for w in page.get_text('words'):
        t=w[4]
        if not (VEGG_MERKI.match(t) or (HURD_MERKI.match(t) and t.upper().startswith('EI'))): continue
        cx,cy=(w[0]+w[2])/2,(w[1]+w[3])/2; o=1 if (w[3]-w[1])>(w[2]-w[0]) else 0
        a,b=(cy,cx) if o==0 else (cx,cy); best=None; bd=16
        for r in runur[o]+runurL[o]:
            if r[1]-25<=b<=r[2]+25 and abs(r[0]-a)<bd: bd=abs(r[0]-a); best=r
        if best: merkt[o].add(best)
    def geisli(x,y,dx,dy,start,maxd):
        d=start
        while d<maxd:
            xx,yy=int(x+dx*d),int(y+dy*d)
            if not (0<=xx<W and 0<=yy<H): return d
            if R[yy,xx]: return d
            d+=3
        return maxd
    ut=[]
    for o in (0,1):
        cand=[(r,True if r in merkt[o] else False,'steypa') for r in runur[o]]+[(r,True,'lettur') for r in runurL[o] if r in merkt[o]]
        for r,m,stl in cand:
            if (r[2]-r[1])*k<0.5*pxm: continue
            c=r[0]*k; a0,a1=r[1]*k,r[2]*k; gl=glugg_m*pxm
            nwin=max(1,int(round((a1-a0)/gl))); wl=(a1-a0)/nwin
            hald=[]
            for i in range(nwin):
                u0,u1=a0+i*wl,a0+(i+1)*wl; um=(u0+u1)/2
                px,py=(um,c) if o==0 else (c,um)
                # útveggur?
                if utl[int(min(max(py,0),H-1)),int(min(max(px,0),W-1))]: hald.append(False); continue
                if m: hald.append(True); continue
                hlid=[]
                for att in (-1,1):
                    dx,dy=(0,att) if o==0 else (att,0)
                    dep=geisli(px,py,dx,dy,0.25*pxm,dypt_m*pxm)
                    f=set()
                    for (x,y,nm) in ord_:
                        along,perp=(x,(y-c)*att) if o==0 else (y,(x-c)*att)
                        if u0-1.0*pxm<=along<=u1+1.0*pxm and 0<perp<=dep: f.add(nm)
                    hlid.append(f)
                fa,fb=hlid
                if fa and fb and (fa|fb)<= {'geymsla'}: hald.append(False)
                elif fa and fb and (fa|fb)<={'bill'}: hald.append(False)
                elif not fa and not fb: hald.append(False)
                elif (fa|fb)<={'geymsla'}: hald.append(False)
                else: hald.append(True)
            i=0
            while i<nwin:
                if hald[i]:
                    j=i
                    while j+1<nwin and hald[j+1]: j+=1
                    fr,ti=a0+i*wl,a0+(j+1)*wl
                    ut.append((fr,c,ti,c) if o==0 else (c,fr,c,ti)); i=j+1
                else: i+=1
    if aflagi is not None: aflagi.update(utl=utl,R=R,ord=ord_)
    return ut


def fjarb(px,py,s):
    x1,y1,x2,y2=s; dx,dy=x2-x1,y2-y1; L=dx*dx+dy*dy; t=0 if L==0 else max(0,min(1,((px-x1)*dx+(py-y1)*dy)/L)); return math.hypot(px-x1-t*dx,py-y1-t*dy)

def sameina_adferdir(A, B):
    """A (aðferð 1) heldur sér; úr B bætast aðeins þeir hlutar sem A nær ekki yfir (>= 20 px)."""
    out=list(A)
    for s in B:
        L=math.hypot(s[2]-s[0],s[3]-s[1]); n=max(1,int(L/6)); keep=[]
        for i in range(n):
            t=(i+.5)/n; keep.append(not any(fjarb(s[0]+(s[2]-s[0])*t, s[1]+(s[3]-s[1])*t, b)<10 for b in A))
        i=0
        while i<n:
            if keep[i]:
                j=i
                while j+1<n and keep[j+1]: j+=1
                if (j-i+1)*L/n>=20: out.append((s[0]+(s[2]-s[0])*i/n, s[1]+(s[3]-s[1])*i/n, s[0]+(s[2]-s[0])*(j+1)/n, s[1]+(s[3]-s[1])*(j+1)/n))
                i=j+1
            else: i+=1
    return out

def rautt_af_mynd(jpg, haegri_mork=None):
    im=cv2.imread(jpg); b,g,r=[im[:,:,i].astype(int) for i in range(3)]
    m=((r>140)&(g<110)&(b<110)&(r-g>60)).astype(np.uint8)*255
    if haegri_mork: m[:, haegri_mork:]=0   # skýringarreitur (rauður reitur „Brunalokanir“)
    seg=[]
    for o,kern in ((0,(31,1)),(1,(1,31))):
        mm=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_RECT,kern))
        mm=cv2.morphologyEx(mm,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_RECT,(15,1) if o==0 else (1,15)))
        n,_,st,_=cv2.connectedComponentsWithStats(mm)
        for i in range(1,n):
            x,y,w,h,_a=st[i]
            if o==0 and w>=40 and h<=25: seg.append((float(x),y+h/2,float(x+w),y+h/2))
            if o==1 and h>=40 and w<=25: seg.append((x+w/2,float(y),x+w/2,float(y+h)))
    return seg


def main():
    a = sys.argv[1:]
    pdf, tid, breidd = a[0], int(a[1]), float(a[2])
    ut = pathlib.Path(__file__).resolve().parent.parent / "app/kjarni/skraning/kort/brunaveggir" / f"t{tid}.json"
    if ut.exists() and "--yfirskrifa" not in a:
        print(f"t{tid}: {ut.name} er til (gæti verið handyfirfarið, brunaveggirFaldir vísa í hnitin). --yfirskrifa til að skrifa yfir."); return
    if "--rautt" in a:
        jpg = a[a.index("--mynd") + 1]
        flat_s = rautt_af_mynd(jpg, int(breidd * 0.8)); uppr = "rauðir veggir á skannaðri grunnmynd"
    else:
        page, seg, merki = greina(pdf)
        k = breidd / page.rect.width
        A = [tuple(c * k for c in s) for s in seg]
        haed = int(round(page.rect.height * k))
        B = greina4(page, int(breidd), haed)
        flat_s = sameina_adferdir(A, B); uppr = "vigur-PDF úr Ajour: EI-merki + steyptir innveggir milli brunahólfa"
    if not flat_s:
        print(f"t{tid}: engir brunaveggir fundust"); return
    flat = [round(c, 1) for s in flat_s for c in s]
    ut.parent.mkdir(parents=True, exist_ok=True)
    ut.write_text(json.dumps({"seg": flat, "uppruni": uppr + ", tools/skraning-brunaveggir-pdf.py"}, ensure_ascii=False), encoding="utf-8")
    print(f"t{tid}: {len(flat)//4} brunaveggjabútar -> {ut.name}")

if __name__ == "__main__":
    main()
