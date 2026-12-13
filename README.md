# Ponte Labs — portfolio

Two small, production-minded tools I built for small businesses in Portugal, as part of [Ponte Labs](https://github.com/MrGarcia786) (a one-person AI automation studio in Porto). Both are static front ends with no build step; one uses Supabase for storage.

Built with [Claude Code](https://claude.com/claude-code). I wrote the specs, set the rules (GDPR, PT-PT copy, no invented numbers) and reviewed the result; the code was generated and tested with it.

| Project | What it does | Stack |
|---|---|---|
| [`diagnostico-ia`](diagnostico-ia/) | Intake form for a paid business-diagnostic visit, scoring of time/money lost on repetitive work, one-page A4 report, GDPR export/delete. Works offline on a tablet and syncs later. | Vanilla JS, Supabase (Postgres, Auth, RLS), tests in plain JS |
| [`savings-pages`](savings-pages/) | One HTML template + one JSON config per sector (barber, clinic, restaurant, accounting, shop) that shows an owner, with their own numbers, what automation would bring back per month. Safe formula parser (no `eval`) and a config validator. | Vanilla JS, Node script to bake standalone pages |

## Highlights

- **GDPR by design:** consent stored with timestamp and source, per-person export and delete, row-level security on every table, EU-region hosting.
- **No guessed numbers:** missing inputs print as "to confirm" instead of being invented.
- **Small and testable:** pure scoring/calculation modules with tests that run with Node or Deno and no dependencies.
- **Mobile first, Portuguese (PT-PT) UI.**

## Run the demos

```bash
# Diagnóstico IA (fictional data, no login)
python -m http.server 8080 --directory diagnostico-ia
# open http://localhost:8080/public/diagnosticos.html

# Savings pages
cd savings-pages && python -m http.server 8081
# open http://localhost:8081/savings.html?cfg=restaurante.json
```

Tests: `node diagnostico-ia/tests/scoring.test.mjs` and `node savings-pages/test.js`.

Live demos: <https://mrgarcia786.github.io/ponte-labs-portfolio/> (Diagnóstico IA and the five sector savings pages, all with fictional data).

## License

All rights reserved. You may read the code and run it locally to evaluate it. See [LICENSE](LICENSE). All data, businesses and prices in the demos are fictional.
