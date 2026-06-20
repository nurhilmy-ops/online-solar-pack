/* ============================================================================
 * Online Solar Pack — GEOMETRY ENGINE (area accounting + EIA trigger)
 * ----------------------------------------------------------------------------
 * Fixes the additive area waterfall (which double-counted overlapping setback /
 * slope / exclusion / water) with a RASTER pass that assigns each cell to
 * exactly ONE bucket, in priority order:
 *     water (FPV)  >  excluded feature (+buffer)  >  20 m setback (true
 *     distance-to-boundary)  >  slope >10°  >  usable ground.
 * The buckets therefore SUM TO GROSS — a reconcilable waterfall — and the
 * setback is a genuine negative buffer (point-to-edge distance), not a
 * centroid-scale approximation.
 *
 * eiaTrigger() evaluates the EQ (Prescribed Activities)(EIA) Order 2015 land-
 * clearing test against the COMPUTED cleared area (not gross).
 * Runs in Node and the browser.
 * ==========================================================================*/
(function (global) {
  const ACRE = 4046.856;
  function pip(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1]; if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) c = !c; } return c; }
  function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / ((dx * dx + dy * dy) || 1))); return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)); }
  function distToRingM(pt, ring, kx, ky) { let d = 1e9; for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; d = Math.min(d, segDist(pt[0] * kx, pt[1] * ky, ring[i][0] * kx, ring[i][1] * ky, ring[j][0] * kx, ring[j][1] * ky)); } return d; }
  function inAny(pt, polys) { for (const p of polys) if (pip(pt, p)) return true; return false; }

  function rasterAreas(boundary, features, opts) {
    opts = opts || {};
    const sp = opts.spacingM || 20, setbackM = opts.setbackM || 20, exclBufM = opts.excludeBufferM != null ? opts.excludeBufferM : 20;
    const isSteep = opts.isSteep || (() => false);
    features = features || [];
    const ml = boundary.reduce((s, c) => s + c[1], 0) / boundary.length, kx = 111320 * Math.cos(ml * Math.PI / 180), ky = 110540;
    let bb = [1e9, 1e9, -1e9, -1e9]; boundary.forEach(p => { bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); });
    const dLon = sp / kx, dLat = sp / ky, cellAc = sp * sp / ACRE;
    const waterF = features.filter(f => f.kind === 'water'), exclF = features.filter(f => f.kind !== 'water' && f.kind !== 'ground');
    const b = { setback: 0, slope: 0, exclude: 0, water: 0, ground: 0, gross: 0 };
    for (let lat = bb[1]; lat <= bb[3]; lat += dLat) for (let lon = bb[0]; lon <= bb[2]; lon += dLon) {
      const pt = [lon, lat];
      if (!pip(pt, boundary)) continue;
      b.gross += cellAc;
      if (waterF.some(f => pip(pt, f.coords))) { b.water += cellAc; continue; }
      if (exclF.some(f => pip(pt, f.coords) || distToRingM(pt, f.coords, kx, ky) < exclBufM)) { b.exclude += cellAc; continue; }
      if (distToRingM(pt, boundary, kx, ky) < setbackM) { b.setback += cellAc; continue; }       // true negative buffer
      if (isSteep(lon, lat)) { b.slope += cellAc; continue; }
      b.ground += cellAc;
    }
    const sum = b.setback + b.slope + b.exclude + b.water + b.ground;
    return { gross: b.gross, setbackAc: b.setback, slopeAc: b.slope, exclAc: b.exclude, waterAc: b.water,
      groundUsableAc: b.ground, fpvUsableAc: b.water * 0.90,
      reconciles: Math.abs(sum - b.gross) < 1e-6, spacingM: sp };
  }

  function eiaTrigger(clearedHa, opts) {
    opts = opts || {}; const thr = opts.thresholdHa || 50; const sensitive = !!opts.sensitive; const reasons = [];
    let triggered = false;
    if (clearedHa >= thr) { triggered = true; reasons.push(`Land clearing ${clearedHa.toFixed(1)} ha ≥ ${thr} ha`); }
    if (sensitive) { triggered = true; reasons.push('Within/adjacent environmentally-sensitive area'); }
    return { triggered, thresholdHa: thr, clearedHa: +clearedHa.toFixed(1),
      level: triggered ? 'EIA required (DOE)' : 'Below trigger — EMP/PEA likely; confirm with DOE',
      reasons, standard: 'EQ (Prescribed Activities)(EIA) Order 2015' };
  }

  const API = { rasterAreas, eiaTrigger, pip, inAny, distToRingM };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else global.SolarGeomEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
