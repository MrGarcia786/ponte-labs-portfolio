# Savings pages (Ponte Labs)

A sales page that shows a business owner, with their own numbers, what an automation
system brings back per month versus what it costs. One HTML template + one JSON config
per sector. Generalised from a real barbershop page.

- `savings.html` + `engine.js` + `configs/*.json` — host the folder, open `savings.html?cfg=clinica.json`.
- `node make.js ...` — bake one config + prospect into a single standalone HTML file.

No backend, no personal data: slider values stay in the visitor's browser (`localStorage`).

## New prospect in 10 minutes

```bash
node make.js --cfg clinica --prospect "Clínica Dentária da Boavista" --owner "Dra. Ana" \
  --address "Rua X, Porto" --software "Medilink" --out dist/clinica-boavista.html
```

1. Pick the sector config. If the prospect needs different defaults, prices or rows,
   copy it: `cp configs/clinica.json configs/clinica-boavista.json`, edit, and pass
   `--cfg configs/clinica-boavista.json`. Keep per-prospect copies out of git if they hold real names.
2. Run `make.js`. It validates the config and refuses to build if a formula references a
   slider that doesn't exist, a default is out of range, etc.
3. Open the file, play with the sliders on a phone-width window, publish it
   (Netlify drop, Cloudflare Pages, or a claude.ai artifact). The page has `noindex`.

Flags: `--cfg` (sector name or path), `--prospect` (business name), `--owner` (name used in
the title; defaults to the business name), `--address`, `--software` (what they use today,
without article: "AppBarber", "software de agenda"), `--out` (default `dist/<id>-<slug>.html`).

Building the sample barbershop page:
`node make.js --cfg barbearia --prospect "Barbearia Exemplo" --owner Rui --address "Rua de Oliveira Monteiro, Porto"`
(the barbers' names in two table rows are now generic: "cada barbeiro").

## Config

See `schema.json` (the source of truth) and `configs/barbearia.json` (the reference).

| key | what |
|---|---|
| `id`, `sector` | slug and human name |
| `address` | `"tu"` or `"voce"` — picks the default note text; write the rest of the copy in the same form |
| `prospect` | `name`, `owner`, `address`, `software` → usable in any text as `{name}` `{owner}` `{address}` `{software}` |
| `brand` | `board` (dark header/footer), `headline`, `accent` (dark mode), `accentOnLight`, `panelDark`, `groundDark`, `logo` (URL). Omit for Ponte Labs navy/gold |
| `copy` | `title`, `lead`, `inLabel`, `outLabel`, optional `netLabel`, `note`, `reset` |
| `sliders` | `{group}` headings and `{id,label,hint?,min,max,step,default,unit}` |
| `components` | `{label, formula}` — each line of "volta para a caixa"; total = sum |
| `currentCost` | formula for what they pay today for software; cost = `monthly - currentCost` |
| `facts` | `breakEven {formula,label,decimals}`, `hours {formula,label}`, `paybackLabel` |
| `prices` | `setup`, `monthly`, `setupNote`, `monthlyNote`, `terms` |
| `comparison` | `title`, `head[3]`, `rows[[3]]` — "hoje vs com o sistema" |
| `steps` | `title`, exactly 3 `{title,text}` |
| `need` | `title`, `items[]` — "para começar preciso de" |

**Formulas** are plain arithmetic: numbers, `+ - * /`, parentheses, slider ids, and the
built-ins `W` (weeks per month, default 4.33), `setup`, `monthly`. `breakEven` and `hours`
can also use `recovered`, `cost`, `net`. Parsed by a small parser in `engine.js` — no `eval`.
Payback months = `ceil(setup / net)`, shown as "–" when net ≤ 0.

The template always adds "Estimativa, não é uma garantia de resultados" under the result
and "Valores indicativos, confirmados por escrito na proposta" under the price; configs
can't remove them. Sample prospects are fictional and say so in their name.

## Run locally

```bash
node test.js                      # parser, barbershop regression, configs, make.js
node make.js --cfg loja --prospect "Loja Teste"   # → dist/loja-loja-teste.html, open it directly
python -m http.server 8080        # then http://localhost:8080/savings.html?cfg=restaurante.json
```

`savings.html?cfg=` needs an HTTP server (it fetches the JSON); files from `make.js` open
straight from disk. Requires Node 18+. No npm dependencies.

## Deploy

Static files only. Either drop `dist/<file>.html` anywhere, or deploy the whole folder to
Netlify / Cloudflare Pages (no build command, publish directory = this folder) and send
`https://<site>/savings.html?cfg=clinica.json`. Only `[a-z0-9-]+.json` names inside
`configs/` are accepted by `?cfg=`.

**Env vars:** none. **Cost per month:** 0 € (Netlify/Cloudflare free tier; Google Fonts CDN).
