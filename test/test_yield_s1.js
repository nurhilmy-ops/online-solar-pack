/* S1 GATE — physical yield engine.
 * Blocking checks (exit non-zero on failure):
 *  1. CALIBRATION: physical provider @ defaults == baseline across all 8 toggles
 *     (golden master holds when the physical engine is active).
 *  2. P90 < P75 < P50 (uncertainty ordering).
 *  3. bifacial-on raises P50; heavier soiling lowers it (physical sensitivity).
 *  4. P90 lender case reduces equity IRR vs P50.
 * Run:  node test/test_yield_s1.js
 */
const core = require('../packages/core-engine/engine.core.js');
const Y = require('../packages/models-physical/yield_engine.js');
const fails = [];
const approx = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-9 : tol);

// 1) calibration
const phys = Y.makeYieldProvider({}, 'P50');
let maxDiff = 0;
for (const t of core.TOGGLES) {
  const b = core.run(t, { capacityMWp: 75 }).kpi;
  const p = core.run(t, { capacityMWp: 75, providers: { yield: phys } }).kpi;
  for (const k of ['eq', 'pr', 'dscr', 'npv', 'moic', 'tax']) maxDiff = Math.max(maxDiff, Math.abs((b[k] || 0) - (p[k] || 0)));
}
if (maxDiff < 1e-9) console.log(`  [PASS] calibration: physical@defaults == baseline (max diff ${maxDiff.toExponential(1)})`);
else { fails.push('calibration drift ' + maxDiff); console.log('  [FAIL] calibration drift', maxDiff); }

// 2) ordering
const y = Y.computeYield({}), p50 = 75 * y.specYield / 1000, p90 = p50 * y.p90Frac, p75 = p50 * y.p75Frac;
if (p90 < p75 && p75 < p50) console.log(`  [PASS] P90<P75<P50  (${p90.toFixed(1)} < ${p75.toFixed(1)} < ${p50.toFixed(1)} GWh)`);
else { fails.push('P-ordering'); console.log('  [FAIL] P-ordering'); }
if (approx(p50, 96.0, 0.05)) console.log(`  [PASS] P50 reconciles to workbook 96 GWh (${p50.toFixed(2)})`);
else { fails.push('P50 anchor ' + p50); console.log('  [FAIL] P50 anchor', p50); }

// 3) sensitivity
const up = Y.computeYield({ bifaciality: 0.80, albedo: 0.10 }).specYield;
const dn = Y.computeYield({ losses: { soiling: 0.08 } }).specYield;
if (up > y.specYield) console.log(`  [PASS] bifacial raises yield (+${(100 * (up / y.specYield - 1)).toFixed(1)}%)`);
else { fails.push('bifacial'); console.log('  [FAIL] bifacial'); }
if (dn < y.specYield) console.log(`  [PASS] heavier soiling lowers yield (${(100 * (dn / y.specYield - 1)).toFixed(1)}%)`);
else { fails.push('soiling'); console.log('  [FAIL] soiling'); }

// 4) P90 lender case
const tog = { sukuk: 'tranch', fin: 'sculpt', tax: 'wfall' };
const e50 = core.run(tog, { capacityMWp: 75, providers: { yield: Y.makeYieldProvider({}, 'P50') } }).kpi.eq;
const e90 = core.run(tog, { capacityMWp: 75, providers: { yield: Y.makeYieldProvider({}, 'P90') } }).kpi.eq;
if (e90 < e50) console.log(`  [PASS] P90 lender case lowers equity IRR (${e50.toFixed(2)}% → ${e90.toFixed(2)}%)`);
else { fails.push('P90 case'); console.log('  [FAIL] P90 case'); }

console.log('='.repeat(60));
if (fails.length) { console.log('S1 GATE FAILED:', fails.join('; ')); process.exit(1); }
console.log('S1 GATE PASSED — physical yield engine calibrated; golden master intact');
