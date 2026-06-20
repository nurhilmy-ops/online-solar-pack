# Module DB v2 + DC String Sizing (1,500 V) — delivered

**Date:** 19 June 2026 · **Closes:** REV-ENG-01 Electrical P1-1 ("no string-design data in the module DB; the 1,500 V claim is asserted, not engineered").
**Golden-master:** UI/electrical only — no change to the financial engine; all gates green.

## What shipped
| Item | File | Status |
|---|---|---|
| Module DB v2 (electrical fields) | `data/modules.json` (+ inlined `MODULES`) | ✅ |
| String-sizing engine | `packages/models-physical/string_engine.js` | ✅ |
| String gate (10 modules) | `test/test_string.js` | ✅ PASS |
| Surfaced in Plant Sizing | `ui/solar_pack_prototype.html` | ✅ live card |

## 1. Module DB v2
Every module now carries the datasheet electrical fields needed for DC design: **Voc, Isc, Vmp, Imp, β (Voc temp-coeff), α (Isc temp-coeff), NOCT** — added to all 10 modules alongside the existing power/efficiency/dimension/bifaciality data.

## 2. String-sizing engine
`stringSizing(module, {Vsys, cellTmin, cellTmax, mpptMin})`:
- **Max modules/string** from cold open-circuit voltage `Voc(Tmin) = Voc·(1 + β·(Tmin−25))` vs the **1,500 V** limit — the actual 1,500 V verification.
- **Min modules/string** from hot `Vmp(Tmax)` vs the inverter **MPPT floor**.
- String Voc, headroom under 1,500 V, and a **pass/fail** on the window.
- Standard: **MS IEC 62548 / IEC 62109** (1,500 V class).

Example (Trina 720 Wp, 15 °C cold cell): Voc(cold) 46.4 V → **32 modules/string**, string Voc 1,486 V (**14 V headroom**), min 16/string for the MPPT floor → valid. Verified across all 10 modules; colder design temp correctly shortens the string.

## 3. A genuine finding
**Malaysia's mild climate is a 1,500 V advantage.** With no hard freeze, cold-Voc stays low, so strings pack to ~32 modules with only ~14 V of headroom wasted — better DC:AC utilisation than temperate sites that must shorten strings for −10 °C mornings. The tool now surfaces this rather than asserting "1,500 V string inverter."

## 4. In the prototype
Plant Sizing now shows the selected module's **Voc/Isc/Vmp/Imp/β** in the datasheet panel, plus a **DC string sizing — 1,500 V check** card: min-cell-temp and MPPT-floor inputs → max & min modules/string, string Voc, headroom, and a within-window pass/fail chip — updating live with the module dropdown.

## Honest scope
- Electrical values are **representative datasheet figures** — verify against the manufacturer PDF and signed supply contract before bankable use (flagged in the DB and UI).
- Screening-level: uses Voc/β at a conservative cold cell temp with Ms/Mt/Md = 1; a full design adds inverter current limits (Isc/Imp vs MPPT input), fusing, and a specific inverter model. Those are the next electrical depth items.

## Gate
```bash
node test/test_string.js   # 1500 V string window valid across the module DB
```

---
*Companion: `08_…Findings` (Electrical), `09_…Plan` (P1-1), `14_Status_Summary`.*
