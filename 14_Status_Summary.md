# Online Solar Pack — Status Summary

**Date:** 20 June 2026 · **Prepared for:** Nur Hilmy Ahmad, Principal Consultant
**One line:** a working, self-contained prototype of a staged solar site-to-bankable tool, with a financial engine reconciled cell-for-cell to your Bota workbook and the engineering models (yield, civil, grid, structural, string, geometry) now computing **inside** the financial path — all change-controlled by automated gates.
**Latest:** REV-ENG-02 (`19_…`) re-review closed in full — see `20_REV_ENG_02_Closure.md`. The deltas now count in the headline IRR and reports; the untested inline engine is gated against the package (max diff 0); FPV mooring, string current/fusing, BESS power/coupling, DEM cut/fill, Horn slope and MSMA OSD are fixed; defaults still reproduce RM186.8M / 10.02% / 7.26%.

---

## 1. What exists today
**A clickable prototype** (`ui/solar_pack_prototype.html`, opens in a browser) walking the full funnel:
Project Details → Free Screening (draw-on-map, primary) → Solar Analytics → Plant Sizing → Detailed Assessment → Financial Model → Financial Analytics → Reports → EPCC.

**A live map-capture screen** (`ui/site_draw.html`) — Leaflet + Geoman over Esri satellite imagery, place search, draw boundary/ponds/buildings, 20 m setback, slope >10°, GeoJSON/KML export.

**A validated financial engine** reconciled to `Bota_3_corrected.xlsx` (Mode 1 equity IRR 10.02%, realistic 7.26%), with the tariff solver, capacity scaling, and the 8 financing/tax toggles.

**Three physical engineering models**, each calibrated so Bota defaults reproduce the workbook (golden master intact):
- **Yield (S1)** — transparent loss stack, P50/P90/P75, bifacial, sensitisable.
- **Civil (P0-3)** — SI→foundation (peat-aware) + DEM cut/fill driving capex.
- **Grid** — voltage tier, connection cost, Grid-Code checklist.

**Six report generators** producing print-ready documents with embedded charts/diagrams (technical, financial, board, banker's, tender, EPCC).

**Engineering scaffolding for the real build** — extracted core engine + provider seam, project schema, AssumptionStore, FastAPI compute-service skeleton, and a test suite that is the release gate.

## 2. Validation — all gates green ✅
| Gate | Checks | Status |
|---|---|---|
| `engine/test_golden_master.py` | workbook reconciliation, 21 metrics ≤0.1% | ✅ 21/21 |
| `test/test_parity.py` | core==browser engine · 8-toggle lock · JS⇄Python | ✅ |
| `test/test_yield_s1.js` | yield calibration · P50/P90 ordering · sensitivity · lender case | ✅ |
| `test/test_civil_p0_3.js` | cost calibration · foundation rules · cut/fill · Stage-3 impact | ✅ |
| `test/test_grid.js` | voltage tiers · connection cost · checklist · golden-master safety | ✅ |
| `test/test_structural.js` | MS 1553 wind · FPV wind+wave+depth mooring · golden-master safety | ✅ |
| `test/test_string.js` | 1500 V cold-Voc · MPPT · **input current + DC fuse + sourced Vmp coeff** | ✅ |
| `test/test_geom.js` | reconciled area waterfall · true setback · EIA trigger | ✅ |
| `test/test_ui_engine_parity.js` | **running app == gated engine** · 5,184 KPI checks, max diff 0 | ✅ |

**Discipline:** every physical model is *additive* and, at Bota defaults, reproduces the reconciled numbers exactly — so the audited financial result is never silently altered.

## 3. Engineering panel gaps — closed vs open
The 5-discipline review (REV-ENG-01) found the prototype was "named, not computed." Progress against its P0/P1:

| Gap | Owner | Status |
|---|---|---|
| Physical yield P50/P90 + loss stack | Electrical/Lead | ✅ **done (S1)**, surfaced |
| Foundation from SI + DEM cut/fill → capex | Civil | ✅ **done (P0-3)**, surfaced |
| Grid voltage/cost + Grid-Code checklist | Electrical | ✅ **done**, surfaced |
| KML/draw geometry, setback, slope, FPV areas | Civil/Data | ✅ prototype-level (real parser + Leaflet draw) |
| BESS revenue/dispatch | SCADA | ⏸ **correctly RM0 for LSS** (de-prioritised; for merchant/MyBeST only) |
| Module DB v2 → string sizing + 1500 V check | Electrical | ✅ **done**, surfaced — `16_…` |
| Structural: MS 1553 wind + FPV mooring (IEC TS 63265) | Mechanical | ✅ **done**, surfaced (screening) — `15_…` |
| Stage-3 cost wired into the **financial path** (deltas now counted in headline IRR/reports) | All | ✅ **done (REV-ENG-02 W1)** — `20_…` |
| Drainage/ESCP (MSMA OSD) screening | Civil | ✅ **done (W3)** — rational-method OSD card |
| True negative-buffer setback + intersection area waterfall + auto EIA ≥50 ha | Data/Civil | ✅ **done**, surfaced — `17_…` |
| Bare-earth DTM, hosted GSA/DEM rasters, Solargis P90, JMG/MET feeds | Data/DevOps | ⛔ open (server/data work) |
| Enforced QAQC "final" gate + sourced-assumptions | All | ✅ **done**, enforced (FINAL/DRAFT watermark) — `18_…` |

## 4. Key findings the tool now surfaces (sourced)
- **Tariff:** under realistic structuring the tariff to hit a 10% equity IRR is ~**RM0.329/kWh**, above the stated RM0.30 cap and ~2× recent LSS5+ vanilla clears (~RM0.14–0.18) — so the dispatchable premium must clear the LSS6 bid ceiling.
- **Scale helps:** ~100 MWp clears the 10% cap within RM0.30 (economies of scale on fixed BESS + pre-dev).
- **BESS is a cost/enabler under LSS,** not revenue (corrected): CRESS access charge is a fee paid to TNB; capacity payments exist only under MyBeST. RM0 is correct.
- **Yield is conservative:** the booked 96 GWh embeds a ~6.8% "reconciliation residual" vs a first-principles loss stack — headroom a lender will like, but to be attributed at detailed design.
- **Lender case:** at P90 energy, equity IRR falls 7.26% → ~6.0%.

## 5. Honest limitations (what this is NOT yet)
- **Screening/feasibility-grade, not bankable.** Disclaimers are on every report.
- **Single-file prototype** with an inlined engine kept in lock-step with the canonical packages by the gates; the production app (React client + Python/pvlib server) is scoped in `09` but not built.
- **Data is demo/screening:** synthetic DEM, GSA raster sampling and module datasheets are stand-ins; hourly pvlib/PVGIS, bare-earth DTM, Solargis P90, hosted rasters and licensed map/imagery keys are server-side work not yet done.
- **Physical models are transparent screening models** (loss stack, foundation rules, cost ranges) pending discipline-PE sign-off and tie-out to quantities; the structural (wind/FPV mooring) workstream — a bankability blocker for FPV — is still open.
- **The Excel workbook remains the financial authority**; the engine reconciles to it but is not a substitute for it.

## 6. Document index (this folder)
01 Architecture · 02 PRD · 03 Regulatory & Risk (+CRESS/BESS correction) · 04 Engine spec & golden master · 05 Reconciliation report · 06 Tariff solver · 07 Map-capture spec · 08 Engineering panel findings · 09 Dev implementation plan · 10 S0 delivered · 11 S1 yield · 12 P0-3 civil · 13 Grid · **14 this summary**.
Code: `engine/` (Python authority + tests), `packages/core-engine` (canonical engine + providers), `packages/models-physical` (yield/civil/grid), `packages/schema`, `apps/api` (skeleton), `ui/` (prototype + map), `data/` (modules, sample KMLs).

## 7. Recommended next steps (priority order)
**All engineering-panel P0s and prototype-level P1s are now closed** — yield (S1), civil (P0-3), grid, structural, string-sizing, geometry/EIA, and the enforced QAQC gate. The remaining work is **productionisation**, not gap-closing:
1. **Productionise** (per `09`): React client + Python/pvlib server, hosted DEM/GSA rasters, hourly pvlib yield + Solargis P90, licensed map/imagery keys, durable storage & payments — the step from screening prototype to bankable platform. (PE/legal sign-off and data licences are gating, not code.)

---
*All figures feasibility/screening-grade. The Bota workbook is the financial authority; bankable resource (Solargis), survey/soil, structural and grid studies are required before any "final" issue.*
