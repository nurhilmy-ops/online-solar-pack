"""
Online Solar Pack — Golden-Master Financial Engine (re-implementation of Bota_3_corrected.xlsx)
================================================================================================
Purpose: an independent, deterministic Python re-implementation of the Bota workbook's
cash-flow engine, used as the GOLDEN-MASTER reference for the eventual web-app engine.

Authority remains the Excel workbook. This module must reconcile to the cached workbook
outputs (see test_golden_master.py) before any downstream UI or report relies on it.

Scope of this version (v0.1):
  * MODE 1 (flat 5.0% Sukuk + flat-80% annuity + simplified tax)  -> FULLY implemented & validated
  * Tranched-Sukuk WAC (Mode-2 financing pricing)                  -> implemented & validated
  * LHDN CA(IA+AA)+GITA tax waterfall (Mode-2 tax basis)           -> implemented & validated
  * Full Mode-2 integrated (DSCR sculpt + sweep) equity IRR        -> SCAFFOLD (see notes)

All financial logic is transcribed from the workbook formulas, not invented.
"""
from dataclasses import dataclass, field
from typing import Dict, List

# ----------------------------------------------------------------------------- IRR / NPV helpers
def npv(rate: float, cashflows: List[float]) -> float:
    """Excel NPV(): discounts cashflows[0] at period 1 (i.e. first cf is end of year 1)."""
    return sum(cf / (1 + rate) ** (i + 1) for i, cf in enumerate(cashflows))

def irr(cashflows: List[float], lo=-0.9999, hi=10.0, tol=1e-9) -> float:
    """Bisection IRR on a stream where cashflows[0] is t=0."""
    def f(r):
        return sum(cf / (1 + r) ** i for i, cf in enumerate(cashflows))
    flo, fhi = f(lo), f(hi)
    if flo * fhi > 0:
        # widen / fail gracefully
        return float("nan")
    for _ in range(200):
        mid = (lo + hi) / 2
        fm = f(mid)
        if abs(fm) < tol:
            return mid
        if flo * fm < 0:
            hi, fhi = mid, fm
        else:
            lo, flo = mid, fm
    return (lo + hi) / 2


# ----------------------------------------------------------------------------- Inputs
@dataclass
class Assumptions:
    # plant / resource
    p50_year0_gwh: float = 96.0          # C40
    tariff: float = 0.28                 # C64  (RM/kWh)
    bess_rev: float = 0.0                # C67
    other_rev: float = 0.0               # C69 + C70
    lid_deg: float = 0.012               # C48  year0->1
    annual_deg: float = 0.007            # C49  year2+
    aug_years: Dict[int, float] = field(default_factory=lambda: {5: 3.36, 10: 8.4, 15: 10.08, 20: 5.04})  # C50-61
    aug_restore: Dict[int, float] = field(default_factory=lambda: {5: 0.01, 10: 0.025, 15: 0.035, 20: 0.015})
    # capex / opex
    capex: float = 186.8063              # CAPEX D18
    depreciation: float = 8.8955         # CAPEX C23 (straight line / yr)
    opex_base: float = 5.18340           # C89 Year-1 opex
    opex_escalation: float = 0.025       # C90
    mra_contribution: float = 1.0        # C91
    # financing
    gearing: float = 0.80                # C80
    sukuk_rate: float = 0.05             # C81 (flat)
    tenor: int = 21                      # C82
    dsra: float = 5.8281                 # C121
    predev_and_dsra_equity: float = 19.8281  # C123 (DSRA + pre-dev)
    # tax
    tax_rate: float = 0.24               # C95
    pioneer_years: int = 5               # C96
    gita_annual: float = 8.775           # C101
    gita_start: int = 6                  # C103
    gita_end: int = 13                   # C104
    # discounting
    wacc: float = 0.0544                 # C86
    ke: float = 0.12                     # C85
    life: int = 21

    @property
    def debt(self):    return self.capex * self.gearing
    @property
    def equity(self):  return self.capex * (1 - self.gearing)


# ----------------------------------------------------------------------------- Energy
def energy_schedule(a: Assumptions) -> List[float]:
    """Returns net energy (GWh) for years 1..life, matching ENERGY MODEL rows 20-22."""
    out = []
    prev = a.p50_year0_gwh
    for t in range(1, a.life + 1):
        if t == 1:
            pre_aug = a.p50_year0_gwh * (1 - a.lid_deg)
        else:
            pre_aug = prev * (1 - a.annual_deg)
        uplift = pre_aug * a.aug_restore.get(t, 0.0)
        net = pre_aug + uplift
        out.append(net)
        prev = net
    return out


# ----------------------------------------------------------------------------- MRA / augmentation
def mra_augmentation(a: Assumptions):
    """Returns (aug_from_equity[t], ) matching OPEX & MRA rows 17-20."""
    aug_equity = []
    opening = 0.0
    for t in range(1, a.life + 1):
        cost = a.aug_years.get(t, 0.0)
        avail = opening + a.mra_contribution
        used = min(cost, avail)
        shortfall = max(0.0, cost - used)
        closing = max(0.0, opening + a.mra_contribution - used)
        aug_equity.append(shortfall)
        opening = closing
    return aug_equity


# ----------------------------------------------------------------------------- Annuity debt (Mode 1)
def annuity_debt(a: Assumptions):
    r, n, D = a.sukuk_rate, a.tenor, a.debt
    ds = (D * r * (1 + r) ** n) / ((1 + r) ** n - 1)
    interest, principal, balance = [], [], []
    bal = D
    for t in range(1, a.life + 1):
        if t <= n:
            i = bal * r
            p = max(0.0, ds - i)
        else:
            i = 0.0; p = 0.0
        interest.append(i); principal.append(p)
        bal = max(0.0, bal - p); balance.append(bal)
    return ds, interest, principal, balance


# ----------------------------------------------------------------------------- Simplified tax (Mode 1)
def tax_simplified(a: Assumptions, ebitda: List[float], interest: List[float]) -> List[float]:
    tax = []
    for t in range(1, a.life + 1):
        ebt = ebitda[t-1] - interest[t-1] - a.depreciation
        gita = a.gita_annual if (t > a.pioneer_years and a.gita_start <= t <= a.gita_end) else 0.0
        if t <= a.pioneer_years:
            tx = 0.0
        else:
            tx = max(0.0, ebt - gita) * a.tax_rate
        tax.append(tx)
    return tax


# ----------------------------------------------------------------------------- Mode 1 run
def run_mode1(a: Assumptions) -> Dict:
    energy = energy_schedule(a)
    revenue = [e * a.tariff + a.bess_rev + a.other_rev for e in energy]
    opex = [a.opex_base * (1 + a.opex_escalation) ** (t - 1) for t in range(1, a.life + 1)]
    ebitda = [revenue[i] - opex[i] for i in range(a.life)]
    ds, interest, principal, _ = annuity_debt(a)
    tax = tax_simplified(a, ebitda, interest)
    cfads = [ebitda[i] - tax[i] for i in range(a.life)]
    aug_equity = mra_augmentation(a)

    # FCFE: CFADS - DebtService - MRA - AugFromEquity + DSRA release(Y=tenor)
    fcfe = []
    for t in range(1, a.life + 1):
        dsra_release = a.dsra if t == a.tenor else 0.0
        f = cfads[t-1] - ds - a.mra_contribution - aug_equity[t-1] + dsra_release
        fcfe.append(f)

    dscr = [cfads[i] / ds if ds else float("inf") for i in range(a.life)]

    project_cf = [-a.capex] + cfads
    equity_y0 = -(a.equity + a.predev_and_dsra_equity)
    equity_cf = [equity_y0] + fcfe

    proj_irr = irr(project_cf)
    eq_irr = irr(equity_cf)
    proj_npv = npv(a.wacc, cfads) - a.capex
    eq_npv = npv(a.ke, fcfe[:20]) + equity_y0   # workbook uses D32:W32 (Y1..Y20)
    min_dscr = min(dscr)
    avg_dscr = sum(dscr) / len(dscr)
    moic = sum(max(0.0, f) for f in fcfe) / (a.equity + a.predev_and_dsra_equity)
    # payback
    cum = 0.0; payback = None
    for t, f in enumerate(fcfe, 1):
        cum += f
        if cum > (a.equity + a.predev_and_dsra_equity):
            payback = t; break
    gita_saving = sum(a.gita_annual for t in range(1, a.life+1)
                      if t > a.pioneer_years and a.gita_start <= t <= a.gita_end) * a.tax_rate

    return dict(project_irr=proj_irr, equity_irr=eq_irr, project_npv=proj_npv,
                equity_npv=eq_npv, min_dscr=min_dscr, avg_dscr=avg_dscr, moic=moic,
                payback=payback, gita_saving=gita_saving,
                lifetime_tax=sum(tax), lifetime_revenue=sum(revenue), lifetime_opex=sum(opex),
                annuity_ds=ds, energy=energy, cfads=cfads, fcfe=fcfe, dscr=dscr)


# ----------------------------------------------------------------------------- Tranched Sukuk WAC (Mode-2 pricing)
def tranched_wac(debt: float = 143.6971, base_rate: float = 0.05,
                 slope_bps: float = 9.8, n_tranches: int = 16) -> float:
    """Serial amortising Sukuk: one tranche matures per amortising year, weighted by
    maturing (base-rate) principal. Matches TRANCHED SUKUK tab (slope 9.8 bps/yr -> WAC 5.84%)."""
    r = base_rate
    # base-rate annuity-style maturing principal over n_tranches at flat base rate
    # workbook K column: principal sized so PV at base rate amortises 'debt' across n years
    bal = debt
    ann = (debt * r * (1 + r) ** n_tranches) / ((1 + r) ** n_tranches - 1)
    maturing = []
    for t in range(1, n_tranches + 1):
        i = bal * r
        p = ann - i
        maturing.append(p)
        bal -= p
    total = sum(maturing)
    wac = 0.0
    for k, p in enumerate(maturing):
        rate_k = base_rate + (slope_bps / 10000.0) * k  # tranche 1 at base, +slope per yr
        wac += (p / total) * rate_k
    return wac


# ----------------------------------------------------------------------------- LHDN CA + GITA waterfall (Mode-2 tax)
def tax_waterfall(a: Assumptions, ebitda: List[float]) -> Dict:
    """Transcribes TAX WATERFALL sheet: IA20%+AA14% on general & battery pools,
    GITA utilised vs 70% of statutory income with carry-forward, Pioneer Y1-5."""
    ia, aa = 0.20, 0.14
    gita_total = 70.2            # C99
    gita_cap = 0.70              # 70% statutory income
    # qualifying pools
    battery_qe = 58.8            # C14
    # general pool = EPCC subtotal(166.068) + civil/earthworks(0..5) + contingency(8.5534) - battery 58.8
    general_qe = 166.068 + 5.0 + 8.5534 - 58.8   # = 120.82  (CAPEX D7 + D8:D11 + D16 - 58.8)
    # interest deduction basis (tax sheet row 18): (hardcost*0.8)*(1-(t-1)/tenor)*flat_rate
    hardcost = 166.068 + 5.0 + 8.5534
    def gen_pool():
        bal = general_qe; out = []
        for t in range(1, a.life+1):
            ia_t = general_qe*ia if t == 1 else 0.0
            aa_t = min(general_qe*aa, max(0.0, bal - ia_t))
            out.append(ia_t + aa_t); bal = max(0.0, bal - ia_t - aa_t)
        return out
    def bat_pool():
        bal = battery_qe; out = []
        for t in range(1, a.life+1):
            ia_t = battery_qe*ia if t == 1 else 0.0
            aa_t = min(battery_qe*aa, max(0.0, bal - ia_t))
            out.append(ia_t + aa_t); bal = max(0.0, bal - ia_t - aa_t)
        return out
    gca, bca = gen_pool(), bat_pool()
    tax = []; gita_bf = 0.0
    for t in range(1, a.life+1):
        interest = (hardcost*0.8)*(1-(t-1)/a.tenor)*a.sukuk_rate if t <= a.tenor else 0.0
        adj_income = ebitda[t-1] - interest
        ca = gca[t-1] + bca[t-1]
        utilised_ca = min(max(adj_income, 0.0), ca)
        stat_income = max(0.0, adj_income - utilised_ca)
        gita_added = gita_total if t == a.pioneer_years + 1 else 0.0   # mode 1: after pioneer
        gita_avail = gita_bf + gita_added
        gita_used = min(gita_avail, stat_income*gita_cap) if t > a.pioneer_years else 0.0
        gita_bf = gita_avail - gita_used
        chargeable = max(0.0, stat_income - gita_used)
        tx = 0.0 if t <= a.pioneer_years else chargeable * a.tax_rate
        tax.append(tx)
    return dict(tax=tax, lifetime_tax=sum(tax))


# ----------------------------------------------------------------------------- Mode-2 sculpt/sweep debt engine
def sculpt_debt(cfads: List[float], rate: float, target_dscr: float = 1.40,
                tail: int = 5, tenor: int = 21, capex_base: float = 179.6214,
                gearing_cap: float = 0.80, dsra_months: int = 6):
    """Transcribes DEBT SCULPT & SWEEP: flat-DSCR sculpting, PV-based sizing capped at
    prudent gearing, recursive amortisation, DSRA = months of NEXT year's DS."""
    amort = tenor - tail                       # C11 = 16
    sculpt_ds = [cfads[t] / target_dscr if (t + 1) <= amort else 0.0 for t in range(tenor)]
    debt = min(npv(rate, sculpt_ds[:amort]), gearing_cap * capex_base)   # C15
    dsra_funded = sculpt_ds[0] * dsra_months / 12.0                      # C18
    interest, principal, close, dscr = [], [], [], []
    bal = debt
    for t in range(tenor):
        ds = sculpt_ds[t]
        i = bal * rate if (t + 1) <= amort else 0.0
        p = (ds - i) if (t + 1) <= amort else 0.0
        bal = max(0.0, bal - p)
        interest.append(i); principal.append(p); close.append(bal)
        dscr.append(cfads[t] / ds if ds else float("nan"))
    return dict(debt=debt, gearing=debt / capex_base, dsra_funded=dsra_funded,
                sculpt_ds=sculpt_ds, interest=interest, principal=principal,
                close=close, dscr=dscr, amort=amort)


def run_mode2(a: Assumptions, sukuk_rate: float = 0.0584, tax_basis: int = 2,
              target_dscr: float = 1.40, tail: int = 5) -> Dict:
    """Integrated Mode-2 run: CFADS on chosen tax basis, sculpted+swept debt, FCFE & returns.
    Equity base mirrors RETURNS sheet (full-capex equity + C123), unchanged by mode."""
    energy = energy_schedule(a)
    revenue = [e * a.tariff + a.bess_rev + a.other_rev for e in energy]
    opex = [a.opex_base * (1 + a.opex_escalation) ** (t - 1) for t in range(1, a.life + 1)]
    ebitda = [revenue[i] - opex[i] for i in range(a.life)]

    if tax_basis == 2:
        tax = tax_waterfall(a, ebitda)["tax"]
    else:
        _, interest_annuity, _, _ = annuity_debt(a)
        tax = tax_simplified(a, ebitda, interest_annuity)
    cfads = [ebitda[i] - tax[i] for i in range(a.life)]

    s = sculpt_debt(cfads, sukuk_rate, target_dscr=target_dscr, tail=tail, tenor=a.tenor)
    aug_equity = mra_augmentation(a)

    fcfe = []
    for t in range(1, a.life + 1):
        dsra_release = s["dsra_funded"] if t == s["amort"] else 0.0   # released at end of amort (Y16)
        f = cfads[t-1] - s["sculpt_ds"][t-1] - a.mra_contribution - aug_equity[t-1] + dsra_release
        fcfe.append(f)

    equity_y0 = -(a.equity + a.predev_and_dsra_equity)
    project_cf = [-a.capex] + cfads
    equity_cf = [equity_y0] + fcfe
    dscr_amort = [d for d in s["dscr"] if d == d and s["sculpt_ds"][s["dscr"].index(d)] != 0] if False else \
                 [s["dscr"][t] for t in range(a.life) if s["sculpt_ds"][t] != 0]

    return dict(
        sukuk_rate=sukuk_rate, debt=s["debt"], gearing=s["gearing"], dsra_funded=s["dsra_funded"],
        close_y_amort=s["close"][s["amort"]-1],
        project_irr=irr(project_cf), equity_irr=irr(equity_cf),
        project_npv=npv(a.wacc, cfads) - a.capex, equity_npv=npv(a.ke, fcfe[:20]) + equity_y0,
        min_dscr=min(dscr_amort), moic=sum(max(0.0, f) for f in fcfe) / (a.equity + a.predev_and_dsra_equity),
        lifetime_tax=sum(tax), sculpt=s)


# ----------------------------------------------------------------------------- Tariff solver
import dataclasses

def _equity_irr_at_tariff(a: Assumptions, tariff: float, mode: str,
                          sukuk_rate: float, tax_basis: int, target_dscr: float) -> float:
    aa = dataclasses.replace(a, tariff=tariff)
    if mode == "mode1":
        v = run_mode1(aa)["equity_irr"]
    else:
        v = run_mode2(aa, sukuk_rate=sukuk_rate, tax_basis=tax_basis, target_dscr=target_dscr)["equity_irr"]
    # Undefined IRR (cashflows never turn positive at very low tariff) -> treat as far below target.
    return v if v == v else -0.99


def solve_tariff(a: Assumptions, target_equity_irr: float = 0.10, mode: str = "mode2",
                 sukuk_rate: float = 0.0584, tax_basis: int = 2, target_dscr: float = 1.40,
                 lo: float = 0.05, hi: float = 1.50, tol: float = 1e-6) -> Dict:
    """Solve the PPA tariff (RM/kWh) so equity IRR == target (the cap, default 10%),
    per Energy Commission preference. Equity IRR is monotonic-increasing in tariff,
    so bisection is robust. Default mode = realistic (sculpt + tranched WAC + waterfall)."""
    f = lambda t: _equity_irr_at_tariff(a, t, mode, sukuk_rate, tax_basis, target_dscr) - target_equity_irr
    flo, fhi = f(lo), f(hi)
    if flo > 0:
        return dict(tariff=lo, note="target IRR below floor even at minimum tariff", achieved=flo + target_equity_irr)
    if fhi < 0:
        return dict(tariff=hi, note="target IRR unreachable within tariff ceiling", achieved=fhi + target_equity_irr)
    for _ in range(200):
        mid = (lo + hi) / 2
        fm = f(mid)
        if abs(fm) < tol:
            break
        if flo * fm < 0:
            hi, fhi = mid, fm
        else:
            lo, flo = mid, fm
    tariff = (lo + hi) / 2
    achieved = _equity_irr_at_tariff(a, tariff, mode, sukuk_rate, tax_basis, target_dscr)
    return dict(tariff=tariff, achieved=achieved, mode=mode, target=target_equity_irr,
                sukuk_rate=sukuk_rate, tax_basis=tax_basis, target_dscr=target_dscr)


if __name__ == "__main__":
    a = Assumptions()
    print("="*64)
    print("BOTA ENGINE — quick summary")
    print("="*64)
    m1 = run_mode1(a)
    print(f"Mode 1 (optimistic)  equity IRR {m1['equity_irr']*100:5.2f}%  @ tariff RM{a.tariff}")
    m2 = run_mode2(a, sukuk_rate=0.0584, tax_basis=2)
    print(f"Mode 2 (realistic)   equity IRR {m2['equity_irr']*100:5.2f}%  @ tariff RM{a.tariff}")
    print("\nTARIFF SOLVER  (realistic: sculpt + tranched WAC 5.84% + LHDN waterfall)")
    for tgt in (0.08, 0.10, 0.12):
        s = solve_tariff(a, tgt, mode="mode2")
        print(f"  equity-IRR cap {tgt*100:4.0f}%  ->  PPA tariff RM{s['tariff']:.4f}/kWh")
    s10 = solve_tariff(a, 0.10, mode="mode2")["tariff"]
    print(f"\n  Stated BESS-enhanced cap RM0.30/kWh -> only {run_mode2(dataclasses.replace(a,tariff=0.30),sukuk_rate=0.0584,tax_basis=2)['equity_irr']*100:.2f}% equity IRR")
    print(f"  Tariff needed for 10% cap is RM{s10:.4f} ({(s10/0.30-1)*100:+.1f}% vs the RM0.30 cap)")
    print(f"  Cross-check: Mode-1 solve @10% = RM{solve_tariff(a,0.10,mode='mode1')['tariff']:.4f} (≈ workbook RM0.28)")
