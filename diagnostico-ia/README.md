# Diagnóstico IA

The kit for the paid 60-minute diagnostic visit (example fee). Three static pages on top of Supabase:

| Page | Who | What |
|---|---|---|
| `diagnosticos.html` | you (Supabase Auth) | list, create, open, copy client link, report, duplicate, export (RGPD), delete |
| `diagnostico.html?t=<token>` | owner before the visit, or you on the tablet (`&v=1`) | intake form, PT-PT, *você*. Draft kept in localStorage, synced when online |
| `relatorio.html?id=<id>` | you | one A4 page: hours/€ lost, bars, top 3, fixed quote. Print → Save as PDF |

Scoring lives in `public/scoring.js` (pure JS, shared by the report, the list and the tests). Data model, scoring
rules and the riskiest parts are in [PLAN.md](PLAN.md).

`&v=1` (consultant mode) also shows the hourly-cost field and a per-process "Produto Ponte Labs" override, and
records consent as `visita` instead of `formulario`.

## Run the demo locally (no Supabase)

`public/config.json` ships with `"demo": true`: fictional data in localStorage, no login.

```powershell
py -m http.server 8080 --directory ponte-labs/diagnostico-ia
```

Then open <http://localhost:8080/public/diagnosticos.html>. "Repor dados demo" resets the two fictional diagnostics.

## Tests

No dependencies. Any one of these:

```powershell
node tests/scoring.test.mjs
```

```powershell
deno run tests/scoring.test.mjs
```

or, with the local server above running, open <http://localhost:8080/tests/>.

## Setup for a new deployment (about 10 minutes)

One deployment serves all your prospects. You'd only make a second one to white-label the kit for a partner.

1. **Supabase project**: new project, region **West EU (Ireland) / eu-west-1**.
2. **Schema**: SQL Editor → paste and run `supabase/migrations/20261203000000_init.sql`
   (or `supabase link` + `supabase db push`). Optional demo data: run `supabase/seed.sql` (fictional, demo projects only).
3. **Auth**: Authentication → Sign In / Providers → Email on, **"Allow new users to sign up" off**.
   Users → Add user → your email + a strong password.
4. **Tenant + membership** (SQL Editor):
   ```sql
   insert into tenants (slug, name) values ('ponte-labs', 'Ponte Labs');
   insert into tenant_members (tenant_id, user_id)
   select t.id, u.id from tenants t, auth.users u
   where t.slug = 'ponte-labs' and u.email = 'YOUR-EMAIL';
   ```
   (If you ran the seed, use slug `demo` to see the fictional diagnostics.)
5. **Config**: copy `config.example.json` to `public/config.json` and set:
   - `"demo": false`
   - `supabase.url` and `supabase.anonKey` (Project Settings → API: the publishable/anon key, **never** the service-role key)
   - `brand` (name, colours, optional `logoUrl`, your real contact details)
   - `products`: your real `setup` / `monthly` prices, `savingsRate` (share of the process time the product removes)
     and the `builds` sentence. **The example prices and rates are placeholders.**
   - `pricesNote` (e.g. "Valores sem IVA." or "Valores acrescidos de IVA à taxa legal."), depending on your VAT status
   - `diagnosticFee` (discounted on the quote), `defaultHourlyCost`, `quoteValidityDays`
6. **Deploy `public/`** as static files:
   - Netlify: drag the `public` folder onto app.netlify.com/drop, or `netlify deploy --prod --dir public`
   - Cloudflare Pages: `npx wrangler pages deploy public`
7. Open `/diagnosticos.html`, sign in, click **+ Novo diagnóstico**.

### Env vars / secrets

None on the server: there are no Edge Functions and no LLM calls. The only keys are the Supabase URL and the
**publishable (anon) key** in `public/config.json`, which are public by design: RLS and the token RPCs protect the data.

## Using it

- **Before the visit**: list → *Copiar link para o cliente* → send it on WhatsApp/email. The owner fills it on their phone.
- **At the visit**: *Abrir formulário* on the tablet (consultant mode). Works without wifi as long as the page stays
  open; it syncs when the connection comes back (status pill top right).
- **After**: *Relatório* → *Imprimir / guardar PDF*. In Chrome: Destination "Save as PDF", Margins "None".
  In Firefox also tick "Print backgrounds". Missing inputs print as "a confirmar". Nothing is guessed.
- **Duplicate** copies the business data and processes, but **not** the contact person or their consent.

## RGPD

- Consent to be contacted is a checkbox on the form; `consent_at` + `consent_source` are stored. Unticking withdraws it.
- Right of access: *Exportar dados* (JSON) on the list. Right to erasure: *Apagar* (processes cascade).
- By email, as a signed-in member (e.g. from a script using the anon key + your session):
  `select rgpd_export('person@example.com')` / `select rgpd_delete('person@example.com')`.
  These are `security invoker`, so they only touch your tenant. Run from the SQL Editor (superuser), they'd see every tenant.
- All data stays in the eu-west-1 project. The pages load supabase-js from jsDelivr (no personal data goes there).

## Cost per month at small volume

| Item | Cost |
|---|---|
| Supabase Free (500 MB DB, plenty for thousands of diagnostics) | €0, but free projects **pause after 7 days without activity** |
| Supabase Pro (no pausing, daily backups), recommended once you rely on it | ~$25 (≈ €23) |
| Netlify / Cloudflare Pages static hosting | €0 |
| Anthropic API | €0 (not used) |

So **€0 to try, ~€23/month for real use.** Prices as of late 2026, so check the current ones.

## Files

```
public/            deploy this folder
  diagnostico.html  relatorio.html  diagnosticos.html
  app.js            config, branding, store (Supabase or demo), formatters
  scoring.js        hours, cost, fit score, product match, top 3, bundle, payback
  presets.js        sector labels + preset process lists (names/channels only, no numbers)
  demo-data.js      2 FICTIONAL diagnostics
  base.css  config.json
supabase/migrations/20261203000000_init.sql   tables, RLS, token RPCs, RGPD functions
supabase/seed.sql                              same fictional demo data
tests/scoring.test.mjs  tests/index.html
```
