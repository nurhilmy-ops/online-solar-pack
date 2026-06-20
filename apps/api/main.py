"""
Online Solar Pack — compute service SKELETON (S0).

Stands up the server-side surface the P0 physical models will plug into
(yield, BESS dispatch, civil cut/fill, DEM/GSA sampling). For S0 it wires the
already-reconciled financial engine and stubs the physics endpoints so the
contract is fixed before S1.

Run (when deps installed):  uvicorn apps.api.main:app --reload
Deps:  fastapi, uvicorn, pydantic  (pvlib, rasterio, etc. arrive with S1+)

NOTE: this is a skeleton. The physics endpoints return 501 until S1–S3 land.
The /finance endpoints call the reconciled Python engine (engine/solar_engine.py),
which is the cross-language authority for the JS core engine.
"""
from __future__ import annotations
import os, sys
from typing import Optional, Dict, Any

# engine on path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "engine"))

try:
    from fastapi import FastAPI, HTTPException
    from pydantic import BaseModel
except Exception:  # skeleton importable for syntax-check without deps
    FastAPI = None
    class BaseModel:  # minimal shim
        pass

import solar_engine as ENGINE  # reconciled authority

ENGINE_VERSION = "core-1.0 / py-golden"


class FinanceRequest(BaseModel):
    capacityMWp: float = 75.0
    tariff: float = 0.28
    bessCapex: float = 58.8
    sukuk: str = "tranch"      # 'flat' | 'tranch'
    fin: str = "sculpt"        # 'annuity' | 'sculpt'
    tax: str = "wfall"         # 'simpl' | 'wfall'


class SolveRequest(BaseModel):
    capacityMWp: float = 75.0
    bessCapex: float = 58.8
    targetEquityIRR: float = 0.10


def _run(req: "FinanceRequest") -> Dict[str, Any]:
    a = ENGINE.Assumptions(tariff=req.tariff)
    if req.fin == "annuity" and req.sukuk == "flat" and req.tax == "simpl":
        r = ENGINE.run_mode1(a)
    else:
        rate = 0.0584 if req.sukuk == "tranch" else 0.05
        r = ENGINE.run_mode2(a, sukuk_rate=rate, tax_basis=(2 if req.tax == "wfall" else 1))
    realistic = (req.sukuk == "tranch" and req.fin == "sculpt" and req.tax == "wfall")
    return {
        "engineVersion": ENGINE_VERSION,
        "toggleState": {"sukuk": req.sukuk, "fin": req.fin, "tax": req.tax},
        "bankable": realistic,
        "kpi": {
            "equityIRR": r["equity_irr"] * 100, "projectIRR": r["project_irr"] * 100,
            "minDSCR": r["min_dscr"], "equityNPV": r["equity_npv"], "moic": r["moic"],
            "lifetimeTax": r["lifetime_tax"],
        },
    }


if FastAPI:
    app = FastAPI(title="Online Solar Pack — Compute API", version="0.1.0-s0")

    @app.get("/health")
    def health():
        return {"ok": True, "engine": ENGINE_VERSION}

    @app.post("/v1/finance/run")
    def finance_run(req: FinanceRequest):
        return _run(req)

    @app.post("/v1/finance/solve-tariff")
    def solve_tariff(req: SolveRequest):
        # bounded bisection on the reconciled engine (realistic structure)
        lo, hi = 0.05, 1.5
        def eq(t):
            r = _run(FinanceRequest(capacityMWp=req.capacityMWp, tariff=t, bessCapex=req.bessCapex))
            return r["kpi"]["equityIRR"] / 100
        for _ in range(100):
            m = (lo + hi) / 2
            if eq(m) < req.targetEquityIRR: lo = m
            else: hi = m
        return {"tariff": round((lo + hi) / 2, 4), "targetEquityIRR": req.targetEquityIRR}

    # --- physics endpoints: contract fixed, implementation lands S1–S3 ---
    @app.post("/v1/yield/run")
    def yield_run(payload: dict):
        raise HTTPException(status_code=501, detail="Physical yield engine (pvlib) — S1")

    @app.post("/v1/bess/dispatch")
    def bess_dispatch(payload: dict):
        raise HTTPException(status_code=501, detail="BESS dispatch/revenue — S2")

    @app.post("/v1/geo/analyze")
    def geo_analyze(payload: dict):
        raise HTTPException(status_code=501, detail="DEM/GSA sampling + set-algebra waterfall — S1/S5")

    @app.post("/v1/cost/detailed")
    def cost_detailed(payload: dict):
        raise HTTPException(status_code=501, detail="SI→foundation + cut/fill cost — S3/S4")
else:
    app = None  # deps not installed; module still imports for CI syntax checks


if __name__ == "__main__":
    # smoke without a server
    import json
    print(json.dumps(_run(FinanceRequest()), indent=2))
