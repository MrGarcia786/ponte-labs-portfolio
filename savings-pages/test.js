// node test.js — parser, barbearia regression against the original reference page, configs valid, make.js builds.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const E = require('./engine.js');
const { validate } = require('./validate.js');

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} != ${b}`);

// ---------- expression parser ----------
t('parser: numbers, precedence, parens, unary minus', () => {
  const v = {};
  assert.strictEqual(E.calc('1 + 2 * 3', v), 7);
  assert.strictEqual(E.calc('(1 + 2) * 3', v), 9);
  assert.strictEqual(E.calc('10 - 4 - 3', v), 3);         // left-assoc
  assert.strictEqual(E.calc('100 / 10 / 2', v), 5);       // left-assoc
  assert.strictEqual(E.calc('-2 * -3', v), 6);
  assert.strictEqual(E.calc('-(2 + 3)', v), -5);
  assert.strictEqual(E.calc('.5 + 1.25', v), 1.75);
  assert.strictEqual(E.calc('  ((4))  ', v), 4);
});

t('parser: variables', () => {
  assert.strictEqual(E.calc('a * b / 100', { a: 50, b: 30 }), 15);
  assert.strictEqual(E.calc('x_1 + Y', { x_1: 1, Y: 2 }), 3);
});

t('parser: rejects unsafe or malformed input', () => {
  const bad = ['', '1 +', '(1', '1)', '2 ** 3', 'a.b', 'alert(1)', 'a[0]', '1; 2', '"x"', 'a = 1', '1 2', 'x => x', '`x`', '1 % 2'];
  for (const s of bad) assert.throws(() => E.calc(s, { a: 1, b: 1, alert: 1, x: 1 }), Error, `should reject ${JSON.stringify(s)}`);
});

t('parser: unknown names and prototype keys throw', () => {
  assert.throws(() => E.calc('nope', {}), /Unknown name/);
  assert.throws(() => E.calc('constructor', {}), /Unknown name/);
  assert.throws(() => E.calc('__proto__', {}), /Unknown name/);
  assert.throws(() => E.calc('toString', {}), /Unknown name/);
});

t('parser: division by zero becomes 0, names() lists identifiers', () => {
  assert.strictEqual(E.calc('1 / z', { z: 0 }), 0);
  assert.deepStrictEqual([...E.names(E.parse('a * (b + a) - 3'))].sort(), ['a', 'b']);
});

// ---------- barbearia regression ----------
// Copied from the original reference page calc(), DOM writes replaced by a return value.
function referenceOriginal(v) {
  const SYS = 100, SETUP = 1000, W = 4.33;
  const a = v.msgs * 30 * v.late / 100 * v.lost / 100 * v.ticket;
  const b = v.noshow * W * v.saved / 100 * v.ticket;
  const c = v.gone * v.back / 100 * v.ticket;
  const inn = a + b + c, out = SYS - v.app, net = inn - out;
  return { parts: [a, b, c], inn, out, net, be: out / v.ticket / W, pay: net > 0 ? Math.ceil(SETUP / net) : null, hrs: v.hours * W };
}
const barb = JSON.parse(fs.readFileSync(path.join(__dirname, 'configs/barbearia.json'), 'utf8'));

const sameAsReference = v => {
  const o = referenceOriginal(v), r = E.compute(barb, v);
  o.parts.forEach((x, i) => close(r.parts[i].value, x, `part ${i}`));
  close(r.recovered, o.inn, 'recovered'); close(r.cost, o.out, 'cost'); close(r.net, o.net, 'net');
  close(r.breakEven, o.be, 'breakEven'); close(r.hours, o.hrs, 'hours');
  assert.strictEqual(r.payback, o.pay, 'payback');
  return r;
};

t('barbearia: defaults match the reference page exactly', () => {
  const r = sameAsReference(E.defaults(barb));
  // Pinned numbers as shown on the original page with its sample values.
  // 194,40 + 62,35 + 72,00 = 328,75 in; 100 - 25 = 75 out.
  assert.strictEqual(Math.round(r.recovered), 329);
  assert.strictEqual(Math.round(r.cost), 75);
  assert.strictEqual(Math.round(r.net), 254);
  assert.strictEqual(r.payback, 4);
  assert.strictEqual(r.breakEven.toLocaleString('pt-PT', { maximumFractionDigits: 1 }), '1');
  assert.strictEqual(Math.round(r.hours), 17);
});

t('barbearia: 2000 random slider positions match the reference page', () => {
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sliders = barb.sliders.filter(s => s.id);
  for (let k = 0; k < 2000; k++) {
    const v = {};
    for (const s of sliders) v[s.id] = s.min + Math.round(rnd() * (s.max - s.min) / s.step) * s.step;
    sameAsReference(v);
  }
});

// ---------- configs ----------
const cfgDir = path.join(__dirname, 'configs');
const files = fs.readdirSync(cfgDir).filter(f => f.endsWith('.json'));

t('all five sector configs are present', () => {
  for (const f of ['barbearia', 'clinica', 'restaurante', 'contabilidade', 'loja']) assert.ok(files.includes(f + '.json'), f);
});

for (const f of files) {
  t(`config ${f} validates and computes finite numbers`, () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(cfgDir, f), 'utf8'));
    assert.deepStrictEqual(validate(cfg), []);
    const r = E.compute(cfg, E.defaults(cfg));
    for (const k of ['recovered', 'cost', 'net', 'breakEven', 'hours']) assert.ok(Number.isFinite(r[k]), `${k} finite`);
    assert.ok(r.recovered > 0, 'defaults recover something');
    assert.ok(/fict/i.test(cfg.prospect.name), 'sample prospect is marked fictional');
  });
}

t('validator catches typos and bad ranges', () => {
  const bad = JSON.parse(JSON.stringify(barb));
  bad.components[0].formula = 'msgs * tiket';
  bad.sliders[1].default = 999;
  bad.sliders.push({ id: 'cost', label: 'x', min: 0, max: 1, step: 1, default: 0, unit: '' });
  bad.address = 'vós';
  delete bad.copy.title;
  const errs = validate(bad);
  assert.ok(errs.some(e => /address/.test(e)), 'enum');
  assert.ok(errs.some(e => /title: required/.test(e)), 'required');
  const sem = JSON.parse(JSON.stringify(bad)); sem.address = 'tu'; sem.copy.title = 'x';
  const e2 = validate(sem);
  assert.ok(e2.some(e => /unknown name "tiket"/.test(e)), 'formula typo');
  assert.ok(e2.some(e => /default outside/.test(e)), 'range');
  assert.ok(e2.some(e => /reserved/.test(e)), 'reserved');
});

// ---------- make.js ----------
t('make.js builds a standalone page with engine and config inlined', () => {
  const out = path.join(__dirname, 'dist', 'test-clinica-x.html');
  execFileSync(process.execPath, [path.join(__dirname, 'make.js'), '--cfg', 'clinica', '--prospect', 'Clínica X </script>', '--out', out]);
  const html = fs.readFileSync(out, 'utf8');
  assert.ok(!html.includes('<script src="engine.js">'), 'engine inlined');
  assert.ok(html.includes('window.SavingsEngine') || html.includes('root.SavingsEngine'), 'engine present');
  assert.ok(html.includes('Clínica X \\u003c/script>'), 'prospect inlined and escaped');
  assert.strictEqual((html.match(/<\/script>/g) || []).length, 3, 'no stray </script> from config');
  const cfg = JSON.parse(html.match(/<script id="cfg" type="application\/json">(.*?)<\/script>/s)[1]);
  assert.strictEqual(cfg.prospect.owner, undefined, 'sample owner dropped for new prospect');
  fs.unlinkSync(out);
});

console.log(`\n${n} tests passed`);
