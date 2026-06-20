# Online Solar Pack — Development Implementation Plan (closing the engineering gaps)

**Document:** DEV-PLAN-01
**Date:** 19 June 2026
**Input:** `08_Engineering_Test_Panel_Findings_and_Wishlist.md` (REV-ENG-01)
**Dev panel:** Tech Lead · Backend/Modeling · Data/Geospatial/ML · Frontend/UX · DevOps & QA
**Mandate:** turn the engineers' "named, not computed" gaps into a buildable plan **without ever putting the workbook-reconciled engine (golden-master 21/21) at risk.**

---

## 0. The one principle that governs everything
The financial engine consumes essentially **two scalars** — annual energy (P50 GWh) and total capex (RM) — plus the toggle/debt/tax inputs it already reconciles. Every engineering gap therefore reduces to: **replace those two scalars (and the BESS-revenue scalar) with outputs of real physical models, behind stable interfaces, leaving the reconciled cashflow math byte-for-byte untouched.** That single seam is what makes this tractable and safe.

---

## 1. Target architecture
Move from the single-file prototype to a **typed monorepo: thin client + Python model server**, keeping the ARCH-01 service seams.

```
/packages
  core-engine/    FinancialEngine — TS port of engine_browser.js, pure, runs client & server (the reconciled asset)
  models-physical/ yield, civil(cut-fill/foundation), structural/FPV, BESS-dispatch — pure functions
  geo/            KML/GeoJSON parse, projected-CRS area, negative-buffer, set-algebra waterfall, Horn slope
  schema/         Project JSON Schema + types + AssumptionStore (value, unit, source, reviewed)
/apps
  web/            Vite + React + TS + Zustand; Leaflet+Geoman map; SVG charts; report viewer
  api/            Python FastAPI — auth, payments, durable ProjectDB(PostGIS), DEM/GSA/JMG fetch, yield/BESS/civil compute, server report render + Excel-hash stamp
/test
  golden-master/  cross-language oracle (Python ⇄ JS) — the release gate
```

**Client vs server split — by compute weight and data licence, not convenience:**
- **Client:** funnel UX, map capture, **the financial engine + live sensitivity** (small, deterministic, must stay auditable/offline-demoable), string-sizing (pure algebra), cut/fill totals.
- **Server (Python):** anything that is a **licensed/cross-origin data fetch** (DEM tiles, GSA PVOUT, JMG, MET, Esri key, Solargis), **heavy/iterative** (pvlib 8760 yield, BESS dispatch, DEM raster ops, Monte-Carlo, P90), or **trust-bearing** (payments, ProjectDB, the official "final" report rendered with the Excel hash stamped server-side so it can't be forged).

**Project schema:** one versioned `Project` document; every numeric field an AssumptionStore entry `{value, unit, source_citation, last_reviewed, modelOrigin}`. Each `FinancialResult` is immutable and stamps `{engineVersion, excelHash, toggleState, modelProvenance[]}`.

---

## 2. Golden-master protection (non-negotiable)
1. **Extract before refactor.** First action: lift `engine_browser.js` → `core-engine` (TS) with **zero behavioural change**; keep `solar_engine.py` + `test_golden_master.py` as the cross-language oracle. CI asserts the §4 targets (eq IRR 10.02/7.20, NPV, DSCR 1.277/1.40, MOIC, tax) ≤0.1% **plus the full 2×2×2 toggle matrix** — red, blocking, before any UI/model work.
2. **Provider pattern, never a fork.** The engine keeps reading `{p50, p90, capexLines, bessRevenue}`. Add `YieldProvider`, `CostProvider`, `BessRevenueProvider` interfaces, each with a **WorkbookBaseline** impl (today's numbers, default) and a **Physical** impl. The engine math is untouched; only its *inputs* change provider.
3. **Calibration gate, not a swap.** A physical model ships only when, at the **Bota inputs**, it reproduces the baseline within a declared band (e.g. PhysicalYield lands on 96 GWh ±0.1% via one *sourced, logged* soiling/availability calibration constant). A calibration test sits beside the golden master.
4. **Provenance + enforced QAQC.** Each result stamps which providers produced it; the "final" report is **blocked** unless toggles = realistic 2/2/2, reconciliation is green, every feeding model is calibrated, and every load-bearing assumption is sourced (machine-checkable manifest). This makes the product's own honesty standard executable.

---

## 3. How each engineering gap gets built (discipline → dev workstream)

### P0-1 Physical energy-yield engine — *Backend + Data, server-side (Python/pvlib)* · **L**
8760-hour pvlib `ModelChain`: PVGIS-SARAH3 TMY (free, covers 4°N) → Perez transposition (tilt/azimuth) → Faiman/SAPM cell-temp (**FPV cooler coefficient → the FPV yield benefit finally appears**) → temperature-corrected DC → **bifacial rear-gain × albedo** (water ~0.06–0.10 vs grass ~0.20) → explicit **loss stack** (temperature, **DC/AC clipping at 1.5**, soiling, mismatch, IAM, wiring, inverter η, availability) → **P50/P90/P75** via a quadrature uncertainty budget (inter-annual GHI, TMY bias, transposition, soiling/availability, model). **P90 feeds the DSCR/sculpt path as the lender case.** Returns a cached `{p50,p90,p75,pr_effective,loss_waterfall[]}` the JS engine consumes unchanged.
*Build vs buy:* **build the loss-stack on pvlib** (transparent & sensitisable — a black-box PVsyst/SAM call can't drive live tornadoes); **PVGIS for data**; **PVsyst/SAM as the offline acceptance oracle** the PE runs at calibration.

### P1-2 BESS revenue + dispatch (was P0-2; **downgraded for an LSS-focused product**) — *Backend, server-side* · **M**
> **CORRECTION (19 Jun 2026):** under **LSS the BESS earns RM0** — energy & RECs vest with TNB and there is **no LSS capacity payment**. The **CRESS system access charge is a cost the developer pays TNB** (storage just qualifies for the lower *firm* tier), **not** a saving/revenue. Battery **capacity revenue** in Malaysia exists only under the standalone **MyBeST** tender (400 MW/1,600 MWh, awarded Dec 2025), not LSS. So **RM0 is the correct LSS assumption**; the battery is a **cost/enabler** that firms the plant to qualify for the dispatchable tariff. This module is therefore **for merchant/standalone (MyBeST-type) regimes** and to test future LSS rules — not a P0 for an LSS bid.

Dispatch simulator over the same hourly frame: **RTE** (~0.86 AC-coupled LFP), C-rate/duration from **power×energy coupling** (makes the dead MW input live — 25 MW/100 MWh ≠ 100 MW/100 MWh), cycle model, **LFP fade to an EOL floor (~70%)** with augmentation tied to restoring *battery* nameplate. Switchable revenue stack for merchant/standalone use: **arbitrage + ancillary/frequency + capacity** (+ DC-coupled **clipping recapture** crediting back to yield, which *is* valid under LSS as an energy benefit). **Defaults to RM0 for LSS** so the golden master is unmoved. Per-regime IRR cap (F-5) wired here.

### P0-3 Civil — foundation + cut/fill — *Backend + Data, server-side* · **M**
**Cut/fill** from a hosted DEM by least-squares plane/terrace fit → per-cell cut/fill/haul + topsoil strip, replacing the unlinked 294,000 m³. **Foundation** = decision table from a parsed SI model (SPT-N, bearing, GWT, uplift, corrosivity, **peat flag**) per MS EN 1997 / BS 8004 → pile/screw/ballast (no driven pile on peat). Output drives a per-MW foundation cost into capex. *Data dependency:* JMG peat/ex-mining overlay (below) gates the first branch.

### P0-4 Structural — wind + FPV mooring — *Backend, server-side; Mech PE authors* · **M**
**MS 1553:2018** wind basis (terrain category, basic wind speed, uplift/overturning, foundation reactions) for land; **IEC TS 63265** FPV freeboard + water-level range + **wind-fetch → mooring/anchor reaction** for water. This is the bankability blocker the technical advisor rejects on, and FPV is half the Bota site — it is a P0, not deferred.

### P0-5 Stage-3 cost wiring → MVP-bankable — *all, Tech Lead owns* · **M**
Earthworks/foundation/grid/electrical-BoP outputs feed `CostProvider:detailed`, replacing the Bota-scaled benchmark. QAQC gate enforced. Banker's + Technical reports render off **P90** with provenance. **This is the line between screening and lender-defensible.**

### P1 — credibility & compliance
- **Module DB v2 + string-sizing** (*Backend, client JS, S*): add Voc/Isc/Vmp/Imp/α/β/NOCT/weight/load → strings-per-MPPT, **1500 V at min-temp check**, fusing.
- **Grid module** (*Backend/Frontend, M*): export-MW→voltage-tier rule, distance/LILO costing, **Grid-Code checklist** (P-Q at POC, FRT/LVRT, harmonics IEC 61000).
- **Geometry fixes** (*Data, M*): **true negative-buffer** setback (Turf/JSTS) with separate **TNB ROW / river-reserve (DID) / road-reserve**; **intersection-aware area waterfall** (union exclusions, subtract once — kills double-counting); **Horn 8-neighbour** slope on a real DTM; **layout-loss factor** (roads/pads/walkways/mooring) + GCR/tilt definition fix.
- **Overlays & auto-surroundings** (*Data, M*): host **Copernicus GLO-30** (DTM, replaces SRTM surface model) as COG + server window-sample; **JMG** peat/ex-mining + **DID/MET** flood/rainfall overlays; **OSM/Overpass** 1/5/10 km auto-scan → the EIA/SIA table; **auto EIA ≥50 ha trigger vs computed cleared area** + ESA layer (flag, never certify).
- **Resource provenance** (*Data, M*): GSA **zonal mean** (not single centroid pixel) for free tier; **Solargis LTA** client for bankable P50/P90 with a source-tier stamp.

### P2 — depth & polish
SLD/layout auto-sketch · AC/DC-coupling toggle with clipping-recapture credit · PPC/SCADA + telemetry (IEC 61850) as costed line items · fixed-tilt vs SAT · Monte-Carlo + LCOE breakdown · Sentinel-2 **NDWI** water-body auto-detect (spectral index first, ML only if turbid ex-mining ponds defeat it) · ISO 9223 corrosion basis · converge main prototype to real DEM/imagery.

> **ML stance (Data lead):** most gaps are codified engineering (Horn, MS EN 1997, MS 1553, IEC TS 63265) where ML *reduces* defensibility. ML earns its place only in **water-body detection** (and even there NDWI beats a CNN until site data exists); **P90 is statistics, not ML**; capex/tariff prediction would break auditability.

---

## 4. Sprint sequence (6 × 2-week) — MVP-bankable at end of S4
| Sprint | Theme | Lands |
|---|---|---|
| **S0** | Foundation & golden-master lock | Monorepo+TS; extract engine→core-engine; **cross-lang oracle + 8-toggle matrix green in CI**; project schema + AssumptionStore; provider interfaces (baseline impls, numbers unchanged); stand up the **Python compute service** (unblocks 3 of 4 P0 models). |
| **S1** | P0-1 Physical yield | pvlib loss-stack + bifacial + **P50/P90/P75**, calibrated to Bota; sensitivity wired. *(Highest leverage.)* |
| **S2** | BESS dispatch + **clipping recapture** (LSS-valid); revenue stack for merchant/standalone only | RTE, live power rating, per-regime IRR cap. *BESS revenue defaults RM0 for LSS — see correction; reprioritise vs civil/structural for an LSS-first product.* |
| **S3** | P0-3 Civil + P0-4 structural | SI→foundation (peat-aware), DEM cut/fill (Horn, negative-buffer), MS 1553 wind, IEC TS 63265 FPV mooring. *(Two disciplines — protect with extra PE allocation.)* |
| **S4** | P0-5 cost wiring + **MVP-bankable** | detailed cost feeds engine; QAQC gate enforced; Banker's + Technical render off P90 → **demo milestone.** |
| **S5** | P1 credibility & compliance | Module DB v2 + string sizing; grid module + checklist; geometry set-algebra + layout loss; GLO-30 + JMG/DID/OSM overlays + auto-EIA; Solargis client. |

P2 backlogs after S5, pull-based on target-lender feedback.

---

## 5. Team & RACI (condensed)
Core pod ~6–7: Tech Lead, 2 full-stack (web+api), 1 modeling engineer, discipline PEs as **model authors/sign-off** (fractional), QAQC + Legal/Reg as gates. **No physical model merges without its discipline PE's review and a calibration test.** The real critical path is **PE sign-off bandwidth** — hence one discipline per sprint, modeling engineer drafts, PE reviews.

---

## 6. Build vs buy (decisions)
| Area | Decision |
|---|---|
| Financial engine | **Build/own** (already reconciled — the differentiator) |
| Yield physics | **Build on pvlib**; **PVGIS** for TMY data; **PVsyst/SAM** as offline calibration oracle |
| DEM | **Host COG (GLO-30 DTM; SRTM fallback)** + server window-sample; site LiDAR is a Stage-3 commissioned deliverable, never computed |
| Resource | **Host GSA raster (CC BY 4.0)** free tier; **Solargis LTA API** bankable |
| Mapping/imagery | **Leaflet + Geoman** (Google rejected); **provision a licensed ArcGIS/Esri key** now (keyless is a launch blocker); move geocoding off public Nominatim |
| Geology/flood | **Integrate (licence), don't model** — JMG/DID/MET adapters; Legal clears terms |
| Reports | **Build on templates**, server-rendered, Excel-hash stamped |

---

## 7. DevOps & QA gates
- **Topology:** static SPA on CDN (free funnel) + Python FastAPI compute service (containerised, in-region `ap-southeast-1` for **PDPA** residency); PostGIS for geometry (also fixes area set-algebra server-side); stateless compute, externalised state; secrets in a manager, **no keys in the client bundle**; per-provider rate-limiters + caching + budget alarms (Solargis/imagery/geocode are the cost drivers).
- **Release gates (every PR, blocking):** (1) **golden-master 21/21 + 8-toggle matrix + cross-engine parity (JS⇄Py) + Bota calibration** at policy tolerance (0.1% rel / RM0.05M abs); (2) every physical model has unit tests traced to hand-calc/reference + a calibration test; (3) **assumption-sourcing manifest** complete (no "final" report if any load-bearing assumption is unsourced or any input is offline/synthetic); (4) **tariff/IRR sanity** — per-regime equity-IRR cap respected.
- **E2E (Playwright):** full funnel SITEGEO→siteAreas→capacity→engine→reports; draw-on-map, KML cadastral, offline (outputs stamped non-final), paid Solargis path; **assert report KPIs == engine KPIs** (no presentational drift). Performance budgets: screening <2 s, detailed run <30 s.

---

## 8. Top delivery risks
1. **Golden-master regression during refactor** (programme-ending) → extract-first + blocking cross-language CI gate + provider pattern (engine math never edited for a model).
2. **Physical models silently overriding the calibrated path** (F-1/F-4) → calibration-to-Bota gate + per-result provenance + QAQC block.
3. **PE sign-off bandwidth is the true critical path** → one discipline per sprint; protect S3 (two disciplines).
4. **Data-licence/API exposure** (Esri, GSA, JMG, MET, DEM, Nominatim) → Legal clears terms; provision keys in S0; server-side proxy.
5. **Scope creep into P2 before MVP-bankable** → hard S4 milestone; P2 pull-based only.
6. **FPV structural defensibility** (mooring = "a label only"; half the site) → IEC TS 63265 is in S3, Mech PE signs off before any FPV project can reach "final."

---

## 9. Recommended immediate start (S0, low-risk, high-leverage)
1. Extract `engine_browser.js` → a clean module and **harden `test_golden_master.py` into a blocking CI gate** (21/21 + all 8 toggles + JS⇄Py parity).
2. Add the **provider interfaces** with workbook-baseline implementations (numbers unchanged) — the seam every P0 model plugs into.
3. Stand up the **Python compute service skeleton** + project schema/AssumptionStore.
Then S1: the **physical yield engine** (the shared #1 gap; every downstream number rides on it), calibrated so Bota still reconciles.

---
*Companion: `08_…Findings_and_Wishlist.md` (gaps), `01_Architecture_Specification.md` (seams), `04_…Golden_Master.md` (reconciliation targets), `05_…Reconciliation_Report.md`, engine `solar_engine.py` / `engine_browser.js` / `test_golden_master.py` (the oracle), `contour.js`, `kml.js`, `data/modules.json`.*
