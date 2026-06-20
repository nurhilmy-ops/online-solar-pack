# QAQC "Final" Gate — enforced (delivered)

**Date:** 19 June 2026 · **Closes:** REV-ENG-01 P1-8 / BR-2 ("the QAQC gate is a label, not enforced; reports could be issued off optimistic toggles or synthetic data").
**This was the last open product item.**

## What shipped
| Item | File | Status |
|---|---|---|
| QAQC gate logic + readiness panel + report enforcement | `ui/solar_pack_prototype.html` | ✅ |
| (AssumptionStore source-gate helper, from S0) | `packages/schema/assumption_store.js` | ✅ (reused concept) |

## The rule (now enforced, not just stated)
A report issues as **FINAL** only when **every** check passes; otherwise it is watermarked **DRAFT** and the failing reasons are printed on the cover:
1. **Realistic structure** — sculpt + tranched WAC + LHDN waterfall (the bankable toggle set).
2. **Engine reconciled** to the approved workbook (golden-master 21/21; engine version + `EXCEL_HASH` stamped).
3. **Bankable resource** — Solargis LTA P50/P90 (not the GSA screening raster).
4. **Surveyed boundary + bare-earth DTM** (not a drawn polygon on synthetic terrain).
5. **Assumptions sourced** — no synthetic stand-ins.

Verified behaviour: screening data + optimistic toggles → **DRAFT**; realistic toggles but still screening data → **DRAFT**; realistic toggles **and** Solargis + cadastral + DTM → **FINAL**. So the gate cannot be satisfied by financial structuring alone — it also requires bankable-grade inputs, exactly the product's honesty standard.

## In the prototype
The **Reports** page now has a **QAQC "final" gate** panel: a FINAL-ready / DRAFT-only status chip, tier selectors (resource / boundary / DEM), and a live checklist showing each pass/blocked item. Every generated report carries:
- a **FINAL** (green) or **DRAFT** (red, with the blocked reasons) banner on the cover,
- a diagonal **DRAFT watermark** across the document when not final,
- a stamp line: `FINAL/DRAFT · engine core-1.0 · EXCEL_HASH · basis · date`.

Because the demo runs on screening data (GSA raster, synthetic DEM, drawn boundary), reports correctly issue as **DRAFT** today — which is the right answer. Flip the three tier selectors to bankable (when you actually have Solargis + survey + cadastral) and the same report issues **FINAL**.

## Honest scope
- The gate is a **governance control**, not a substitute for sign-off: it enforces the input/structure preconditions; discipline-PE and lender's-technical-advisor review still apply.
- `EXCEL_HASH` is a stamped placeholder; in production the server computes the hash of the actually-loaded approved workbook and the financial result carries it (per `01`/`09`).

---
*Companion: `08_…Findings` (P1-8), `09_…Plan` (golden-master protection / QAQC), `10_S0…` (AssumptionStore), `14_Status_Summary`.*
