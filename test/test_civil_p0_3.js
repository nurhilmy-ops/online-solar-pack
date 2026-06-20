/* P0-3 GATE — civil engine (foundation + cut/fill + CostProvider).
 * 1. CALIBRATION: civil CostProvider @ defaults == baseline across 8 toggles × capacities
 *    (no Stage-3 data → capex unchanged → golden master holds).
 * 2. Foundation decision: peat → NOT plain driven pile (cost delta > 0, flagged);
 *    competent ground → driven pile (delta 0).
 * 3. Cut/fill: flat site → ~0 net; hilly site → positive cut & fill; cost scales.
 * 4. A peat SI + a real cut/fill volume MOVE capex (and equity IRR) the right way.
 * Run: node test/test_civil_p0_3.js
 */
const core = require('../packages/core-engine/engine.core.js');
const C = require('../packages/models-physical/civil_engine.js');
const fails = [];

// 1) calibration: default civil cost provider == baseline
const cp = C.makeCostProvider({});
let maxDiff = 0;
for (const t of core.TOGGLES) for (const cap of [50, 75, 100, 150]) {
  const b = core.run(t, { capacityMWp: cap }).kpi;
  const p = core.run(t, { capacityMWp: cap, providers: { cost: cp } }).kpi;
  for (const k of ['eq', 'pr', 'dscr', 'npv', 'moic', 'tax']) maxDiff = Math.max(maxDiff, Math.abs((b[k] || 0) - (p[k] || 0)));
}
if (maxDiff < 1e-9) console.log(`  [PASS] civil CostProvider @defaults == baseline (max diff ${maxDiff.toExponential(1)})`);
else { fails.push('cost calibration ' + maxDiff); console.log('  [FAIL] cost calibration', maxDiff); }

// 2) foundation decisions
const competent = C.recommendFoundation({ sptN: 25, bearingKpa: 200 });
const peat = C.recommendFoundation({ peat: true, sptN: 2, bearingKpa: 40 });
const screw = C.recommendFoundation({ sptN: 7, bearingKpa: 120 });
console.log(`  competent: ${competent.type} (Δ ${competent.costPerMWpDelta})`);
console.log(`  peat:      ${peat.type.slice(0,38)}… (Δ ${peat.costPerMWpDelta}, flags ${peat.flags.length})`);
console.log(`  medium:    ${screw.type} (Δ ${screw.costPerMWpDelta})`);
if (competent.costPerMWpDelta === 0) console.log('  [PASS] competent ground → driven pile, no premium');
else { fails.push('competent foundation'); console.log('  [FAIL] competent foundation'); }
if (peat.costPerMWpDelta > 0 && /soft|ballast|stratum/i.test(peat.type) && peat.flags.length > 0) console.log('  [PASS] peat → not plain driven pile, premium + flag');
else { fails.push('peat foundation'); console.log('  [FAIL] peat foundation'); }

// 3) cut/fill on flat vs hilly synthetic terrain
const sq = [[100.97, 4.34], [100.978, 4.34], [100.978, 4.348], [100.97, 4.348], [100.97, 4.34]];
const flat = C.cutFill(sq, () => 14.0);
const hilly = C.cutFill(sq, (lat, lon, xm, ym) => 14 + 25 * Math.exp(-(((xm - 200) ** 2 + (ym - 600) ** 2) / (2 * 120 * 120))) + 0.01 * xm);
console.log(`  flat site: cut ${flat.cutM3.toFixed(0)} / fill ${flat.fillM3.toFixed(0)} m³ · cost RM${C.earthworksCost(flat.cutM3).toFixed(2)}M`);
console.log(`  hilly site: cut ${hilly.cutM3.toFixed(0)} / fill ${hilly.fillM3.toFixed(0)} m³ · cost RM${C.earthworksCost(hilly.cutM3).toFixed(2)}M`);
if (flat.cutM3 < 1 && hilly.cutM3 > flat.cutM3) console.log('  [PASS] cut/fill responds to terrain (flat≈0, hilly>0)');
else { fails.push('cutfill'); console.log('  [FAIL] cutfill'); }

// 4) peat + real earthworks move capex & IRR
const cpStage3 = C.makeCostProvider({ cutFillVolumeM3: 450000, foundation: peat });
const baseRun = core.run({ sukuk: 'tranch', fin: 'sculpt', tax: 'wfall' }, { capacityMWp: 75 });
const civRun = core.run({ sukuk: 'tranch', fin: 'sculpt', tax: 'wfall' }, { capacityMWp: 75, providers: { cost: cpStage3 } });
console.log(`  Stage-3 (peat + 450k m³): capex RM${baseRun.capex.toFixed(1)}M → RM${civRun.capex.toFixed(1)}M · eqIRR ${baseRun.kpi.eq.toFixed(2)}% → ${civRun.kpi.eq.toFixed(2)}%`);
if (civRun.capex > baseRun.capex && civRun.kpi.eq < baseRun.kpi.eq) console.log('  [PASS] worse ground raises capex, lowers equity IRR');
else { fails.push('stage3 impact'); console.log('  [FAIL] stage3 impact'); }

console.log('='.repeat(62));
if (fails.length) { console.log('P0-3 GATE FAILED:', fails.join('; ')); process.exit(1); }
console.log('P0-3 GATE PASSED — civil engine calibrated; golden master intact');
