# P0-3 — Civil Engine: Foundation + DEM Cut/Fill (delivered)

**Date:** 19 June 2026 · **Closes:** REV-ENG-01 P0-3 (Civil lead's #1 — "foundation is a hard-coded string; cut/fill is unlinked to the DEM").
**Principle held:** golden master intact — at Bota defaults (no Stage-3 data) capex is unchanged at **every capacity**; earthworks and foundation move capex only when real survey/SI data is supplied.

## What shipped
| Item | File | Status |
|---|---|---|
| Foundation decision (MS EN 1997 / BS 8004) | `packages/models-physical/civil_engine.js → recommendFoundation()` | ✅ |
| DEM cut/fill (balanced grade) | `civil_engine.js → cutFill()` | ✅ |
| `CostProvider` (capex = baseline + earthworks Δ + foundation Δ) | `civil_engine.js → makeCostProvider()` | ✅ golden-master-safe |
| P0-3 gate | `test/test_civil_p0_3.js` | ✅ PASS |
| Prior gates (S0/S1/21·21) | unchanged | ✅ still green |

## 1. Foundation decision (no more hard-coded "driven pile")
From the soil investigation `{sptN, bearingKpa, gwtDepth, upliftKpa, corrosivity, peat}` it returns a type, a cost delta vs driven pile, and flags:

| Ground | Recommendation | Δ vs pile (RM M/MWp) |
|---|---|---|
| Competent (SPT-N ≥ 10, bearing ≥ 150 kPa) | **Driven steel pile** (baseline) | 0.00 |
| Medium (4 ≤ SPT-N < 10) | **Ground screw (helical)** | +0.06 |
| **Peat / soft (SPT-N < 4 or bearing < 75 or peat flag)** | **Long screw/pile to competent stratum, or ballast/raft** + flag | +0.28 |
| Corrosivity C4/C5 | + galvanising/sacrificial allowance (ISO 9223) | +0.03 |

Explicitly **rejects short driven piles on peat** (negative skin friction, consolidation settlement) — the exact error the Civil lead flagged. Ex-mining tailings raise a liquefaction/slope-stability flag.

## 2. Cut/fill from the DEM
`cutFill(boundary, elevFn)` samples the site on a grid, sets a **balanced level grade at mean elevation**, and returns cut / fill / net / haul / topsoil-strip volumes → earthworks cost at a blended **RM17/m³** (calibrated so Bota's 294,000 m³ = the booked RM5.0M). Verified: a flat site → ~0; a hilly site → real cut & fill. Replaces the unlinked hard-coded 294,000 m³.

## 3. Golden-master-safe cost wiring
`makeCostProvider(cfg)` returns **capex = baseline (`BESS + PVPER×MWp`) + earthworks Δ + foundation Δ**.
- **No Stage-3 data → both Δ = 0 → capex == baseline at every capacity** (verified: 0.0 diff across 8 toggles × 4 capacities). Golden master holds.
- Supply a DEM cut/fill volume and/or an SI → those lines recompute and capex moves by the delta only. Demonstrated: **peat + 450k m³ → capex RM186.8M → RM199.8M, equity IRR 7.26% → 6.76%** (worse ground correctly hurts returns).

This is the real "indicative → bankable" Stage-3 behaviour: the benchmark stands until survey/SI replace it.

## Honest scope / next
- **JS is canonical and gated.** A Python mirror (`civil_engine.py`) for the server-side raster cut/fill (large DEMs) is a quick follow; the financial reconciliation parity (JS⇄Py) that matters for safety is already covered by S0.
- **DEM source** is still the screening-grade synthetic/SRTM path; a bare-earth DTM (DEMNAS/LiDAR) at Stage-3 is the bankable input the cut/fill consumes — geometry/source pipeline is the Data workstream (P1).
- **Foundation cost deltas** are indicative RM/MWp figures — to be tied to quantities (pile length × rate) and reviewed by the Civil PE before any "final" report.
- **UI surfacing** (Detailed Assessment: SI inputs → foundation recommendation + cut/fill volume + capex/IRR impact, replacing the hard-coded "driven pile" and "294,000 m³") is the next step — engine + provider are ready.

## Gate
```bash
node test/test_civil_p0_3.js   # calibration + foundation rules + cut/fill + Stage-3 impact
```

---
*Companion: `09_Development_Implementation_Plan.md` (P0-3), `08_…Findings_and_Wishlist.md` (Civil), `10_S0…`, `11_S1…`.*
