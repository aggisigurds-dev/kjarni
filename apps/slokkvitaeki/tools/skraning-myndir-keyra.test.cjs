// node --test apps/slokkvitaeki/tools/skraning-myndir-keyra.test.cjs
const test = require('node:test'), assert = require('node:assert'), path = require('node:path');
const { saekjaMyndir } = require('./skraning-myndir-keyra.cjs');
const gervi = (svar, kall = {}) => (cmd, args, opts) => { Object.assign(kall, { cmd, args, opts }); return svar; };

test('keyrir myndatólið með --write á réttu verki og Ajour-lotunni við hlið .env', () => {
  const kall = {}, envf = path.join('bru', '.env');
  const r = saekjaMyndir({ verk: 4, envf, env: {}, spawn: gervi({ status: 0, stdout: 'verk 4\nLokið: 12 myndir sóttar\n' }, kall) });
  assert.deepEqual(r, { ok: true, texti: 'Lokið: 12 myndir sóttar' });
  assert.match(kall.args[0], /skraning-myndir-ajour\.cjs$/);
  assert.deepEqual(kall.args.slice(1), ['--write', '--verk', '4']);
  assert.equal(kall.opts.env.LUNA_ENV, envf);
  assert.equal(kall.opts.env.AJOUR_STATE, path.join('bru', 'ajour-state.json'));
});
test('AJOUR_STATE úr umhverfinu ræður', () => {
  const kall = {};
  saekjaMyndir({ verk: 4, envf: '/x/.env', env: { AJOUR_STATE: '/y/s.json' }, spawn: gervi({ status: 0, stdout: 'x' }, kall) });
  assert.equal(kall.opts.env.AJOUR_STATE, '/y/s.json');
});
test('villa og tímamörk kasta ekki: innflutningurinn stendur', () => {
  assert.deepEqual(saekjaMyndir({ verk: 4, envf: '/x/.env', env: {}, spawn: gervi({ status: 2, stdout: 'STÖÐVAÐ: útrunnin\n', stderr: '' }) }), { ok: false, texti: 'STÖÐVAÐ: útrunnin' });
  const t = saekjaMyndir({ verk: 4, envf: '/x/.env', env: {}, spawn: gervi({ status: null, stdout: 'verk 4', error: { code: 'ETIMEDOUT' } }) });
  assert.equal(t.ok, false); assert.match(t.texti, /stöðvað eftir 20 mín/);
});
