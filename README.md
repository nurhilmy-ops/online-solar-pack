# Online Solar Pack

A staged **site-to-bankable** web tool for solar PV development in Malaysia — from a free draw-on-map site screening, through plant sizing and a reconciled financial model, to board / technical / financial / banker's reports. Anchored on the **Bota** reference project (75 MWp DC / 50 MWac + 25 MW / 100 MWh BESS, Seri Iskandar, Perak) under **LSS6**.

> **Status:** screening-grade prototype + a production API increment. Engineering inputs (yield, geotech, terrain) are screening-grade pending licensed data; the financial engine is reconciled cell-for-cell to the source workbook (golden master 21/21).

## Live demo (GitHub Pages)

The prototype is a self-contained single-file app and runs as a static site. Once GitHub Pages is enabled (see below), it is live at:

```
https://nurhilmy-ops.github.io/<repo-name>/
```

The map screen needs internet (Leaflet + Esri satellite tiles); everything else runs offline in the browser.

## Run locally

**Just the app (no server):** open `ui/solar_pack_prototype.html` in a browser.

**Full app + engine API (Node):**
```bash
cd apps/server
npm install
node server.js
# open http://localhost:8080  (the Financial page badge shows "engine: server ✓")
```

## What's inside

| Path | What |
|---|---|
| `ui/solar_pack_prototype.html` | The single-file app (funnel, draw-on-map, financials, reports) |
| `ui/site_draw.html` | Standalone Leaflet + Geoman site-capture screen |
| `packages/core-engine/` | Reconciled financial engine (single authority) + provider seam |
| `packages/models-physical/` | Yield, civil, grid, string, structural, geometry models (JS) |
| `engine/` | Python engine (cross-language parity oracle) + KML/contour |
| `apps/server/` | Production API (Fastify) wrapping the JS engine + models |
| `apps/api/` | Earlier Python FastAPI skeleton |
| `test/` | Golden-master, parity, and per-discipline gate tests |
| `data/` | Module datasheet DB + sample KML |
| `reports/` | Generated Board / Technical / Financial / Banker's / Verification docs |
| `01–21_*.md` | Specs, delivery notes, productionisation plan |

## Tests / gates

```bash
python3 engine/test_golden_master.py     # workbook reconciliation 21/21
python3 test/test_parity.py              # JS ⇄ Python parity
for t in test/test_*.js; do node "$t"; done   # discipline gates + UI⇄engine parity
node apps/server/test_api_golden.js      # API reproduces the golden master over HTTP
```

## Enable GitHub Pages

Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)`**. The root `index.html` redirects to the app. Live within a minute or two.

## Notes & disclaimers

- **Screening-grade.** Yield is from the Global Solar Atlas (not a purchased P90), the terrain model is synthetic pending LiDAR, geotechnical/structural factors are placeholders, and unit costs are indicative. Not for financial close without firming these.
- **LSS6 / BESS.** The BESS earns no LSS revenue (energy & RECs vest with TNB); it is a firming cost/enabler.
- Generated reports are advisory, not signed assurance opinions.

## License

No license is set yet — all rights reserved by the owner until one is added. Add a `LICENSE` file to choose terms.
