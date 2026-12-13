// Savings engine: tiny safe expression parser + the monthly savings calculation.
// Runs in the browser (window.SavingsEngine) and in Node (module.exports). No eval.
(function (root) {
  'use strict';

  // Grammar:  expr := term (('+'|'-') term)*
  //           term := unary (('*'|'/') unary)*
  //           unary := '-' unary | atom
  //           atom := number | identifier | '(' expr ')'
  function tokenize(src) {
    const re = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_][A-Za-z0-9_]*)|([-+*/()]))\s*/y;
    const out = [];
    re.lastIndex = 0;
    while (re.lastIndex < src.length) {
      const at = re.lastIndex;
      const m = re.exec(src);
      if (!m || m[0] === '') throw new Error(`Unexpected character at ${at} in "${src}"`);
      if (m[1] !== undefined) out.push({ t: 'num', v: parseFloat(m[1]) });
      else if (m[2] !== undefined) out.push({ t: 'id', v: m[2] });
      else if (m[3] !== undefined) out.push({ t: m[3] });
    }
    return out;
  }

  function parse(src) {
    if (typeof src !== 'string' || !src.trim()) throw new Error('Empty formula');
    const toks = tokenize(src);
    let i = 0;
    const peek = () => toks[i] && toks[i].t;
    const expr = () => {
      let n = term();
      while (peek() === '+' || peek() === '-') n = { op: toks[i++].t, a: n, b: term() };
      return n;
    };
    const term = () => {
      let n = unary();
      while (peek() === '*' || peek() === '/') n = { op: toks[i++].t, a: n, b: unary() };
      return n;
    };
    const unary = () => (peek() === '-' ? (i++, { op: 'neg', a: unary() }) : atom());
    const atom = () => {
      const tk = toks[i++];
      if (!tk) throw new Error(`Unexpected end of "${src}"`);
      if (tk.t === 'num') return { num: tk.v };
      if (tk.t === 'id') return { id: tk.v };
      if (tk.t === '(') {
        const n = expr();
        if (toks[i++]?.t !== ')') throw new Error(`Missing ")" in "${src}"`);
        return n;
      }
      throw new Error(`Unexpected "${tk.t}" in "${src}"`);
    };
    const ast = expr();
    if (i < toks.length) throw new Error(`Unexpected "${toks[i].v ?? toks[i].t}" in "${src}"`);
    return ast;
  }

  function evaluate(ast, vars) {
    if ('num' in ast) return ast.num;
    if ('id' in ast) {
      if (!Object.prototype.hasOwnProperty.call(vars, ast.id)) throw new Error(`Unknown name "${ast.id}"`);
      return +vars[ast.id];
    }
    const a = evaluate(ast.a, vars);
    if (ast.op === 'neg') return -a;
    const b = evaluate(ast.b, vars);
    switch (ast.op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return a / b;
    }
    throw new Error(`Bad node ${JSON.stringify(ast)}`);
  }

  function names(ast, acc = new Set()) {
    if ('id' in ast) acc.add(ast.id);
    if (ast.a) names(ast.a, acc);
    if (ast.b) names(ast.b, acc);
    return acc;
  }

  const calc = (src, vars) => {
    const x = evaluate(parse(src), vars);
    return Number.isFinite(x) ? x : 0; // ponytail: division by zero shows as 0, sliders keep divisors > 0
  };

  // Built-in names visible to formulas, besides slider ids.
  const BASE_NAMES = ['W', 'setup', 'monthly'];
  const RESULT_NAMES = ['recovered', 'cost', 'net'];

  function compute(cfg, values) {
    const env = Object.assign({}, values, {
      W: cfg.weeksPerMonth ?? 4.33,
      setup: cfg.prices.setup,
      monthly: cfg.prices.monthly,
    });
    const parts = cfg.components.map(c => ({ label: c.label, value: calc(c.formula, env) }));
    const recovered = parts.reduce((s, p) => s + p.value, 0);
    const cost = cfg.prices.monthly - calc(cfg.currentCost ?? '0', env);
    const net = recovered - cost;
    Object.assign(env, { recovered, cost, net });
    return {
      parts, recovered, cost, net,
      breakEven: calc(cfg.facts.breakEven.formula, env),
      hours: calc(cfg.facts.hours.formula, env),
      payback: net > 0 ? Math.ceil(cfg.prices.setup / net) : null,
    };
  }

  const defaults = cfg => Object.fromEntries(cfg.sliders.filter(s => s.id).map(s => [s.id, s.default]));

  const api = { tokenize, parse, evaluate, names, calc, compute, defaults, BASE_NAMES, RESULT_NAMES };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SavingsEngine = api;
})(this);
