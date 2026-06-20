# Online Solar Pack — Product Requirements Document (PRD)

**Document:** PRD-01 · Phase 1 deliverable
**Status:** Draft v0.1 (for review)
**Date:** 16 June 2026
**Owner:** Product (with Dev, Tester, Legal, QAQC)

> ⚠️ The financial model Excel and prior chats were not in the synced project. Requirements that depend on the engine are written against the **engine contract** (ARCH-01 §6), to be reconciled once the workbook is supplied.

---

## 1. Backstory & problem

A solar developer evaluating a parcel of land in Malaysia faces a long, costly path before knowing whether the project is viable: irradiation, terrain, soil, grid, regulatory regime, and financing all interact. Most of that cost is spent *before* any go/no-go signal. The Online Solar Pack inverts this: it gives a credible screening verdict from **free public data**, then lets the user invest progressively as confidence grows, ending in bankable documents.

**Core experience goal:** "a seamless site assessment for solar plant development" — simple free inputs clear the first hurdle, and each subsequent step earns the user's further investment.

## 2. Personas
- **Developer / project sponsor** (primary): wants fast go/no-go, then bankable numbers.
- **Investment committee / board:** wants the board paper and risk view.
- **Lender / banker:** wants DSCR, downside cases, sources & uses.
- **EPCC contractor:** submits pricing/scope; consumes the tender document.
- **Consultant (you):** configures assumptions, defends every number with a source.

## 3. Goals & non-goals
**Goals:** progressive funnel with real value at each gate; configurable multi-regime financial engine reconciled to the Excel; live sensitivity; six report types; EPCC intake; every assumption sourced; EIA/SIA 1/5/10 km pre-screen built in.

**Non-goals (Phase 1):** certified EIA/grid-study replacement; real-time TNB/ST API integration; payment processing; multi-tenant SaaS hardening; re-deriving financial logic independent of the Excel.

## 4. Functional requirements by stage

### FR-1 Free screening (Stage 1)
- FR-1.1 Accept `.kml/.kmz`; render boundary on a map; compute area in hectares using a projected CRS (not Web-Mercator).
- FR-1.2 Fetch/show Global Solar Atlas irradiation (PVOUT, GHI, GTI) for the site. *Source attributed in UI.*
- FR-1.3 Derive terrain (slope/aspect/elevation) from a public DEM; mask unusable slope; show usable area.
- FR-1.4 Show MET Malaysia climate baseline and JMG geology overlay.
- FR-1.5 Compute indicative capacity (MWp), specific yield, annual energy.
- FR-1.6 Produce a **Green/Amber/Red verdict** with explicit reasons.
- FR-1.7 Produce the **1/5/10 km surroundings scan with remarks** (EIA/SIA pre-screen).
- FR-1.8 Gate to paid stages with an economics teaser. **Free tier must require no payment and no survey data.**

### FR-2 Preliminary feasibility (Stage 2)
- FR-2.1 User sets target capacity, regime, grid-tie distance, land cost/lease.
- FR-2.2 Indicative LCOE band + indicative tariff range from public benchmarks (capex RM2.0–2.5m/MWp default, editable, sourced).
- FR-2.3 Lead capture.

### FR-3 Detailed assessment (Stage 3, paid)
- FR-3.1 Upload topology/ground survey → cut/fill earthworks volumes.
- FR-3.2 Upload soil investigation → foundation type recommendation (driven pile / screw / ballast) and cost impact.
- FR-3.3 Refine cabling, grid interconnection cost, BoS.
- FR-3.4 Detailed cost model replaces indicative.

### FR-4 Financial model & sensitivity (Stage 4, paid)
- FR-4.1 Run the engine for the selected regime; output project IRR, **equity IRR**, NPV, LCOE, DSCR (min/avg), payback, cashflow, **solved tariff**.
- FR-4.2 **Tariff solver:** solve tariff so equity IRR ≤ 10% (configurable; default 10% per ST practice). [BR-1]
- FR-4.3 **Reconcile to the Excel** (golden-master); block "final" outputs on divergence. [BR-2]
- FR-4.4 Sensitivity: tornado (1-var) + 2-var grid over capex, yield/PR, tariff, debt ratio, interest, opex, degradation, land cost, FX.
- FR-4.5 Regime switch (LSS/CGPP/CRESS/NEM/self-consumption) re-parameterises offtake/charges. Closed/expired schemes are flagged, not silently offered. [BR-3]

### FR-5 Reports (Stage 5, paid)
- FR-5.1 Generate: technical report, financial analysis report, board paper, banker's assessment, tender document, EPCC intake summary.
- FR-5.2 Every report cites the engine version + Excel hash + assumption sources.
- FR-5.3 Deterministic: identical inputs produce identical documents.

### FR-6 EPCC intake & tender (Stage 6, paid/B2B)
- FR-6.1 Accept EPCC pricing/scope against a schema; normalise into the cost model.
- FR-6.2 Multi-bid comparison; feed back into Stages 3–5.

## 5. Business rules
- **BR-1** Tariff is solved to keep equity IRR ≤ 10% (Energy Commission preference). Configurable cap.
- **BR-2** No financial deliverable (board paper / banker's report) may be marked final unless its results reconcile to the approved Excel (hash recorded).
- **BR-3** The app must reflect *current* scheme status: CGPP closed (subscribed Nov 2023); NEM 3.0 expired 30 Jun 2025 (confirm successor); CRESS live (Sep 2024). See Reg Reference doc.
- **BR-4** Every default assumption carries a source citation and review date; unsourced numbers are a QAQC defect.

## 6. Non-functional requirements
- Self-contained web app runs client-side for demo/audit; no mandatory backend in P1.
- Accessibility and clear units (RM, kWh, MWp, ha) throughout.
- Auditability: assumption log exportable; version stamps on all outputs.
- Performance: screening verdict in seconds on a typical parcel.

## 7. Success metrics
- ≥X% of free-screening users proceed to Stage 2 (funnel conversion; set target with user).
- Engine reconciliation error ≤0.1% on IRR/NPV vs. Excel across the canonical scenario set.
- Time-to-verdict (upload → Green/Amber/Red) under a defined threshold.
- Zero "final" reports produced without an Excel hash (compliance metric).

## 8. Acceptance criteria (samples)
- AC-1: A known reference parcel `.kml` yields hectare area within ±1% of surveyed truth.
- AC-2: Same scenario through engine and Excel agree within tolerance (golden-master green).
- AC-3: Selecting CGPP surfaces a "closed quota" notice rather than a live tariff.
- AC-4: A board paper cannot be exported as "final" when the model is unreconciled.
- AC-5: Surroundings scan lists features at 1/5/10 km with a remark on each.

## 9. Team & RACI (dev / tester / legal / QAQC)
| Workstream | Dev | Tester | Legal | QAQC |
|---|---|---|---|---|
| Funnel UI & gates | R | C | I | C |
| Geo/resource/cost services | R | C | I | C |
| Financial engine + Excel reconciliation | R | **A/R** | I | **A** |
| Regime parameters & EIA/SIA logic | C | C | **A/R** | C |
| Report generators | R | C | C | A |
| Assumption sourcing | C | I | C | **A/R** |
*(R=Responsible, A=Accountable, C=Consulted, I=Informed)*

**How the "team" actually runs here:** Phase 1 is single-track (this spec set). From P2, workstreams parallelise across subagents — but only after scope is locked, to avoid cold agents re-deriving context. The Excel-reconciliation test (QAQC/Tester-owned) is the gating quality bar for the whole build.

## 10. Phased roadmap
P1 Architecture+PRD (now) → P2 Free funnel (web app, mock engine) → P3 Real Excel engine + sensitivity → P4 Reports → P5 EPCC + server/payments.

## 11. Open questions for the user
1. **Excel model** — please attach the `.xlsx`; the engine and all financial reports depend on it.
2. Funnel conversion targets and pricing for paid stages?
3. Which regime is the *default* for a new project (LSS, CRESS, etc.)?
4. Peninsular Malaysia only, or include Sabah/Sarawak (different grid/regulator: SESB / Sarawak Energy)?
5. Confirm the equity-IRR cap (default 10%) and whether it differs by regime.
6. Any preferred mapping/geo library or licensing constraints for the self-contained app?

---
*Companion documents: `01_Architecture_Specification.md`, `03_Regulatory_Reference_and_Risk_Register.md`.*
