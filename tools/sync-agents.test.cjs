// sync-agents.cjs finnur frumritin afstætt (systurmöppur kjarna, líka úr git worktree) og eyðir engu þegar það finnur þau ekki.
//   node --test tools/sync-agents.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const TOL = path.join(__dirname, 'sync-agents.cjs');
const skrifa = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s, 'utf8'); };
const agent = (nafn) => `---\nname: ${nafn}\n---\n# ${nafn}\n`;
const afrit = (nafn) => `---\nname: ${nafn}\n---\n> ⚠️ **Afrit** — frumrit í C:\\projects\\brunaholf\\.claude\\agents\\${nafn}.md (samstillt 2026-01-01). Breyttu þar.\n# ${nafn}\n`;

// Býr til <rót>/kjarni (+ systurrepó) og skilar möppunni sem tólið er keyrt úr.
function tre({ repo = ['brunaholf', 'slokkvitaeki'], worktree = false } = {}) {
  const rot = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-agents-'));
  for (const r of repo) skrifa(path.join(rot, r, '.claude', 'agents', (r === 'brunaholf' ? 'bh' : 'sl') + '.md'), agent(r === 'brunaholf' ? 'bh' : 'sl'));
  let kj = path.join(rot, 'kjarni');
  if (worktree) {
    fs.mkdirSync(path.join(rot, 'kjarni', '.git', 'worktrees', 'x'), { recursive: true });
    kj = path.join(rot, 'annars', 'stadar', 'x');
    skrifa(path.join(kj, '.git'), `gitdir: ${path.join(rot, 'kjarni', '.git', 'worktrees', 'x').replace(/\\/g, '/')}\n`);
  }
  fs.mkdirSync(path.join(kj, 'tools'), { recursive: true });
  fs.copyFileSync(TOL, path.join(kj, 'tools', 'sync-agents.cjs'));
  skrifa(path.join(kj, '.claude', 'agents', 'bh.md'), afrit('bh'));
  return { rot, kj };
}
function keyra(kj, arg) {
  const env = Object.assign({}, process.env); delete env.PROJECTS_ROT;
  const r = spawnSync(process.execPath, [path.join(kj, 'tools', 'sync-agents.cjs'), arg], { encoding: 'utf8', env });
  return { kodi: r.status, ut: r.stdout + r.stderr };
}
const til = (kj, f) => fs.existsSync(path.join(kj, '.claude', 'agents', f));

for (const worktree of [false, true]) {
  test(`finnur frumritin við hlið kjarna (${worktree ? 'git worktree' : 'venjulegt afrit'})`, () => {
    const { kj } = tre({ worktree });
    const r = keyra(kj, '--check');
    assert.match(r.ut, /ok\s+bh ← brunaholf/);
    assert.match(r.ut, /vantar\s+sl ← slokkvitaeki/);
    assert.doesNotMatch(r.ut, /munaðarlaust/);
  });
}

test('afrit-merkið vísar afstætt, ekki á C:\\projects', () => {
  const { kj } = tre();
  keyra(kj, '--sync');
  const t = fs.readFileSync(path.join(kj, '.claude', 'agents', 'sl.md'), 'utf8');
  assert.match(t, /frumrit í \.\.\/slokkvitaeki\/\.claude\/agents\/sl\.md/);
  assert.doesNotMatch(t, /C:\\projects/);
  assert.match(keyra(kj, '--check').ut, /ok\s+sl ← slokkvitaeki/);
});

test('ekkert frumrit-repó finnst: hættir með villu og eyðir engu', () => {
  const { kj } = tre({ repo: [] });
  for (const arg of ['--check', '--sync', '--hreinsa']) assert.equal(keyra(kj, arg).kodi, 2, arg);
  assert.equal(til(kj, 'bh.md'), true);
});

test('annað repóið vantar: --hreinsa neitar; með bæði eyðir það raunverulega munaðarlausu', () => {
  const half = tre({ repo: ['slokkvitaeki'] });
  const r = keyra(half.kj, '--hreinsa');
  assert.equal(r.kodi, 2);
  assert.match(r.ut, /brunaholf/);
  assert.equal(til(half.kj, 'bh.md'), true);

  const heilt = tre();
  skrifa(path.join(heilt.kj, '.claude', 'agents', 'gamall.md'), afrit('gamall'));
  assert.equal(keyra(heilt.kj, '--hreinsa').kodi, 0);
  assert.equal(til(heilt.kj, 'gamall.md'), false);
  assert.equal(til(heilt.kj, 'bh.md'), true);
});
