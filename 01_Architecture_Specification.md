# Online Solar Pack — System Architecture Specification

**Document:** ARCH-01 · Phase 1 deliverable
**Status:** Draft v0.1 (for review)
**Date:** 16 June 2026
**Owner:** Architecture (with input from Dev, QAQC, Legal)
**Delivery target:** Self-contained web app (single-page, client-side first), with a defined path to a hosted backend.

> ✅ **Engine received & reconciled (16 Jun 2026).** The workbook `Bota_3_corrected.xlsx` (v3.0, tariff solved at 10% IRR cap) is now the authority. The engine contract below is resolved against it in **`04_Engine_Specification_and_Golden_Master.md`**, which holds the cell-level data dictionary, the Mode-1/Mode-2 golden-master targets, and five critical commercial findings. No financial logic was invented; the JS engine must reconcile to those targets. (The prior `claude.ai/code` session link is not fetchable from here, but the workbook supersedes it as the source of truth.)

---

## 1. Purpose & scope

The Online Solar Pack is a staged, self-service site-assessment and feasibility platform for utility-scale and commercial solar PV development in Malaysia. It walks a user from **free, low-friction screening inputs** (boundary `.kml`, public irradiation, terrain, weather) through **paid detailed assessment** (topology/ground survey, soil investigation) to a **configurable financial model** with live sensitivity analysis, and finally to **document generation** (technical report, financial report, board paper, banker's assessment, tender document) and **EPCC input intake**.

Phase 1 (this and the companion PRD) delivers the architecture and requirements only — no production code. The architecture is written so that the funnel, engine, and report layers can be built incrementally and tested independently.

### 1.1 Design principles

1. **Progressive disclosure / progressive commitment.** Each stage must deliver standalone value so the user is willing to invest in the next. Free tier must produce a credible go/no-go screening verdict.
2. **The financial workbook is the single source of truth.** The app does not re-derive financial logic; it calls a versioned engine contract whose numbers must reconcile cell-for-cell to the approved Excel. (Standing rule: tariff is solved so that **equity IRR ≤ 10%**, consistent with Energy Commission practice — see §6.3.)
3. **Every assumption is sourced.** Default values carry a citation and an editable override. No silent hard-coded numbers.
4. **Configurable regime.** LSS, CGPP, CRESS, NEM and self-consumption differ in tariff/offtake/charges; the engine selects a regime module rather than branching logic everywhere (per Phase 1 decision: multi-regime).
5. **Self-contained first.** Phase 1 build runs in the browser with no mandatory server, so it can be demoed and audited offline. Server features (persistence, multi-user, payments) are additive, behind the same interfaces.

---

## 2. Stage model (the funnel)

```
Stage 0  Account / project shell ............ free
Stage 1  FREE SCREENING ..................... free  ── gate 1 ──►
Stage 2  PRELIMINARY FEASIBILITY ............ low-cost / lead capture
Stage 3  DETAILED SITE ASSESSMENT .......... paid (needs survey + soil)
Stage 4  FINANCIAL MODEL & SENSITIVITY ...... paid (engine)
Stage 5  REPORT GENERATION ................. paid (6 document types)
Stage 6  EPCC INTAKE & TENDER .............. paid / B2B
```

### 2.1 Stage 1 — Free screening (the first hurdle)
**Inputs (all free to the user):**
- Land boundary `.kml` / `.kmz` (polygon).
- Global Solar Atlas irradiation profile (GHI/DNI/GTI, PVOUT) for the centroid. *Source: World Bank / Solargis Global Solar Atlas.*
- Terrain profile derived from a public DEM (slope, aspect, elevation range).
- Weather/climate baseline. *Source: Malaysian Meteorological Department (MET Malaysia / METMalaysia).*
- Preliminary geology overlay. *Source: JMG (Jabatan Mineral dan Geosains Malaysia).*

**Automated outputs:**
- Usable-area estimate after slope/setback masking.
- Indicative installable capacity (MWp) at a default GCR (ground-cover ratio).
- First-year specific yield (kWh/kWp) and indicative annual energy.
- A **screening verdict** (Green / Amber / Red) with the reasons.
- A **surroundings scan** at **1 km / 5 km / 10 km** radii listing notable features and activities, with remarks — the EIA/SIA pre-screen (standing requirement).

**Gate 1:** verdict + a teaser of the economics → call to action to proceed to paid stages.

### 2.2 Stage 2 — Preliminary feasibility
Adds user-supplied assumptions (target capacity, regime, grid connection point distance, land cost/lease) and produces an indicative LCOE band and indicative tariff range — still on *public* data. Captures the lead.

### 2.3 Stage 3 — Detailed site assessment (paid)
Unlocked once the user uploads **topology / ground survey** data and **soil investigation (SI)** results. Refines earthworks (cut/fill) volumes, foundation type (driven pile vs. screw vs. ballast based on SI), cable routing, and grid interconnection cost. This is where costing moves from indicative to bankable.

### 2.4 Stage 4 — Financial model & sensitivity (paid)
The engine. Consumes the detailed assessment + regime parameters and returns the full financial result set (see §6). Live sensitivity: the user perturbs major variables and sees IRR/NPV/DSCR/tariff respond.

### 2.5 Stage 5 — Report generation (paid)
Six deliverable types generated from the same project dataset (see §7).

### 2.6 Stage 6 — EPCC intake & tender (paid / B2B)
Accepts EPCC contractor pricing/scope input and folds it back into Stages 3–5; produces the tender document and a bid-comparison view.

---

## 3. High-level architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        PRESENTATION (SPA)                      │
│  Funnel UI · Map/KML viewer · Sensitivity dashboard · Reports  │
└───────────────┬──────────────────────────────────────────────┘
                │ typed interfaces (no business logic in UI)
┌───────────────▼──────────────────────────────────────────────┐
│                      DOMAIN / SERVICES                         │
│  GeoService · ResourceService · CostService                   │
│  FinancialEngine (regime modules) · SensitivityService        │
│  ReportService · EpccService · SurroundingsService            │
└───────────────┬──────────────────────────────────────────────┘
                │
┌───────────────▼──────────────────────────────────────────────┐
│                    DATA & ADAPTERS                            │
│  KML/GeoJSON parser · DEM/terrain · GSA adapter · MET adapter │
│  JMG adapter · AssumptionStore (sourced defaults) · ProjectDB │
│  ExcelEngineAdapter  ← reconciles to the approved workbook     │
└──────────────────────────────────────────────────────────────┘
```

**Phase-1 realisation (self-contained):** all layers run client-side. Geospatial parsing in-browser; map via a JS mapping library; engine implemented in JS/TS behind `FinancialEngine`, with a parallel "golden-master" check against the Excel (see §6.4). Project state persisted to browser storage *for the demo only* (note: artifacts must not use `localStorage` in the claude.ai artifact sandbox; the standalone app may).

**Server path (Phase 2+):** the same service interfaces are re-hosted behind an API (Python/Node), adding auth, payments, durable storage, server-side document rendering, and external data fetches that browsers can't do cross-origin.

---

## 4. Module specifications

### 4.1 GeoService
- **Primary input = draw-on-map** (coordinate → Leaflet + Leaflet-Geoman over Esri satellite imagery → tagged polygons → GeoJSON). **`.kml/.kmz` import is the secondary/cadastral path.** Both producers emit the same `SITEGEO` object via `buildSiteGeo`. Full design in **`07_Map_Capture_Build_Spec.md`**. (Google Maps drawing was rejected — deprecated Aug 2025, removed ~May 2026.)
- Parse `.kml/.kmz` → normalised GeoJSON polygon(s); compute area (projected to a Malaysian grid, e.g. GDM2000 / Kertau where appropriate) so hectares are accurate, not Web-Mercator-distorted.
- Derive slope/aspect/elevation from DEM; apply slope mask (default unusable > a configurable %, sourced), setbacks, and exclusion zones.
- Output: usable polygon, usable area (ha), terrain stats. **Tester focus:** area accuracy vs. a known reference parcel; CRS handling.

### 4.2 ResourceService
- Pull GSA PVOUT/GHI/GTI for centroid; compute specific yield with a default performance ratio (PR) and losses (sourced defaults, editable).
- MET climate baseline (temperature → temperature-derate, rainfall, wind for structural loading flags).
- Output: P50 annual yield, monthly profile, degradation curve assumption.

### 4.3 CostService
- Two fidelity levels: **indicative** (Stage 2, public data, RM/MWp benchmarks) and **detailed** (Stage 3, from survey + SI: earthworks cut/fill, foundation type, cabling, grid tie-in, BoS).
- Benchmark default capex band **RM2.0–2.5m/MWp** for LSS-scale ground-mount (sourced; editable). BESS adders when firm supply (CRESS firm) is selected.

### 4.4 FinancialEngine (regime-aware)
- **Interface, not a re-implementation.** Inputs: capex, opex, yield, degradation, debt terms, regime parameters, tax/incentives. Outputs: project & equity IRR, NPV, LCOE, DSCR profile, payback, cashflow, and the **solved tariff**.
- Regime modules (selectable): `LSS`, `CGPP`, `CRESS`, `NEM`, `SELF_CONSUMPTION`. Each encodes its offtake/tariff/charge structure (§6.3).
- **Tariff solver:** root-find the tariff that yields **equity IRR ≤ 10%** (configurable cap; default 10% per ST practice) — see §6.3.
- **Reconciliation adapter:** `ExcelEngineAdapter` runs the same scenario through the approved workbook (when available) and asserts agreement within tolerance. The Excel remains the authority.

### 4.5 SensitivityService
- One-at-a-time (tornado) and 2-variable grid sweeps over: capex, yield/PR, tariff, debt ratio, interest rate, opex, degradation, land cost, exchange rate (for imported modules/inverters).
- Returns deltas to IRR/NPV/DSCR/LCOE for the dashboard. Monte-Carlo is a Phase-2 extension.

### 4.6 SurroundingsService (EIA/SIA pre-screen)
- For 1 km / 5 km / 10 km buffers around the site: enumerate notable features (settlements, waterways, forest reserve, schools, places of worship, existing grid, roads, sensitive receptors) and **annotate remarks** per the standing EIA/SIA rule. Flags whether the project is likely to trigger DOE requirements (see Legal/Reg Reference doc, §EIA).

### 4.7 ReportService & EpccService
- ReportService composes the six document types from the project dataset using templates (see §7).
- EpccService validates EPCC submissions against a schema, normalises pricing into the cost model, and supports multi-bid comparison.

---

## 5. Data model (core entities)

```
Project ── Site (kml, area, terrain) 
        ── Resource (yield, climate)
        ── Survey (topology, soil) [Stage 3+]
        ── CostModel (indicative | detailed)
        ── Regime (type + parameters)
        ── FinancialResult (versioned, ties to engine version + Excel hash)
        ── SensitivityRun[]
        ── SurroundingsScan (1/5/10 km, remarks)
        ── Report[] (type, version, generated_at)
        ── EpccSubmission[]
AssumptionStore: { key, value, unit, source_citation, last_reviewed, editable }
```

Every `FinancialResult` records the **engine version** and a **hash of the Excel workbook** it reconciled against, so a board paper can never be produced from an unverified model.

---

## 6. The financial engine contract (placeholder until Excel arrives)

### 6.1 Required inputs (the "engine contract")
Capacity (MWp/MWac), specific yield, degradation, PR/losses; capex breakdown, opex, land cost/lease; debt:equity, tenor, interest, DSRA; tax rate, GITA/GITE or other incentives; regime + tariff/charge parameters; project life; discount rate/WACC.

### 6.2 Required outputs
Project IRR, **equity IRR**, NPV, LCOE, min/avg DSCR, payback, annual cashflow, and **solved tariff**.

### 6.3 Regime parameters (sourced; see Reg Reference doc for citations)
| Regime | Offtake / revenue basis | Notable charge / constraint |
|---|---|---|
| LSS (LSS5/LSS5+) | PPA with Single Buyer via competitive bid | Bid ceiling; LSS5+ tariffs seen ~RM0.14–0.18/kWh @ ~8% IRR |
| CGPP | Virtual PPA (financial hedge) | 800 MW quota fully subscribed Nov 2023 (closed) |
| CRESS | Direct PPA via open grid access (TPA/wheeling) | System Access Charge **25 sen/kWh firm**, **45 sen/kWh non-firm** |
| NEM 3.0 | Net offset against retail tariff | Programme expired **30 June 2025** — confirm successor before use |
| Self-consumption | Avoided retail tariff (behind-the-meter) | No export credit assumed unless a scheme applies |

### 6.4 Tariff solver & the 10% rule
The engine solves the offtake tariff such that **equity IRR does not exceed 10%**, reflecting the Energy Commission's preference to keep consumer tariffs low (observed LSS equity IRRs sit at ~5–8%). Implemented as a bounded root-find on tariff with equity IRR as the objective; the cap is a configurable parameter (default 10%). The solver result must reconcile to the Excel before it can feed a banker's or board deliverable.

### 6.5 Golden-master reconciliation
A test harness feeds N canonical scenarios to both `FinancialEngine` (code) and the Excel workbook; results must agree within tolerance (e.g. ≤0.1% on IRR/NPV). Divergence blocks release. **This is the single most important test in the system** and the reason the Excel must be supplied.

---

## 7. Report generation

| # | Report | Primary audience | Key sections |
|---|---|---|---|
| 1 | Technical report | Engineers / owner | Site, resource, yield, layout, losses, grid, design basis |
| 2 | Financial analysis report | Owner / investment committee | Model results, sensitivity, LCOE, tariff, assumptions log |
| 3 | Board paper | Board / management | Decision ask, summary economics, risks, recommendation |
| 4 | Banker's assessment report | Lenders | DSCR profile, cashflow, security, downside cases, sources & uses |
| 5 | Tender document | EPCC bidders | Scope, technical spec, BoQ basis, evaluation criteria |
| 6 | EPCC input intake | Internal / contractors | Submitted pricing/scope, normalised, bid comparison |

All six draw from the **same versioned project dataset**, so a change to an assumption propagates consistently and every report cites its engine/Excel version.

---

## 8. Cross-cutting concerns (for the team)

- **Dev:** typed interfaces between layers; engine isolated and unit-testable; geospatial math validated against known parcels.
- **Tester:** golden-master reconciliation (§6.5); CRS/area accuracy; regime-switch correctness; gate logic; report determinism (same inputs → same document).
- **Legal:** regime parameters and EIA/SIA logic must track current ST/SEDA/DOE rules; NEM successor and CGPP closure handled honestly (no offering a closed scheme); disclaimers that outputs are feasibility-grade, not certified.
- **QAQC:** every default carries a source and review date; no unsourced numbers; sign-off checklist before any report is marked "final"; the Excel hash must be present on financial outputs.

---

## 9. Phase roadmap (architecture view)
- **P1 (now):** Architecture + PRD (this set).
- **P2:** Free screening funnel (Stages 0–2) as the self-contained web app, mock engine.
- **P3:** Wire the real Excel engine (Stages 3–4) + sensitivity, with golden-master tests.
- **P4:** Report generators (Stage 5).
- **P5:** EPCC intake + tender + server/persistence/payments.

---
*Companion documents: `02_Product_Requirements_Document.md`, `03_Regulatory_Reference_and_Risk_Register.md`.*
