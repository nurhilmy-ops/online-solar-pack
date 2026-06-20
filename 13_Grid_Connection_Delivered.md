# Grid Connection Module + Grid-Code Checklist (delivered)

**Date:** 19 June 2026 · **Closes:** REV-ENG-01 P1-2 (Electrical — "grid voltage/distance hard-coded; Grid-Code named, not assessed").
**Principle held:** grid cost defaults to **embedded in the EPCC turnkey (0 capex delta)** → golden master untouched; it moves capex only if the user adds it explicitly (e.g. a longer line than the turnkey assumes).

## What shipped
| Item | File | Status |
|---|---|---|
| Voltage-tier + connection-cost + Grid-Code engine | `packages/models-physical/grid_engine.js` | ✅ |
| Grid gate | `test/test_grid.js` | ✅ PASS |
| Surfaced in prototype (Detailed Assessment) | `ui/solar_pack_prototype.html` | ✅ live card |
| All prior gates (P0-3 / S1 / S0 / 21·21) | unchanged | ✅ green |

## 1. Connection voltage (was hard-coded "132 kV")
`recommendVoltage(mwAC)` from the export capacity, grounded in Malaysian practice:

| Export | Tier | Basis |
|---|---|---|
| <5 MWac | 11 kV | distribution feeder |
| 5–<30 MWac | 33 kV | TNB ESAH (33 kV ≈ 5–25 MVA); ST LSS <30 MW is distribution-connected |
| 30–<250 MWac | **132 kV** | **ST LSS guideline: ≥30 MWac connects to transmission** |
| ≥250 MWac | 275 kV | transmission |

Bota's 50 MWac → 132 kV (confirms the model's prior assumption — now *derived*, not asserted).

## 2. Connection cost (was "0.8 km" with no costing)
`connectionCost({kV, distanceKm, route})` → indicative interconnection capex: **line** (RM/km by voltage and OHL/UG) + **switchyard/step-up bay** + **TNB fees**. E.g. 132 kV / 0.8 km OHL ≈ **RM18.4M**; 132 kV / 5 km UG ≈ RM42M. Screening-grade, to be replaced by a TNB connection study.

## 3. Grid-Code checklist (was a one-line citation)
`gridCodeChecklist({kV, hasBESS})` lists the obligations to demonstrate, per the **Malaysian Grid Code**:
- **Reactive capability at POC — 0.85 lag to 0.95 lead power factor** at rated output;
- voltage **±5%** at the connection voltage; frequency **49.5–50.5 Hz**;
- **LVRT/FRT** ride-through per the MGC voltage–time curve (BESS/grid-forming assists);
- **harmonics** to IEC 61000-3-6 THD limits;
- **SCADA/telemetry** — PPC + RTU to the Grid System Operator (IEC 61850).

It is a **checklist of requirements**, not a computed pass/fail — actual compliance is proven by a load-flow / EMT study at detailed design (stated in the UI).

## 4. In the prototype
Detailed Assessment now has a **Grid connection & Grid-Code** card: distance-to-PMU and OHL/UG inputs, the auto-recommended voltage, the indicative connection cost, an "embedded vs add-to-capex" selector, and the live Grid-Code obligations table. Choosing "add explicitly" flows the cost into capex/IRR via the same `capexDelta` hook as the civil engine (default embedded → engine unchanged).

## Honest scope / next
- Connection-cost figures are **indicative RM ranges** for screening; a TNB connection study sets the bankable number.
- The checklist is obligations only; a genuine **reactive (P-Q at POC) and FRT study** needs a power-system model — a later electrical workstream.
- Remaining P1 electrical items: **module DB v2 (Voc/Isc/β/NOCT) → string-sizing + 1500 V check** (the other half of the Electrical lead's findings).

## Gate
```bash
node test/test_grid.js   # voltage tiers + connection cost + checklist + golden-master safety
```

---
*Companion: `09_Development_Implementation_Plan.md` (P1-2 grid), `08_…Findings` (Electrical), `12_P0_3…`, `11_S1…`, `10_S0…`.*
