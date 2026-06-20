# Online Solar Pack — Regulatory Reference & Risk/Gap Register

**Document:** QA-LEG-01 · Phase 1 deliverable (Legal + QAQC pass)
**Status:** Draft v0.1
**Date:** 16 June 2026

This document (a) records the sourced regulatory parameters the engine relies on, with review dates, and (b) lists the risks, gaps, and open items the QAQC/Legal pass surfaced. Per the standing consulting rule, no parameter is asserted without a source; where a source could not be confirmed to current status, it is flagged for verification rather than stated as fact.

---

## A. Regulatory & market parameters (sourced)

| Item | Value used as default | Status / caveat | Source (verify before "final") |
|---|---|---|---|
| LSS programme & scale | LSS5 ~2 GW offered; LSS5+ up to ~500 MW, ~100 MW blocks | Competitive bid via Energy Commission (ST) / Single Buyer | Skrine alerts; SolarQuarter; BusinessToday (2024–2025) |
| LSS5+ indicative tariff | ~RM0.14–0.18/kWh @ ~8% IRR | Commentary, not an official ceiling | BusinessToday (Jul 2025) |
| LSS equity IRR band | ~5–8% | Supports the ≤10% cap as conservative | BusinessToday; Trexon |
| CRESS system access charge (a **COST paid to TNB**, not revenue) | 25 sen/kWh (firm) / 45 sen/kWh (non-firm); **reduced up to ~40% by ST, 29 Aug 2025** (RP4 2025–2027) | Live since Sep 2024; TPA/open grid access wheeling fee | Global Compliance News; FULCRUM; cress.my; ST (Aug 2025) |
| BESS capacity revenue | **None under LSS.** Only precedent = **MyBeST** standalone tender (400 MW/1,600 MWh; 4×100 MW awarded Dec 2025, COD ~2027) | LSS6 mechanism unknown → assume RM0 | Energy Commission; Energy-Storage.News; Christopher & Lee Ong |

> **CORRECTION (19 Jun 2026):** Earlier drafts (and the engineering-panel write-ups) wrongly listed a "CRESS access-charge saving" as a *BESS revenue* lever. That is incorrect. The CRESS system access charge is a **wheeling fee the developer/green consumer pays TNB** — having storage qualifies for the *lower (firm)* tier, but it is never earned. Battery **capacity payments** in Malaysia have so far appeared **only under MyBeST** (standalone grid-scale BESS), not LSS solar-plus-storage. For an LSS6 project, **BESS revenue = RM0 is the correct assumption**; the battery is a cost/enabler that firms the plant to qualify for the dispatchable tariff. The lever to close the LSS tariff gap is the **tariff and plant scale**, not battery monetisation.
| CGPP | 800 MW VPPA quota | **Closed — fully subscribed 8 Nov 2023** | ST CGPP guide; Christopher & Lee Ong; Progressture |
| NEM 3.0 | up to 2,500 MW (Rakyat/GoMEn/NOVA) | **Programme period ended 30 Jun 2025 — confirm successor** | SEDA Malaysia; The Edge |
| Capex benchmark | RM2.0–2.5m/MWp (LSS-scale ground mount) | Editable default | Minichart RE outlook; Trexon |
| WACC | ~6–7% (Malaysia solar, 2024) | Editable | IEA SEA commentary |
| EIA trigger (solar) | Solar PV is **not** itself a prescribed activity; EIA is triggered by associated **land clearing / earthworks ≥ 50 ha, hilly terrain, or environmentally sensitive areas** under the EQ (Prescribed Activities)(EIA) Order 2015 | Confirm against current DOE Order text + state rules | DOE; EIA Order 2015 guideline (2016) |

### Data sources for the free screening tier
- **Irradiation:** Global Solar Atlas (World Bank Group / Solargis) — PVOUT, GHI, DNI, GTI.
- **Weather/climate:** Malaysian Meteorological Department (MET Malaysia).
- **Geology:** Jabatan Mineral dan Geosains Malaysia (JMG).
- **Terrain:** public DEM (e.g. SRTM/Copernicus) for slope/aspect; refine with user survey at Stage 3.

### Solar-resource sourcing strategy (decision, 16 Jun 2026)
The free Global Solar Atlas has **no public coordinate→data API**; it is download-only (PDF/CSV in the browser, or bulk GeoTIFF/AAIGRID rasters by region). The Solargis **LTA API** (`POST solargis.info/ws/rest/pvplanner/calculate?key=…`, XML in/out, lat/lng → GHI/DNI/GTI/PVOUT/TEMP/PR/losses) *does* offer coordinate→data, but it is a **paid** Solargis Prospect subscription, metered by total calls and unique locations.

Adopted **three-tier** approach:
1. **Free tier — host the GSA raster, sample by centroid.** Download the global GSA GeoTIFFs once and store them; read the pixel under the `.kml` boundary centroid. Gives coordinate→data with **no upload and no per-call cost**, at ~250 m–1 km resolution / long-term-average grade — appropriate for screening only. GSA data is **CC BY 4.0**, so reuse is permitted **with attribution** ("Global Solar Atlas 2.0, World Bank Group / Solargis"). *Implemented in the prototype as the default input.*
2. **Fallback —** accept a user-supplied Solargis/PVsyst/GSA export (`.xlsx`/`.csv`) for sites where one already exists.
3. **Paid / bankable tier —** call the **Solargis LTA API** at Detailed Assessment for warrantied P50/P90-grade data a lender will accept; pass the chosen module tilt/geometry through the request.

> **QAQC note:** never present tier-1 (raster-sampled) numbers as bankable. Stamp the resource source tier on every report; only tier-3 Solargis output may back a banker's deliverable. *(Sources: Solargis LTA API docs; GSA download/formats; Solargis Time Series pricing.)*

### Site-geometry capture strategy (decision, 18 Jun 2026)
The intended UX is to let the user **draw the boundary, ponds and obstructions on a satellite map in-app**, rather than only uploading a `.kml`. Findings that shaped the decision:
- **Google Earth API is dead** — the browser plugin + JS API were deprecated c.2014–2015 (NPAPI removal); there is no embeddable Earth SDK that captures user-drawn geometry.
- **Google Maps JavaScript API Drawing Library** (`DrawingManager`) was **deprecated Aug 2025 and is unavailable from May 2026** — so Google's own polygon-draw tool can no longer be used.
- The Maps **Geometry library** (`computeArea`) and satellite basemap remain available.

**Adopted stack:** Google Maps satellite **basemap** + **TerraDraw** (the open-source library Google now points to as the Drawing-Library replacement; draws polygons/lines/points, outputs **GeoJSON**) + Turf.js/Maps Geometry for area/centroid. Drawn GeoJSON feeds the **same** parser/geometry path already built for KML (identical coordinate shape — add a GeoJSON ingest beside the KML one). **Draw is the primary path; `.kml/.kmz` upload remains a fallback** for consultants with existing surveyor files. DEM slope/contour (SRTM 30 m via OpenTopoData) runs on the resulting polygon either way.

> **Risk / dependency:** Google Maps Platform requires **billing + an API key**, and its Terms restrict reuse/export of the underlying imagery and data — confirm the licence covers storing derived boundary geometry. Re-validate the Drawing-Library deprecation date and TerraDraw compatibility at build time. *(Sources: Google Maps Platform deprecations; TerraDraw docs.)*

> **QAQC note:** all figures above are commentary/secondary-source grade. Before any banker's or board deliverable is issued, each must be re-confirmed against the **primary** authority document (ST/SEDA/DOE gazette or guideline) and the review date updated.

---

## B. The ≤10% equity-IRR tariff rule — verification
The instruction to "derive the best tariff … not more than 10% of the equity IRR" is interpreted as: **solve the offtake tariff so that the project's equity IRR does not exceed ~10%**, reflecting the Energy Commission's preference for low consumer tariffs. This is consistent with observed LSS equity IRRs of ~5–8% and LSS5+ commentary (~8% IRR). The engine implements this as a configurable cap (default 10%). **Action:** confirm the exact intended ceiling and whether it varies by regime (LSS vs CRESS economics differ materially — CRESS direct deals are cited at 15–20% IRR, which would exceed a 10% cap, so the cap likely applies to regulated/bid regimes, not merchant corporate PPAs).

---

## C. Risk & gap register

| ID | Risk / gap | Severity | Likelihood | Mitigation / action |
|---|---|---|---|---|
| R-1 | **Excel financial model absent.** Engine cannot be reconciled; no financial report can be "final." | High | Certain (now) | User to supply `.xlsx`; engine remains an interface until then |
| R-2 | Prior chats/artifacts not synced — possible lost requirements/decisions | Medium | High | User to re-attach; re-baseline requirements if they differ |
| R-3 | Scheme status drift (NEM successor, CGPP closed, LSS6 timing) | High | High | Legal owns a quarterly review of ST/SEDA status; BR-3 enforces honest UI |
| R-4 | Secondary-source regulatory figures treated as fact | High | Medium | QAQC gate: re-confirm against primary gazettes before final issue |
| R-5 | Equity-IRR cap may not apply uniformly across regimes | Medium | Medium | Make cap per-regime; confirm with user (§B) |
| R-6 | Geospatial area error from wrong CRS (Web-Mercator) | Medium | Medium | Project to Malaysian grid; AC-1 reference-parcel test |
| R-7 | Sabah/Sarawak scope (SESB / Sarawak Energy differ from Peninsular/TNB) | Medium | Medium | Confirm scope (PRD open Q4); regime modules per jurisdiction |
| R-8 | EIA applicability misjudged (land clearing/sensitive-area triggers) | High | Medium | Legal to encode DOE triggers; surroundings scan flags, doesn't certify |
| R-9 | Self-contained app + browser storage limits for real projects | Low | High | Demo-grade in P1; server persistence in P5 |
| R-10 | Outputs mistaken for certified studies | High | Medium | Mandatory "feasibility-grade, not certified" disclaimer on every report |

---

## D. QAQC sign-off checklist (applied before any report is marked "final")
- [ ] Excel hash present on the financial result.
- [ ] Golden-master reconciliation green (≤0.1% IRR/NPV).
- [ ] Every default has a source + review date < required staleness window.
- [ ] Selected regime is currently open (or clearly flagged if not).
- [ ] EIA/SIA surroundings scan completed with remarks.
- [ ] Feasibility-grade disclaimer present.

---

## E. Verification statement (this Phase-1 pass)
- Architecture (ARCH-01) and PRD (PRD-01) reviewed for internal consistency: the ≤10% equity-IRR rule appears identically in ARCH §6.4, PRD BR-1/FR-4.2, and is qualified here in §B. ✔
- All regulatory figures are tagged secondary-source and carry a "re-confirm before final" caveat. ✔
- The single hardest gap (missing Excel) is recorded as R-1 and gates all financial deliverables. ✔
- No financial logic was invented; the engine is specified as a contract. ✔

---
*Companion documents: `01_Architecture_Specification.md`, `02_Product_Requirements_Document.md`.*
