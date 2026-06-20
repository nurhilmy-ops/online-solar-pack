# Online Solar Pack — Engineering Test Panel: Findings & Wishlist

**Document:** REV-ENG-01
**Date:** 19 June 2026
**Panel:** Lead PE / Project Director · Civil & Geotechnical · Electrical · Mechanical/Mounting & FPV · SCADA/Controls & BESS
**Method:** Each discipline reviewed the actual product (read-only) — `ui/solar_pack_prototype.html`, `ui/site_draw.html`, `engine/solar_engine.py`, `engine_browser.js`, `kml.js`, `contour.js`, `data/modules.json`, and specs 01–07 — and tested it through their lens against current Malaysian standards and practice.

---

## 0. Consensus verdict
The Pack is a **genuinely good screening-and-feasibility front end** with a financial layer that is *above typical prototype quality*: the funnel logic, the projected-CRS geometry, the engine reconciled to the Bota workbook (golden-master 21/21), and — unusually — its **commercial honesty** (refusing to flatter the optimistic toggles, showing the tariff gap vs LSS clears, flagging the dead BESS capital) all landed well across the panel.

The unanimous limitation: **it is screening-grade, not yet bankable.** Behind correctly-named standards (MS 1837, MS IEC 62446/61727/62109, MS 1553, IEC TS 63265, TNB Grid Code, DOE EIA Order 2015) the engineering is currently **presentational** — capex, earthworks, foundations, yield, wind/mooring, grid and BESS revenue are largely hard-coded strings or single-factor scalings, not computed from the site and equipment. Closing that gap is the whole job between "triage tool" and "lender-defensible."

**The five "single biggest adds" (one per discipline):**
1. **Lead PE / Electrical (shared #1):** a real **energy-yield model** — tilt/azimuth, explicit loss stack (temperature, DC/AC clipping at 1.5, soiling, mismatch, wiring, inverter η, availability), bifacial gain, and **P50/P90/P75**. Every downstream LCOE/tariff/IRR/DSCR rides on this number, which today is `96 × GHI/1812 × flat PR 0.80`.
2. **Civil:** a **soil-investigation-driven foundation + DEM cut/fill engine** (parse SI → SPT-N/bearing/uplift/aggressivity → pile/screw/ballast; grade the DEM for real earthworks volumes).
3. **Mechanical/FPV:** an **FPV mooring/anchoring + freeboard + water-level + wind-fetch module** under MS 1553 / IEC TS 63265 (FPV is half this site; mooring failure in a squall is the dominant FPV risk and is currently invisible).
4. **SCADA/BESS:** a **switchable BESS revenue-stacking module** (arbitrage + ancillary + capacity) for **merchant/standalone** regimes, underpinned by round-trip efficiency and a dispatch/cycle model. *(Correction 19 Jun 2026: under **LSS the BESS earns RM0** — energy/RECs vest with TNB, no LSS capacity payment; the CRESS access charge is a **cost paid to TNB**, not a saving, and capacity revenue exists only under standalone **MyBeST**. RM0 is correct for LSS; this module defaults off for LSS and is the value lever only under merchant/CRESS.)*

---

## 1. Lead PE / Project Director
**Tested:** full funnel and shared-state chain (SITEGEO → siteAreas → PLANT.capMWp → ENGINE.run → reports); geometry/terrain; the reconciled engine + tariff solver + toggle-stamped reports; standards coverage; commercial honesty.

**Findings:**
- **[High]** No real **grid/interconnection** engineering — "0.8 km / 132 kV / LILO" is prose, not derived; Grid Code compliance named, not assessed.
- **[High]** **Energy yield is not a real PV model** — P50 is a linear scale of one GHI value × fixed PR 0.80; no P90 for lenders.
- **[High]** **Capex does not scale with the engineered plant** — earthworks, SI-driven foundations and grid tie-in don't feed cost; Stage 3 (Detailed Assessment) is presentational.
- **[Med]** Slope threshold (10°) and setback (20 m) are uncited global defaults; not authority/regime-specific (council, river reserve, TNB ROW).
- **[Med]** **Surroundings scan is static demo text**; the ≥50 ha land-clearing EIA trigger is named but never tested against the app's own computed cleared area.
- **[Med]** Module choice drives capacity but not inverter/string/SCADA coordination.
- **[Med]** Golden-master is a **label, not an enforced QAQC gate** (no visible hash/reconciliation panel; no Excel in repo to re-verify).
- **[Low]** Main prototype uses synthetic terrain while `site_draw.html` has the real OpenTopoData path — converge them.

**Verdict:** Useful today for site triage and an LSS go/no-go; **not PE-defensible as bankable**. Biggest add: a real energy-yield model (P50/P90 with proper losses).

---

## 2. Civil & Geotechnical
**Tested:** slope/contour engine (`contour.js`), boundary/area math + 20 m setback (`kml.js`), earthworks/soil/foundation flow (`pDetail` + report §7), FPV pond handling, Malaysian context (peat, ex-mining, JMG/MSMA/DOE/MET).

**Findings:**
- **[High]** Slope from 30 m SRTM (a *surface* model) is too coarse for civil design; **>10° cells are deleted, not graded**; the 294,000 m³ cut/fill is hard-coded with **no link to the DEM** (no balance/haul/topsoil).
- **[High]** **Foundation selection is a hard-coded string** ("driven pile"), not derived from SI (SPT-N, bearing, GWT, uplift, corrosivity) per MS EN 1997 / BS 8004 — would recommend driven pile on peat.
- **[High]** **No peat / soft-ground / ex-mining logic** despite the demo being Perak ex-mining ponds (consolidation settlement, tailings/slimes liquefaction, slope instability); no **JMG** hook.
- **[High]** **No drainage / ESCP / stormwater** — MSMA 2nd Ed. (DID) OSD sizing and DOE erosion & sediment control are permitting blockers, not extras.
- **[Med]** 20 m setback is a crude radial scale (centroid inset), geometrically wrong for elongated/concave parcels; needs a true negative-buffer and **separate TNB ROW / river-reserve / road-reserve** rules.
- **[Med]** FPV = water × 0.90 only — **no bathymetry, water-level variation, wind/wave fetch → mooring reactions, bund/embankment stability**.
- **[Med]** Area waterfall **double-counts** overlapping setback/slope/feature zones (no intersection geometry) → pessimistic, non-reconcilable usable area.
- **[Med]** DEM call silently falls back to synthetic — risk of presenting synthetic slope as real.
- **[Low]** Slope uses 2-neighbour forward differences, not the 8-neighbour Horn algorithm; no MET rainfall/flood overlay.

**Verdict:** Competent *screening* geometry; everything below "exclude the steep bits" is faked. Biggest add: an **SI-driven foundation + DEM cut/fill engine**.

---

## 3. Electrical
**Tested:** module-DB electrical completeness, the yield engine, DC:AC 1.5 + inverter claims, grid voltage/distance logic, grid-code coverage, electrical BoP in capex.

**Findings:**
- **[High]** **No string-design data in the module DB** — missing Voc, Isc, Vmp, Imp, β (Voc temp-coeff), α (Isc), NOCT; cannot verify the 1,500 V limit, strings/MPPT, or fusing. "1,500 V string inverter" is asserted, not engineered.
- **[High]** **Flat PR 0.80, no loss stack, no DC/AC clipping** despite a 1.5 ratio (material clipping in Malaysian irradiance); report claims a T2m temperature derate that doesn't exist in code; 0.80 PR is optimistic for a hot site (0.75–0.78 typical).
- **[High]** **Bifacial gain ignored** despite a 9/10-bifacial fleet and 38 MWp FPV over high-albedo water (5–10% rear gain unused).
- **[Med]** Grid voltage/distance **hard-coded** — no export-MW→voltage-tier rule, no distance-to-PMU costing, no LILO-vs-dedicated-bay choice.
- **[Med]** **Grid-code compliance named, not tested** — no reactive (P-Q at POC), no FRT/LVRT curve, no harmonics (IEC 61000); gating for a 50 MWac connection with 25 MW BESS.
- **[Med]** **Electrical BoP invisible in capex** — inverters, MV transformers, 132 kV switchyard, cabling buried in lump-sum EPCC; losses can't be checked.
- **[Low]** Protection/earthing/LPS (MS IEC 62305/62548) absent; FPV cooler-running yield benefit not modelled.

**Verdict:** Presentation-grade, not engineering-grade — right standards, none calculated. Biggest add: **make the energy model physical** (explicit, sensitisable loss stack incl. clipping and bifacial).

---

## 4. Mechanical / Mounting & FPV
**Tested:** `optimumGCR()` and `capacityMWp()` packing math, module DB dimensions/loads, structural design basis in the report, area-deduction logic.

**Findings:**
- **[High]** **Capacity math mislabels GCR** — it packs by raw plan area (`area×GCR/module_area`), not true ground-cover ratio with tilt projection (`len×cos(tilt)`); decouples GCR from row-pitch/shading.
- **[High]** **No deduction for internal roads, inverter/transformer pads, cable trenches, firebreaks** — packs the whole remainder at GCR, overstating ground MWp; FPV `×0.90` ignores walkways/electrical platform/mooring corridors (realistic water coverage ~0.55–0.70, not 0.90×GCR).
- **[High]** **No wind-loading basis — MS 1553:2018 absent** — no terrain category, basic wind speed, uplift/overturning, or foundation reactions; a lender's technical advisor flags this immediately.
- **[High]** **FPV loads entirely missing** — no freeboard, water-level variation, wind fetch (48-acre pond → long fetch/wave load), or **mooring/anchoring load case**; IEC TS 63265 is a label only.
- **[Med]** Tilt asserted/inconsistent ("low-tilt" vs "~10°"), never an input, not linked to GCR→shading; no **fixed-tilt vs single-axis tracker** trade-off (modest ~8–12% gain at 4°N).
- **[Med]** Bifaciality stored but unused; **no albedo field** (water ~0.06–0.10 vs grass ~0.20) — exactly where low GCR pays off.
- **[Med]** No **corrosion class (ISO 9223 ~C3–C5 coastal)** / galvanising spec for a hot-humid site.
- **[Low]** Foundation type hard-coded; GCR clamp asymmetry (FPV 0.72) undocumented; module weight/mechanical-load fields absent.

**Verdict:** A clean screening-grade *coverage-fraction* estimator mislabelled as GCR, with no structural basis at all. Biggest add: an **FPV mooring/freeboard/water-level/wind-fetch module under MS 1553 / IEC TS 63265**.

---

## 5. SCADA / Controls & BESS
**Tested:** BESS inputs → engine flow, capex treatment, augmentation/fade, the RM0 revenue treatment, DC/AC coupling & clipping, PPC/SCADA scope, RTE/dispatch.

**Findings:**
- **[High → reclassified Med]** **BESS revenue hard-zeroed.** *Correction: for LSS this is actually CORRECT* — energy/RECs vest with TNB, there is no LSS capacity payment, and the CRESS access charge is a cost (not a saving). A revenue-stacking model (arbitrage/ancillary/capacity) is still wanted for **merchant/standalone (MyBeST-type)** cases and to test future LSS rules, but RM0 is the right LSS default. The "BESS-enhanced" tariff premium is justified by the battery *firming/dispatchability* it provides, not by separate battery revenue.
- **[High]** **Power rating (MW) is a dead input** — capex is only `MWh × cost`; 25 MW/100 MWh and 100 MW/100 MWh compute identically; no duration/C-rate, no power-energy coupling (the thing that sets ancillary eligibility).
- **[High]** **No round-trip efficiency or dispatch model** — no RTE (~85–88% AC-coupled LFP), no SOC/charge-discharge/cycle count; arbitrage and throughput-degradation uncomputable.
- **[Med]** **Battery fade/augmentation modelled on the PV side, not the battery** — no LFP retention curve to an EOL floor (~70%); spec's 2.5%/yr fade not applied; augmentation RM not tied to restoring battery nameplate.
- **[Med]** **DC- vs AC-coupling not represented; clipping recapture at DC/AC 1.5 not modelled** (the main yield-side reason to go DC-coupled).
- **[Med]** **No PPC/SCADA or grid-telemetry** as an engineering/cost object — no Power Plant Controller spec (P/Q, ramp-rate, ride-through), no protocol layer (IEC 61850/DNP3/Modbus), no GSO dispatch interface; preconditions for any ancillary revenue.
- **[Low]** Flat BESS RM/MWh with no declining $/kWh on future augmentation tranches.

**Verdict:** Faithfully reproduces the workbook but inherits its flaw — BESS is a pure capex sink with zero revenue, dispatch, efficiency, and a power rating that does nothing. Biggest add: a **switchable BESS revenue-stacking module + RTE + dispatch/cycle model**.

---

## 6. Cross-cutting themes (what the panel agreed on)
1. **"Named, not computed."** Every discipline found standards cited but not executed. Priority is to turn citations into calculations.
2. **The yield number is load-bearing and weak.** Lead + Electrical (+ Mechanical via bifacial/albedo, SCADA via clipping) all converge on the energy model as the first fix — it propagates into LCOE, tariff, IRR, DSCR and every report.
3. **Stage 3 must become real.** Civil (cut/fill, foundations, drainage) + Electrical (BoP) + Lead (grid) all need the Detailed Assessment to *drive cost*, replacing Bota-scaled benchmarks.
4. **BESS is half-modelled.** A third of capital with no revenue, dispatch, RTE, or working power rating — the single largest financial distortion, and the basis of the tariff premium.
5. **Structural basis is absent.** MS 1553 wind (land) and IEC TS 63265 mooring (water) don't exist beyond labels — an outright bankability blocker for the technical advisor.
6. **Sourcing & QAQC are stubs.** The "every assumption sourced" rule (Assumptions button) and the reconciliation gate are labels, not enforced — fix to match the product's own honesty standard.

---

## 7. Prioritised roadmap

### P0 — bankability-critical (do first)
| # | Feature | Disciplines | Why |
|---|---|---|---|
| P0-1 | **Physical energy-yield engine** — tilt/azimuth, loss stack (temp, **clipping@1.5**, soiling, mismatch, wiring, inverter η, availability), **bifacial+albedo**, **P50/P90/P75** | Electrical, Lead, Mech, SCADA | Every tariff/IRR/DSCR rides on it; P90 sizes debt |
| P1-2 (was P0-2; **downgraded for LSS**) | **BESS revenue + dispatch module** — arbitrage/ancillary/capacity, **RTE**, cycles, power-energy/C-rate coupling. *For **merchant/standalone (MyBeST-type)** regimes; default RM0 for LSS (energy/RECs vest with TNB; CRESS access charge is a cost, not a saving).* | SCADA/BESS, Finance | Value lever only outside LSS; for LSS the battery is a cost/enabler |
| P0-3 | **SI-driven foundation + DEM cut/fill engine** (SPT-N/bearing/uplift/aggressivity → pile/screw/ballast; graded earthworks volumes) | Civil | Line between screening and bankable cost |
| P0-4 | **Structural design basis** — MS 1553 wind (terrain cat., basic wind speed, uplift, reactions) + **FPV mooring/freeboard/water-level/wind-fetch** (IEC TS 63265) | Mechanical, Civil | Technical-advisor rejection risk; FPV = half the site |
| P0-5 | **Stage-3 cost wiring** — earthworks/foundation/grid/BoP feed capex, replacing Bota-scaled benchmark | Lead, Civil, Electrical | Makes "indicative→bankable" real |

### P1 — credibility & compliance
| # | Feature | Disciplines |
|---|---|---|
| P1-1 | Module DB v2: add **Voc/Isc/Vmp/Imp/α/β/NOCT** + weight/mech-load → **string-sizing** & 1500 V check | Electrical, Mech |
| P1-2 | **Grid module** — connection-point + export-MW→voltage tier, distance/LILO costing, **Grid-Code checklist** (P-Q, FRT/LVRT, harmonics) | Electrical, Lead |
| P1-3 | **Drainage/ESCP** to MSMA 2nd Ed. + DOE; auto-evaluate **≥50 ha EIA trigger** vs computed cleared area | Civil, Lead |
| P1-4 | **True negative-buffer setback** + separate TNB ROW / river / road reserves; intersection-aware area waterfall (kill double-counting) | Civil, Mech |
| P1-5 | **Layout-loss factor** (roads, pads, walkways, mooring corridors) so usable area → realistic installed MWp; fix GCR/tilt definition | Mechanical |
| P1-6 | **JMG geology + peat/ex-mining overlay**; MET rainfall/flood overlay | Civil |
| P1-7 | **Per-regime IRR cap** (LSS ~10% vs CRESS merchant) wired to the regime selector | Lead, Finance |
| P1-8 | Enforce **QAQC reconciliation gate** (visible hash/version; block "final" off-realistic) + **sourced-assumptions** tooltips | Lead, all |

### P2 — depth & polish
SLD / layout auto-sketch & inverter-string sizing · LFP capacity-retention curve + augmentation to nameplate · AC/DC-coupling toggle with clipping-recapture credit · PPC/SCADA + telemetry as costed line items (IEC 61850) · fixed-tilt vs SAT toggle · Monte-Carlo sensitivity + LCOE breakdown · converge main prototype to real DEM/imagery · corrosion-class (ISO 9223) design basis · bare-earth DTM + 8-neighbour slope.

---

## 8. What's already strong (keep)
Staged funnel & shared-state architecture · projected-CRS geometry, marching-squares contours, clean SITEGEO pipeline · draw-on-map primary capture + KML cadastral fallback · the **engine reconciled to the workbook** with the tariff solver and the honest optimistic-vs-realistic framing · data-backed reports with embedded charts/diagrams · correct standards *map* (the right references are all named — they now need to be executed).

---
*Companion: specs 01–07; engine `solar_engine.py` / `engine_browser.js` (golden-master 21/21); `contour.js`, `kml.js`; `data/modules.json`.*
