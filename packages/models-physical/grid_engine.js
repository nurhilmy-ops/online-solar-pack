/* ============================================================================
 * Online Solar Pack — GRID CONNECTION ENGINE
 * ----------------------------------------------------------------------------
 *   1. recommendVoltage(mwAC)   — connection voltage tier from export capacity,
 *      per ST LSS guideline (≥30 MWac → transmission) & TNB ESAH (33 kV ≈ 5–25 MVA).
 *   2. connectionCost(cfg)       — indicative interconnection capex: line (RM/km
 *      by voltage & OHL/UG) + switchyard/step-up bay + TNB fees.
 *   3. gridCodeChecklist(cfg)    — Malaysian Grid Code obligations to demonstrate
 *      (reactive 0.85 lag–0.95 lead PF, ±5% V, 49.5–50.5 Hz, LVRT/FRT, harmonics
 *      IEC 61000, SCADA/telemetry). A checklist, not a computed pass/fail —
 *      compliance is proven by load-flow/EMT study at detailed design.
 *
 * Grid cost is, by default, treated as EMBEDDED in the EPCC turnkey (0 capex
 * delta) so the golden master is untouched; the estimate can be added explicitly
 * (e.g. a longer line than the turnkey assumes).
 * Runs in Node and the browser.
 * ==========================================================================*/
(function (global) {
  function recommendVoltage(mwAC) {
    if (mwAC < 5)   return { kV: 11,  tier: 'distribution', why: '<5 MWac — 11 kV distribution feeder.' };
    if (mwAC < 30)  return { kV: 33,  tier: 'distribution', why: '5–<30 MWac — 33 kV distribution (TNB ESAH 5–25 MVA → 33 kV; ST LSS <30 MW is distribution-connected).' };
    if (mwAC < 250) return { kV: 132, tier: 'transmission', why: '≥30 MWac connects to the transmission network (ST LSS guideline); 132 kV sub-transmission.' };
    return { kV: 275, tier: 'transmission', why: 'Very large export — 275 kV transmission.' };
  }

  // indicative RM M; figures are screening-grade and to be replaced by a TNB connection study
  function connectionCost(cfg) {
    cfg = cfg || {}; const kV = cfg.kV || 132, distanceKm = cfg.distanceKm != null ? cfg.distanceKm : 0.8, route = cfg.route || 'OHL';
    const lineRate = kV >= 275 ? (route === 'UG' ? 8.0 : 3.0)
                   : kV >= 132 ? (route === 'UG' ? 5.0 : 1.8)
                   : kV >= 33  ? (route === 'UG' ? 2.5 : 0.9) : 1.2;     // RM M/km
    const bay = kV >= 275 ? 22 : kV >= 132 ? 14 : kV >= 33 ? 4 : 1.5;    // switchyard + step-up + protection (RM M)
    const tnbFees = kV >= 132 ? 3 : 1;                                   // indicative connection charges (RM M)
    const line = lineRate * distanceKm;
    return { kV, distanceKm, route, lineRate, line: +line.toFixed(2), bay, tnbFees, total: +(line + bay + tnbFees).toFixed(2) };
  }

  function gridCodeChecklist(cfg) {
    cfg = cfg || {}; const kV = cfg.kV || 132, bess = !!cfg.hasBESS;
    return [
      { item: 'Reactive capability (POC)', req: '0.85 lag – 0.95 lead power factor at rated output', note: bess ? 'inverter Q + BESS/PCS; STATCOM if short' : 'inverter Q range; STATCOM may be required' },
      { item: 'Voltage operating range', req: '±5% at ' + kV + ' kV (Grid Code)', note: 'AVR/voltage-droop control' },
      { item: 'Frequency range', req: '49.5–50.5 Hz continuous; defined trip/ROCOF limits', note: 'PPC frequency response' },
      { item: 'Fault ride-through (LVRT/FRT)', req: 'ride-through per MGC voltage–time curve', note: bess ? 'BESS/grid-forming assists ride-through' : 'inverter FRT mode mandatory' },
      { item: 'Harmonics / power quality', req: 'THD limits per IEC 61000-3-6 / MS at POC', note: 'harmonic study + filters if needed' },
      { item: 'Telemetry / SCADA', req: 'PPC + RTU to Grid System Operator (IEC 60870-5 / IEC 61850)', note: 'metering & dispatch interface' },
    ];
  }

  const API = { recommendVoltage, connectionCost, gridCodeChecklist };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else global.SolarGridEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
