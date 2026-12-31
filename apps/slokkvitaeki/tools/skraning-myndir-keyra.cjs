// Myndir nýrra skráninga strax á eftir innflutningnum (31.12.2026). Innflutningurinn skráði aðeins AUÐKENNI myndanna
// (ajour_gogn.myndir); skrárnar sjálfar þurfti að sækja í höndunum með skraning-myndir-ajour.cjs, og það gleymdist frá 12.11.2026:
// 1.794 myndir á 659 skráningum vantaði í Apex. Bregðist myndirnar er innflutningurinn samt búinn: hér er aldrei kastað.
const path = require('node:path');
const { spawnSync } = require('node:child_process');

/** Keyrir myndatólið fyrir verkið. Skilar { ok, texti }. `envf` = luna-bridge/.env; Ajour-lotan liggur við hliðina á henni. */
function saekjaMyndir({ verk, envf, env = process.env, spawn = spawnSync, minutur = 20 }) {
  const rot = path.dirname(envf);
  const r = spawn(process.execPath, [path.join(__dirname, 'skraning-myndir-ajour.cjs'), '--write', '--verk', String(verk)], {
    encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024, timeout: minutur * 60 * 1000,
    env: { ...env, LUNA_ENV: envf, AJOUR_STATE: env.AJOUR_STATE || path.join(rot, 'ajour-state.json') },
  });
  const linur = `${r.stdout || ''}\n${r.stderr || ''}`.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const texti = r.error && r.error.code === 'ETIMEDOUT' ? `stöðvað eftir ${minutur} mín, það sem komið er helst` : linur[linur.length - 1] || 'ekkert svar';
  return { ok: r.status === 0, texti };
}
module.exports = { saekjaMyndir };
