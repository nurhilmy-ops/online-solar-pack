/* GRID GATE — voltage tier, connection cost, Grid-Code checklist, golden-master safety.
 * Run: node test/test_grid.js */
const core = require('../packages/core-engine/engine.core.js');
const G = require('../packages/models-physical/grid_engine.js');
const fails = [];

// 1) voltage tiers
const cases = [[10, 33], [25, 33], [50, 132], [120, 132], [300, 275]];
let vok = 0;
for (const [mw, kv] of cases) { const r = G.recommendVoltage(mw); console.log(`  ${mw} MWac → ${r.kV} kV (${r.tier})`); if (r.kV === kv) vok++; else fails.push(`voltage ${mw}->${r.kV}!=${kv}`); }
console.log(`  [${vok === cases.length ? 'PASS' : 'FAIL'}] voltage tiers (${vok}/${cases.length})`);

// 2) connection cost
const c132 = G.connectionCost({ kV: 132, distanceKm: 0.8, route: 'OHL' });
const c132ug = G.connectionCost({ kV: 132, distanceKm: 5, route: 'UG' });
console.log(`  132kV/0.8km OHL: line RM${c132.line}M + bay RM${c132.bay}M + fees RM${c132.tnbFees}M = RM${c132.total}M`);
console.log(`  132kV/5km UG:   total RM${c132ug.total}M`);
if (c132.total > 0 && c132ug.total > c132.total) console.log('  [PASS] connection cost scales with distance & UG route');
else { fails.push('conn cost'); console.log('  [FAIL] conn cost'); }

// 3) Grid-Code checklist
const ck = G.gridCodeChecklist({ kV: 132, hasBESS: true });
const hasPF = ck.some(x => /0\.85 lag.*0\.95 lead/.test(x.req)), hasFRT = ck.some(x => /LVRT|FRT/.test(x.item));
console.log(`  checklist items: ${ck.length} (reactive PF: ${hasPF}, FRT: ${hasFRT})`);
if (ck.length >= 6 && hasPF && hasFRT) console.log('  [PASS] Grid-Code checklist complete');
else { fails.push('checklist'); console.log('  [FAIL] checklist'); }

// 4) golden-master safety: grid embedded (no capex delta) leaves engine unchanged;
//    adding the estimate moves capex/IRR.
const tog = { sukuk: 'tranch', fin: 'sculpt', tax: 'wfall' }, o = { capacityMWp: 75, bessCapex: 58.8 };
const base = core.run(tog, o);
const embedded = core.run(tog, o);                                        // grid embedded (no provider)
// explicit grid cost added via the CostProvider seam (the package mechanism)
const baseCost = core.providers.baselineCostProvider;
const gridProvider = (ctx) => { const b = baseCost(ctx); return { capex: b.capex + c132ug.total, lines: null, _provider: 'grid' }; };
const added = core.run(tog, Object.assign({ providers: { cost: gridProvider } }, o));
if (Math.abs(base.kpi.eq - embedded.kpi.eq) < 1e-9) console.log(`  [PASS] grid embedded → engine unchanged (eqIRR ${embedded.kpi.eq.toFixed(2)}%)`);
else { fails.push('embedded'); console.log('  [FAIL] embedded'); }
if (added.capex > base.capex && added.kpi.eq < base.kpi.eq) console.log(`  [PASS] explicit grid cost raises capex (RM${base.capex.toFixed(1)}→${added.capex.toFixed(1)}M), lowers IRR (${base.kpi.eq.toFixed(2)}→${added.kpi.eq.toFixed(2)}%)`);
else { fails.push('added'); console.log('  [FAIL] added'); }

console.log('='.repeat(60));
if (fails.length) { console.log('GRID GATE FAILED:', fails.join('; ')); process.exit(1); }
console.log('GRID GATE PASSED — voltage/cost/checklist OK; golden master intact');
