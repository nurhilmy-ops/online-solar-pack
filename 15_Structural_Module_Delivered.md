# Structural Module — Wind (MS 1553) + FPV Mooring/Freeboard (IEC TS 63265) — delivered

**Date:** 19 June 2026 · **Closes:** REV-ENG-01 **P0 — Mechanical** (the last open P0; the FPV-bankability blocker — "no wind basis on land, no mooring/freeboard on water; both invisible").
**Principle held:** structural cost defaults to **0** for a benign site → golden master untouched; a severe wind/wave case adds an indicative uplift into capex.

## What shipped
| Item | File | Status |
|---|---|---|
| Wind + FPV-mooring engine | `packages/models-physical/structural_engine.js` | ✅ |
| Structural gate | `test/test_structural.js` | ✅ PASS |
| Surfaced in prototype (Detailed Assessment) | `ui/solar_pack_prototype.html` | ✅ live card |
| All prior gates (Grid / P0-3 / S1 / S0 / 21·21) | unchanged | ✅ green |

## 1. Ground-mount wind (MS 1553 / AS-NZS 1170.2)
`windDesign({basicWind, terrain, cpnet})`: basic wind speed (33.5 m/s Zone I / 32.5 Zone II), terrain-height multiplier → design speed V_des, dynamic pressure q, **net uplift pressure on the module** (Cp,net ~1.5 interior / 2.0 edge), and the **per-pile uplift reaction** — with a flag when uplift exceeds typical driven-pile pull-out (~15 kN). At the Bota default (33.5 m/s, open terrain): V_des 30.5 m/s, q 558 Pa, net uplift **0.84 kPa**, ~2.6 kN/pile (within pull-out, no flag).

## 2. Floating PV mooring & freeboard (IEC TS 63265 / DNV-RP-0584)
`fpvMooring({windAt10, fetchM, waterLevelRange, fpvAc})`: **fetch-limited significant wave height** Hs (SMB screening relation, fetch from the pond size), **minimum freeboard** (½Hs crest + water-level range + margin), **horizontal wind drag** on the floating block → **mooring load per line**, and an anchor-type suggestion (deadweight/pile vs helical by depth) — with an **overwash flag** when Hs is high. At Bota (fetch ~308 m): Hs **0.36 m**, freeboard min **1.38 m**, **~105 kN/line**. This is the mooring/freeboard basis the Mechanical lead said was completely missing — FPV is half the site, so it's the headline bankability item.

## 3. Golden-master-safe cost
`structuralCostDelta()` adds an indicative uplift only when a flag fires (heavier ground foundations +RM0.04M/MWp; upgraded mooring/floats +RM0.05M/MWp). Benign site → RM0 → capex/IRR unchanged (verified). A severe case (45 m/s + long fetch) → ~RM1.9M, flowing into the capex impact via the same hook as civil/grid.

## 4. In the prototype
Detailed Assessment now has a **Structural — wind & FPV mooring** card: basic wind speed and terrain selectors, water-level range, and live ground-mount (uplift kPa, kN/pile, flag) and FPV (Hs, freeboard, mooring/line, anchor, overwash flag) panels — sized from the drawn site's water area. Severe cases add cost to the capex impact.

## Honest scope
- **Screening-grade transparent formulae**, clearly flagged. A bankable design needs a detailed structural analysis (site wind study, MS 1553 full multipliers Ms/Mt/Md, Cp,net by zone) and an **FPV mooring/CFD/EMT analysis with bathymetry** — anchoring/mooring is the most-cited cause of FPV failure, so this is a *to-be-demonstrated* obligation, not a final design.
- Cost deltas are indicative RM/MWp pending Mechanical-PE sign-off and tie-out to racking/mooring quantities.

## Gate
```bash
node test/test_structural.js   # wind + FPV mooring sanity + golden-master safety
```

---
*Companion: `09_…Implementation_Plan` (P0-4), `08_…Findings` (Mechanical), `12_P0_3…`, `13_Grid…`, `14_Status_Summary`.*
