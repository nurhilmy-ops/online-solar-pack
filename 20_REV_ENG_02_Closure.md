# Online Solar Pack — REV-ENG-02 Closure Note

**Date:** 20 June 2026 · **Author:** Development team · **Scope:** every finding in `19_Engineering_ReReview_REV_ENG_02.md`, fixed to completion.
**Method:** changes made in waves (W1 integrity → W2 correctness → W3 depth); after each change the full gate suite was re-run. Defaults still reproduce the booked Bota baseline — **equity IRR 10.02% / project IRR 7.26%, capex RM186.8M** — so the golden master is intact.

## Gate status (all green)
```
golden master ......... 21/21 checks passed
JS⇄Python parity ...... S0 GATE PASSED (8 toggles locked)
UI⇄package parity ..... 5,184 KPI checks · max diff 0.00e0 · solver diff 0
civil (P0-3) .......... PASSED        grid .................. PASSED
structural ............ PASSED        string ................ PASSED
geometry .............. PASSED        yield (S1) ............ PASSED
inline JS ............. SYNTAX OK
```

## W1 — Integrity (the "big one": surfaced-but-not-wired)
| REV-ENG-02 finding | Fix |
|---|---|
| P0-1 — deltas computed but **not counted**; reports run on baseline | `engOpts()` now returns `energyScale` (yield loss-stack) **and** `capexDelta` (civil + grid + structural). `core-engine/engine.core.js` consumes both: `en = energy·energyScale`, `capex = C.capex + capexDelta`. Financial Model, Analytics, all six reports and EPCC now read the same options — **computed → counted**. P0-5 closed. |
| P0-2 — untested 4th inline engine; UI↔package **drift** | New gate `test/test_ui_engine_parity.js` extracts the inline engine from the HTML and checks it against `core-engine` across matrix × caps × bess × energyScale × capexDelta = **5,184 KPI checks, max diff 0**. Drift now fails CI. |
| P0-3 — two contradictory P50s | The stale flat-PR tile (`96×GHI/1812`) was replaced with the loss-stack P50 (`computeYield().spec×75/1000`) in both the Resource card and `fetchGSA`. One P50 everywhere. |

## W2 — Correctness
| Finding | Fix | Evidence |
|---|---|---|
| **[High] FPV mooring load was a constant dressed as a calculation** (insensitive to fetch/wave/depth) | Rebuilt `fpvMooring` as a transparent **wind-drag + wave-drift + depth(catenary)** balance: frontal area = deployed module area × sin(tilt) × 0.35 shielding; `Fwave = ⅛·ρ·g·Hs²·width`; depth factor `1+0.03·(d−5)`; lines from perimeter. Now responds to fetch, depth, tilt, coverage and wind. | `fpv: Hs 0.36 m · wind 5,555 kN + wave 51 kN → 142 kN/line (43 lines)`; gate checks fetch + depth sensitivity. |
| **[High] String sizing checked voltage only** | Added **inverter input-current limit** (strings/MPPT = ⌊I_in/Imp⌋), **DC fuse** sizing (`≥1.56×Isc` → next standard), and a **sourced Vmp temp-coeff** (`γ_Pmax − α_Isc` ≈ −0.335 %/°C, replacing the `bvoc−0.05` proxy). | `32/string · −0.335 %/°C · 1 string/MPPT · 32 A fuse · OK`. |
| **[Med] FPV coverage split-brained** (0.90 vs 0.60) | Documented the distinction (0.90 = usable-water fraction; packing = float density) and tied the mooring packing to the **actual FPV GCR** — one source of truth, passed from the caller. | Code: `fpvMooring(...,optimumGCR(m,'fpv'))`. |
| **[Med] Power-MW BESS input dead** (capex = MWh×cost only) | Split BESS capex into **energy (RM/MWh) + power/PCS (RM/MW)**. Default `100 MWh×450k + 25 MW×552k = RM58.8M` = the booked line, so 25 MW vs 50 MW on 100 MWh now price differently. | Capex line + UI field; baseline unchanged. |
| **[Med] DC/AC-coupling + clipping recapture absent** | Added a **coupling selector** (AC default = no change). DC-coupled recaptures ~45% of energy clipped at ILR 1.5 → **+1.39%** energy, applied through the shared loss-stack so the displayed yield and financial energy agree. Framed as an **energy credit, not capacity revenue**. | NREL ILR-recapture range ~1–2%; computed +1.39%. |
| **[Med] Tornado ranked "BESS revenue" #2** under RM0 | Removed the **BESS revenue** bar (interactive + report); replaced with **BESS capex** and a caption that BESS is a capex lever, not a revenue one under LSS. | |
| **[Med] Cut/fill not wired to a DEM** | `CONTOUR.analyze` now returns a **DEM-derived balanced cut/fill** (`V≈½·Σ|z−z̄|·cell`). The card shows it with an **Adopt →** action and keeps the booked 294,000 m³ as the contract baseline (so the golden master is untouched until the user adopts). Synthetic-elevation caveat shown. | |

## W3 — Depth
| Finding | Fix |
|---|---|
| Slope was forward-difference, not Horn | Re-implemented as **Horn (1981) 8-neighbour slope** (ArcGIS/GDAL standard) with edge fallback; drives exclusions and the DEM cut/fill. |
| Drainage / MSMA ESCP absent | New **on-site detention (OSD)** card — rational method per **MSMA (DID, 2nd Ed. 2012)**: post-dev peak limited to pre-dev (permissible site discharge), difference detained; outputs required storage (m³), pond area at 2 m, and mm-over-site. Flags ESCP + PBT/DID drainage submission at detailed design. |
| Electrical BoP not a cost object | Capex table split the EPCC-PV line into **PV modules / mounting+floats / electrical BoP (inverters, MV Tx, switchgear, DC+AC cabling, SCADA)** — sums to the same 107.3, baseline unchanged. |
| GCR true-definition + tilt + layout-loss | Added a **tilt input** and the **GCR definition** (module area ÷ ground area) with an indicative **inter-row shading loss** that rises with GCR and tilt (advisory; financial energy stays on the calibrated stack). |
| MS 1553 basic-wind selector | Confirmed present — Zone I 33.5 / Zone II 32.5 / exposed / severe, feeding the wind action. |

## Honestly still open (external data / services, not code)
These need a server, a data feed, or PE sign-off and are **not** closable in the prototype:
- **Bare-earth DTM (LiDAR)** — the cut/fill uses synthetic SRTM-style elevation in the demo; production samples a real DTM by coordinate.
- **JMG geological overlay** and **MET Malaysia** climate normals — require the live agency feeds.
- **Solargis/Meteonorm P90** — the in-app P90 is from a default inter-annual σ; a bankable P90 needs a purchased TMY dataset.
- **Grid-Code P-Q / FRT / harmonics** — remain a checklist; proven only by a load-flow/EMT study at detailed design.
- **Merchant/MyBeST BESS revenue** — deliberately out of scope under LSS (no capacity payment).
- Unsourced screening factors (Cp,net 1.5, pile pull-out 15 kN, foundation cost deltas, BoP split) are **labelled screening-grade**; they need site-specific SI and quotes for bankable use.

## Bottom line
The single most important action from REV-ENG-02 — **wire the deltas into `engOpts()`/reports and retire the untested inline engine** — is done and gated. Every High/Med correctness defect is fixed or honestly bounded; the remaining items are data/service productionisation, not engineering gaps. The app remains a **disciplined screening tool** with a protected financial core and an enforced DRAFT/FINAL gate, now with the new models actually counting in the headline numbers.

---
*Companions: `19_Engineering_ReReview_REV_ENG_02` (findings), `14_Status_Summary`. Gates: `engine/test_golden_master.py`, `test/test_*.py|js`.*
