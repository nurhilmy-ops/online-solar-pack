/* ============================================================================
 * Online Solar Pack — CIVIL ENGINE (P0-3)
 * ----------------------------------------------------------------------------
 * Two physical models + a CostProvider for the core engine:
 *   1. recommendFoundation(si)  — pile / screw / ballast / raft from the soil
 *      investigation, per MS EN 1997 (Eurocode 7) / BS 8004, with an explicit
 *      peat / ex-mining (soft-ground) path. Returns a cost delta vs driven pile.
 *   2. cutFill(boundary, elevFn) — balanced-grade earthworks volumes from a DEM.
 *   3. makeCostProvider(cfg)     — capex = BASELINE + (earthworks delta) +
 *      (foundation delta). At Bota DEFAULTS (no Stage-3 data) both deltas are 0,
 *      so capex == baseline at every capacity → golden master holds. Earthworks
 *      and foundation move capex ONLY when real survey/SI data is supplied
 *      (the "indicative → bankable" Stage-3 transition).
 *
 * Runs in Node and the browser.
 * ==========================================================================*/
(function (global) {
  const ACRE = 4046.856;
  const CAPEX0 = 186.8063, BESS0 = 58.8, NOM = 75;
  const PVPER = (CAPEX0 - BESS0) / NOM;        // RM M/MWp (same as core engine baseline)
  const EARTHWORKS0 = 5.0;                     // RM M at Bota (= 294,000 m³)
  const EARTH_RATE = EARTHWORKS0 / 294000;     // RM M per m³ (≈ RM17/m³ blended balanced cut/fill)
  const GROUND_FRAC0 = 37 / 75;                // Bota ground share of MWp (rest is FPV)

  // ---- 1. Foundation decision (MS EN 1997 / BS 8004) ----
  // costPerMWpDelta = RM M per ground-MWp ABOVE the driven-pile baseline (pile = 0).
  function recommendFoundation(si) {
    si = si || {};
    const sptN = si.sptN, bearing = si.bearingKpa, peat = !!si.peat, uplift = si.upliftKpa || 0;
    const corro = (si.corrosivity || '').toUpperCase();
    const flags = [];
    let type, delta, rationale;
    if (peat || (sptN != null && sptN < 4) || (bearing != null && bearing < 75)) {
      type = 'Long screw/driven pile to competent stratum, or ballast/raft (soft ground)';
      delta = 0.28; // RM M/MWp — deep piles through peat or engineered raft are materially dearer
      rationale = 'Soft ground / peat: short driven piles are unsuitable (negative skin friction, long-term consolidation settlement). Pile through to a competent layer or use surface ballast/raft.';
      flags.push('PEAT/SOFT-GROUND — settlement & bearing risk; geotech sign-off required');
    } else if (sptN != null && sptN < 10) {
      type = 'Ground screw (helical)';
      delta = 0.06;
      rationale = 'Medium-dense soil: helical/ground screws give uplift capacity without concrete; faster install.';
    } else {
      type = 'Driven steel pile';
      delta = 0.0; // baseline (already embedded in the EPCC ground rate)
      rationale = 'Competent ground (SPT-N ≥ 10, bearing ≥ 150 kPa): driven steel pile is the cheapest compliant solution (baseline).';
    }
    if (uplift > 0 && type === 'Driven steel pile' && uplift > 30) flags.push('High uplift — verify pull-out / helical anchors');
    if (/ex-?min|tailing|slime|sand/.test((si.note || '') + (peat ? '' : ''))) flags.push('Ex-mining tailings — liquefaction/slope-stability check');
    if (corro === 'C4' || corro === 'C5') { delta += 0.03; flags.push('Corrosivity ' + corro + ' — add galvanising/sacrificial allowance (ISO 9223)'); }
    return { type, costPerMWpDelta: delta, flags, rationale, standard: 'MS EN 1997 (Eurocode 7) / BS 8004' };
  }

  // ---- 2. Cut/fill from a DEM (balanced level grade at mean elevation) ----
  function pip(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1]; if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) c = !c; } return c; }
  function cutFill(boundary, elevFn, opts) {
    opts = opts || {}; const sp = opts.spacingM || 10, topsoilM = opts.topsoilM || 0.15;
    let bb = [1e9, 1e9, -1e9, -1e9]; boundary.forEach(p => { bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); });
    const mlat = (bb[1] + bb[3]) / 2, kx = 111320 * Math.cos(mlat * Math.PI / 180), ky = 110540;
    const dLon = sp / kx, dLat = sp / ky, nx = Math.ceil((bb[2] - bb[0]) / dLon) + 1, ny = Math.ceil((bb[3] - bb[1]) / dLat) + 1;
    const cell = sp * sp; let zs = [], pts = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const lon = bb[0] + i * dLon, lat = bb[1] + j * dLat; if (!pip([lon, lat], boundary)) continue; const xm = i * sp, ym = j * sp; const z = elevFn(lat, lon, xm, ym); zs.push(z); }
    if (!zs.length) return { cutM3: 0, fillM3: 0, netM3: 0, haulM3: 0, topsoilM3: 0, designZ: 0, areaM2: 0 };
    const designZ = zs.reduce((a, b) => a + b, 0) / zs.length;        // balanced level grade
    let cut = 0, fill = 0; zs.forEach(z => { const d = z - designZ; if (d > 0) cut += d * cell; else fill += -d * cell; });
    const areaM2 = zs.length * cell;
    return { cutM3: cut, fillM3: fill, netM3: cut - fill, haulM3: Math.min(cut, fill), topsoilM3: areaM2 * topsoilM, designZ, areaM2 };
  }
  function earthworksCost(volumeM3) { return volumeM3 * EARTH_RATE; } // RM M

  // ---- 3. CostProvider (golden-master-safe) ----
  // cfg: { cutFillVolumeM3?, foundation?:{...recommendFoundation result or {costPerMWpDelta}} }
  function makeCostProvider(cfg) {
    cfg = cfg || {};
    return function (ctx) {
      const baseline = ctx.bess + PVPER * ctx.cap;                 // identical to core baseline
      const earthBaseline = EARTHWORKS0 * (ctx.cap / NOM);
      let deltaEarth = 0, deltaFound = 0;
      if (cfg.cutFillVolumeM3 != null) deltaEarth = earthworksCost(cfg.cutFillVolumeM3) - earthBaseline;
      if (cfg.foundation && cfg.foundation.costPerMWpDelta) deltaFound = cfg.foundation.costPerMWpDelta * (ctx.cap * GROUND_FRAC0);
      const capex = baseline + deltaEarth + deltaFound;
      // display decomposition (illustrative; reconciles to baseline at defaults)
      const pvEpcc = (1.596 * (38 / 75) + 1.260 * (37 / 75)) * ctx.cap;
      const lines = [
        { name: 'EPCC — PV (FPV+ground)', rm: +pvEpcc.toFixed(2) },
        { name: 'BESS (user input)', rm: +ctx.bess.toFixed(2) },
        { name: 'Earthworks', rm: +(earthBaseline + deltaEarth).toFixed(2) },
        { name: 'Foundation delta vs pile', rm: +deltaFound.toFixed(2) },
        { name: 'Contingency + IDC + balance', rm: +(capex - pvEpcc - ctx.bess - (earthBaseline + deltaEarth) - deltaFound).toFixed(2) },
      ];
      return { capex, lines, deltaEarth, deltaFound, _provider: 'civil' };
    };
  }

  const API = { recommendFoundation, cutFill, earthworksCost, makeCostProvider, EARTH_RATE, EARTHWORKS0 };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else global.SolarCivilEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
