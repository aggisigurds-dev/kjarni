/* Forathugun fyrir Rými V3 (verk 7cb59dcb): hve mörg lokuð hólf koma úr VEGGJUM eingöngu?
 *
 *   node tools/turbopaint-holf-maeling.cjs
 *
 * Les leiðréttu veggina í lib/board/fixtures/veggjamaeling/R*.json (veggir + gler + hurðir sem hindranir), rastar þá á
 * 5 cm net, flóðfyllir utan frá og telur það sem eftir stendur (≥ 2 m²). Mælt með 0 / 0,3 / 0,6 / 1,2 m framlengingu
 * á hverjum veggenda (lokar götum í hornum og dyraopum). Les aðeins skrár; skrifar ekkert, engin net- eða DB-köll. */
const fs = require("fs");
const path = require("path");

const MAPPA = path.join(__dirname, "..", "app", "kjarni", "turbopaint", "lib", "board", "fixtures", "veggjamaeling");
const REITUR = 0.05; // m
const LAGMARK = 2; // m²

function maela(d, framlenging) {
  const dpm = d.dpmMaelt || d.dpm; // dpmMaelt = mælt á máli sem stendur á teikningunni (dpm er ágiskun um A1 í 1:100)
  const linur = d.linur.filter((l) => l.tegund !== "stigi");
  const strik = [];
  for (const l of linur) {
    for (let i = 0; i + 3 < l.p.length; i += 2) {
      const [ax, ay, bx, by] = [l.p[i] / dpm, l.p[i + 1] / dpm, l.p[i + 2] / dpm, l.p[i + 3] / dpm];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const ex = ((bx - ax) / len) * framlenging;
      const ey = ((by - ay) / len) * framlenging;
      strik.push({ ax: ax - ex, ay: ay - ey, bx: bx + ex, by: by + ey, r: Math.max((l.t || 0) / dpm / 2, REITUR * 0.75) });
    }
  }
  const minX = Math.min(...strik.map((s) => Math.min(s.ax, s.bx))) - 1;
  const minY = Math.min(...strik.map((s) => Math.min(s.ay, s.by))) - 1;
  const W = Math.ceil((Math.max(...strik.map((s) => Math.max(s.ax, s.bx))) + 1 - minX) / REITUR);
  const H = Math.ceil((Math.max(...strik.map((s) => Math.max(s.ay, s.by))) + 1 - minY) / REITUR);
  const net = new Uint8Array(W * H); // 0 = autt, 1 = veggur, 2 = talið
  for (const s of strik) {
    const vx = s.bx - s.ax;
    const vy = s.by - s.ay;
    const l2 = vx * vx + vy * vy || 1;
    const x0 = Math.max(0, Math.floor((Math.min(s.ax, s.bx) - s.r - minX) / REITUR));
    const x1 = Math.min(W - 1, Math.ceil((Math.max(s.ax, s.bx) + s.r - minX) / REITUR));
    const y0 = Math.max(0, Math.floor((Math.min(s.ay, s.by) - s.r - minY) / REITUR));
    const y1 = Math.min(H - 1, Math.ceil((Math.max(s.ay, s.by) + s.r - minY) / REITUR));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const px = minX + (x + 0.5) * REITUR;
        const py = minY + (y + 0.5) * REITUR;
        const u = Math.max(0, Math.min(1, ((px - s.ax) * vx + (py - s.ay) * vy) / l2));
        if (Math.hypot(px - s.ax - u * vx, py - s.ay - u * vy) <= s.r) net[y * W + x] = 1;
      }
    }
  }
  const fylla = (byrjun) => {
    let fjoldi = 0;
    const stafli = [byrjun];
    net[byrjun] = 2;
    while (stafli.length) {
      const i = stafli.pop();
      fjoldi += 1;
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j >= 0 && j < W * H && net[j] === 0) {
          net[j] = 2;
          stafli.push(j);
        }
      }
    }
    return fjoldi * REITUR * REITUR;
  };
  fylla(0); // utan hússins (netið hefur 1 m jaðar)
  const holf = [];
  for (let i = 0; i < W * H; i += 1) {
    if (net[i] !== 0) continue;
    const m2 = fylla(i);
    if (m2 >= LAGMARK) holf.push(m2);
  }
  return holf.sort((a, b) => b - a);
}

for (const f of fs.readdirSync(MAPPA).filter((n) => /^R\d+\.json$/.test(n))) {
  const d = JSON.parse(fs.readFileSync(path.join(MAPPA, f), "utf8"));
  const hurdir = d.linur.filter((l) => l.tegund === "hurd").length;
  console.log(`${d.id}  veggbútar ${d.linur.length}, þar af hurðir ${hurdir}`);
  for (const framl of [0, 0.3, 0.6, 1.2]) {
    const holf = maela(d, framl);
    const alls = holf.reduce((s, v) => s + v, 0);
    console.log(
      `   framlenging ${framl.toFixed(1)} m: ${String(holf.length).padStart(3)} hólf, ${alls.toFixed(0).padStart(5)} m² alls, stærst ${(holf[0] || 0).toFixed(0)} m²`
    );
  }
}
