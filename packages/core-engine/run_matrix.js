/* CI helper: dump the canonical 8-toggle KPI matrix (at Bota base, 75 MWp) as JSON,
   plus a core-vs-browser identity check. Consumed by /test/test_parity.py. */
const core = require('./engine.core.js');
let brow = null; try { brow = require('../../engine/engine_browser.js'); } catch (e) {}

const out = { base: { capacityMWp: 75 }, matrix: {}, coreEqualsBrowser: null };
for (const t of core.TOGGLES) {
  const key = [t.sukuk, t.fin, t.tax].join('/');
  const r = core.run(t, { capacityMWp: 75 });
  out.matrix[key] = { eq: r.kpi.eq, pr: r.kpi.pr, dscr: r.kpi.dscr, npv: r.kpi.npv, moic: r.kpi.moic, tax: r.kpi.tax };
}
// reconciled cross-checks for JS<->Python parity
out.mode1 = out.matrix['flat/annuity/simpl'];      // golden Mode 1
out.mode2 = out.matrix['tranch/sculpt/wfall'];     // golden Mode 2 (realistic)
out.solveTariff10 = core.solveTariff(0.10, { capacityMWp: 75 });

if (brow) {
  let max = 0;
  for (const t of core.TOGGLES) for (const c of [50, 75, 100, 150]) for (const bz of [0, 58.8, 88.2]) {
    const o = { capacityMWp: c, bessCapex: bz }, a = core.run(t, o).kpi, b = brow.run(t, o).kpi;
    for (const k of ['eq', 'pr', 'dscr', 'npv', 'moic', 'tax']) max = Math.max(max, Math.abs((a[k] || 0) - (b[k] || 0)));
  }
  out.coreEqualsBrowser = max < 1e-9;
  out.coreVsBrowserMaxDiff = max;
}
process.stdout.write(JSON.stringify(out, null, 2));
