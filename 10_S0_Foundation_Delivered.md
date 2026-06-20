# S0 — Foundation & Golden-Master Lock (delivered)

**Sprint:** S0 (from `09_Development_Implementation_Plan.md`)
**Date:** 19 June 2026
**Goal:** extract the engine, lock the reconciliation as a blocking gate, and put the provider seam + schema + service skeleton in place — **all with zero change to the reconciled numbers.**

## What shipped
| Item | File | Status |
|---|---|---|
| Canonical core engine (extracted, provider seam) | `packages/core-engine/engine.core.js` | ✅ identical to `engine/engine_browser.js` (max diff 0.0 over 576 checks) |
| Provider interfaces + baseline impls | same file (`providers.*`) | ✅ baseline = today's numbers |
| 8-toggle matrix dumper (CI) | `packages/core-engine/run_matrix.js` | ✅ |
| **S0 release gate** (parity + matrix lock + JS⇄Py) | `test/test_parity.py` | ✅ PASS |
| Existing reconciliation (21/21) | `engine/test_golden_master.py` | ✅ still 21/21 |
| Project schema | `packages/schema/project.schema.json` | ✅ valid (draft 2020-12) |
| AssumptionStore + QAQC source gate | `packages/schema/assumption_store.js` | ✅ blocks unsourced |
| Compute-service skeleton (FastAPI) | `apps/api/main.py` | ✅ syntax OK, smoke-runs engine; physics endpoints stubbed 501 (S1–S3) |

## The provider seam (why S0 is safe)
The engine consumes three things via swappable providers:
- `YieldProvider` → net annual energy array + P50/P90 *(baseline: `96 × scale` with the degradation/augmentation shape)*
- `CostProvider` → total capex *(baseline: `BESS + PVPER × MWp`)*
- `BessRevenueProvider` → annual revenue array *(baseline: 0)*

Defaults reproduce the workbook exactly. The S1+ physical models plug in **here** — they never edit the cashflow math, and each must pass a calibration test (reproduce the Bota baseline within tolerance) before it can feed a result.

## The gate (run before every merge)
```bash
# 1) reconciliation — the Python authority (21/21)
python3 engine/test_golden_master.py

# 2) S0 gate — extraction identical · 8 toggles locked · JS⇄Python reconciled
python3 test/test_parity.py
```
Both must exit 0. CI should run both on every PR and **block on red**; the numerical tolerance policy is 0.1% relative (IRR/NPV/DSCR/MOIC) and RM0.05M absolute (money) — do not loosen without sign-off.

## Canonical 8-toggle matrix (locked @ 75 MWp)
| sukuk/fin/tax | Equity IRR | Project IRR | Min DSCR | Lifetime tax |
|---|---|---|---|---|
| flat/annuity/simpl (**Mode 1**) | 10.02% | 8.43% | 1.277 | RM12.27M |
| flat/annuity/wfall ("Tax only") | 7.55% | 7.77% | 1.090 | RM38.96M |
| flat/sculpt/simpl | 8.11% | 8.43% | 1.400 | RM12.27M |
| flat/sculpt/wfall | 7.26% | 7.77% | 1.400 | RM19.7M npv |
| tranch/annuity/simpl | 7.66% | 8.45% | 1.190 | RM11.30M |
| tranch/annuity/wfall | 4.17% | 7.77% | 1.013 | RM38.96M |
| tranch/sculpt/simpl | 8.14% | 8.45% | 1.400 | RM11.30M |
| tranch/sculpt/wfall (**Mode 2 realistic**) | 7.26% | 7.77% | 1.400 | RM38.96M |
*(`flat/annuity/wfall` reproduces the workbook REALITY CHECK "Tax only" column — min DSCR 1.0896, tax RM38.96M — confirming the tax-waterfall is faithful across all financing modes.)*

## Notes / honest scope
- The legacy single-file prototype still embeds its own copy of the engine and is unchanged; it can migrate to import `core-engine` during the S-frontend work. For now the **two JS engines are kept in lock-step by `run_matrix.js`'s core-vs-browser check.**
- `apps/api/main.py` is a skeleton: it needs `fastapi/uvicorn` to serve, and the physics endpoints return 501 until S1–S3. It already wires the reconciled finance path so the API contract is fixed.
- Next: **S1 — physical yield engine** (pvlib loss-stack + bifacial + P50/P90), implemented behind `YieldProvider` and shipped only when it reproduces the Bota baseline within tolerance (the calibration test extends `test_parity.py`).

---
*Companion: `09_Development_Implementation_Plan.md` (sprint plan), `04_Engine_Specification_and_Golden_Master.md` (targets), `05_Golden_Master_Reconciliation_Report.md`.*
