/* ============================================================================
 * Online Solar Pack — CORE FINANCIAL ENGINE (canonical, extracted in S0)
 * ----------------------------------------------------------------------------
 * This is the single source of truth for the financial engine, lifted from the
 * prototype's inlined engine (engine_browser.js) WITHOUT behavioural change and
 * fitted with the S0 PROVIDER SEAM so physical models (yield, cost, BESS
 * revenue) can be swapped in later as calibrated alternatives — never as edits
 * to the reconciled cashflow math.
 *
 * Golden master: at the Bota inputs with the default (baseline) providers, this
 * reproduces the workbook reconciliation exactly (Mode 1 eq IRR 10.02%, Mode 2
 * 7.26%, etc.). See /test/test_parity.* and engine/test_golden_master.py.
 *
 * Runs in Node (module.exports) and the browser (window.SolarEngineCore).
 * ==========================================================================*/
(function (global) {
  // ---- reconciled constants (identical to engine_browser.js) ----
  const A = {
    life: 21, tenor: 21, gearing: 0.80, taxRate: 0.24, pioneer: 5, gitaStart: 6, gitaEnd: 13,
    wacc: 0.0544, ke: 0.12,
    NOM: 75, CAPEX0: 186.8063, BESS: 58.8, P50_0: 96.0, OPEX0: 5.18340, DSRA0: 5.8281,
    PREDEV: 14.0, GITA0: 70.2, CAPEXBASE0: 179.6214,
    lid: 0.012, deg: 0.007,
    aug: { 5: 3.36, 10: 8.4, 15: 10.08, 20: 5.04 },
    restore: { 5: 0.01, 10: 0.025, 15: 0.035, 20: 0.015 },
    opexEsc: 0.025, mra: 1.0,
  };
  const PVPER = (A.CAPEX0 - A.BESS) / A.NOM; // RM M per MWp (PV+BoS+IDC portion)

  // ---- math helpers ----
  function npv(r, cf) { let s = 0; for (let i = 0; i < cf.length; i++) s += cf[i] / Math.pow(1 + r, i + 1); return s; }
  function irr(cf) {
    let lo = -0.9999, hi = 10.0; const f = r => cf.reduce((s, v, i) => s + v / Math.pow(1 + r, i), 0);
    let flo = f(lo), fhi = f(hi); if (flo * fhi > 0) return NaN;
    for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2, fm = f(m); if (Math.abs(fm) < 1e-9) return m; if (flo * fm < 0) { hi = m; } else { lo = m; flo = fm; } }
    return (lo + hi) / 2;
  }
  function energyArr(p50) { const o = []; let prev = p50; for (let t = 1; t <= A.life; t++) { const pre = (t === 1) ? p50 * (1 - A.lid) : prev * (1 - A.deg); const up = pre * (A.restore[t] || 0); const net = pre + up; o.push(net); prev = net; } return o; }
  function opexArr(base) { const o = []; for (let t = 1; t <= A.life; t++) o.push(base * Math.pow(1 + A.opexEsc, t - 1)); return o; }
  function mraAug() { const o = []; let open = 0; for (let t = 1; t <= A.life; t++) { const cost = A.aug[t] || 0, avail = open + A.mra, used = Math.min(cost, avail); o.push(Math.max(0, cost - used)); open = Math.max(0, open + A.mra - used); } return o; }
  function annuity(debt, rate) { const n = A.tenor, ds = debt * rate * Math.pow(1 + rate, n) / (Math.pow(1 + rate, n) - 1); const I = [], P = [], B = []; let bal = debt; for (let t = 1; t <= A.life; t++) { const i = bal * rate, p = Math.max(0, ds - i); I.push(i); P.push(p); bal = Math.max(0, bal - p); B.push(bal); } return { ds, I, P, B }; }
  function taxSimplified(eb, interest, depr, gitaAnnual) { const o = []; for (let t = 1; t <= A.life; t++) { const ebt = eb[t - 1] - interest[t - 1] - depr, gita = (t > A.pioneer && t >= A.gitaStart && t <= A.gitaEnd) ? gitaAnnual : 0; o.push(t <= A.pioneer ? 0 : Math.max(0, ebt - gita) * A.taxRate); } return o; }
  function taxWaterfall(eb, scaleC) {
    const ia = 0.20, aa = 0.14, cap = 0.70, bat = 58.8 * scaleC, gen = (166.068 + 5.0 + 8.5534 - 58.8) * scaleC, hard = (166.068 + 5.0 + 8.5534) * scaleC, gita = A.GITA0 * scaleC;
    function pool(qe) { let bal = qe; const o = []; for (let t = 1; t <= A.life; t++) { const ia_t = (t === 1) ? qe * ia : 0, aa_t = Math.min(qe * aa, Math.max(0, bal - ia_t)); o.push(ia_t + aa_t); bal = Math.max(0, bal - ia_t - aa_t); } return o; }
    const g = pool(gen), b = pool(bat), o = []; let gbf = 0;
    for (let t = 1; t <= A.life; t++) { const intr = (t <= A.tenor) ? (hard * 0.8) * (1 - (t - 1) / A.tenor) * 0.05 : 0, adj = eb[t - 1] - intr, ca = g[t - 1] + b[t - 1], uca = Math.min(Math.max(adj, 0), ca), stat = Math.max(0, adj - uca); const add = (t === A.pioneer + 1) ? gita : 0, avail = gbf + add, used = (t > A.pioneer) ? Math.min(avail, stat * cap) : 0; gbf = avail - used; o.push(t <= A.pioneer ? 0 : Math.max(0, stat - used) * A.taxRate); }
    return o;
  }
  function sculpt(cfads, rate, capexBase, target, tail) {
    target = target || 1.40; tail = tail || 5; const amort = A.tenor - tail, ds = [];
    for (let t = 0; t < A.tenor; t++) ds.push((t + 1) <= amort ? cfads[t] / target : 0);
    const debt = Math.min(npv(rate, ds.slice(0, amort)), A.gearing * capexBase), dsraF = ds[0] * 6 / 12, I = [], P = [], B = [], dscr = []; let bal = debt;
    for (let t = 0; t < A.tenor; t++) { const i = ((t + 1) <= amort) ? bal * rate : 0, p = ((t + 1) <= amort) ? ds[t] - i : 0; bal = Math.max(0, bal - p); I.push(i); P.push(p); B.push(bal); dscr.push(ds[t] ? cfads[t] / ds[t] : 0); }
    return { debt, dsraF, ds, I, P, B, dscr, amort };
  }

  /* ==========================================================================
   * PROVIDER SEAM (S0)
   * Each provider is a pure function (ctx) -> result. Baseline impls reproduce
   * the workbook-reconciled numbers exactly. Physical impls (S1+) plug in here.
   * ctx = { cap, scaleE, scaleC, bess, tariff }
   * ------------------------------------------------------------------------*/
  /** @typedef {{energy:number[], p50:number, p90:(number|null), lossStack:(object[]|null)}} YieldResult */
  /** @typedef {{capex:number, lines:(object[]|null)}} CostResult */
  /** @typedef {{annual:number[]}} BessRevenueResult */

  const baselineYieldProvider = (ctx) => {
    const energy = energyArr(A.P50_0 * ctx.scaleE);
    return { energy, p50: energy.reduce((s, v) => s + v, 0), p90: null, lossStack: null, _provider: 'baseline' };
  };
  const baselineCostProvider = (ctx) => ({ capex: ctx.bess + PVPER * ctx.cap, lines: null, _provider: 'baseline' });
  const baselineBessRevenueProvider = (ctx) => ({ annual: new Array(A.life).fill(0), _provider: 'baseline' });

  const PROVIDERS = { yield: baselineYieldProvider, cost: baselineCostProvider, bessRevenue: baselineBessRevenueProvider };

  /* ==========================================================================
   * ENGINE
   * tog  = { sukuk:'flat'|'tranch', fin:'annuity'|'sculpt', tax:'simpl'|'wfall' }
   * opts = { capacityMWp, tariff, bessCapex, providers? }
   * ------------------------------------------------------------------------*/
  function run(tog, opts) {
    opts = opts || {};
    const cap = opts.capacityMWp || A.NOM;
    const tariff = (opts.tariff != null) ? opts.tariff : 0.28;
    const bess = (opts.bessCapex != null) ? opts.bessCapex : A.BESS;
    const P = Object.assign({}, PROVIDERS, opts.providers || {});

    // ctx for providers
    const capexProbe = bess + PVPER * cap;            // baseline capex for scaleC
    const ctx = { cap, scaleE: cap / A.NOM, scaleC: capexProbe / A.CAPEX0, bess, tariff };

    // providers -> the three scalars/arrays the engine consumes
    const Y = P.yield(ctx), C = P.cost(ctx), BR = P.bessRevenue(ctx);
    // convenience opts (used by the single-file UI; equivalent to physical providers)
    const eScale = (opts.energyScale != null) ? opts.energyScale : 1;
    const capex = C.capex + (opts.capexDelta || 0), scaleC = capex / A.CAPEX0, en = Y.energy.map(e => e * eScale);
    const depr = capex / A.tenor, opexBase = A.OPEX0 * ctx.scaleE, gitaAnnual = (A.GITA0 * scaleC) / 8;
    const debt = capex * A.gearing, eq = capex * (1 - A.gearing);
    const dsra = A.DSRA0 * scaleC, addEquity = A.PREDEV + dsra, eqY0 = -(eq + addEquity);
    const rate = tog.sukuk === 'tranch' ? 0.0584 : 0.05;

    const rev = en.map((e, i) => e * tariff + (BR.annual[i] || 0));
    const ox = opexArr(opexBase), eb = en.map((_, i) => rev[i] - ox[i]);
    const ann = annuity(debt, rate);
    const tax = (tog.tax === 'wfall') ? taxWaterfall(eb, scaleC) : taxSimplified(eb, ann.I, depr, gitaAnnual);
    const cfads = eb.map((e, i) => e - tax[i]);
    const aug = mraAug();
    let ds, B, dscr, relYr, dsraAmt;
    if (tog.fin === 'sculpt') { const s = sculpt(cfads, rate, A.CAPEXBASE0 * scaleC); ds = s.ds; B = s.B; dscr = s.dscr; relYr = s.amort; dsraAmt = s.dsraF; }
    else { ds = Array(A.life).fill(ann.ds); B = ann.B; dscr = cfads.map(c => c / ann.ds); relYr = A.tenor; dsraAmt = dsra; }
    const fcfe = [], cum = []; let c = 0;
    for (let t = 1; t <= A.life; t++) { const rel = (t === relYr) ? dsraAmt : 0, f = cfads[t - 1] - ds[t - 1] - A.mra - aug[t - 1] + rel; fcfe.push(f); c += f; cum.push(c); }
    const dA = dscr.filter((d, i) => ds[i] > 0);
    return {
      capex, capacityMWp: cap, energy: en, fcfe, dscr, ds, debt: B, cum, equity: eq + addEquity,
      provenance: { yield: Y._provider, cost: C._provider, bessRevenue: BR._provider, engine: 'core-1.0' },
      kpi: {
        eq: irr([eqY0].concat(fcfe)) * 100, pr: irr([-capex].concat(cfads)) * 100, dscr: Math.min.apply(null, dA),
        npv: npv(A.ke, fcfe.slice(0, 20)) + eqY0, moic: fcfe.reduce((s, v) => s + Math.max(0, v), 0) / (eq + addEquity),
        tax: tax.reduce((s, v) => s + v, 0), capex,
        payback: (function () { let cc = 0; for (let t = 0; t < A.life; t++) { cc += fcfe[t]; if (cc > (eq + addEquity)) return t + 1; } return null; })(),
      },
    };
  }

  function solveTariff(target, opts) {
    opts = opts || {}; const tog = opts.tog || { sukuk: 'tranch', fin: 'sculpt', tax: 'wfall' };
    let lo = 0.05, hi = 1.5; const f = t => { const v = run(tog, { capacityMWp: opts.capacityMWp, tariff: t, bessCapex: opts.bessCapex, providers: opts.providers }).kpi.eq / 100; return (v === v ? v : -0.99) - target; };
    if (f(lo) > 0) return lo; if (f(hi) < 0) return hi;
    for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; } return (lo + hi) / 2;
  }

  const API = {
    run, solveTariff,
    constants: A,
    providers: { baselineYieldProvider, baselineCostProvider, baselineBessRevenueProvider, registry: PROVIDERS },
    TOGGLES: (function () { const r = []; for (const s of ['flat', 'tranch']) for (const f of ['annuity', 'sculpt']) for (const t of ['simpl', 'wfall']) r.push({ sukuk: s, fin: f, tax: t }); return r; })(),
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else global.SolarEngineCore = API;
})(typeof window !== 'undefined' ? window : globalThis);
