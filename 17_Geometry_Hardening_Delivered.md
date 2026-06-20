# Geometry Hardening — Reconciled Area Waterfall + Negative-Buffer Setback + EIA Trigger (delivered)

**Date:** 19 June 2026 · **Closes:** REV-ENG-01 P1 (Civil/Data — "crude radial setback; additive area waterfall double-counts; EIA ≥50 ha named but never tested").
**Golden-master:** geometry/area only — financial engine untouched; all gates green.

## What shipped
| Item | File | Status |
|---|---|---|
| Geometry engine (raster area accounting + EIA) | `packages/models-physical/geom_engine.js` | ✅ |
| Geometry gate | `test/test_geom.js` | ✅ PASS |
| Wired into prototype `buildGeoFull` + area breakdown + EIA pre-screen | `ui/solar_pack_prototype.html` | ✅ |

## 1. Reconciled area waterfall (kills double-counting)
The old method subtracted setback, slope, exclusions and water **independently** from gross — so any overlap (a steep fringe inside the setback ring, a feature near the boundary) was subtracted twice and usable ground was understated and non-reconcilable.

The new `rasterAreas()` rasterises the boundary and assigns **each cell to exactly one bucket** in priority order: **water (FPV) → excluded feature (+20 m buffer) → 20 m setback → slope >10° → usable ground.** The buckets therefore **sum to gross exactly** (verified `reconciles = true`). For Bota: gross 175.0 ac = setback 15.1 + slope 8.2 + excluded 2.0 + water 23.1 + **ground 126.6** — a clean, attributable waterfall.

## 2. True negative-buffer setback
The 20 m setback is now a genuine **distance-to-boundary** test (point-to-edge in projected metres), not the centroid-scale shrink that mis-buffered elongated/concave parcels. It scales correctly (20 m → 15.1 ac; 40 m → more) and applies uniformly along the real perimeter. Excluded features (house/road) also carry a **+20 m buffer**, matching the Civil lead's "house + 20 m".

## 3. Auto EIA trigger (against computed cleared area)
`eiaTrigger(clearedHa)` evaluates the **EQ (Prescribed Activities)(EIA) Order 2015** land-clearing test against the **computed ground-PV cleared area** (not gross): ≥50 ha (or an environmentally-sensitive-area flag) → **EIA required (DOE)**; below → EMP/PEA likely. For Bota the cleared ground is **51.2 ha → EIA required** — the trigger the tool previously named but never evaluated, now live and tied to the site's own geometry.

## 4. In the prototype
Free Screening's **Area breakdown** now shows the reconciled buckets (incl. an explicit "Excluded features +20 m" row), a "**buckets reconcile to gross ✓**" note, and an **EIA pre-screen** line that turns into a flag when the ≥50 ha trigger fires.

## Honest scope
- Area accounting is **raster-based at 20 m** — robust and reconcilable, screening-grade; a survey-grade cadastral computation uses the surveyed polygon and a finer/vector method.
- The map still draws an *indicative* red setback outline (centroid-scaled) for legibility; the **area** now comes from the true buffer.
- EIA flag is a **pre-screen** (clearing-area + sensitive-area test) — DOE confirmation and the full Prescribed-Activities review still apply (the tool flags, never certifies).

## Gate
```bash
node test/test_geom.js   # reconciliation + true setback + EIA trigger
```

---
*Companion: `08_…Findings` (Civil/Data), `09_…Plan` (P1), `12_P0_3…`, `14_Status_Summary`.*
