#!/usr/bin/env python3
"""
S0 RELEASE GATE — parity & toggle-matrix lock.
Blocking checks (exit non-zero on any failure):
  1. core-engine.js == engine_browser.js  (extraction is behaviour-preserving)
  2. 8-toggle matrix at Bota base == locked canonical values  (regression lock)
  3. JS core ⇄ Python golden-master engine agree on the two reconciled modes
     (Mode 1 flat/annuity/simpl; Mode 2 tranch/sculpt/wfall)  within tolerance.

Run:  python3 test/test_parity.py
(Companion gate: engine/test_golden_master.py — the Python 21/21 reconciliation.)
"""
import json, subprocess, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "engine"))
import solar_engine as PY  # the Python authority

PCT = 0.001   # 0.1% relative on ratios/IRR
ABS = 0.05    # RM0.05M absolute on money

# ---- locked canonical 8-combo values (core-engine @ 75 MWp, captured S0) ----
LOCK = {
 "flat/annuity/simpl":  {"eq":10.0213,"pr":8.4266,"dscr":1.2772,"npv":-6.615, "moic":2.0851,"tax":12.270},
 "flat/annuity/wfall":  {"eq":7.5468, "pr":7.7733,"dscr":1.0896,"npv":-11.699,"moic":1.6598,"tax":38.963},
 "flat/sculpt/simpl":   {"eq":8.1082, "pr":8.4266,"dscr":1.4000,"npv":-17.454,"moic":2.5626,"tax":12.270},
 "flat/sculpt/wfall":   {"eq":7.2573, "pr":7.7733,"dscr":1.4000,"npv":-19.716,"moic":2.2997,"tax":38.963},
 "tranch/annuity/simpl":{"eq":7.6604, "pr":8.4461,"dscr":1.1904,"npv":-13.015,"moic":1.7922,"tax":11.303},
 "tranch/annuity/wfall":{"eq":4.1725, "pr":7.7733,"dscr":1.0134,"npv":-18.250,"moic":1.3684,"tax":38.963},
 "tranch/sculpt/simpl": {"eq":8.1364, "pr":8.4461,"dscr":1.4000,"npv":-17.374,"moic":2.5720,"tax":11.303},
 "tranch/sculpt/wfall": {"eq":7.2573, "pr":7.7733,"dscr":1.4000,"npv":-19.716,"moic":2.2997,"tax":38.963},
}

def close(a, b, money=False):
    if money: return abs(a - b) <= ABS
    denom = abs(b) if b else 1.0
    return abs(a - b) / denom <= PCT

def main():
    fails = []
    matrix = json.loads(subprocess.check_output(
        ["node", os.path.join(ROOT, "packages/core-engine/run_matrix.js")]))

    # (1) core == browser
    if matrix.get("coreEqualsBrowser") is True:
        print(f"  [PASS] core-engine == engine_browser (max diff {matrix.get('coreVsBrowserMaxDiff'):.1e})")
    else:
        fails.append("core-engine != engine_browser"); print("  [FAIL] core-engine != engine_browser")

    # (2) 8-toggle matrix lock
    okc = 0
    for key, exp in LOCK.items():
        got = matrix["matrix"][key]
        for m in ("eq", "pr", "dscr", "moic"):
            (okc := okc + 1) if close(got[m], exp[m]) else fails.append(f"{key}.{m} {got[m]} != {exp[m]}")
        for m in ("npv", "tax"):
            (okc := okc + 1) if close(got[m], exp[m], money=True) else fails.append(f"{key}.{m} {got[m]} != {exp[m]}")
    print(f"  [{'PASS' if okc==48 else 'FAIL'}] 8-toggle matrix lock ({okc}/48 metrics)")

    # (3) JS core <-> Python engine parity on the two reconciled modes
    m1 = PY.run_mode1(PY.Assumptions())
    js1 = matrix["mode1"]
    pairs1 = [("eq", m1["equity_irr"]*100, js1["eq"]), ("pr", m1["project_irr"]*100, js1["pr"]),
              ("dscr", m1["min_dscr"], js1["dscr"]), ("npv", m1["equity_npv"], js1["npv"]),
              ("moic", m1["moic"], js1["moic"]), ("tax", m1["lifetime_tax"], js1["tax"])]
    m2 = PY.run_mode2(PY.Assumptions(), sukuk_rate=0.0584, tax_basis=2)
    js2 = matrix["mode2"]
    pairs2 = [("eq", m2["equity_irr"]*100, js2["eq"]), ("pr", m2["project_irr"]*100, js2["pr"]),
              ("dscr", m2["min_dscr"], js2["dscr"]), ("npv", m2["equity_npv"], js2["npv"]),
              ("moic", m2["moic"], js2["moic"]), ("tax", m2["lifetime_tax"], js2["tax"])]
    for label, pairs in (("Mode 1", pairs1), ("Mode 2", pairs2)):
        good = 0
        for name, py, js in pairs:
            money = name in ("npv", "tax")
            if close(js, py, money=money): good += 1
            else: fails.append(f"parity {label}.{name}: JS {js} vs PY {py}")
        print(f"  [{'PASS' if good==6 else 'FAIL'}] JS⇄Python parity {label} ({good}/6)")

    print("=" * 66)
    if fails:
        print(f"GATE FAILED — {len(fails)} issue(s):")
        for f in fails[:20]: print("   -", f)
        return 1
    print("S0 GATE PASSED — extraction identical · 8 toggles locked · JS⇄Python reconciled")
    return 0

if __name__ == "__main__":
    sys.exit(main())
