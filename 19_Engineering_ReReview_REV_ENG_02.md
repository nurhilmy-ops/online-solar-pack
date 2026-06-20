# Online Solar Pack — Engineering Re-Review (REV-ENG-02)

**Date:** 19 June 2026 · **Panel:** Lead PE · Civil/Geotech · Electrical · Mechanical/FPV · SCADA/BESS
**Method:** each discipline re-checked the **current** app + the new modules against its REV-ENG-01 findings, verified the actual code (not the delivery docs), and re-ran the gates. All 8 automated gates pass (21/21 reconciliation + parity + yield + civil + grid + structural + string + geometry).

## 0. Headline verdict
The programme did real engineering and the change-control is exemplary — **but it stopped one wire short of its own goal, and a few of the new numbers are loose.** Lead-PE grade: **B− (up from C+).**

Two findings dominate and were missed by the first delivery's self-assessment:

1. **Surfaced-but-not-wired (the big one).** The new models compute correctly *inside their own panels*, but the **headline financials, tariff, DSCR and all six reports still run on the baseline Bota-scaled numbers.** Every report path calls `engOpts() → {capacityMWp, bessCapex}` only — the yield `energyScale` and the civil/grid/structural `capexDelta` never reach `PLANT`/`engOpts()`. So P0-1 (yield), P0-3 (civil), P0-4 (structural) **compute but don't count**, and **P0-5 (Stage-3 cost wiring) is effectively open**, not "◑ partial" as doc 14 implied. The QAQC DRAFT gate is what saves it — nobody can issue these baseline numbers as bankable.

2. **UI ↔ package drift.** The prototype runs a **fourth, hand-maintained inline copy** of the engine (and inline copies of the civil/geom/yield/string functions) that **no gate tests**; the proper provider seam in `core-engine` is bypassed. They currently agree only by careful hand-syncing. A concrete symptom already exists: **two contradictory P50s** — the Solar Analytics summary tile still shows the old flat-PR `96×GHI/1812`, while the S1 panel shows the loss-stack P50.

## 1. Status of each REV-ENG-01 gap (verified against code)
| Gap | REV-ENG-02 status | Note |
|---|---|---|
| Geometry: reconciled waterfall, true setback, EIA ≥50 ha | ✅ **closed** | Strongest work in the round; correct. |
| Foundation from SI (peat-aware) | ✅ closed (concept) | No more pile-on-peat. Cost deltas unsourced; "MS EN 1997" overstates (BS 8004 allowable-bearing rules of thumb). |
| Physical yield P50/P90 + loss stack | ◑ **partial** | Real, calibrated, gated **as a model** — but not wired into the financials. |
| String sizing / 1500 V | ◑ partial | Cold-Voc 1500 V check correct. **No inverter current/Isc limits or DC fusing** (often the binding constraint on 20 A G12); Vmp temp-coeff is a proxy `bvoc−0.05` (understates hot droop → optimistic MPPT-min). |
| Module DB v2 electrical fields | ✅ closed | Plausible datasheet values; flagged "verify vs PDF". |
| Grid voltage tier + connection cost | ✅ closed | Correct thresholds (ST LSS / TNB ESAH). |
| Grid-Code | ◑ by design | Checklist only (honest) — no P-Q/FRT computation. |
| Structural wind (MS 1553) | ◑ screening | Method sound; Cp,net 1.5, pull-out 15 kN are placeholders. |
| **FPV mooring/freeboard (IEC TS 63265)** | ◑ **weak** | Freeboard + anchor heuristic useful, but the **per-line load is arbitrary** (see §2). |
| Cut/fill from DEM | ◑ **partial** | Engine built **but not wired** — UI still uses a typed-in 294,000 m³ default. |
| BESS revenue (RM0 for LSS) | ✅ correct | Correction right & consistently flagged; revenue module rightly deferred to merchant/MyBeST. |
| Stage-3 cost wiring (P0-5) | ⛔ **open** | The deltas don't flow to the financial path. |
| Drainage/ESCP (MSMA), bare-earth DTM, Solargis P90, electrical BoP as cost objects | ⛔ open | Acknowledged; server/data + PE work. |
| QAQC "final" gate | ✅ closed | Enforced FINAL/DRAFT watermark — the most honest piece. |

## 2. Correctness defects to fix (not just "incomplete")
- **[High] FPV mooring load is a constant dressed as a calculation.** `perLineKN = q·Cd·(fpvAc·0.6·0.05)/40` depends only on wind speed and acreage — **insensitive to fetch, wave and depth**, built from unsourced factors (coverage 0.6 × frontal 0.05 × Cd 1.2 ÷ 40 lines), and it **omits the wave/current cases that govern mooring** per DNV-RP-0584. The Hs relation `0.0016·√(g·F/V²)·(V²/g)` is dimensionally a fudge (collapses to ∝ V·√F) that only *looks* like SMB; the answer is in-range by luck. The delivery doc's own worked example (308 m → 0.36 m) doesn't reproduce (308 m → 0.30 m). **Either replace with a real wind+wave+current balance or relabel as freeboard-only and delete the spurious kN/line.**
- **[High] String sizing checks voltage only.** Missing inverter max-input-current vs string Isc/Imp, strings-per-MPPT, and DC fuse/combiner sizing (Isc×1.56 per IEC 62548) — current is frequently the binding constraint on the 20 A G12 fleet. Vmp temp-coeff proxy should be sourced/derived from γ_Pmax.
- **[Med] Cut/fill "balanced at mean elevation" isn't mass-balanced** and ignores bulking/shrinkage (~0.85–0.95) → optimistic volumes. And it's not even called by the UI.
- **[Med] FPV coverage is split-brained** — 0.90 in the capacity/area path but 0.60 in the mooring model; installed FPV MWp still overstated at 0.90.
- **[Med] Power-MW BESS input is still dead** — capex is `MWh × cost` only; 25 MW and 100 MW on 100 MWh price identically (no C-rate/PCS sizing). Real even with RM0 revenue.
- **[Med] DC/AC-coupling + clipping recapture absent** — at DC:AC 1.5 this is the **only** way the battery adds revenue under LSS (recaptured clipped kWh sold at the LSS tariff). Not moot under the correction — arguably more important because of it.
- **[Med] Sensitivity tornado still ranks "BESS revenue" as the #2 IRR driver** — a hard-coded static bar that can't move anything under RM0, contradicting the honest RM0 flags two cards away. Relabel "merchant BESS upside (out-of-LSS)" or remove from the LSS tornado.
- **[Low] Slope still forward-difference (not 8-neighbour Horn)** despite a "central differences" comment; edge cells under-report. Battery fade modelled on the PV side, not an LFP retention curve. Single albedo default (not water-vs-grass). One uniform 20 m setback (no separate TNB ROW / river / road reserve).

## 3. Confirmed wins (keep)
Geometry reconciliation + true negative-buffer setback + auto-EIA (correct and the strongest fix); foundation peat-handling; the yield loss-stack + P50/P90 as a model; the cold-Voc 1500 V string check (correct maths, sensible Malaysian Tmin = 15 °C); grid voltage tiers; the BESS RM0 correction; **the golden-master discipline (three engines reconcile at max diff 0, 8-toggle matrix locked) and the enforced QAQC DRAFT/FINAL gate** — genuinely good engineering hygiene.

## 4. Prioritised fix list (REV-ENG-02)
**P0 — integrity (do first):**
1. **Wire the engineering deltas into the financial path.** Route the S1 `energyScale` and civil/grid/structural `capexDelta` (and the corrected P50) through `engOpts()`/`PLANT` so Financial Model, Analytics, Reports and EPCC consume them. Converts P0-1/P0-3/P0-4 from "computed-and-shown" to "computed-and-counted" and closes P0-5.
2. **Delete the 4th inline engine; import `core-engine`'s provider seam in the prototype, and add a gate asserting the running app == the gated packages.** Kills the drift risk.
3. **Fix the stale Solar Analytics P50 tile** (two contradictory P50s in one app).

**P1 — correctness:**
4. Replace/relabel the **FPV mooring** load model (real wind+wave+current, or freeboard-only screen).
5. Add **inverter current limits + DC fusing** to string sizing; source the Vmp temp-coeff.
6. Reconcile **FPV coverage** (0.90 vs 0.60); make **power-MW** drive PCS cost; add **DC/AC-coupling + clipping-recapture** (LSS-valid yield credit).
7. Actually **wire cut/fill to a DEM** (and flag synthetic vs real); fix the tornado **BESS-revenue** bar.

**P2 — depth (as before):** drainage/MSMA ESCP, GCR true-definition + tilt + layout-loss, JMG overlay, 8-neighbour slope, bare-earth DTM, Solargis P90, electrical BoP as cost objects, MS 1553 basic-wind map + SI-based pull-out.

## 5. Bottom line
The models are **real and gated**, the financial core is **protected**, and the QAQC gate is **honest** — so the app is a sound, well-disciplined **screening tool**. But "named → computed" only flipped at the *model* layer, not the *result* layer: the headline numbers and every report still run on the baseline because the new models are displayed beside, not inside, the financial path — and a couple of the new numbers (FPV mooring especially) are not yet defensible even at screening grade. **Single most important next action: wire the deltas into `engOpts()`/reports and retire the untested inline engine** — that one change makes the work actually count and removes the drift risk in a single stroke.

---
*Companion: `08_…Findings` (REV-ENG-01), `14_Status_Summary`, delivery docs `10–18`. Gates: `engine/test_golden_master.py`, `test/test_*.js/py`.*
