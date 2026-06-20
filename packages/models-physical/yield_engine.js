/* ============================================================================
 * Online Solar Pack — PHYSICAL YIELD ENGINE (S1)
 * ----------------------------------------------------------------------------
 * Transparent, sensitisable loss-stack model producing P50 / P90 / P75 and a
 * full loss waterfall — the opposite of a single flat PR. Plugs into the core
 * engine via the YieldProvider seam (packages/core-engine).
 *
 * CALIBRATION (golden-master safe): the named losses are decomposed; a single
 * frozen "reconciliation residual" (computed once at the Bota DEFAULTS) pins the
 * default specific yield to 1280 kWh/kWp = the workbook P50 of 96 GWh / 75 MWp.
 * So with default inputs the physical provider returns EXACTLY the baseline
 * energy array (golden master holds). Change any loss / GHI / bifaciality and
 * P50 moves physically around that anchor.
 *
 * NOTE: this is the transparent loss-stack model the dev plan specified. An
 * hourly pvlib/PVGIS engine is the future cross-check/oracle (S1.5), wired
 * behind the same provider interface.
 *
 * Runs in Node and the browser.
 * ==========================================================================*/
(function (global) {
  // degradation/augmentation shape — MUST match core-engine (energyArr)
  const LIFE = 21, LID = 0.012, DEG = 0.007;
  const RESTORE = { 5: 0.01, 10: 0.025, 15: 0.035, 20: 0.015 };
  function energyArr(p50_0) {
    const o = []; let prev = p50_0;
    for (let t = 1; t <= LIFE; t++) { const pre = (t === 1) ? p50_0 * (1 - LID) : prev * (1 - DEG); const up = pre * (RESTORE[t] || 0); const net = pre + up; o.push(net); prev = net; }
    return o;
  }

  // --- default configuration (sourced/typical for a tropical, ~4°N site) ---
  const DEFAULTS = {
    ghi: 1812,            // kWh/m²/yr  (GSA, Seri Iskandar)
    tilt: 10,             // deg (near-optimal & self-cleaning at 4°N)
    dcac: 1.5,            // DC/AC ratio (drives clipping)
    bifaciality: 0,       // 0 = treat as mono-equivalent (conservative default → golden master)
    albedo: 0.10,         // ground ~0.20, water ~0.06–0.10
    losses: {             // each a fractional loss (gain for transposition/bifacial)
      transpositionGain: 0.01,  // POA vs GHI at low tilt
      temperature: 0.10,        // hot tropical cell temps (Tcell ~55–65°C)
      soiling: 0.03,
      mismatch: 0.02,
      iam: 0.02,                // incidence-angle reflection
      dcWiring: 0.02,
      inverter: 0.025,
      acWiring: 0.015,          // AC + transformer
      clipping: 0.03,           // inverter clipping at DC/AC 1.5
      availability: 0.02,
    },
    sigma: 0.0552,        // total yield uncertainty (quadrature; see below)
    targetSpecYield: 1280,// kWh/kWp/yr = workbook 96 GWh / 75 MWp  (calibration anchor)
  };

  function bifGain(cfg) { return cfg.bifaciality > 0 ? cfg.bifaciality * cfg.albedo * 0.85 : 0; } // rear-side, shade-adjusted

  // PR relative to GHI from the NAMED losses only (pre-reconciliation-residual)
  function prNamed(cfg) {
    const L = cfg.losses;
    return (1 + L.transpositionGain) * (1 - L.temperature) * (1 - L.soiling) * (1 - L.mismatch) *
           (1 - L.iam) * (1 - L.dcWiring) * (1 - L.inverter) * (1 - L.acWiring) * (1 - L.clipping) *
           (1 - L.availability) * (1 + bifGain(cfg));
  }

  // freeze the reconciliation residual ONCE, from the defaults
  const RESIDUAL = DEFAULTS.targetSpecYield / (DEFAULTS.ghi * prNamed(DEFAULTS));

  function merge(cfg) { cfg = cfg || {}; return Object.assign({}, DEFAULTS, cfg, { losses: Object.assign({}, DEFAULTS.losses, cfg.losses || {}) }); }

  /** Full yield computation for a configuration. */
  function computeYield(cfgIn) {
    const cfg = merge(cfgIn);
    const pr = prNamed(cfg);
    const specYield = cfg.ghi * pr * RESIDUAL;      // kWh/kWp/yr (P50, year-0)
    const prEff = specYield / cfg.ghi;              // effective PR vs GHI (incl. residual)
    const sigma = cfg.sigma;
    const p90Frac = 1 - 1.282 * sigma;              // one-tail 90% exceedance (normal)
    const p75Frac = 1 - 0.6745 * sigma;
    // loss waterfall (relative to GHI=100%), for the report
    const L = cfg.losses;
    const waterfall = [
      { name: 'GHI (resource)', pct: 100 },
      { name: 'Transposition (tilt)', pct: +(L.transpositionGain * 100).toFixed(1) },
      { name: 'Temperature', pct: -(L.temperature * 100).toFixed(1) },
      { name: 'Clipping (DC/AC ' + cfg.dcac + ')', pct: -(L.clipping * 100).toFixed(1) },
      { name: 'Soiling', pct: -(L.soiling * 100).toFixed(1) },
      { name: 'Mismatch', pct: -(L.mismatch * 100).toFixed(1) },
      { name: 'IAM (reflection)', pct: -(L.iam * 100).toFixed(1) },
      { name: 'DC wiring', pct: -(L.dcWiring * 100).toFixed(1) },
      { name: 'Inverter', pct: -(L.inverter * 100).toFixed(1) },
      { name: 'AC wiring + transformer', pct: -(L.acWiring * 100).toFixed(1) },
      { name: 'Availability', pct: -(L.availability * 100).toFixed(1) },
      { name: 'Bifacial gain', pct: +(bifGain(cfg) * 100).toFixed(1) },
      { name: 'Reconciliation residual (curtailment/other)', pct: -((1 - RESIDUAL) * 100).toFixed(1) },
    ];
    return { specYield, prEff, sigma, p90Frac, p75Frac, residual: RESIDUAL, lossStack: waterfall, cfg };
  }

  /** Build a YieldProvider for the core engine. exceedance: 'P50'|'P90'|'P75'. */
  function makeYieldProvider(cfgIn, exceedance) {
    const y = computeYield(cfgIn);
    const frac = exceedance === 'P90' ? y.p90Frac : exceedance === 'P75' ? y.p75Frac : 1.0;
    return function (ctx) {
      const p50_0 = y.specYield * ctx.cap / 1000;          // GWh year-0 at this capacity
      const energy = energyArr(p50_0 * frac);
      return {
        energy,
        p50: energy.reduce((s, v) => s + v, 0),
        p90: exceedance === 'P90' ? energy.reduce((s, v) => s + v, 0) : null,
        lossStack: y.lossStack, specYield: y.specYield, prEff: y.prEff,
        _provider: 'physical' + (exceedance && exceedance !== 'P50' ? '/' + exceedance : ''),
      };
    };
  }

  const API = { computeYield, makeYieldProvider, energyArr, DEFAULTS, RESIDUAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else global.SolarYieldEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
