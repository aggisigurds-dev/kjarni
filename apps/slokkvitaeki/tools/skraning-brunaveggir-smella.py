# Brunaveggir: EI-merki sem hafa engan brunavegg smella á næstu veggjarlínu í stefnu textans (allar áttir, líka á ská)
# og á miðlínu grárrar steypufyllingar. Agnar 11.12.2026: „EI60 EI30 EI90 lestur frá öllum áttum til að finna veggina“.
# Notkun úr python: from skraning_brunaveggir_smella import smella  (sjá .claude/skills/brunaveggir-greining í slokkvitaeki)
import math, re
EIRX=re.compile(r'^(R\d+/)?EI')
def merki_med_stefnu(pg):
    """EI-merki með miðju og stefnu textans (gráður) úr get_text('dict'): les allar áttir."""
    out=[]
    for b in pg.get_text('dict')['blocks']:
        for ln in b.get('lines',[]):
            dx,dy=ln['dir']; ang=math.degrees(math.atan2(dy,dx))%180
            for sp in ln['spans']:
                for t in sp['text'].split():
                    if EIRX.match(t):
                        x0,y0,x1,y1=sp['bbox']; out.append((t,(x0+x1)/2,(y0+y1)/2,ang))
    return out
def linur(pg):
    L=[]
    for d in pg.get_drawings():
        c=d.get('color'); w=d.get('width') or 0
        if not c or max(c)>.05 or not (0.40<=round(w,2)<=0.9): continue
        for it in d['items']:
            if it[0]=='l':
                a,b=it[1],it[2]; ln=math.hypot(b.x-a.x,b.y-a.y)
                if ln>=12: L.append((a.x,a.y,b.x,b.y,math.degrees(math.atan2(b.y-a.y,b.x-a.x))%180,ln))
    for d in pg.get_drawings():   # grá steypufylling án útlínu (lyftustokkar): miðlína langás
        f=d.get('fill')
        if not f or not all(abs(v-.753)<.02 for v in f): continue
        r=d['rect']
        if r.width>=r.height and r.width>=12 and r.height<=14: L.append((r.x0,(r.y0+r.y1)/2,r.x1,(r.y0+r.y1)/2,0.0,r.width))
        elif r.height>r.width and r.height>=12 and r.width<=14: L.append(((r.x0+r.x1)/2,r.y0,(r.x0+r.x1)/2,r.y1,90.0,r.height))
    return L
def smella(pg, k, munadarlaus_px, maxd=20, hornvik=10, maxlengd_pt=230):
    """Fyrir hvert merki (í px) sem hefur engan brunavegg: næsta svarta veggjarlína í stefnu textans."""
    M=merki_med_stefnu(pg); L=linur(pg); ut=[]
    for (mx,my) in munadarlaus_px:
        X,Y=mx/k,my/k
        cand=[m for m in M if math.hypot(m[1]-X,m[2]-Y)<3]
        if not cand: continue
        ang=cand[0][3]; best=None
        for x1,y1,x2,y2,a,ln in L:
            if min(abs(a-ang),180-abs(a-ang))>hornvik or ln>maxlengd_pt: continue
            dx,dy=x2-x1,y2-y1; t=((X-x1)*dx+(Y-y1)*dy)/(ln*ln)
            if t<-0.05 or t>1.05: continue
            d=abs((X-x1)*dy-(Y-y1)*dx)/ln
            if d<=maxd and (best is None or d<best[0] or (abs(d-best[0])<2 and ln>best[1])): best=(d,ln,(x1*k,y1*k,x2*k,y2*k))
        if best: ut.append(tuple(round(c,1) for c in best[2]))
    return ut
