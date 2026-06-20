# S1 — Physical Yield Engine (delivered)

**Sprint:** S1 (from `09_Development_Implementation_Plan.md`) · **Date:** 19 June 2026
**Closes:** REV-ENG-01 P0-1 (the shared #1 gap — "the yield number is load-bearing and weak").
**Principle held:** golden master intact — at the Bota defaults the physical engine returns *exactly* the baseline 96 GWh, so the reconciled financials are unchanged; every loss line is now explicit and sensitisable.

## What shipped
| Item | File | Status |
|---|---|---|
| Physical loss-stack yield engine (JS canonical) | `packages/models-physical/yield_engine.js` | ✅ |
| Python mirror (server/oracle) | `packages/models-physical/yield_engine.py` | ✅ identical to JS |
| `YieldProvider` factory (P50/P90/P75) | `yield_engine.js → makeYieldProvider()` | ✅ plugs into core-engine seam |
| S1 gate | `test/test_yield_s1.js` | ✅ 6/6 PASS |
| S0 gates + golden master | `test/test_parity.py`, `engine/test_golden_master.py` | ✅ still green |

## What it computes (no more flat PR 0.80)
A transparent waterfall from GHI → net energy, each line editable & sourced:

| Stage | Δ | | Stage | Δ |
|---|---|---|---|---|
| GHI (resource) | 100% | | Inverter | −2.5% |
| Transposition (tilt 10°) | +1.0% | | AC wiring + transformer | −1.5% |
| Temperature (tropical) | −10% | | Availability | −2.0% |
| Clipping (DC/AC 1.5) | −3.0% | | Bifacial gain | +0% (default; +6.8% if enabled) |
| Soiling | −3.0% | | **Reconciliation residual** (curtailment/other) | **−6.8%** |
| Mismatch / IAM / DC wiring | −2/−2/−2% | | **Effective PR vs GHI** | **0.706** |

→ **Specific yield 1280 kWh/kWp · P50 96.0 GWh · P75 92.4 · P90 89.2 GWh** (75 MWp).

## Calibration (why golden master holds)
The named losses are decomposed; one **frozen "reconciliation residual"** (0.9324, computed once at the Bota defaults) pins the default specific yield to **1280 kWh/kWp = the workbook 96 GWh ÷ 75 MWp**. So with default inputs the provider reproduces the baseline energy array exactly (verified: physical-vs-baseline max KPI diff = 0.0 across all 8 toggles). Change GHI, tilt, a loss, or bifaciality and P50 moves physically around that anchor.

## New capabilities
- **P50 / P90 / P75** via a quadrature uncertainty budget (σ ≈ 5.5%: inter-annual GHI 3.5%, TMY 2.5%, transposition 2%, soiling/availability 2%, model 2%). **P90 is the lender case** — running the realistic structure on P90 energy cuts equity IRR **7.26% → 6.03%** (debt sizing/DSCR stress to be completed in the banker workstream).
- **Bifacial + albedo** upside, off by default (conservative), +6.8% at 80% bifaciality / 0.10 albedo — the FPV/bifacial value the panel said was ignored.
- **Sensitisable losses** — e.g. soiling 3%→8% drops yield −5.2%; clipping, temperature, tilt all live.

## An honest finding
The workbook's booked **96 GWh is conservative**: a first-principles named-loss stack lands ~6.8% higher, so the model carries that gap as an explicit **"reconciliation residual (curtailment/other)"** line rather than hiding it. Read positively, the booked P50 already embeds headroom a lender will like; read critically, the residual should be *attributed* (grid curtailment? near-shading? availability margin?) at detailed assessment, not left generic.

## Gate (add to CI alongside S0)
```bash
node test/test_yield_s1.js          # calibration + P50/P90 ordering + sensitivity + lender case
node test/test_parity.py? -> python3 test/test_parity.py   # S0 parity + 8-toggle lock
python3 engine/test_golden_master.py                       # 21/21 reconciliation
```

## Honest scope / next
- This is the **transparent loss-stack model** the dev plan specified; an **hourly pvlib + PVGIS-SARAH3** engine (true transposition, cell-temp, hourly clipping, bifacial via pvfactors) is the S1.5 cross-check/oracle, wired behind the same `YieldProvider` — it needs the Python compute service (S0 skeleton) with pvlib installed, not available in this prototype sandbox.
- **UI surfacing** (loss-waterfall viewer + P50/P90 tiles on Solar Analytics; lender P90 in the Banker's report) is the frontend-sprint deliverable — the engine and provider are ready for it.
- **Next sprint S2:** BESS revenue + dispatch behind `BessRevenueProvider` (RTE, power-energy coupling, arbitrage/ancillary/capacity) — for **merchant/standalone (MyBeST-type)** regimes. **For LSS the correct value is RM0** (energy/RECs vest with TNB; no LSS capacity payment; the CRESS access charge is a cost paid to TNB, not a saving), so the provider defaults off for LSS and the golden master is untouched. *(Note: given RM0 is correct for LSS, S2's priority is lower than the yield/civil/structural work for an LSS-focused product; build it when targeting CRESS/merchant or to test future LSS rules.)*

---
*Companion: `10_S0_Foundation_Delivered.md`, `09_Development_Implementation_Plan.md`, `08_…Findings_and_Wishlist.md` (P0-1).*
