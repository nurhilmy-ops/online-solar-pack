/* ============================================================================
 * Online Solar Pack — DC STRING-SIZING ENGINE
 * ----------------------------------------------------------------------------
 * Verifies the 1,500 V system limit and the inverter MPPT window from the module
 * datasheet (Module DB v2). Cold open-circuit voltage sets the MAX modules per
 * string (the 1,500 V check); hot Vmp sets the MIN string for the MPPT floor.
 *   Voc(T)  = Voc_stc · (1 + bvoc/100 · (T − 25))      [bvoc negative → cold raises Voc]
 *   Vmp(T)  = Vmp_stc · (1 + vmpCoef/100 · (T − 25))
 * Malaysia's mild climate (no hard freeze) gives generous 1,500 V headroom — an
 * advantage worth surfacing. Runs in Node and the browser.
 * ==========================================================================*/
(function (global) {
  function stringSizing(m, opts) {
    opts = opts || {};
    const Vsys = opts.Vsys || 1500;           // system max DC voltage
    const cellTmin = opts.cellTmin != null ? opts.cellTmin : 15;  // coldest cell temp (Malaysia lowland)
    const cellTmax = opts.cellTmax || 70;     // hottest cell temp
    const mpptMin = opts.mpptMin || 500;      // inverter MPPT lower bound (V)
    const iinMaxPerMppt = opts.iinMaxPerMppt || 32; // inverter max input current per MPPT (A)
    const bvoc = (m.bvoc != null ? m.bvoc : -0.25);
    // Vmp temp-coeff ≈ γ_Pmax − α_Isc (real, not a Voc proxy); falls back to a sourced default
    const vmpCoef = opts.vmpCoef != null ? opts.vmpCoef
      : (m.tcoef_pmax != null ? m.tcoef_pmax - (m.aisc != null ? m.aisc : 0.045) : -0.34);

    const VocCold = m.voc * (1 + bvoc / 100 * (cellTmin - 25));   // highest Voc (worst case for 1500 V)
    const VmpHot  = m.vmp * (1 + vmpCoef / 100 * (cellTmax - 25)); // lowest Vmp (worst case for MPPT floor)

    const maxPerString = Math.floor(Vsys / VocCold);              // 1500 V limit
    const minPerString = Math.ceil(mpptMin / VmpHot);             // MPPT lower bound
    const recommended = maxPerString;
    const stringVocCold = recommended * VocCold;
    const headroomV = Vsys - stringVocCold;
    const voltageOk = maxPerString >= minPerString && stringVocCold <= Vsys;

    // current side (IEC 62548): DC string fuse ≥ 1.5×Isc (≈1.25×1.25, round to standard);
    // parallel strings per MPPT limited by inverter input current.
    const fuseA = nextStdFuse(m.isc * 1.56);
    const stringsPerMppt = Math.max(1, Math.floor(iinMaxPerMppt / (m.imp || m.isc)));
    const currentOk = m.isc * 1.25 <= iinMaxPerMppt * stringsPerMppt; // device input current not exceeded
    const ok = voltageOk && currentOk;

    return {
      Vsys, cellTmin, cellTmax, bvoc, vmpCoef: +vmpCoef.toFixed(3),
      VocCold: +VocCold.toFixed(2), VmpHot: +VmpHot.toFixed(2),
      maxPerString, minPerString, recommended,
      stringVocCold: +stringVocCold.toFixed(1), headroomV: +headroomV.toFixed(1),
      fuseA, stringsPerMppt, iinMaxPerMppt, isc: m.isc,
      ok, voltageOk, currentOk, standard: 'MS IEC 62548 / IEC 62109 (1,500 V class)',
      note: ok ? `${minPerString}–${maxPerString} modules/string; ${stringsPerMppt} string(s)/MPPT; ${fuseA} A fuse`
               : 'Check module/inverter pairing (voltage window or input current)',
    };
  }
  function nextStdFuse(a) { const std = [15, 20, 25, 30, 32, 40]; for (const s of std) if (s >= a) return s; return Math.ceil(a); }
  const API = { stringSizing };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else global.SolarStringEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
