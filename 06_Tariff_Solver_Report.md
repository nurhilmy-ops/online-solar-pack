# Online Solar Pack — Tariff Solver Report

**Document:** ENG-03 · Phase 1 deliverable
**Status:** Implemented & cross-checked
**Date:** 16 June 2026
**Artifact:** `engine/solar_engine.py → solve_tariff()`

## 1. What it does
Solves the PPA tariff (RM/kWh) such that **equity IRR equals the Energy Commission cap** (default 10%), per the standing rule that the best tariff is the one that holds developer equity IRR to no more than ~10%. Equity IRR is monotonic-increasing in tariff, so the solver uses bracketed bisection. It runs under any toggle set; the **default is the realistic structure** (DSCR-sculpt + tranched-Sukuk WAC 5.84% + LHDN CA/GITA waterfall), which is the honest basis for a bankable tariff.

## 2. Validation (cross-check against the workbook)
Run under **Mode 1** (the workbook's own toggles), the solver returns **RM0.2799/kWh** for a 10% equity-IRR cap — reproducing the workbook's documented base-case tariff of **RM0.28** ("v3.0 — Base Case, tariff solved at 10% IRR cap"). The golden-master harness remains **21/21** after adding the solver. The solver is therefore consistent with your model and ready to use.

## 3. The decision table (Bota, realistic toggles)
| Equity-IRR target | Required PPA tariff | Note |
|---|---|---|
| 8% | **RM0.2926/kWh** | ≈ the model's RM0.30 cap |
| **10% (ST cap)** | **RM0.3286/kWh** | **+9.5% above the stated RM0.30 cap** |
| 12% (equity hurdle) | RM0.3673/kWh | unreachable within any plausible LSS ceiling |

Cross-reference at fixed tariffs (realistic toggles):
| Tariff | Equity IRR |
|---|---|
| RM0.28 (workbook base) | **7.26%** |
| RM0.30 (stated BESS-enhanced cap) | **8.43%** |

## 4. The finding, quantified (this is the headline)
The workbook's RM0.28 tariff is the **Mode-1 (optimistic) solution** to the 10% cap. Once realistic financing and tax are applied, **the same 10% cap requires RM0.3286/kWh — about 9.5% above your own stated RM0.30 BESS-enhanced ceiling.** Put plainly:

> **As structured, Bota cannot reach a 10% equity IRR within its stated tariff cap.** At the RM0.30 ceiling the realistic equity IRR is ~8.4%; at the booked RM0.28 it is ~7.3%. Both sit below the 10% cap and well below the 12% equity hurdle.

This is consistent with the model author's own REALITY CHECK conclusion. The implication for the pack and for the project:
- **For the pack:** the Stage-4 tariff field must default to the realistic-toggle solve, and every banker's/board output must state the tariff *and* the toggle basis behind it. A tariff quoted off Mode 1 would understate the requirement by ~RM0.05/kWh.
- **For Bota specifically:** closing the gap is mainly a **tariff + scale** problem. Under LSS the 100 MWh BESS earns **RM0** (energy & RECs vest with TNB; no LSS capacity payment — the CRESS access charge is a cost paid to TNB, not a saving, and battery capacity revenue exists only under standalone MyBeST). So the realistic levers are: (a) a higher dispatchable-tariff bid (within the LSS ceiling), (b) larger plant scale to spread fixed costs, (c) a REC carve-out if negotiable, or (d) accepting a sub-10% equity return for AAA-offtaker (TNB) risk. BESS revenue stacking only becomes a lever under merchant/CRESS or future LSS rules. *(Corrected 19 Jun 2026.)*

## 5. Market reality check (sourced)
Recent **LSS5+ vanilla-solar** commentary clears at **~RM0.14–0.18/kWh** (≈8% IRR). Bota's required RM0.29–0.37/kWh is **~1.6–2.5×** that — defensible only on the dispatchable/BESS-firmed premium and the AAA off-taker, and only if the LSS6/CGPP/CRESS route actually permits such a tariff. Since LSS is a **competitive bid**, a tariff this far above vanilla clears is a material bid risk. The pack should always show *required tariff vs prevailing ceiling* and flag the gap (extends PRD FR-4.2). *(Source: `03_Regulatory_Reference_and_Risk_Register.md` §A.)*

## 6. How to run
```
cd "Online Solar Pack/engine"
python3 solar_engine.py        # prints the solver summary table above
```
Programmatic: `solve_tariff(Assumptions(), target_equity_irr=0.10, mode="mode2")`.

---
*Companion: `05_Golden_Master_Reconciliation_Report.md`, `04_Engine_Specification_and_Golden_Master.md`.*
