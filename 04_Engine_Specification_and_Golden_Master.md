# Online Solar Pack — Engine Specification & Golden-Master Reconciliation

**Document:** ENG-01 · resolves ARCH-01 §6 placeholder
**Status:** Draft v0.1
**Date:** 16 June 2026
**Source workbook:** `Bota_3_corrected.xlsx` — *"v3.0 — Base Case (Tariff solved at 10% IRR cap) — 30 May 2026"*, prepared by Nur Hilmy Ahmad.
**Project modelled:** Bota — 75 MWp DC / 50 MWac solar (38 MWp FPV + 37 MWp ground) + 25 MW / 100 MWh BESS, Seri Iskandar, Perak.

This document turns the workbook into the buildable engine contract for the web app. The workbook remains the authority; the JS/TS engine must reconcile to the golden-master numbers in §4.

---

## 1. Confirmation: the ≤10% equity-IRR rule is real and already implemented
The model version line states the tariff is **"solved at 10% IRR cap."** The Mode-1 base case returns **equity IRR = 10.02%** at a PPA tariff of **RM0.28/kWh**. This confirms the standing instruction: the engine solves the offtake tariff so equity IRR does not exceed ~10%. The pack will expose this solver with the cap as a parameter (default 10%).

## 2. Engine inputs (data dictionary — keyed to ASSUMPTIONS sheet cells)

### Identity & plant
| Key | Cell | Base value | Unit |
|---|---|---|---|
| AC export | C26 | 50 | MWac |
| DC installed | C27 | 75 | MWp |
| DC:AC ratio | C28 | 1.5 | x |
| FPV / Ground / BESS power / BESS energy | C29/C30/C31/C32 | 38 / 37 / 25 / 100 | MWp,MWp,MW,MWh |

### Resource & degradation
| Key | Cell | Base | Unit |
|---|---|---|---|
| GHI | C39 | 1,812 | kWh/m²/yr |
| P50 Year-0 output | C40 | 96 | GWh/yr |
| Performance Ratio | C42 | 0.80 | – |
| Yr0→1 degradation (LID) | C48 | 1.2% | |
| Yr2+ degradation | C49 | 0.7% | /yr |
| Augmentation events | C50–C61 / table B130–B138 | Yr 5/10/15/20 | RM M + restore % |

### Revenue
| Key | Cell | Base | Note |
|---|---|---|---|
| **PPA tariff** | **C64** | **0.28** | RM/kWh; cap noted RM0.30 (BESS-enhanced) — *solver target* |
| PPA tenure | C65 | 21 | yrs |
| Off-taker | C66 | TNB | AAA sovereign-linked |
| BESS service revenue | C67 | **0** | RM M/yr — *see Finding F-3* |
| Carbon/REC | C69 | 0 | RECs vest with TNB under LSS |

### Capex (CAPEX sheet)
| Key | Cell | Base | Unit |
|---|---|---|---|
| EPCC FPV / Ground / BESS | D4/D5/D6 | 60.648 / 46.62 / 58.8 | RM M |
| EPCC subtotal | D7 | 166.07 | RM M |
| Earthworks | D11 | 5.0 | RM M |
| Contingency (5%) | D16 | 8.55 | RM M |
| IDC | D17 | 7.18 | RM M |
| **Total capex** | **D18** | **186.81** | RM M (≈ RM2,491/kWp) |

### Opex (Year-1 build-up, ASSUMPTIONS K)
Total Year-1 opex **C89 = RM5.18M**; escalation C90 = 2.5%/yr; components C107–C116 (PV O&M 2.6, BESS O&M 0.55, insurance 0.37% capex, land rental 1.03, etc.); MRA C91 = RM1M/yr, min balance C92 = RM10M.

### Financing & tax (the toggles — critical)
| Toggle | Cell | Options | Base |
|---|---|---|---|
| **Sukuk rate basis** | C78 | 1 = flat 5.0% · 2 = tranched WAC ≈5.84% | **1** |
| **Financing mode** | C79 | 1 = flat-80% annuity · 2 = DSCR-sculpted (tail, DSRA, cash-trap) | **1** |
| **Tax basis** | C93 | 1 = simplified GITA · 2 = LHDN CA(IA+AA)+GITA waterfall | **1** |
| Debt/equity | C80 | – | 0.80 |
| Sukuk profit rate | C81 | flat baseline F81=5.0% | 0.05 |
| Tenor | C82 | co-terminus PPA | 21 |
| DSRA months | C120 | – | 6 (RM5.83M) |
| Equity hurdle (Ke) | C85 | – | 12% |
| WACC (project NPV) | C86 | computed | 5.44% |
| Pre-dev costs | C122 | – | RM14M |
| Total additional equity | C123 | DSRA+PreDev | RM19.83M |

### Tax incentives
Corporate tax C95 = 24%; Pioneer Status C96 = 5 yrs; GITA qualifying capex C97 = RM117M; GITA rate C98 = 60% → allowance C99 = RM70.2M over C100 = 8 yrs (Y6–Y13), C101 = RM8.775M/yr.

## 3. Engine outputs (RETURNS sheet)
Project IRR (C6), **Equity IRR (C8)**, Project NPV @WACC (C9), Equity NPV @12% (C10), Min/Avg DSCR (C11/C12), MOIC (C15), Yr-1 cash yield (C16), equity payback (C17), GITA saving (C18), 21-yr revenue/opex/tax (C19–C21), plus the full project & equity cashflow arrays (rows 4 and 7).

## 4. GOLDEN-MASTER TARGETS (the reconciliation test)
The JS engine must reproduce these within ≤0.1% before any report is "final."

| Metric | **Mode 1** (flat 5%, flat-80% annuity, simplified tax) | **Mode 2 "Realistic 1.40x"** (tranched 5.84%, sculpt, CA+GITA) |
|---|---|---|
| Gearing | 0.80 | 0.794 |
| Sukuk rate | 5.0% | 5.84% |
| Project IRR | 8.43% | 8.24% |
| **Equity IRR** | **10.02%** | **7.20%** |
| Project NPV @5.4% | RM47.24M | RM33.23M |
| Equity NPV @12% | −RM6.61M | −RM21.22M |
| Min DSCR | 1.277x | 1.40x |
| MOIC | 2.085 | 2.293 |
| Lifetime tax | RM12.27M | RM42.39M |

Sensitivity anchor (sculpt-mode equity IRR vs target DSCR, tranched WAC): 1.25x→4.35%, 1.30x→5.27%, 1.35x→6.15%, 1.40x→7.00%, 1.45x→7.04%, 1.50x→6.95%. Equity-optimal sculpt ≈ 1.40–1.45x.

## 5. Sensitivity variables the pack must expose
Tariff, capex/kWp, PR/yield, degradation, debt ratio, Sukuk rate (flat vs tranched WAC), target sculpt DSCR, tax basis, opex, land cost, FX (USD/RM, C74=4.1), BESS revenue (C67). Tornado + 2-var grid per ARCH-01 §4.5.

---

## 6. CRITICAL FINDINGS (sourced) — read before building the funnel

**F-1 · The "10% IRR" headline rides on the optimistic toggle set.** Equity IRR = 10.02% only under Mode 1 (flat 5.0% Sukuk + flat-80% annuity + simplified tax). The model's own **REALITY CHECK** shows that under the realistic structure (tranched 5.84% WAC + DSCR sculpt + proper LHDN CA/GITA waterfall) the **same project at the same RM0.28 tariff earns only ~7.2% equity IRR — ~480bps below the 12% hurdle, Equity NPV ≈ −RM21M.** 
→ **Product rule:** the pack must default the tariff solver to the **realistic** toggles, or it will systematically *understate the tariff needed* / *overstate viability*. A banker's or board paper generated off Mode 1 would be misleading. Encode as a hard QAQC gate (extends BR-2).

**F-2 · The base-case tariff is well above recent LSS market clears.** RM0.28/kWh (cap RM0.30) is roughly **1.6–2× recent LSS5+ vanilla-solar commentary of ~RM0.14–0.18/kWh**. The Bota tariff is defensible *only* on the dispatchable/BESS-firmed premium and the AAA off-taker — but LSS is a **competitive bid**, so this tariff is a bid-risk, not a given. At LSS-vanilla tariffs this project's equity IRR collapses. 
→ The pack should show, for any LSS project, the **tariff required for the IRR cap vs the prevailing bid ceiling**, and flag the gap. *(Source: LSS5+ tariff/IRR commentary — see `03_Regulatory…` §A.)*

**F-3 · A third of the capital base earns nothing.** BESS is **RM58.8M (31% of capex)** yet **BESS service revenue = RM0** (RECs vest with TNB under LSS). The model author's own conclusion: *"The lever is NOT more financial engineering — it is REVENUE. The BESS earns RM0."* 
→ **CORRECTION (19 Jun 2026):** under **LSS the BESS earns RM0** — energy & RECs vest with TNB and there is no LSS capacity payment. The CRESS system access charge is a **cost the developer pays TNB** (storage just gets the lower firm tier), *not* a saving/revenue; battery capacity revenue has only appeared under the standalone **MyBeST** tender. So RM0 is the correct LSS assumption, and the value story for an LSS bid is **tariff + plant scale**, with the BESS treated as a cost/enabler that firms the plant for the dispatchable tariff. Battery revenue stacking (arbitrage/ancillary/capacity) belongs to merchant/standalone regimes and should be modelled as such, off by default for LSS.

**F-4 · Toggle provenance must be explicit in every output.** The Sculpt tab itself notes *"wiring into P&L/RETURNS is a separate confirm step,"* i.e. within the workbook the headline RETURNS and the sculpt solve can sit on different toggle states. The engine must stamp **which toggle set produced each number** (cascades from C78/C79/C93) and surface it on the report face. 
→ Tester owns a matrix test across all 2×2×2 = 8 toggle combinations to confirm the cascade is wired end-to-end.

**F-5 · Tariff cap likely needs to be per-regime.** A 10% equity-IRR cap fits regulated/bid LSS (observed 5–8%). It does **not** fit merchant CRESS deals (cited 15–20% IRR). If the pack offers CRESS, applying a 10% cap would force an artificially low tariff. Make the cap a per-regime parameter (extends ARCH-01 §6.4 / risk R-5).

---

## 7. Build implications (for the dev/tester team)
- Implement `FinancialEngine` with the three cascading toggles (C78/C79/C93) as first-class state; **default to realistic** (2/2/2) for any bankable output.
- Stand up the **golden-master harness** against §4 first — before any UI work on Stage 4 — so the engine is trustworthy from day one.
- Treat tariff, BESS revenue, and sculpt-DSCR as the headline sensitivity levers.
- Carry the `Excel hash` + toggle state + engine version on every `FinancialResult` (ARCH-01 §5).

---
*Companion: `01_Architecture_Specification.md`, `02_Product_Requirements_Document.md`, `03_Regulatory_Reference_and_Risk_Register.md`.*
