#!/usr/bin/env node
// Build a standalone savings page:
//   node make.js --cfg clinica --prospect "Clínica X" [--owner "Dra. Ana"] [--address "Rua X, Porto"] [--software "Nome"] [--out dist/clinica-x.html]
const fs = require('fs');
const path = require('path');
const { validate } = require('./validate.js');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const k = process.argv[i];
  if (!k.startsWith('--') || process.argv[i + 1] === undefined) die(`Bad argument near "${k}"`);
  args[k.slice(2)] = process.argv[i + 1];
}
function die(msg) { console.error(msg); process.exit(1); }

if (!args.cfg) die('Usage: node make.js --cfg <sector|path.json> [--prospect "Name"] [--owner "Name"] [--address "..."] [--software "..."] [--out file.html]');
const cfgPath = fs.existsSync(args.cfg) ? args.cfg : path.join(__dirname, 'configs', args.cfg.replace(/\.json$/, '') + '.json');
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));

for (const k of ['name', 'owner', 'address', 'software']) {
  const v = args[k === 'name' ? 'prospect' : k];
  if (v !== undefined) cfg.prospect[k] = v;
}
// A new prospect name without a new owner would keep the sample owner's name in the title.
if (args.prospect && !args.owner) delete cfg.prospect.owner;

const errs = validate(cfg);
if (errs.length) die(`Config ${cfgPath} is invalid:\n  ` + errs.join('\n  '));

const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const out = args.out || path.join(__dirname, 'dist', `${cfg.id}-${slug(cfg.prospect.name)}.html`);

const inlineJs = s => s.replace(/<\/script/gi, '<\\/script');
let html = fs.readFileSync(path.join(__dirname, 'savings.html'), 'utf8');
const engine = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
html = html
  .replace('<script src="engine.js"></script>', () => `<script>\n${inlineJs(engine)}</script>`)
  .replace('<script id="cfg" type="application/json"></script>',
    () => `<script id="cfg" type="application/json">${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script>`)
  .replace('<title>Ponte Labs · as contas</title>', () => `<title>${cfg.prospect.name.replace(/[<&]/g, '')}, as contas</title>`);

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`Wrote ${out}`);
