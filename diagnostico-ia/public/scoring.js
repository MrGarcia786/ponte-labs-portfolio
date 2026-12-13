// Diagnóstico IA scoring. Pure: no DOM, no network. Used by relatorio.html, diagnosticos.html and tests.
// Every number derives from the form or from config; anything missing stays null ("a confirmar").

export const WEEKS_PER_MONTH = 4.33;

// Digital channels are easier to automate than paper.
const CHANNEL_POINTS = { software: 20, whatsapp: 18, email: 18, telefone: 10, papel: 5 };

// Keyword → product. Order matters: first match wins. Matched on the accent-free, lower-case process name.
const RULES = [
  ['equipa', /formac|password|palavra-passe|seguranca|backup|phishing|acessos/],
  ['admin', /fatur|recibo|pagament|despesa|lancament|document|relatorio|caixa|banco|salari|receita|declarac/],
  ['crm', /ficha|base de (dados|clientes)|crm|stock|inventari|fideliz|historico|contactos/],
  ['whatsapp', /marcac|agend|reserva|lembrete|confirm|pedido|encomenda|falta|pergunta|whatsapp|mensage|remarc/],
];

const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(+v) ? null : +v);
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

export function hoursPerMonth(p) {
  const t = num(p.times_per_week), m = num(p.minutes_each);
  return t === null || m === null ? null : (t * m * WEEKS_PER_MONTH) / 60;
}

export function matchProduct(p) {
  if (p.product) return p.product;
  const name = fold(p.name);
  for (const [key, re] of RULES) if (re.test(name)) return key;
  return p.channel === 'whatsapp' || p.channel === 'telefone' ? 'whatsapp' : null;
}

// 0–100. Missing inputs score 0 on their factor, so incomplete processes rank lower instead of guessing.
export function fitScore(p) {
  const parts = {
    repetitiveness: 25 * Math.min(1, (num(p.times_per_week) ?? 0) / 20), // 20×/week or more = max
    volume: 25 * Math.min(1, (hoursPerMonth(p) ?? 0) / 20), // 20 h/month or more = max
    channel: CHANNEL_POINTS[p.channel] ?? 0,
    errors: 15 * Math.min(1, (num(p.error_freq) ?? 0) / 3),
    product: matchProduct(p) ? 15 : 0,
  };
  return { score: Math.round(sum(Object.values(parts))), parts };
}

// Months to recover the setup from net monthly savings. null = unknown, Infinity = never pays back on time alone.
export function payback(setup, savedPerMonth, monthly) {
  if (setup === null || setup === undefined || savedPerMonth === null || monthly === null || monthly === undefined) return null;
  if (setup <= 0) return 0;
  const net = savedPerMonth - monthly;
  return net > 0 ? setup / net : Infinity;
}

export function analyse(diag, processes, cfg) {
  const rate = num(diag.hourly_cost) ?? cfg.defaultHourlyCost;
  const rows = processes
    .filter((p) => String(p.name || '').trim())
    .map((p, i) => {
      const hours = hoursPerMonth(p);
      const { score, parts } = fitScore(p);
      const productKey = matchProduct(p);
      return { ...p, idx: i, hours, cost: hours === null ? null : hours * rate, fit: score, parts, productKey };
    });

  const known = rows.filter((r) => r.hours !== null);
  const totals = {
    hours: known.length ? sum(known.map((r) => r.hours)) : null,
    cost: known.length ? sum(known.map((r) => r.cost)) : null,
    analysed: rows.length,
    missing: rows.length - known.length,
  };

  const ranked = [...rows].sort(
    (a, b) => b.fit - a.fit || (b.hours ?? 0) - (a.hours ?? 0) || (num(b.pain) ?? 0) - (num(a.pain) ?? 0),
  );

  const top = ranked
    .filter((r) => r.productKey && cfg.products[r.productKey])
    .slice(0, 3)
    .map((r) => {
      const product = cfg.products[r.productKey];
      const savedHours = r.hours === null ? null : r.hours * product.savingsRate;
      return { ...r, product, savedHours, savedCost: savedHours === null ? null : savedHours * rate };
    });

  // One product serving two of the top 3 processes is sold (and charged) once.
  const groups = [];
  for (const item of top) {
    let g = groups.find((x) => x.key === item.productKey);
    if (!g) groups.push((g = { key: item.productKey, product: item.product, items: [] }));
    g.items.push(item);
  }
  for (const g of groups) {
    const savings = g.items.map((i) => i.savedCost).filter((v) => v !== null);
    // Unknown savings count as zero (conservative); all unknown → null.
    g.savedCost = savings.length ? sum(savings) : null;
    g.payback = payback(g.product.setup, g.savedCost, g.product.monthly);
  }
  top.forEach((item, i) => {
    item.firstOfProduct = top.findIndex((x) => x.productKey === item.productKey) === i;
    item.payback = groups.find((g) => g.key === item.productKey).payback;
  });

  const priced = groups.every((g) => num(g.product.setup) !== null && num(g.product.monthly) !== null);
  const setup = priced ? sum(groups.map((g) => +g.product.setup)) : null;
  const discount = setup === null ? null : Math.min(cfg.diagnosticFee ?? 0, setup);
  const groupSavings = groups.map((g) => g.savedCost).filter((v) => v !== null);
  const bundle = {
    setup,
    discount,
    setupAfterDiscount: setup === null ? null : setup - discount,
    monthly: priced ? sum(groups.map((g) => +g.product.monthly)) : null,
    savedCost: groupSavings.length ? sum(groupSavings) : null,
    savedHours: top.some((i) => i.savedHours !== null) ? sum(top.map((i) => i.savedHours ?? 0)) : null,
  };
  bundle.payback = payback(bundle.setupAfterDiscount, bundle.savedCost, bundle.monthly);

  const topIdx = new Set(top.map((t) => t.idx));
  const chart = rows
    .filter((r) => r.hours !== null)
    .sort((a, b) => b.hours - a.hours)
    .map((r) => ({ name: r.name, hours: r.hours, top: topIdx.has(r.idx) }));

  return { rate, rows: ranked, totals, top, groups, bundle, chart, unknown: rows.filter((r) => r.hours === null) };
}
