/* ============================================================================
 * Online Solar Pack — STRUCTURAL ENGINE
 * ----------------------------------------------------------------------------
 *   1. windDesign(cfg)  — ground-mount racking/foundation wind action per
 *      MS 1553 (Code of Practice on Wind Loading; aligned to AS/NZS 1170.2):
 *      design wind pressure, net uplift on a module, per-foundation reaction,
 *      and a flag when uplift exceeds typical pile pull-out.
 *   2. fpvMooring(cfg)  — floating-PV mooring/freeboard per IEC TS 63265 /
 *      DNV-RP-0584: fetch-limited significant wave height, minimum freeboard
 *      (overwash), wind+wave horizontal load, mooring load per line, anchor type.
 *
 * Screening-grade transparent formulae — a detailed structural/mooring analysis
 * (EMT/CFD, site wind & bathymetry) is required at detailed design. An optional
 * cost uplift is provided but DEFAULTS to 0 (golden master untouched).
 * Runs in Node and the browser.
 * ==========================================================================*/
(function (global) {
  const RHO = 1.2; // kg/m³ air density

  // terrain-height multiplier Mz,cat at low (~3 m) solar height (AS/NZS 1170.2, approx)
  const MZ = { 'TC1': 1.00, 'TC2': 0.91, 'TC2.5': 0.87, 'TC3': 0.83 };

  function windDesign(cfg) {
    cfg = cfg || {};
    const V = cfg.basicWind || 33.5;          // m/s — MS 1553 Zone I (Zone II = 32.5)
    const tc = cfg.terrain || 'TC2';          // open terrain default
    const cpnet = cfg.cpnet || 1.5;           // net uplift coeff (interior ~1.5; edge rows ~2.0)
    const moduleArea = cfg.moduleArea || 3.107;
    const pilesPerTable = cfg.pilesPerTable || 4, modulesPerTable = cfg.modulesPerTable || 4;
    const pilePulloutKN = cfg.pilePulloutKN || 15; // typical driven-pile uplift capacity (screening)
    const Mz = MZ[tc] || 0.91;
    const Vdes = V * Mz;                      // Ms, Mt, Md = 1.0 (screening)
    const q = 0.5 * RHO * Vdes * Vdes;        // Pa (free-stream dynamic pressure)
    const pNet = q * cpnet;                   // Pa net uplift on module plane
    const upliftPerModuleKN = pNet * moduleArea / 1000;
    const upliftPerPileKN = upliftPerModuleKN * modulesPerTable / pilesPerTable;
    const flag = upliftPerPileKN > pilePulloutKN
      ? `Uplift ${upliftPerPileKN.toFixed(1)} kN/pile > ~${pilePulloutKN} kN typical pull-out — deepen/ballast piles or add helical anchors`
      : '';
    return { V, terrain: tc, Mz, Vdes: +Vdes.toFixed(1), q: +q.toFixed(0), pNetKPa: +(pNet / 1000).toFixed(2),
      upliftPerModuleKN: +upliftPerModuleKN.toFixed(2), upliftPerPileKN: +upliftPerPileKN.toFixed(1),
      cpnet, standard: 'MS 1553 (AS/NZS 1170.2)', flag };
  }

  // Screening mooring model: explicit wind drag on the tilted-panel frontal area
  // + mean wave-drift force from the fetch-limited sea + a depth (catenary) factor.
  // Sensitive to fetch, depth, tilt, coverage and wind. Detailed CFD/mooring analysis
  // (DNV-RP-0584) still required for design.
  function fpvMooring(cfg) {
    cfg = cfg || {};
    const V = cfg.windAt10 || 33.5;
    const fetchM = cfg.fetchM || 440;                 // pond fetch (m) ~ sqrt(water area)
    const waterRangeM = cfg.waterLevelRangeM != null ? cfg.waterLevelRangeM : 1.0;
    const depthM = cfg.depthM || 8;
    const fpvAc = cfg.fpvAc || 43, coverage = cfg.coverage || 0.6, tilt = cfg.tiltDeg || 10;
    const g = 9.81, RHO_W = 1000;
    const Hs = 0.0016 * Math.sqrt(g * fetchM / (V * V)) * (V * V / g); // SMB fetch-limited (∝ V·√F)
    const freeboardMinM = 0.5 * Hs + waterRangeM + 0.20;
    const areaM2 = fpvAc * 4046.856 * coverage;
    const shield = 0.35;  // interior rows shelter those behind (only front rows see full wind)
    const frontalM2 = areaM2 * Math.sin(tilt * Math.PI / 180) * shield; // effective projected frontal area
    const Cd = 1.3, Fwind = 0.5 * RHO * V * V * Cd * frontalM2;    // N — dominant term
    const widthM = Math.sqrt(areaM2);                             // exposed width facing wind
    const Fwave = 0.125 * RHO_W * g * Hs * Hs * widthM;           // N — mean wave-drift force
    const depthFactor = 1 + Math.max(0, depthM - 5) * 0.03;       // deeper water → higher line tension (catenary)
    const totalKN = (Fwind + Fwave) * depthFactor / 1000;
    const nLines = cfg.nLines || Math.max(8, Math.round(4 * widthM / 30)); // ~1 line / 30 m of perimeter
    const perLineKN = totalKN / nLines;
    const anchor = depthM > 6 ? 'Deadweight/gravity body or driven pile (deeper water)'
                              : 'Helical anchor to bed (shallow water)';
    const flag = Hs > 0.6 ? `Wave Hs ${Hs.toFixed(2)} m — overwash risk; raise freeboard / larger floats / break fetch` : '';
    return { V, fetchM, depthM, Hs: +Hs.toFixed(2), freeboardMinM: +freeboardMinM.toFixed(2),
      FwindKN: +(Fwind / 1000).toFixed(0), FwaveKN: +(Fwave / 1000).toFixed(0),
      perLineKN: +perLineKN.toFixed(0), nLines, anchor, waterRangeM,
      standard: 'IEC TS 63265 / DNV-RP-0584', flag,
      note: 'screening wind+wave+depth balance; detailed mooring/CFD analysis required' };
  }

  // optional indicative structural cost uplift (RM M/MWp) above baseline racking/mooring; default 0
  function structuralCostDelta(wind, fpv, mwpGround, mwpFpv) {
    let d = 0;
    if (wind && wind.flag) d += 0.04 * (mwpGround || 0);  // heavier ground foundations
    if (fpv && fpv.flag) d += 0.05 * (mwpFpv || 0);       // upgraded mooring/floats
    return d;
  }

  const API = { windDesign, fpvMooring, structuralCostDelta };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else global.SolarStructuralEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
