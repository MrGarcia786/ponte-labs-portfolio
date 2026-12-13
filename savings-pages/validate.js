// Config validation: a mini JSON-Schema checker (just the keywords schema.json uses)
// plus semantic checks the schema can't express (formulas, ids, ranges).
const E = require('./engine.js');
const schema = require('./schema.json');

// ponytail: supports type, enum, required, properties, additionalProperties:false, items,
// min/maxItems, minimum, maximum, exclusiveMinimum, minLength, pattern, oneOf, local $ref only.
function check(s, v, path, errs) {
  if (s.$ref) s = s.$ref.split('/').slice(1).reduce((o, k) => o[k], schema);
  if (s.oneOf) {
    const ok = s.oneOf.filter(sub => check(sub, v, path, []).length === 0).length;
    if (ok !== 1) errs.push(`${path}: matches ${ok} of oneOf (need exactly 1)`);
    return errs;
  }
  const type = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
  if (s.type && !(s.type === type || (s.type === 'integer' && Number.isInteger(v)))) {
    errs.push(`${path}: expected ${s.type}, got ${type}`);
    return errs;
  }
  if (s.enum && !s.enum.includes(v)) errs.push(`${path}: must be one of ${s.enum.join(', ')}`);
  if (s.minimum !== undefined && v < s.minimum) errs.push(`${path}: < ${s.minimum}`);
  if (s.maximum !== undefined && v > s.maximum) errs.push(`${path}: > ${s.maximum}`);
  if (s.exclusiveMinimum !== undefined && v <= s.exclusiveMinimum) errs.push(`${path}: must be > ${s.exclusiveMinimum}`);
  if (s.minLength !== undefined && v.length < s.minLength) errs.push(`${path}: too short`);
  if (s.pattern && !new RegExp(s.pattern).test(v)) errs.push(`${path}: does not match ${s.pattern}`);
  if (type === 'object') {
    for (const k of s.required || []) if (!(k in v)) errs.push(`${path}.${k}: required`);
    for (const [k, val] of Object.entries(v)) {
      if (s.properties && s.properties[k]) check(s.properties[k], val, `${path}.${k}`, errs);
      else if (s.additionalProperties === false) errs.push(`${path}.${k}: unknown property`);
    }
  }
  if (type === 'array') {
    if (s.minItems !== undefined && v.length < s.minItems) errs.push(`${path}: needs ≥ ${s.minItems} items`);
    if (s.maxItems !== undefined && v.length > s.maxItems) errs.push(`${path}: needs ≤ ${s.maxItems} items`);
    if (s.items) v.forEach((x, i) => check(s.items, x, `${path}[${i}]`, errs));
  }
  return errs;
}

function validate(cfg) {
  const errs = check(schema, cfg, 'cfg', []);
  if (errs.length) return errs;

  const ids = cfg.sliders.filter(s => s.id).map(s => s.id);
  const reserved = [...E.BASE_NAMES, ...E.RESULT_NAMES];
  const seen = new Set();
  for (const s of cfg.sliders.filter(s => s.id)) {
    if (seen.has(s.id)) errs.push(`slider ${s.id}: duplicate id`);
    seen.add(s.id);
    if (reserved.includes(s.id)) errs.push(`slider ${s.id}: reserved name`);
    if (!(s.min < s.max)) errs.push(`slider ${s.id}: min must be < max`);
    if (s.default < s.min || s.default > s.max) errs.push(`slider ${s.id}: default outside min..max`);
    const k = (s.default - s.min) / s.step;
    if (Math.abs(k - Math.round(k)) > 1e-9) errs.push(`slider ${s.id}: default not on a step`);
  }

  const formula = (where, src, allowed) => {
    try {
      for (const n of E.names(E.parse(src))) if (!allowed.includes(n)) errs.push(`${where}: unknown name "${n}"`);
    } catch (e) { errs.push(`${where}: ${e.message}`); }
  };
  const base = [...ids, ...E.BASE_NAMES];
  cfg.components.forEach((c, i) => formula(`components[${i}]`, c.formula, base));
  if (cfg.currentCost) formula('currentCost', cfg.currentCost, base);
  formula('facts.breakEven', cfg.facts.breakEven.formula, [...base, ...E.RESULT_NAMES]);
  formula('facts.hours', cfg.facts.hours.formula, [...base, ...E.RESULT_NAMES]);
  return errs;
}

module.exports = { validate };
