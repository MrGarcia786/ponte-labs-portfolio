// Core-logic tests. No dependencies, runs anywhere:
//   node tests/scoring.test.mjs      deno run tests/scoring.test.mjs      or open tests/index.html via a local server
import { hoursPerMonth, matchProduct, fitScore, payback, analyse } from '../public/scoring.js';
import { DEMO } from '../public/demo-data.js';

const CFG = {
  defaultHourlyCost: 12,
  diagnosticFee: 250,
  products: {
    whatsapp: { name: 'Agente WhatsApp', setup: 750, monthly: 49, savingsRate: 0.6 },
    crm: { name: 'Base de Dados + CRM', setup: 900, monthly: 39, savingsRate: 0.5 },
    admin: { name: 'Automação Administrativa', setup: 600, monthly: 29, savingsRate: 0.7 },
    equipa: { name: 'Equipa Pronta', setup: 450, monthly: 0, savingsRate: 0.3 },
  },
};

export const results = [];
const test = (name, fn) => {
  try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, error: e.message }); }
};
const eq = (a, b, msg = '') => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
};
const near = (a, b, msg = '', eps = 0.01) => {
  if (typeof a !== 'number' || Math.abs(a - b) > eps) throw new Error(`${msg} expected ≈${b}, got ${a}`);
};
const [barber, accountant] = DEMO;

test('hours/month = vezes/semana × minutos × 4.33 / 60', () => {
  near(hoursPerMonth({ times_per_week: 60, minutes_each: 3 }), 12.99);
  near(hoursPerMonth({ times_per_week: '5', minutes_each: '25' }), 9.0208, 'string inputs from the form');
  eq(hoursPerMonth({ times_per_week: 0, minutes_each: 30 }), 0);
});

test('missing frequency or minutes → null, never a guess', () => {
  eq(hoursPerMonth({ times_per_week: 2, minutes_each: null }), null);
  eq(hoursPerMonth({ times_per_week: '', minutes_each: 10 }), null);
  eq(hoursPerMonth({}), null);
});

test('product match: manual choice wins, then keywords (accent-insensitive), then channel', () => {
  eq(matchProduct({ name: 'Fecho de caixa', product: 'crm' }), 'crm');
  eq(matchProduct({ name: 'Marcações por telefone' }), 'whatsapp');
  eq(matchProduct({ name: 'MARCACOES' }), 'whatsapp');
  eq(matchProduct({ name: 'Recolha de faturas dos clientes' }), 'admin');
  eq(matchProduct({ name: 'Controlo de stock' }), 'crm');
  eq(matchProduct({ name: 'Passwords em post-its' }), 'equipa');
  eq(matchProduct({ name: 'Coisa qualquer', channel: 'telefone' }), 'whatsapp');
  eq(matchProduct({ name: 'Publicações no Instagram', channel: 'software' }), null);
});

test('fit score stays within 0–100 and prefers digital over paper', () => {
  const base = { name: 'Lançamento de documentos', times_per_week: 10, minutes_each: 10, error_freq: 1 };
  const digital = fitScore({ ...base, channel: 'software' }).score;
  const paper = fitScore({ ...base, channel: 'papel' }).score;
  if (!(digital > paper)) throw new Error(`digital ${digital} should beat paper ${paper}`);
  eq(fitScore({ name: 'faturas', times_per_week: 999, minutes_each: 999, channel: 'software', error_freq: 3 }).score, 100);
  eq(fitScore({ name: '' }).score, 0);
});

test('payback: months, unknown → null, never pays back → Infinity', () => {
  near(payback(600, 129, 29), 6);
  eq(payback(600, null, 29), null);
  eq(payback(null, 100, 29), null);
  eq(payback(600, 20, 29), Infinity);
  eq(payback(0, 0, 0), 0);
});

test('barbershop demo: totals skip the process with missing minutes', () => {
  const a = analyse(barber, barber.processes, CFG);
  near(a.totals.hours, 41.87, 'hours', 0.02);
  near(a.totals.cost, 41.87 * 12, 'cost', 0.3);
  eq(a.totals.analysed, 7);
  eq(a.totals.missing, 1);
  eq(a.unknown.map((r) => r.name), ['Pedidos de cartões de oferta']);
});

test('barbershop demo: top 3 ranks by fit and skips processes with no product', () => {
  const a = analyse(barber, barber.processes, CFG);
  eq(a.top.map((t) => t.name), ['Marcações por WhatsApp e telefone', 'Confirmar marcações do dia seguinte', 'Fecho de caixa e faturas']);
  eq(a.top.map((t) => t.productKey), ['whatsapp', 'whatsapp', 'admin']);
  if (a.top.some((t) => t.name === 'Publicações no Instagram')) throw new Error('unmapped process in top 3');
  eq(a.chart.filter((c) => c.top).length, 3, 'top 3 highlighted in chart');
});

test('same product twice in the top 3 is charged once; diagnostic fee is discounted', () => {
  const a = analyse(barber, barber.processes, CFG);
  eq(a.groups.map((g) => g.key), ['whatsapp', 'admin']);
  eq([a.top[0].firstOfProduct, a.top[1].firstOfProduct], [true, false]);
  eq(a.bundle.setup, 1350);
  eq(a.bundle.discount, 250);
  eq(a.bundle.setupAfterDiscount, 1100);
  eq(a.bundle.monthly, 78);
  // whatsapp saves (12.99 + 9.02) h × 0.6 × 12 €/h ≈ 158.5 €/month → 750 / (158.5 − 49)
  near(a.groups[0].savedCost, 158.5, 'whatsapp savings', 0.2);
  near(a.top[1].payback, 750 / (a.groups[0].savedCost - 49), 'shared payback');
  near(a.bundle.payback, 1100 / (a.bundle.savedCost - 78), 'bundle payback');
});

test('accounting demo: per-diagnostic hourly cost is used', () => {
  const a = analyse(accountant, accountant.processes, CFG);
  eq(a.rate, 18);
  eq(a.top.map((t) => t.productKey), ['admin', 'admin', 'whatsapp']);
  near(a.totals.cost, a.totals.hours * 18);
  eq(a.totals.missing, 1);
});

test('missing price in config → bundle "a confirmar" (null), not 0', () => {
  const cfg = { ...CFG, products: { ...CFG.products, admin: { ...CFG.products.admin, setup: null } } };
  const a = analyse(barber, barber.processes, cfg);
  eq(a.bundle.setup, null);
  eq(a.bundle.payback, null);
});

test('empty diagnostic → nothing invented', () => {
  const a = analyse({}, [{ name: '' }], CFG);
  eq(a.totals.hours, null);
  eq(a.top, []);
  eq(a.bundle.setup, 0);
  eq(a.bundle.savedCost, null);
});

// ── report ──
const failed = results.filter((r) => !r.ok);
if (typeof document === 'undefined') {
  for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.ok ? '' : `\n     ${r.error}`}`);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (failed.length) globalThis.Deno ? Deno.exit(1) : (process.exitCode = 1);
}
