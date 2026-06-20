"""
Online Solar Pack — PHYSICAL YIELD ENGINE (S1), Python mirror of yield_engine.js.

Server-side authority for the transparent loss-stack yield model (P50/P90/P75).
Kept numerically in lock-step with the JS canonical via test_yield_s1 parity.
An hourly pvlib/PVGIS engine is the future cross-check (S1.5) behind the same API.
"""
from __future__ import annotations
import copy

LIFE, LID, DEG = 21, 0.012, 0.007
RESTORE = {5: 0.01, 10: 0.025, 15: 0.035, 20: 0.015}

DEFAULTS = {
    "ghi": 1812, "tilt": 10, "dcac": 1.5, "bifaciality": 0.0, "albedo": 0.10,
    "losses": {
        "transpositionGain": 0.01, "temperature": 0.10, "soiling": 0.03, "mismatch": 0.02,
        "iam": 0.02, "dcWiring": 0.02, "inverter": 0.025, "acWiring": 0.015,
        "clipping": 0.03, "availability": 0.02,
    },
    "sigma": 0.0552, "targetSpecYield": 1280,
}


def _merge(cfg):
    out = copy.deepcopy(DEFAULTS)
    cfg = cfg or {}
    for k, v in cfg.items():
        if k == "losses":
            out["losses"].update(v)
        else:
            out[k] = v
    return out


def _bif_gain(cfg):
    return cfg["bifaciality"] * cfg["albedo"] * 0.85 if cfg["bifaciality"] > 0 else 0.0


def _pr_named(cfg):
    L = cfg["losses"]
    return ((1 + L["transpositionGain"]) * (1 - L["temperature"]) * (1 - L["soiling"]) *
            (1 - L["mismatch"]) * (1 - L["iam"]) * (1 - L["dcWiring"]) * (1 - L["inverter"]) *
            (1 - L["acWiring"]) * (1 - L["clipping"]) * (1 - L["availability"]) * (1 + _bif_gain(cfg)))


RESIDUAL = DEFAULTS["targetSpecYield"] / (DEFAULTS["ghi"] * _pr_named(DEFAULTS))


def energy_arr(p50_0):
    o, prev = [], p50_0
    for t in range(1, LIFE + 1):
        pre = p50_0 * (1 - LID) if t == 1 else prev * (1 - DEG)
        net = pre + pre * RESTORE.get(t, 0)
        o.append(net); prev = net
    return o


def compute_yield(cfg_in=None):
    cfg = _merge(cfg_in)
    spec = cfg["ghi"] * _pr_named(cfg) * RESIDUAL
    sigma = cfg["sigma"]
    return {
        "specYield": spec, "prEff": spec / cfg["ghi"], "sigma": sigma,
        "p90Frac": 1 - 1.282 * sigma, "p75Frac": 1 - 0.6745 * sigma, "residual": RESIDUAL,
    }


def p50_p90_p75(cap_mwp, cfg_in=None):
    y = compute_yield(cfg_in)
    p50 = y["specYield"] * cap_mwp / 1000.0
    return p50, p50 * y["p90Frac"], p50 * y["p75Frac"]


if __name__ == "__main__":
    y = compute_yield()
    p50, p90, p75 = p50_p90_p75(75)
    print(f"specYield {y['specYield']:.1f} kWh/kWp · PR {y['prEff']:.3f} · "
          f"P50 {p50:.1f} / P75 {p75:.1f} / P90 {p90:.1f} GWh · residual {y['residual']:.4f}")
